# espeak-phonemizer

A lightweight WebAssembly build of [eSpeak NG](https://github.com/espeak-ng/espeak-ng) built to be used with web implementations of [piper1-gpl](https://github.com/OHF-Voice/piper1-gpl). Only the 53 languages supported by Piper are available, among the excluded voices are Japanese, Hebrew, and Mandarin, since Piper falls back to other g2p solutions for those languages. Russian's dictionary is unusually large (~9 MB, bigger than every other language combined), so it's split into its own file and only loaded if you ask for it.

```sh
npm install espeak-phonemizer
```

## Usage

```js
import { initialize, setVoice, getPhonemes } from "espeak-phonemizer";

await initialize();      // Node: resolves this package's own data automatically
await setVoice("en-us");

const result = getPhonemes("Hello world. How are you?");
[
   { phonemes: "həlˈoʊ wˈɜːld", terminator: ".", isSentenceEnd: true },
   { phonemes: "hˈaʊ ɑːɹ juː", terminator: "?", isSentenceEnd: true },
]
```

Need Russian too? Pass `includeRussian: true` as `initialize()`'s second
argument (it pulls in the extra ~9 MB dictionary, so it's opt-in):

```js
await initialize(undefined, true);
await setVoice("ru");
```

`initialize`, `setVoice`, and `getPhonemes` mirror piper1-gpl's own Python
espeak binding, [`espeakbridge.c`](https://github.com/OHF-Voice/piper1-gpl/blob/main/src/piper/espeakbridge.c).

**Outside Node** (browser, bundler), pass an explicit base path/URL to
`initialize()` pointing at wherever this package's `dist/` directory is
served from — there's no "install location" to resolve automatically there.
If that path's `data/` folder isn't reachable (a common gap: bundlers pick up
`dist/wasm` automatically via the static import, but `dist/data` is only ever
fetched dynamically by relative path, so it's easy to forget to serve/copy
it), `initialize()` falls back to fetching this exact release's data bundle
from the npm CDN ([jsDelivr](https://www.jsdelivr.com/)) instead.

### Offline / PWA usage

Instead of a base path, `initialize()`'s first argument can be an object
giving the exact source for each file it needs — a URL/path string, or a
`Blob` (e.g. pulled straight out of the [Cache
API](https://developer.mozilla.org/en-US/docs/Web/API/Cache) or IndexedDB so
the whole thing works with no network access at all):

```js
const cache = await caches.open("espeak-v1");

async function blobFrom(url) {
  return (await cache.match(url)).blob();
}

await initialize({
  wasm: await blobFrom("/dist/wasm/espeak-ng.wasm"),
  manifest: await blobFrom("/dist/data/manifest.json"),
  data: await blobFrom("/dist/data/data.data"),
  // ru: await blobFrom("/dist/data/ru.data"), // only needed with includeRussian: true
});
```

`manifest` also accepts an already-parsed object directly, if you'd rather
store it that way than as a Blob.

## License

GPL-3.0-only (inherited from eSpeak NG). See `LICENSE` and `THIRD_PARTY_NOTICES.md`.
