# SFC 26 — reversible localStorage shadow-copy experiment

This is an opt-in helper, deliberately not wired into the game, APK, production tab, or `main`. It only reads the legacy key `sfc26.recuperada.carreiras.v1.<32-hex-id>` and writes append-only snapshots under the separate namespace `sfc26.recuperada.carreiras.lzcopy.v1.<id>.<revision>.<128-bit-random-nonce>`. Random nonces keep revision keys distinct across independent writers; existing-key collisions are refused. It never updates or deletes a key that already exists.

## API

```js
const { createSafeCareerStore } = require('./reversible-lz-copy.js');
const store = createSafeCareerStore(window.localStorage);
const originalSnapshot = store.copyLatest(id); // source remains untouched
const newerSnapshot = store.writeSnapshot(id, serializedCareer); // writes a new revision
const current = store.latest(id);               // latest shadow copy, otherwise legacy
const oldBuildView = store.rollbackToLegacy(id); // reads legacy; leaves all copies intact
```

`restoreLegacyOnlyIfMissing(id, revision)` is the only method that writes a legacy key. It refuses if any legacy value exists, so it cannot overwrite an existing save. There is no delete API. Existing legacy records stay in plain JSON, so the pre-experiment version continues to read them. Reversion means selecting the untouched legacy key, not replacing it with a compressed value.

## Failure and bounds

- Each shadow record has a monotonically increasing revision number, format marker, original character length, checksum, and raw-or-LZSS payload. Read-back validates revision, checksum, and decoded length.
- A failed `setItem` is reported as `QUOTA_FULL` when the browser signals quota exhaustion. The helper rereads the attempted key in case storage committed before reporting an error; it accepts only an exact, verified commit. Otherwise it throws and leaves old keys alone.
- Input/output cap: 10,000,000 UTF-16 code units. Compression is attempted only through 1,500,000 code units; larger inputs use an uncompressed shadow snapshot and can therefore fail quota more easily. Short or incompressible values also use raw storage.
- This creates an additional copy; it does **not** reclaim quota. Under full storage, new state cannot be persisted, but the previous shadow revision and legacy save remain available. No browser quota amount is assumed.
- LZSS work is bounded (4,095-code-unit window, max 2,048-code-unit match, 8 candidates per position, 1,000,000 comparisons). Checksum is corruption detection, not cryptographic authentication.
- This is a library-level prototype tested against a quota-aware Storage mock; it has not been tested inside the Android WebView or on the user's device. It is not an autosave fix and must not be enabled in the real game without separate device validation and an integration review.

## Test

From repository root: `node --test quota-probe/reversible-lz-copy.test.js`
