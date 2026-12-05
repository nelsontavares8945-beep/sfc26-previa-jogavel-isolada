'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createSafeCareerStore, encode, decode, LEGACY_PREFIX, SHADOW_PREFIX, CODEC_PREFIX
} = require('./reversible-lz-copy.js');

class MemoryStorage {
  constructor(entries, quota) { this.map = new Map(entries || []); this.quota = quota == null ? Infinity : quota; }
  get length() { return this.map.size; }
  key(i) { return Array.from(this.map.keys())[i] ?? null; }
  getItem(k) { return this.map.has(String(k)) ? this.map.get(String(k)) : null; }
  used() { let n = 0; for (const [k, v] of this.map) n += (k.length + v.length) * 2; return n; }
  setItem(k, v) {
    k = String(k); v = String(v);
    const old = this.map.get(k);
    const next = this.used() - (old == null ? 0 : (k.length + old.length) * 2) + (k.length + v.length) * 2;
    if (next > this.quota) { const e = new Error('Quota exceeded'); e.name = 'QuotaExceededError'; throw e; }
    this.map.set(k, v);
  }
}
const id = '0123456789abcdef0123456789abcdef';
function save(label, n) {
  return JSON.stringify({ schema: 1, updated: `2026-12-05T${String(n).padStart(2, '0')}:00:00Z`, state: { label, log: Array(100).fill(`${label}: partida repetida — gol e defesa `) } });
}

test('codec round-trips repetitive Unicode and preserves plain legacy strings', () => {
  const source = save('São Paulo: ação — 🏆', 10);
  const packed = encode(source);
  assert.ok(packed.startsWith(CODEC_PREFIX));
  assert.ok(packed.length < source.length);
  assert.equal(decode(packed), source);
  assert.equal(decode(source), source);
  assert.equal(decode(encode('{"small":1}')), '{"small":1}');
  const overCodecLimit = 'x'.repeat(1500001);
  assert.equal(encode(overCodecLimit), overCodecLimit); // raw fallback, no compression attempt
});

test('copyLatest uses a new namespace; old reader still reads unchanged original; rollback keeps copies', () => {
  const original = save('legado', 8);
  const storage = new MemoryStorage([[LEGACY_PREFIX + id, original]]);
  const store = createSafeCareerStore(storage);
  const copy = store.copyLatest(id);
  assert.equal(copy.seq, 1);
  assert.equal(copy.compressed, true);
  assert.equal(storage.getItem(LEGACY_PREFIX + id), original);
  assert.equal(JSON.parse(storage.getItem(LEGACY_PREFIX + id)).state.label, 'legado'); // legacy runtime path
  assert.equal(store.readSnapshot(id).text, original);
  const rollback = store.rollbackToLegacy(id);
  assert.equal(rollback.text, original);
  assert.equal(rollback.snapshotsPreserved, 1);
  assert.equal(store.list(id).length, 1);
  assert.ok(store.list(id)[0].key.startsWith(SHADOW_PREFIX));
});

test('new snapshots are append-only; latest survives later quota failure; originals remain readable', () => {
  const original = save('legado', 8);
  const newer = save('estado mais recente', 9);
  const attempted = save('estado que nao coube', 10);
  const storage = new MemoryStorage([[LEGACY_PREFIX + id, original]]);
  const store = createSafeCareerStore(storage);
  const first = store.copyLatest(id);
  const second = store.writeSnapshot(id, newer);
  assert.equal(second.seq, first.seq + 1);
  assert.equal(store.latest(id).text, newer);
  assert.equal(store.readSnapshot(id, first.seq).text, original);
  assert.equal(storage.getItem(LEGACY_PREFIX + id), original);
  storage.quota = storage.used();
  assert.throws(() => store.writeSnapshot(id, attempted), e => e.code === 'QUOTA_FULL' && /Armazenamento cheio/.test(e.message));
  assert.equal(store.latest(id).text, newer);
  assert.equal(store.list(id).length, 2);
  assert.equal(store.rollbackToLegacy(id).text, original);
  assert.equal(JSON.parse(storage.getItem(LEGACY_PREFIX + id)).state.label, 'legado');
});

test('restore into legacy key is allowed only when absent and never deletes a shadow copy', () => {
  const storage = new MemoryStorage();
  const store = createSafeCareerStore(storage);
  const newer = save('importacao', 11);
  const copy = store.writeSnapshot(id, newer);
  assert.equal(store.restoreLegacyOnlyIfMissing(id, copy.seq).restored, true);
  assert.equal(storage.getItem(LEGACY_PREFIX + id), newer);
  assert.equal(store.readSnapshot(id, copy.seq).text, newer);
  assert.throws(() => store.restoreLegacyOnlyIfMissing(id, copy.seq), e => e.code === 'WOULD_OVERWRITE_LEGACY');
  assert.equal(store.list(id).length, 1);
});

test('a corrupted shadow record is rejected instead of silently replacing/falling back', () => {
  const storage = new MemoryStorage([[LEGACY_PREFIX + id, save('legacy', 8)]]);
  const store = createSafeCareerStore(storage);
  const copy = store.copyLatest(id);
  storage.setItem(copy.key, 'damaged');
  assert.throws(() => store.readSnapshot(id), e => e.code === 'CORRUPT_COPY');
  assert.equal(JSON.parse(storage.getItem(LEGACY_PREFIX + id)).state.label, 'legacy');
});
