# @astryxdesign/react-native

## Unreleased

- **A docked bar on drawn tabs fills its accessory surface.** On drawn tabs (iOS's glass capsule and Android's card),
  the bar a tab gets from `useDockedBar` now takes the accessory surface's full width. Before, the surface sized the
  bar to its content, so anything in it laid out with `flex: 1` (a title over a progress line, say) got no width at
  all: the surface drew empty and its text was missing for screen readers too. iOS's system tab accessory, the
  floating `DockedBarBand` and other accessory content keep their layout. An app that set a width on its bar content
  to work around this can drop it.

- **iOS: the native bars, the native header search field and the native text fields follow the theme's chrome
  appearance.** A stack screen's own `appearance` reaches the native screen as the theme's chrome appearance (dark when
  the page fill is dark), as the stack and tabs hosts' `colorScheme` already does, so a dark-page theme in light
  appearance gets dark navigation and tab bars and search field instead of UIKit's light ones over its dark page. The
  native text field (`TextInput`), the native search field of `SearchInput` and the native date pickers are told the
  same chrome appearance. The native header search field takes the theme's colours: primary text, secondary text for
  the placeholder and magnifier, the accent as tint and the muted background as its fill; a theme that asks for the
  system's own field fill keeps UIKit's colours. Android is unchanged. No app change is needed.

