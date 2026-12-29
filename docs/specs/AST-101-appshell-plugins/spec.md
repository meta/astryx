---
schema_version: 4
template_version: 2
kind: system-spec
id: spec:AST-101
authority: draft
archive_reason: null
superseded_by: null
approved_by: null
approved_at: null
phase: proposed
owners: [cixzhang]
affects_architecture:
  [architecture:react-component-runtime, architecture:component-theming-surface]
affects_families: [family:layout-regions, family:overlay-dismissal]
affects_contributing: []
affects_consumer_docs: [AppShell, useAppShellMobile]
---

# AppShell region plugins and Focus Mode

## Intent

An app can compose independent features that adapt the same AppShell slots. For
example, a workflow adds a banner and a task feature wraps the resulting shell in
a provider. Each feature receives the preceding feature's result. AppShell alone
resolves responsive presentation and navigation visibility.

This record owns how plugin outputs compose with one another and with shell
inputs. `component:AppShell` owns the aggregate API and the resolved shell;
`component:MobileNav` owns the native dialog. The Focus Mode hook owns only its
mapping from app state to a plugin.

## Non-goals

- `hiddenRegions` remains the controlled list for hiding top and side navigation.
  Plugins do not add another visibility lifecycle or hide banner or main content
  while keeping it mounted. An empty replacement is slot removal, not hiding.
- No additional drawer state, focus policy, animation controls, theme targets,
  supported React or browser floor, or changes to SideNav's collapse and resize.
- Focus Mode is not browser fullscreen, a focus trap, a keyboard shortcut, or a
  shell-rendered toggle. AppShell does not set the app's focus-mode state.
- Equivalent implementations satisfy this record. Rendering helpers and
  transition bookkeeping remain private.

## Requirements

- **FR1 — Plugins are optional.** `AppShellProps.plugins` accepts
  `Record<string, AppShellPlugin>`. An omitted or empty record preserves the
  existing shell. AppShell calls the transforms, not the hooks that produce them.
  A transform can run again for the same inputs during render, including on the
  server. Its result does not depend on effects or access to the mounted DOM.
- **FR2 — Transforms describe shell regions.** A region transform synchronously
  returns a description of the same region. The description works for any
  renderable slot node without casting it to a named component. The entry point
  exports these public types:

  ```ts
  interface AppShellRegionProps {
    children: ReactNode;
  }

  interface AppShellNavigationRegionProps extends AppShellRegionProps {
    isHidden?: boolean;
  }

  type AppShellBannerProps = AppShellRegionProps;
  type AppShellTopNavProps = AppShellNavigationRegionProps;
  type AppShellSideNavProps = AppShellNavigationRegionProps;
  type AppShellMobileNavProps = AppShellRegionProps;

  interface AppShellContentProps extends AppShellRegionProps {
    padding: SpacingStep;
  }

  interface AppShellPlugin {
    transformShellContext?: (children: ReactNode) => ReactNode;
    transformBanner?: (props: AppShellBannerProps) => AppShellBannerProps;
    transformTopNav?: (props: AppShellTopNavProps) => AppShellTopNavProps;
    transformSideNav?: (props: AppShellSideNavProps) => AppShellSideNavProps;
    transformContent?: (props: AppShellContentProps) => AppShellContentProps;
    transformMobileNav?: (
      props: AppShellMobileNavProps,
    ) => AppShellMobileNavProps;
  }
  ```

  Initial descriptions carry the app's slot children and `contentPadding ?? 0`.
  Changing a child's type or key does not preserve its state. The shell's main
  landmark, skip target and safe-area padding remain AppShell's.

- **FR3 — Composition is ordered.** The `focusMode` entry runs first. The other
  own enumerable string entries run in JavaScript own-entry order. Each region
  transform receives the preceding result. The last result supplies the fields
  AppShell reads for that region. The key affects order, not identity: a custom
  plugin at `focusMode` runs first, and a Focus Mode plugin at another key runs
  in record order. Banner, top-nav and side-nav transforms can fill absent slots;
  the final children determine presence under AppShell's existing renderability
  rule.
