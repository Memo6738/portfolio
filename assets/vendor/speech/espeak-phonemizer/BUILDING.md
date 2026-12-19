# Building espeak-phonemizer

Consumers installing via `npm install espeak-phonemizer` don't need any of
this — the package ships pre-built. This doc is for building from source
(e.g. to modify the wasm/data pipeline, or after `git clone`).

## Requirements

- The Emscripten SDK (`emcc`/`emcmake`/`emmake` on `PATH`)
- A native C/C++ toolchain (for the data-compiling half of the build — see below)
- Node.js 18+
- Python 3

## Build

```sh
git submodule update --init
npm run build
```

Produces `dist/wasm/espeak-ng.{mjs,wasm}` and `dist/data/` (bucketed language
data + `manifest.json`). `npm publish`/`npm pack` also run this automatically
via the `prepack` script.

## Why two builds?

`scripts/build-espeak-ng.sh` builds espeak-ng **twice**: once natively (host
toolchain) and once with `emcmake`/`emmake`. Only the native build can compile
`espeak-ng-data` (espeak-ng's own CMake data target invokes the freshly-built
`espeak-ng` binary as a dict compiler, which can't run as part of a
cross-compiled Emscripten build without extra plumbing) — so the native build
supplies `espeak-ng-data`, and the Emscripten build supplies `libespeak-ng.a`
/ `libucd.a`, the static libraries `espeak-ng.wasm` links against. Data files
are plain little-endian binary blobs, not architecture-specific, so reusing
the native build's output is exactly equivalent to what espeak-ng's own
`-DNativeBuild=` cross-compilation path does.

`scripts/build-espeak-ng.sh` also applies `patches/*.patch` to the pinned
`vendor/espeak-ng` checkout before building (idempotent — safe to re-run).
Currently one patch: espeak-ng's `src/include/compat/wchar.h` always
`#include_next`s the real `<wchar.h>`, and (only under Emscripten's libc,
which redeclares the `isw*()` functions inside `<wchar.h>` itself, not just
`<wctype.h>`) that redeclaration can collide with `compat/wctype.h`'s
`isw*() -> ucd_is*()` macro mapping if it's already active earlier in the same
translation unit. The patch temporarily undefines those macros around the
`<wchar.h>` include and restores them right after — no behavior change on any
other platform, and `ucd_is*()`-based Unicode classification is used
everywhere on Emscripten too, exactly as upstream intends.

## Build pipeline

| Script | Produces |
|---|---|
| `scripts/build-espeak-ng.sh` | `libespeak-ng.a`, `libucd.a`, full `espeak-ng-data` |
| `scripts/gen-constants.mjs` | `src/constants.mjs` (espeak API constants) |
| `scripts/build-voice-map.mjs` | `scripts/voice-map.json` (manually reviewed, checked in — not run by `npm run build`) |
| `scripts/trim-data.mjs` | `build/espeak-ng-data-trimmed/` |
| `scripts/bundle-data.mjs` | `dist/data/{manifest.json,data.data,ru.data}` (see below) |
| `scripts/build-wasm.sh` | `dist/wasm/espeak-ng.{mjs,wasm}` |

## How language data is split

Russian's dictionary (`ru_dict`, from the `EXTRA_ru` build flag) is ~9 MB —
by itself bigger than every other language's data combined — so loading it
on every `initialize()` call would be wasteful for the common case of
sessions that never use it. `scripts/bundle-data.mjs` splits the trimmed data
into two files accordingly:

- **`data.data`** (~5.4 MB): `phontab`/`phondata`/`phonindex`/`intonations`,
  *every* voice's `lang/<family>/<id>` definition file, and every
  **non-Russian** dictionary. Loaded eagerly, once, by every `initialize()`
  call.
- **`ru.data`** (~8.6 MB): just `ru_dict`. Only loaded if `initialize()` is
  called with `includeRussian: true` — `setVoice("ru")` throws a clear error
  otherwise.

**Why `lang/` files all live in `data.data`, including Russian's:**
espeak-ng builds its internal voice list by scanning `espeak-ng-data/lang/**`
exactly once, lazily, the first time any voice-selecting function runs — and
never rescans after that (see `SelectVoiceByName` in `voices.c`). A voice
whose `lang/` file isn't present yet at that first scan is never found by
`espeak_SetVoiceByName` afterward, even if the file is added to the virtual
filesystem later. Since all `lang/` files together are tiny (~200 KB total),
keeping them all in the always-loaded `data.data` sidesteps this entirely —
including Russian's own `lang/zle/ru` file, so `setVoice("ru")` fails with a
clear "requires includeRussian" error rather than "unknown voice" if its
dictionary wasn't loaded. Only the dictionary itself (`ru_dict`) is held
back, since that's the only part `setVoice("ru")` actually needs present at
call time.

## Testing

```sh
npm run test:node      # node --test, no server
npm run test:browser   # Playwright, served over a plain static file server
npm test               # both
```

## Sizes (measured)

- `espeak-ng.wasm`: ~300 KB
- `espeak-ng.mjs` (glue): ~64 KB
- `dist/data/data.data` (always loaded): ~5.4 MB
- `dist/data/ru.data` (only with `includeRussian: true`): ~8.6 MB

A typical session (no Russian) loads the wasm module + `data.data` — roughly
5.7 MB total, instead of the ~14 MB every language's data adds up to with
Russian included.