- **IconButton and Button menu triggers can say whether their menu is open.** IconButton and Button take a new
  `isExpanded`: whether the menu or popover the control opens is showing. With it, `accessibilityState.expanded`
  follows the state (TalkBack reads expanded or collapsed; on iOS VoiceOver also hears "collapsed" while closed, which
  React Native's view does not say), and a Button with a state draws the Astryx button even with
  `presentation="native"` (the OS button carries no expanded state). DropdownMenu's `renderTrigger` now also hands
  `accessibilityHint` beside `isExpanded`; pass both to the IconButton or Button the trigger draws:
  `renderTrigger={t => <IconButton … onClick={t.onClick} isExpanded={t.isExpanded} accessibilityHint={t.accessibilityHint} />}`.
  The hint is the menu word for an anchored or system menu (the web's `aria-haspopup="menu"`), and none for a menu that
  opens as a dialog: a bottom sheet, or a drawn menu whose header or footer renders something (the web's `aria-haspopup="dialog"`).
  MoreMenu's and DropdownMenu's own trigger say the state and now follow the same hint rule (before, only the title look
  gave the menu word). Gaps: a trigger says the state only when its caller passes it; Avatar, Token, list rows, Link,
  ClickableCard and Thumbnail take no expanded state, so as a custom trigger they stay silent; a Pressable trigger given
  `accessibilityState` says no closed state on iOS; the create templates' menu triggers pass the state in a follow-up.
- **Breaking: linking capabilities changes no build setting.** `astryx_capabilities` in the Podfile (which the config
  plugin and the shell write) adds the listed capabilities' native code and nothing else:
  - The package no longer compiles JavaScript ahead of time with Static Hermes or replaces React Native's Release
    Hermes engine: the generated iOS bundle phase is React Native's own, the Podfile helper sets up no compiler or
    engine, and `platform/scripts/hermes/` is gone (`astryx.executables` lists three files). Release builds bundle
    and run exactly as React Native (or Expo) does. An app with its own ahead-of-time step adds it to its own project;
    the scene delegate runs an app's native code on the new runtime before React Native loads the bundle
    (`+[AstryxSceneDelegate addRuntimeInitializer:]`). `create` no longer adds an engine package.
  - How React Native's iOS core is built is the app's own setting: `ios.prebuiltCore` in the app's config
    (`package.json` `astryx`, or the Expo plugin's options) is written as its own Podfile line,
    `astryx_react_native_core(prebuilt: …)`. Without the key, React Native's default applies (the prebuilt core);
    before, linking built the core from source. `create` writes `"ios": {"prebuiltCore": false}` into new apps, so
    tool-made apps keep the source build, which compiles out the prebuilt Release core's assertions (an iOS watchdog
    stop when a long list unmounts). A developer's `RCT_USE_PREBUILT_RNCORE` for one `pod install` still wins.
  - Migration: an app that relied on the source build adds `"astryx": {"ios": {"prebuiltCore": false}}` (Expo:
    `ios: {prebuiltCore: false}` in the plugin options); a hand-written Podfile calls
    `astryx_react_native_core(prebuilt: false)` before `use_react_native!`. `astryx_capabilities(…)` takes the
    capability list only: `prebuilt_core:`, `hermes:` and `static_hermes:` are dropped outright (pod install stops on
    them), so remove them. `ios.hermes` in the options has no effect.
- **The native controls and the navigation hosts link in every app.** The `controls` capability (native button, text
  field, date pickers, slider, segmented control, paste control, swipe row, drag snap, zoom pager, pan and zoom
  surface, pinch source) and the `navigation` capability (the native stack and tab hosts) build with core: on iOS
  into `AstryxPlatform/Core` (no `AstryxPlatform/Controls` or `AstryxPlatform/Navigation` subspec, and no
  `AstryxPlatform-Controls` or `AstryxPlatform-Navigation` Swift package product), on Android in the platform
  module's always-built sources, with Material 3, AndroidX Fragment and AndroidX Transition among core's libraries.
  `./controls`, `AstryxPlatform.linkState('controls' | 'navigation')` and the linked list keep the names; listing
  either in a capability list is accepted and links nothing more. The opt-in capabilities are `camera`, `media`,
  `microphone`, `pdf`, `photos` and `web`. Size: a created release app that listed neither grows by about 3.05 MB
  (Android APK, arm64, no R8; Material 3 is most of it) and 2.24 MB (iOS executable); an app that listed both is
  unchanged.
- The hermetic export helper (`platform/shell/hermetic.js`, `hermetic-ios.sh`, `hermetic-android.sh`) is no longer in
  the package.
- First canary in this repository: the components, the router, the theme, the native platform layer for iOS and
  Android, and the `astryx rn` commands. The package is a lab package: it publishes to the `canary` tag only, at the
  version of `@astryxdesign/core` for the same commit.
- The stack navigator (`createStack`, its options and option helpers, `StackHeader` and its parts, the screen scroll
  helpers, `StackActions`, `stackRouter` and the stack types) ships in `./navigation` with the rest of the router: the
  package is in lab as a whole, so it has no `./unstable/*` entries.
- Neutral on iOS and Android: every text role (headings 1 to 6, large, body, label, supporting, code) takes the size and
  line height of Neutral's touch text at every width, and `size.elementSm/Md/Lg` are 28 / 36 / 44 on both platforms;
  inside the header and tab bars Neutral's controls keep their bar sizes.
- Neutral on iOS: a md Button that the library draws (the default presentation) is 34.333 tall, from the new optional
  token `size.buttonMd` (custom property `--size-button-md`); Android keeps 40. A glass Button (`surface="glass"`)
  keeps its touch-target capsule (44 on iOS, 48 on Android), and inside the header and tab bars Neutral's controls keep
  their bar sizes. Other md controls keep `size.elementMd`; a theme that sets no `size.buttonMd` draws Button md at
  `size.elementMd` on iOS and 40 on Android. In a connected group (ButtonGroup, InputGroup) a md Button takes the
  group's control height, `size.elementMd`, in every theme: on Android it is 32 in Stone and the other themes with a 32
  field (was 40, taller than the field).
- iOS native button: the fitting size rounds up to the device pixel instead of whole points, so the medium button
  reports 34.333 pt at 3x.
- The default drawn header gives AppHeader a stack screen's `headerLargeTitleEnabled` as `titleDisplayMode` (false:
  inline, true: large; unset keeps the large default), and `AppHeader.ForNavigation` gives it the chrome's header
  `large` / `inline` as `titleDisplayMode` (`floating` stays the variant). A drawn stack screen under the default
  header with `headerLargeTitleEnabled: false`, and `AppHeader.ForNavigation` under an `inline` chrome, draw the inline
  title.
- Android: `ListGroupedPage` pads its content's bottom by the same rule as `ScreenScroll`, `useScreenScrollProps` and
  `useScreenContentStyle`: the screen's bottom inset (the navigation bar where the screen's frame reaches it, a tab bar
  over that edge) less chrome laid out in flow below the scroll view (a keyboard composer); outside a screen, the
  window's bottom inset plus the app's chrome over that edge. The last group ends above the navigation bar when scrolled
  to the end; with 3-button navigation it stopped inside the bar. Inside a router screen, a sheet that stops short of
  the bottom and a page above a composer get no extra room. The caller's bottom padding in its `contentContainerStyle`
  (`paddingBottom`, `paddingBlockEnd`, `paddingBlock` or `paddingVertical`, in React Native's order) counts as room it
  already has: a number is compared (the larger of that number and the page's gap plus room is used); a non-numeric one
  (a percentage) stays as given, with no room added, and a `padding` shorthand does not set the bottom; a
  `contentInsetAdjustmentBehavior` of `never` opts out. The screen scroll helpers pad the navigation bar on Android
  screens with no bottom bar and under chrome reported with `useReportChromeInset` too (before, only under a native or
  drawn tab bar). iOS is unchanged.
- Component docs for the Astryx CLI: a component has a `<Name>.doc.mjs` beside its source in the CLI's
  `ComponentDoc` shape (usage with the React Native differences from the web component, the React Native props and,
  where the component has them, code examples), and the integration manifest declares `components: './src'`, so
  `astryx component <Name>` answers for a React Native app. That covers every component the package exports with its
  own source under `src/`: the catalog components, the library additions, the providers, surfaces and Pressable (not
  `./internal` or the native views under `platform/`). Each doc names its import: the package root, or the entry that
  exports the component. A component neither `@astryxdesign/core` nor `@astryxdesign/lab` exports says "this library
  only" and lists notes, if any, rather than differences. The ContextMenu and Breadcrumbs docs name the menu parts exported
  there under a second name (ContextMenuItem, BreadcrumbMenuItem and their siblings) and the DropdownMenu part each is.
  A web-doc sentence that names web code this package does not have is left out and recorded in
  `scripts/component-docs-dropped.json`, with the fact it carried, reviewed by hand (restated in the doc, or web-only
  with a reason), and the web names it used are listed under the doc's differences as not offered. A test checks that
  each such component has a doc, that each doc's import is an entry that exports the component, that each doc's props
  and defaults match the component's contract (or its source, or the component's own props type where that type
  restates a prop) in React Native terms, that every documented prop whose React Native type differs in any way from the
  web component's prop (both read by the TypeScript checker; the web's from `scripts/component-docs-web-prop-types.json`,
  itself checked against `@astryxdesign/core` and `@astryxdesign/lab` in this repository) has a hand-reviewed entry in
  `scripts/component-docs-prop-types-reviewed.json` for its current types, saying its words fit the React Native type or
  how they were rewritten, that no prop's default is a value its type rejects, that no "not offered" or "is web-only" name
  in a difference is a prop of the component or a name the package exports (a list led by "core's" names core's forms
  and is not checked), that only a component core or lab exports says it matches or differs from it, and that each doc
  example compiles against the package's types on every platform it is for. It checks these code names in each doc's words: hooks; theme, registry,
  factory and parser functions; plugins; backticked calls; camelCase names; the web props each contract lists, as a
  camelCase name, `prop.key`, `prop="…"` (also of a component the sentence names), or a word right after pass,
  provide, supply, set or add; types with two capitals where a sentence says to import, type, cast, pass or use them;
  types with a leading acronym; `as` casts; browser types (any name with HTML or SVG in it); ARIA attributes; HTML
  elements in prose (div, a span item, an anchor element); names a sentence calls exported; and JSX with its props.
  Each must be something an app can use: an export of a public entry, React or React Native; a prop of a documented
  component's public type, or a field or string value of a prop's type; a key of an exported object; or a React
  Native host prop or style key. It also checks each recorded sentence: every name is listed as not offered, none is an
  internal name, and each carries its reviewed fact. The iOS Default theme's words move to
  `iosDefaultTheme.words.mjs`, outside the component docs.
- `ChromeRoute` (TabBar.ForNavigation's navigator state): a nested route's `key` is optional. A nested navigator's
  partial state (a deep link's, before that navigator mounts) leaves its routes' keys out, so a tab navigator's
  `tabBar` render prop passes its props straight to `TabBar.ForNavigation`. Code that reads
  `route.state.routes[i].key` handles `undefined`.
