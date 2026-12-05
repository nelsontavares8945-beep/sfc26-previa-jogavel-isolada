'use strict';

const LEGACY_PREFIX = 'sfc26.recuperada.carreiras.v1.';
const SHADOW_PREFIX = 'sfc26.recuperada.carreiras.lzcopy.v1.';
const CODEC_PREFIX = '\u0001SFC26LZ1:';
const MAX_INPUT = 10000000;
const MAX_COMPRESS_INPUT = 1500000;
const MAX_OUTPUT = 10000000;
const WINDOW = 4095;
const MAX_MATCH = 2048;
const MAX_CANDIDATES = 8;
const MAX_COMPARISONS = 1000000;
const ID_RE = /^[a-f0-9]{32}$/;

function encode(text) {
  if (typeof text !== 'string' || text.length > MAX_COMPRESS_INPUT || text.length < 8) return text;
  const heads = new Int32Array(65536); heads.fill(-1);
  const prev = new Int32Array(text.length); prev.fill(-1);
  const output = [];
  let comparisons = 0, i = 0, literalStart = 0;
  function hashAt(p) { return ((text.charCodeAt(p) * 257 + text.charCodeAt(p + 1)) * 257 + text.charCodeAt(p + 2)) & 65535; }
  function add(p) { if (p + 2 < text.length) { const h = hashAt(p); prev[p] = heads[h]; heads[h] = p; } }
  function literals(end) {
    while (literalStart < end) {
      const n = Math.min(32767, end - literalStart);
      output.push(String.fromCharCode(n), text.slice(literalStart, literalStart + n));
      literalStart += n;
    }
  }
  while (i + 3 < text.length) {
    const h = hashAt(i); let candidate = heads[h], bestLength = 0, bestDistance = 0, examined = 0;
    const maxLength = Math.min(MAX_MATCH, text.length - i);
    while (candidate >= 0 && i - candidate <= WINDOW && examined < MAX_CANDIDATES) {
      examined++; let length = 0;
      while (length < maxLength) {
        if (++comparisons > MAX_COMPARISONS) return text;
        if (text.charCodeAt(candidate + length) !== text.charCodeAt(i + length)) break;
        length++;
      }
      if (length > bestLength) { bestLength = length; bestDistance = i - candidate; }
      if (bestLength === maxLength) break;
      candidate = prev[candidate];
    }
    if (bestLength >= 4) {
      literals(i); output.push('\u0000', String.fromCharCode(bestDistance), String.fromCharCode(bestLength));
      for (let n = 0; n < bestLength; n++) add(i + n);
      i += bestLength; literalStart = i;
    } else { add(i); i++; }
  }
  literals(text.length);
  const packed = CODEC_PREFIX + output.join('');
  return packed.length < text.length ? packed : text;
}

function decode(stored) {
  if (typeof stored !== 'string') throw codedError('INVALID_RECORD', 'Registro de carreira inválido.');
  if (!stored.startsWith(CODEC_PREFIX)) return stored;
  const body = stored.slice(CODEC_PREFIX.length);
  let i = 0, output = '';
  while (i < body.length) {
    const token = body.charCodeAt(i++);
    if (token !== 0) {
      if (token > 32767 || i + token > body.length || output.length + token > MAX_OUTPUT) throw codedError('CORRUPT_COPY', 'Cópia comprimida inválida.');
      output += body.slice(i, i + token); i += token; continue;
    }
    if (i + 2 > body.length) throw codedError('CORRUPT_COPY', 'Cópia comprimida truncada.');
    const distance = body.charCodeAt(i++), length = body.charCodeAt(i++);
    if (!distance || distance > WINDOW || length < 4 || length > MAX_MATCH || distance > output.length || output.length + length > MAX_OUTPUT) throw codedError('CORRUPT_COPY', 'Referência comprimida inválida.');
    const seed = output.slice(output.length - distance);
    if (length <= distance) output += seed.slice(0, length);
    else { let chunk = seed; while (chunk.length < length) chunk += chunk; output += chunk.slice(0, length); }
  }
  return output;
}

