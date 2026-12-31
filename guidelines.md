# Portalific — Guidelines

A browser-based portal: feeds, calendars, todos, clocks and other modules of
personal relevance, arranged in columns. It runs entirely in the browser and
can sync its configuration between devices through LocalStorageStorage,
optionally end-to-end encrypted.

**What has to keep working:** the portal opens on every device with my feeds
and calendars, and the synced configuration is never lost, never corrupted,
and never readable by the server.

It is open source, but in practice a tool for one person. **Keep it simple and
prefer the smallest thing that works.** There are exactly two places where
other people's work depends on us, and only those two get the care a library
would: the **synced configuration format** and the **theme class names**.
Everything else changes freely.

## The shape of the thing

```
utils/        ->  utils/store.js  ->  components/, modules/<Name>/
(gateways,        (Zustand: synced     (React: render, wire events,
 pure logic,       config + local       call pure logic)
 migrations)       view state)
```

- **`modules/<Name>/index.jsx`** renders a module. It gets two props,
  `configuration` and `updateModuleConfiguration`, and that is the whole
  module contract.
- **`modules/<Name>/*.js`** holds the module's logic as plain JavaScript with
  no React and no DOM (`classifier.js`, `mapFeedItems.js`). Anything worth
  testing lives here.
- **`utils/store.js`** is Zustand. It holds state and calls logic; it does not
  talk HTTP itself.
- **`styles/`** is global SCSS: `globals.scss` plus one `theme-*.scss` per
  theme.

## Tooling

**yarn** only. **Vite** with `@vitejs/plugin-react`. **standard** for
formatting (`yarn format`), **vitest** for tests (`yarn test`). `nix-shell`
provides the language servers. `yarn deploy` builds and rsyncs `dist/`.

## Logic and components

- **Pure logic lives outside components.** A function that ranks, filters,
  merges, resolves or parses goes in a `.js` file next to the module and takes
  everything it needs as arguments. Components call it; they do not contain it.
  `utils/modeResolver.js` and `modules/Discover/classifier.js` are the model.
- **Time is a parameter.** Logic takes `now` from its caller, as
  `resolveActiveMode(modes, active, { ip, now })` does. Only components and the
  store call `new Date()`.
- **Configuration is never mutated.** Configuration and module lists are plain
  JSON, and plain JSON is enough; no classes. But every change produces a new
  object or array, all the way down to what changed. Zustand and React decide
  what changed by identity, so an in-place edit is a bug even when it seems to
  work.
- **No component for layout alone.** A component earns its place with
  behaviour or real rendering logic. A wrapper that only adds a class is
  markup.

## Gateways

All I/O goes through two small modules, and nothing else imports `axios` or a
LocalStorageStorage URL:

- **The proxy gateway** — `fetchViaProxy(url)` — fetches external resources
  (RSS, iCal, Open Graph images) through the CORS proxy. The proxy URL and the
  auth header are known here and nowhere else.
- **The sync gateway** loads and writes the configuration blob, with its
  revision, and turns HTTP status codes into results the store understands
  (`notFound`, `conflict`). Encryption happens here, on the way in and out.

Modules get what they need from these gateways and report problems through
`setError`. That is also what makes externally hosted modules possible later:
a module that imports neither the store nor a URL can be loaded from
elsewhere.

## The synced configuration

This is the one frozen interface. A blob written today is read tomorrow by an
older client on another device, and the other way round.

- **Additive changes only.** New fields are optional and have a default. A
  field is never renamed or given a new meaning; add a new one and migrate.
- **Migrate on read, in one place.** Old shapes are brought up to date by a
  single `normalizeConfiguration()` when the store loads them, from the server
  or from `localStorage`. Components read the current shape only and never
  carry fallbacks for old ones.
- **Unknown fields survive.** A client that does not know a field passes it
  through unchanged, so a newer client's data is not destroyed by an older
  one.
- **Sync is LocalStorageStorage**: one blob per identifier, a write needs the
  current revision. On `409`, fetch, merge, and write again. Never resolve a
  conflict by dropping the local side.
- **Keep the blob small.** Store configuration and the minimum of user state
  (read and dismissed ids, classifier counts), each with a cap. Fetched data
  (feed items, calendar events) is never synced.
- **Local view state stays local.** Errors, the active mode and the detected
  IP are never persisted or synced.

## Errors

