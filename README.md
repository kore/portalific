## About

Portalific is an open-source personal start page: your feeds, calendars,
todos and other things that matter to you, arranged in columns. It runs
in your browser and, by default, keeps your data there. If you want the same
portal on several devices, you can turn on sync, which stores your
configuration on a server, end-to-end encrypted when you set a password.

![Screenshot of Default Light Theme](images/screenshot-default-light.png)

Try it at https://portalific.com

### Modules

- **Feed Reader** – the latest posts from a set of RSS and Atom feeds.
- **Discover Feed** – one ranked feed across many sources. It learns from
  your likes and dislikes, lets you prioritise or hide posts by keyword, and
  imports and exports OPML.
- **Calendar** – appointments for the next seven days from your iCal
  calendars.
- **Todo list** – a simple todo list that syncs with the rest of your portal.
- **Clock** – time and date, optionally with an analogue clock.
- **Countdown** – days left until the dates that matter to you.
- **Morning Routine** – a guided daily stretching routine with timers.
- **Access Statistics** – visitor numbers for your own websites from a stats
  endpoint.

Modules are plain React components; see [modules/README.md](modules/README.md)
if you want to write your own.

### Modes

Modes show different modules in different situations, for example *Work* and
*Relax*. You can switch modes by hand, or let Portalific pick one by time of
day and weekday or by the network (IP range) you are on. Each module can also
be hidden on individual devices.

### Themes

Seven themes are available: Default, Black Satin, Polished Nature, Slate,
Canvas, Mocha and Breeze. You can also set your own background color or
image. Themes use BEM class names, so you can build your own on top of the
existing ones in `styles/theme-*.scss`.

<img alt="Default Dark Theme" src="images/screenshot-default-dark.png" width="400" /> <img alt="Black Satin Theme" src="images/screenshot-black-satin.png" width="400" /> <img alt="Polished Nature Theme" src="images/screenshot-nature.png" width="400" /> <img alt="Nature Theme with background" src="images/screenshot-nature-bg.png" width="400" />

### Setting Up Locally

Install the dependencies:

```shell
yarn install
```

Start the development server:

```shell
yarn run dev
```

Then open <http://localhost:3000>. To start with sample data, import the test
configuration at http://localhost:3000/setup?identifier=test-data

### Dependencies

Browsers block requests to other domains (CORS), so feeds, calendars and other
external data are fetched through a small proxy. An example written in PHP is
in `docs/allowProxy.php`, or see https://local-storage-storage.io/#proxy-request.

## Ideas

A list of ideas and features which might be implemented at some point to give
you an idea of where this software is heading.

### Modules to create

- [x] Simple weather module

### Feed suggestions in Discover

Discover could suggest sources instead of making you find every feed
yourself. Open feed indexes already publish what we need, and Discover can
already import OPML (`modules/Discover/opml.js`):

- **[Feedrule Indexer](https://feedrule.github.io/indexer/)** – the best fit.
  A topic list (`topics.txt`) and up to 500 feeds per topic as OPML
  (`raw.githubusercontent.com/feedrule/indexer/output/topic/<slug>/feeds.opml`).
  It sends `Access-Control-Allow-Origin: *`, so no proxy is needed. The API is
  marked experimental, so cache the files and fail quietly. Its own list is
  CC-BY-4.0, so show a credit line. A first version is a "Browse topics" picker
  in the Discover settings that adds chosen feeds as sources.
- **[Kagi Small Web](https://kagi.com/smallweb/)** – an Atom feed of recent
  small-web posts (`kagi.com/api/v1/smallweb/feed/`) could be one built-in
  source. The full OPML is 7.5 MB and has no CORS headers, so it's too big for
  the browser; the plain list `smallweb.txt` in
  [kagisearch/smallweb](https://github.com/kagisearch/smallweb) (MIT) works
  for random picks.
- **[Feedle](https://feedle.world/)** – says every search is an RSS feed,
  which could power keyword-based suggestions, but the URL format isn't
  documented.

More indexes are listed under "Search & discovery" on
[The RSS Universe](https://toolbox.rss.here.now/); most of them have no
machine-readable access.

### Improved offline support

Next to the current settings and module configurations a module data storage
can be introduced which is filled asynchronously by service workers in the
background. Currently all module data (see feed, calendar) is only stored in
the local state of the module components, which makes them volatile and prone
to outages.

### Externally hosted modules

Modules are lazily loaded React components with a small prop contract
(`configuration` + `updateModuleConfiguration`), so it should be possible to
host private or experimental modules outside this repo and load them at
runtime. The real enabler is not web components but a runtime, data-driven
registry (module type → URL) using a dynamic `import()` of a remote ESM
bundle. Three things need to be in place: the registry has to resolve URLs at
runtime instead of build time; app services a module currently imports
directly (`pushError`, the proxy URL/auth) must be injected as props rather
than imported, so external bundles don't pull in their own store instance; and
the module must share the host's React instance (via an import map). Web
components are an alternative packaging option that gives a framework-agnostic
boundary, but they clash with the global BEM theming (shadow DOM isolates it)
and turn the prop contract into attributes/events, so they're only worth it for
hard isolation. Note that loading remote code executes arbitrary JS with access
to the decrypted, synced configuration — acceptable for self-hosting, but it
should be pinned to trusted hosts.

### Mode-aware launcher

Modes exist in the portal today. The next step is a monorepo with the sync
backend and an Android launcher that knows the same modes and replaces the
swipe-right panel with a feed built from your Portalific modules. See
[docs/environment-modes-monorepo-and-launcher.md](docs/environment-modes-monorepo-and-launcher.md).
