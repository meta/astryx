# `@astryxdesign/react-native/host` — host seams

Internal: no compatibility promise, not for apps (they use `.` and the capability subpaths). What a host implements and
what the library's composition and the platform's capabilities share beyond the public API.

## Router state host seam

Host-facing chrome that lives outside the app's React tree (an address bar, title and back control; project host
chrome) reads the router through one global bridge, never through router internals (the fiber tree, the
store, the state tree or a copy of the path rules). Design: `docs/navigation/router-state-api.html`.

- **Opt-in, host-side only.** The library publishes `globalThis[Symbol.for('astryx.routerState')]` only after
  `installRouterStateHost({root?})` (a JS host such as the doc app; returns `{bridge, uninstall}`) or, for a host
  that cannot call JS first, after it sets `globalThis[Symbol.for('astryx.routerState.install')] = true` before the
  bundle runs (the library installs at the first `NavigationRoot` mount). An app's own mount never publishes it, and
  no product code may depend on the global: apps use `./navigation`'s functions and `useRouterState`.
- **Bridge:** `{revision, get(), subscribe(listener) → unsubscribe, navigateToPath(pathOrURL) → boolean,
canOpenPath(path) → boolean}`; `get()` returns the `RouterStateSnapshot` of `./navigation` (plain, frozen JSON).
  `revision` is `RouterStateRevision` (`src/navigation/routerState.ts`, the `AstryxRouter` protocol's revision in
  contracts.json); a host refuses a revision it does not know.
- **One root per runtime.** The bridge follows the named `root` (a `NavigationRoot` ref), else the first outermost
  root of the runtime still mounted; a root mounted later never takes it over, a nested root never binds. A second
  copy of the library never replaces an installed bridge (development warning).
- **Hosted projects never publish.** A project runs in its own React Native host and JS runtime, with its own global
  and module instances, so it cannot reach the host's bridge or host root. A host that injects a prelude into every
  runtime sets the install marker in the host app's runtime only.
- **Opening paths:** `navigateToPath` answers whether the app went somewhere. It goes through the linking config and the
  deep-link safety path: a URL the config fails on opens nothing, goes to `linking.onLinkError` and returns **false**
  (changed in review from true, so an address bar can tell); it is never handed to the system. `canOpenPath` compares
  the printed path with the given one, query order aside.
- **`seq` is per root.** It counts the bound root's published changes; when the host root changes (the host unmounts,
  another becomes host) the bridge's `seq` may go back or restart. Compare route keys across such a change, not `seq`.
- **Snapshots are shared values:** treat them as immutable (frozen in development).
- **Consumers declare what they read** in `src/navigation/contracts/consumers/<consumer>.json` (surface, calls, typed
  reads, behaviours); `src/navigation/routerStateConsumers.test.tsx` verifies every declaration in the gate. A
  consumer owner edits its own file; a router change that breaks a declaration fails before it merges.