- **Errors bubble to one place.** Every error lands in a keyed slot in the
  store: `module:<id>`, `feed:<url>`, `calendar:<url>`, `sync:<operation>`.
  One failing source takes one slot, and a recovering source clears it.
- **Modules do not swallow errors.** Report the error with `setError` or let
  it reach the module's `ErrorBoundary`. A `catch` that logs and moves on
  hides a broken feed forever.
- **Slots without a source get pruned.** The store drops slots for modules,
  feeds and calendars that no longer exist; a new slot prefix with a
  counterpart in the configuration goes into `MANAGED_ERROR_PREFIXES`.

## Testing

**Test what would silently lose, corrupt or misrepresent data.** In practice:

- **Sync**: conflict handling, so no device loses a change.
- **Encryption**: the round trip, and that a wrong password fails loudly.
- **Migrations**: old configuration shapes load into the current one.
- **Store reshaping**: moving modules, reducing columns, pruning errors.
- **Pure module logic**: feed parsing against the fixtures in `test/feeds/`,
  the mode resolver, the classifier.

Tests use `useTestStore` and in-memory data, never the network. Everything
visual (layout, themes, drag and drop, dialogs) is checked by using the app.
No coverage goals, no browser tests.

## HTML and CSS

- **Semantic HTML first**: `<button>`, `<dialog>`, `<form>`, `<ul>`,
  `<time>`. Headless UI only where a native element cannot do it.
- **Colours and spacing are custom properties.** No literal colour values or
  magic pixel numbers outside the token definitions.
- **A theme is a set of tokens.** A `theme-*.scss` file sets custom properties
  on `.theme--<name>`. Selector overrides in a theme are the exception and
  need a reason.
- **Class names are API.** Custom themes outside this repository target the
  BEM classes (`module`, `module--<type>`, `feed__item`, …). Renaming a block
  or element breaks them; add, do not rename.

## Known deviations

Guidelines that hide their exceptions are marketing. These are the places
where the code or the design knowingly differs from the page above.

- **BEM.** The book's companion advice is to style elements and avoid BEM.
  Portalific keeps BEM because the README invites custom themes against those
  class names, so they are an extension point (see *Class names are API*).
- **A sync conflict drops local changes.** On `409`, `persist()` calls
  `load()`, which replaces unsynced local edits with the server copy. This
  breaks *never resolve a conflict by dropping the local side*. The fix is a
  merge, probably per module `id`, before the retry.
- **The store does HTTP.** `utils/store.js` calls `axios` and holds the
  LocalStorageStorage URL; the sync gateway does not exist yet.
- **The proxy is not behind a gateway.** The proxy URL and `API_AUTH_HEADER`
  are repeated in `Feed`, `Calendar`, `Discover`, `Discover/Configuration`
  and `Discover/ogImage`.
- **Configuration is mutated in place.** `updateModuleConfiguration` in
  `components/Modules.jsx` assigns into `modules[column][index]`; `Feed`
  writes to `configuration.read`; `moveModule` splices the inner column
  arrays after copying only the outer one.
- **Migrations are spread out.** `seedModes` and `sanitizeModules` live in the
  store, the `regions` → `include` fallback lives in the Discover component.
  None of them passes unknown fields through deliberately.
- **Logic inside components.** The ranking in `Discover/index.jsx` (with
  `Date.now()` in `ageHours`) and most of `MorningRoutine/index.jsx` belong in
  plain `.js` files.
- **Literal colours in `globals.scss`.** About thirty hex values remain
  outside the token definitions.
- **Caches.** The book says "don't cache, make it fast". Discover keeps
  Open Graph images in memory per session, and the planned offline module
  data store will cache fetched data. Both are justified: the bottleneck is a
  proxy round trip to third-party sites, and the portal should show something
  offline. Each cache must say what it holds and how long.
- **The bearer token is not a secret.** `API_AUTH_HEADER` is the
  LocalStorageStorage project key and ships in the JavaScript. Do not rotate,
  hide or "fix" it; the identifier and the encryption password are what
  protect the data.
- **The password is inside the synced blob.** `settings.password` and
  `settings.identifier` are part of the synced settings, encrypted with that
  same password. They should be kept per device in `localStorage` and left
  out of the blob; until then, every new sync code path has to make sure they
  never go over the wire unencrypted.

If you fix one, delete the entry. If you add one, write it down.