- **FR4 — The shell resolves each presentation once.** Banner, top-nav, side-nav
  and content transforms resolve before the shell selects responsive
  presentation. AppShell calls the mobile-nav transform only when the app
  supplies a drawer node or configured drawer content, and mobile navigation
  is not explicitly disabled. When a transform returns empty children,
  AppShell treats that input as absent and applies its existing fallback for an
  absent custom drawer. A shell-generated drawer uses the resolved top-nav and
  side-nav descriptions and retains its own structure. It is not a custom drawer
  input. `mobileNav={false}` stays disabled. Transforms do not set the breakpoint,
  drawer configuration, or requested open state. They do not control independent
  modals in portals.

  In `height="auto"`, a plugin that changes the banner or top nav's resolved
  presentation uses the resulting header geometry for the inline side nav's
  sticky offset. The offset follows the header as it appears, resizes or leaves
  while that change applies and when it ends. This includes a caller's banner
  arriving or leaving while a plugin hides the top nav. With no header the side
  nav sticks at the block start. This rule does not change the measurement
  contract for shells without a plugin-driven header change.

- **FR5 — Context wrappers include the whole shell.** `transformShellContext`
  receives the shell subtree, including the skip link and mobile presentation,
  within the existing AppShell mobile provider. Wrappers run in reverse of FR3
  order, so the first plugin is outermost, as with `Table`. AppShell retains
  ownership of its provider value. The wrapper cannot change what a hook outside
  it reads.
- **FR6 — There is one navigation visibility result.** The initial plugin
  `isHidden` request is unset. A top or side region is hidden when the app lists
  it in `hiddenRegions` or the final description sets `isHidden: true`. A later
  transform can clear an earlier plugin request but cannot reveal a region the
  app lists. An absent final child adds no region. Both inputs feed the same
  AppShell visibility contract. State retention, Activity support and fallback,
  inertness, and the visibility of generated controls follow `component:AppShell`
  FR19 and its hidden-regions decision.
- **FR7 — Plugins preserve the shell's focus and drawer policy.** Navigation
  hidden through a plugin follows `component:AppShell` FR20 and
  `component:MobileNav` FR5-FR6. A drawer closed by hiding a region stays shut
  when the region returns. Only the existing open action opens it again.
  Transform visibility does not write `mobileNav.isOpen` or produce a synthetic
  `onOpenChange`. The mobile context reports the resolved state, not a stale
  requested state. There is no separate policy for the Focus Mode plugin.
- **FR8 — Initial render and motion follow the current visibility contract.** A
  plugin-induced hide or reveal follows `component:AppShell` FR21 for first
  render, hydration, reversal and coordinated motion. The plugin does not choose
  a duration, curve, or reduced-motion policy. The existing motion owners apply
  the same rules to either source of visibility.
- **FR10 — Focus Mode maps one controlled state to navigation visibility.**
  `useFocusMode({isActive, preset?: 'focus'})` returns an `AppShellPlugin`, with
  `focus` as the default preset. Inactive transforms preserve their inputs. The
  active preset requests hidden top and side navigation. It passes banner,
  content and padding, and the app's own drawer input through unchanged. AppShell
  resolves generated mobile navigation, focus and the space the nav releases
  through the same visibility result as other callers. An independently supplied
  drawer is not treated as another region for the preset to hide.
- **FR13 — Invalid transforms do not commit partial results.** An omitted
  method is an identity operation. Unknown method names do not run and produce a
  development diagnostic. A recognized non-function method or malformed region
  result fails with a diagnostic naming the plugin and method. A thrown
  transform error propagates. Missing descriptions, non-boolean navigation
  flags, and unsupported padding values do not become a partial shell.