function codedError(code, message, cause) { const e = new Error(message); e.code = code; if (cause) e.cause = cause; return e; }
function checksum(text) { let h = 0x811c9dc5; for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); }
function validateId(id) { if (typeof id !== 'string' || !ID_RE.test(id)) throw codedError('INVALID_ID', 'Identificador de carreira inválido.'); }
function snapshotKey(id, seq, nonce) { return SHADOW_PREFIX + id + '.' + String(seq).padStart(12, '0') + '.' + nonce; }
function randomNonce() {
  const bytes = new Uint8Array(16);
  try {
    if (typeof globalThis !== 'undefined' && globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function') globalThis.crypto.getRandomValues(bytes);
    else if (typeof require === 'function') bytes.set(require('crypto').randomBytes(16));
    else throw new Error('secure random unavailable');
  } catch (e) { throw codedError('NO_RANDOM', 'Chave segura indisponível.', e); }
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}
function parseSnapshotKey(key) {
  if (typeof key !== 'string' || !key.startsWith(SHADOW_PREFIX)) return null;
  const m = /^([a-f0-9]{32})\.(\d{12})\.([a-f0-9]{32})$/.exec(key.slice(SHADOW_PREFIX.length));
  return m ? { id: m[1], seq: Number(m[2]), nonce: m[3], key } : null;
}
function parseEnvelope(value) {
  if (typeof value !== 'string') throw codedError('CORRUPT_COPY', 'Cópia ausente ou inválida.');
  const parts = [];
  let from = 0;
  for (let n = 0; n < 5; n++) {
    const at = value.indexOf(':', from);
    if (at < 0) throw codedError('CORRUPT_COPY', 'Cabeçalho da cópia inválido.');
    parts.push(value.slice(from, at)); from = at + 1;
  }
  parts.push(value.slice(from));
  if (parts.length !== 6 || parts[0] !== 'SFC26COPY1') throw codedError('CORRUPT_COPY', 'Cabeçalho da cópia inválido.');
  const seq = Number(parts[1]), len = Number(parts[2]), sum = parts[3], mode = parts[4], body = parts[5];
  if (!Number.isSafeInteger(seq) || seq < 1 || !Number.isSafeInteger(len) || len < 0 || len > MAX_INPUT || !/^[a-f0-9]{8}$/.test(sum) || !['L', 'R'].includes(mode)) throw codedError('CORRUPT_COPY', 'Metadados da cópia inválidos.');
  const text = mode === 'L' ? decode(body) : body;
  if (text.length !== len || checksum(text) !== sum) throw codedError('CORRUPT_COPY', 'A cópia não passou na verificação de integridade.');
  return { seq, text, mode, length: len, checksum: sum };
}
function makeEnvelope(seq, text) {
  const packed = encode(text), compressed = packed !== text && packed.startsWith(CODEC_PREFIX);
  const body = compressed ? packed : text;
  return { value: ['SFC26COPY1', seq, text.length, checksum(text), compressed ? 'L' : 'R', body].join(':'), compressed };
}

function createSafeCareerStore(storage, options) {
  if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') throw codedError('NO_STORAGE', 'Armazenamento local indisponível.');
  options = options || {};
  function readLegacy(id) {
    validateId(id);
    let text;
    try { text = storage.getItem(LEGACY_PREFIX + id); } catch (e) { throw codedError('STORAGE_READ', 'Não foi possível ler o salvamento original.', e); }
    if (typeof text !== 'string') throw codedError('LEGACY_MISSING', 'O salvamento original não foi encontrado.');
    if (text.length > MAX_INPUT) throw codedError('TOO_LARGE', 'O salvamento excede o limite experimental de 10 milhões de caracteres.');
    return text;
  }
  function entries(id) {
    const found = [];
    try {
      for (let i = 0; i < storage.length; i++) {
        const item = parseSnapshotKey(storage.key(i));
        if (item && (!id || item.id === id)) found.push(item);
      }
    } catch (e) { throw codedError('STORAGE_READ', 'Não foi possível listar as cópias experimentais.', e); }
    found.sort((a, b) => a.seq - b.seq);
    return found;
  }
  function readSnapshot(id, seq) {
    validateId(id);
    const item = seq == null ? entries(id).slice(-1)[0] : entries(id).find(x => x.seq === seq);
    if (!item) throw codedError('COPY_MISSING', 'Não há cópia experimental para esta carreira.');
    let value;
    try { value = storage.getItem(item.key); } catch (e) { throw codedError('STORAGE_READ', 'Não foi possível ler a cópia experimental.', e); }
    const parsed = parseEnvelope(value);
    if (parsed.seq !== item.seq) throw codedError('CORRUPT_COPY', 'O número da cópia não confere com a chave.');
    return { id, seq: parsed.seq, text: parsed.text, compressed: parsed.mode === 'L', key: item.key };
  }
  function writeSnapshot(id, text) {
    validateId(id);
    if (typeof text !== 'string' || text.length > MAX_INPUT) throw codedError('TOO_LARGE', 'O salvamento excede o limite experimental de 10 milhões de caracteres.');
    const existing = entries(id), seq = existing.length ? existing[existing.length - 1].seq + 1 : 1;
    if (!Number.isSafeInteger(seq) || seq > 999999999999) throw codedError('REVISION_LIMIT', 'Limite de revisões experimentais atingido.');
    const key = snapshotKey(id, seq, randomNonce());
    let envelope;
    try { envelope = makeEnvelope(seq, text).value; } catch (e) { throw codedError('ENCODE_FAILED', 'Não foi possível preparar a cópia sem alterar o original.', e); }
    try {
      if (storage.getItem(key) !== null) throw codedError('KEY_EXISTS', 'A revisão já existe; nenhuma cópia foi sobrescrita.');
      storage.setItem(key, envelope);
    } catch (e) {
      if (e && e.code === 'KEY_EXISTS') throw e;
      try {
        const stored = storage.getItem(key);
        if (stored === envelope) {
          const checked = parseEnvelope(stored);
          if (checked.seq === seq && checked.text === text) return { id, seq, text, compressed: checked.mode === 'L', key, recoveredCommit: true };
        }
      } catch (_) { /* preserve the explicit write error below */ }
      if (e && e.code === 'KEY_EXISTS') throw e;
      const quotaLike = e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014 || /quota|storage full/i.test(String(e.message)));
      throw codedError(quotaLike ? 'QUOTA_FULL' : 'STORAGE_WRITE', quotaLike ? 'Armazenamento cheio: a nova cópia falhou; o salvamento original e as cópias anteriores foram preservados.' : 'A nova cópia não foi confirmada; o salvamento original e as cópias anteriores foram preservados.', e);
    }
    let readBack;
    try { readBack = parseEnvelope(storage.getItem(key)); } catch (e) { throw codedError('VERIFY_FAILED', 'A nova cópia não passou na leitura de verificação; o original permanece intacto.', e); }
    if (readBack.seq !== seq || readBack.text !== text) throw codedError('VERIFY_FAILED', 'A nova cópia não corresponde ao estado enviado; o original permanece intacto.');
    return { id, seq, text, compressed: readBack.mode === 'L', key, recoveredCommit: false };
  }
  function copyLatest(id) { return writeSnapshot(id, readLegacy(id)); }
  function latest(id) {
    validateId(id);
    const revisions = entries(id);
    return revisions.length ? readSnapshot(id, revisions[revisions.length - 1].seq) : { id, seq: 0, text: readLegacy(id), compressed: false, legacy: true };
  }
  function rollbackToLegacy(id) {
    const text = readLegacy(id); // Deliberately no writes/deletes: legacy runtime remains readable.
    return { id, text, source: 'legacy', snapshotsPreserved: entries(id).length };
  }
  function restoreLegacyOnlyIfMissing(id, seq) {
    validateId(id);
    const key = LEGACY_PREFIX + id;
    let existing;
    try { existing = storage.getItem(key); } catch (e) { throw codedError('STORAGE_READ', 'Não foi possível conferir a carreira original.', e); }
    if (existing !== null) throw codedError('WOULD_OVERWRITE_LEGACY', 'Restauração bloqueada: a carreira original já existe e não será sobrescrita.');
    const snapshot = readSnapshot(id, seq);
    try { storage.setItem(key, snapshot.text); } catch (e) {
      const quotaLike = e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014);
      throw codedError(quotaLike ? 'QUOTA_FULL' : 'STORAGE_WRITE', 'A restauração falhou; a cópia experimental foi preservada.', e);
    }
    if (storage.getItem(key) !== snapshot.text) throw codedError('VERIFY_FAILED', 'A restauração não foi confirmada; a cópia experimental foi preservada.');
    return { id, seq: snapshot.seq, restored: true };
  }
  return { readLegacy, writeSnapshot, copyLatest, readSnapshot, latest, rollbackToLegacy, restoreLegacyOnlyIfMissing, list: id => entries(id || null) };
}

const api = { createSafeCareerStore, encode, decode, LEGACY_PREFIX, SHADOW_PREFIX, CODEC_PREFIX, MAX_INPUT, MAX_OUTPUT };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
if (typeof globalThis !== 'undefined') globalThis.SFC26ReversibleLzCopy = api;