- **FR14 — Existing owners retain state and theme contracts.** The shell keeps
  its landmark and theme anatomy. Omitted and identity plugins preserve
  layouts, focus and control behavior in both height modes. Hiding navigation
  preserves SideNav state and content state under the same contract as using
  `hiddenRegions` without a plugin.

### Platform support

- `spec:AST-013` and the Core React support floor apply.
- React Activity compatibility, the reduced-motion policy and native dialog
  cleanup follow the current AppShell, reduced-motion and MobileNav records.
- Real-browser evidence checks visible and hidden controls, focus and native
  dialog state, first paint, geometry, and reduced motion. Unit tests alone do
  not establish those outcomes.

## Current-state impact

- `component:AppShell` adds `plugins` to its public concepts and owns the
  resulting shell projections. This projection amends the component's "Does
  not own" boundary for region transforms, provider wrapping, built-in preset
  integration, and transform-based replacement of region content and padding.
  This record owns transform composition; the hook owns the mapping from app
  state to the preset, and the app still owns its toggle, shortcut and exit
  control. FR4 extends the component's `auto` sticky offset only for
  plugin-driven header changes. Its hidden-regions decision and FR19-FR21
  continue to own visibility, focus and motion.
- `component:MobileNav` retains native close and opener restoration, including
  the hidden-opener fallback. This record does not amend its focus policy.
- FR1 gap: AppShell takes its slots directly; independent features cannot
  transform the same shell's inputs in a named order through the component API.
- `family:layout-regions` and `family:overlay-dismissal` retain structural
  scrolling and overlay dismissal. Runtime and theme rules remain with
  `architecture:react-component-runtime` and
  `architecture:component-theming-surface`.
- AppShell consumer docs name transform order, visibility precedence and the
  mobile boundary. The Focus Mode hook has a public hook doc and a runnable
  example. `useAppShellMobile` keeps its existing API.

## Verification

| Contract      | Verification                                                                    | Representative states                                                                                                                                                                                       | Mutation or failure expectation                                                                                                                                                   |
| ------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR1-FR3, FR13 | Public type fixtures and AppShell component tests                               | Omitted and empty plugins, two writes to one field, canonical and renamed Focus Mode, absent slot populated, malformed output                                                                               | Reversed order, wrong exported types, or a malformed result accepted as success fails                                                                                             |
| FR4-FR5       | AppShell composition and browser geometry checks                                | Generated drawer; app node and config drawer; empty replacement; disabled drawer; nested wrappers; `auto` header added, removed or resized; caller banner enters or leaves while a plugin hides the top nav | A transform enables a disabled drawer, an empty custom result skips the existing fallback, a wrapper order reverses, or the sticky side nav overlaps the transformed header fails |
| FR6-FR8       | AppShell state fixtures and real-browser interaction checks                     | App-listed hide plus later plugin `false`; cancelling a plugin-only hide; mobile open and control state; first render, hydration, reversal and reduced motion                                               | Plugin reveals an app-hidden slot, loses mounted state, reopens a suppressed drawer on reveal, or takes a different motion path from direct visibility fails                      |
| FR10, FR14    | Hook example, rendered story and browser comparison with direct `hiddenRegions` | Inactive and active, phone and desktop, custom drawer retained as an input, side nav state, keyboard entry and exit                                                                                         | Preset drops the banner, changes content padding, bypasses the shell's drawer policy, or changes the no-plugin rendering fails                                                    |

Each verification drives the public AppShell path. Removing the behavior under
test must fail the check. A helper-only test does not establish shell behavior.

## Decision log

The AppShell record's hidden-regions decision applies to visibility from either
input. Plugin composition does not replace that decision.

## Open questions

- **OQ1 — Are these region descriptors, ordering, and prop precedence admitted?**
  (`human-api`) The public boundary is the ordered transform pipeline and the
  resolution of plugin requests together with `hiddenRegions`.
- **OQ2 — Is the single preset admitted with the existing custom-drawer
  boundary?** (`human-design`) The preset requests two hides and does not
  suppress a separate app drawer through a new modal policy.
