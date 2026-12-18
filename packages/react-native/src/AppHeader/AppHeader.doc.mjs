// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "AppHeader",
  displayName: "App Header",
  import: "@astryxdesign/react-native",
  usage: {
    description: "The screen header an app draws with any router (or none), on the chrome glass. `variant=\"floating\"` draws it with nothing behind it: the app's mark in `startContent`, the top row's buttons in `endContent`, a row of `controls`.\n\nOn React Native (iOS and Android): this library only: the web has no such component.\n\nDifferences from the web component:\n- Core has no screen header; the contract is this library’s own, in core TopNav’s words. Its floating variant (`variant=\"floating\"`) is the header with nothing behind it.\n- The header does not own navigation: Back and every item are the app’s (in a stack navigator’s `header`, AppHeader.ForNavigation adds Back).\n- iOS: drawn with the chrome glass; it is not UINavigationBar. The scroll edge is the platform’s only where the engine has its scroll-edge view; drawn, a page-colour band fades in (no blur).\n- The search field keeps its capsule and the buttons that take its place materialize in the bar (timed); it rises with the large title by moving.\n- Android: Material 3’s top app bar, drawn: the container colour changes on scroll and the large variant collapses; no medium variant.\n- Large text sizes: the large title and search rows grow to their content and the large title wraps to two lines; a title menu’s large trigger stays one line (it truncates); the bar row keeps its height, and on iOS its title keeps its size (UINavigationBar’s; it and the controls show the large content viewer).\n- iOS narrow bars: the title stays centred while it fits with the gap on both sides, else moves off centre only as far as needed (the items never move) and truncates only with no room left (UINavigationBar’s); items alone wider than the bar overflow it. A title menu’s trigger is counted as its words plus a fixed chevron allowance (its padding, gap and the small chevron at the default size), not measured: an error there takes half of it from the gap beside the title.\n- iOS bar subtitle: it keeps its size too but has no large content viewer of its own (the title’s viewer shows the title only).\n- Default size: a large title with a subtitle grows its row to fit (it overflows a fixed 52 dp row); Android’s search row holds Material’s 56 dp search bar: 72 dp (8 dp above and below).",
  },
  props: [
    {
      name: "title",
      type: "string",
      description: "The screen's title (its heading). Inside a stack it is also the next screen's Back.",
      required: true,
    },
    {
      name: "variant",
      type: "'standard' | 'floating'",
      description: "`standard` (default: the bar, with the large title under it when `titleDisplayMode` is `large`) or `floating` (the\nlarge title shrinks into a row of glass circles as the screen scrolls: nothing is drawn behind the controls).",
      default: "'standard'",
    },
    {
      name: "titleDisplayMode",
      type: "'large' | 'inline'",
      description: "`inline` (default: the bar's title only) or `large` (a large title under the bar, collapsing into the bar's title as\nthe screen scrolls).",
      default: "'inline'",
    },
    {
      name: "subtitle",
      type: "string",
      description: "A line under the title.",
    },
    {
      name: "titleMenu",
      type: "DropdownMenuOption[] | HeaderTitleMenu",
      description: "A menu on the title (places or modes); the title then opens it. DropdownMenu's option list (rows, groups, dividers,\nactions, checked rows), or the shorthand `{options, value, onChange, title}` for a single choice among places.",
    },
    {
      name: "titleContent",
      type: "React.ReactNode",
      description: "`standard`: custom content in the bar's title position instead of the words (a picture plus a name, as a\nconversation's title). It takes the title's place, centring and width cap (iOS: it moves off centre, then\ntruncates, only when the bar items need the room) and sits on the bar's scroll edge like the words. `title` stays the\nscreen's name (the large title's words, and what the content should say); `subtitle` and `titleMenu` are not drawn\nin the bar then. Rendered twice: once invisibly to measure it, so it must be pure.",
    },
    {
      name: "titleAccessibilityLabel",
      type: "string",
      description: "The title's spoken name when it opens a menu (\"Library, places\"; it should contain the title's words).",
    },
    {
      name: "startContent",
      type: "React.ReactNode",
      description: "The bar's leading content (a sidebar toggle, an avatar): IconButton, Button, ButtonGroup and DropdownMenu (its\n`renderTrigger` drawing an IconButton) draw the bar's look (a 44 pt circle on the glass); any other element is hosted in the bar as\ngiven. A Badge around one of those buttons (`<Badge isDot><IconButton … /></Badge>`, or a count) is the\nglyph's badge in the bar's look (the accent dot on the glyph's corner; the badge's `variant` and `placement` are not\nread there). Inside a stack, Back comes first on its own. `floating`: the top row's leading end (the app's mark).",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "The bar's trailing content, read as `startContent` (`floating`: the top row's buttons). A ButtonGroup draws one glass capsule.",
    },
    {
      name: "searchEndContent",
      type: "React.ReactNode",
      description: "Icon buttons beside the search field, at its trailing side (IconButton, or a DropdownMenu whose trigger is an\nIconButton; read as `endContent`). `standard`: the field narrows to make room for them (iOS: 44 pt glass circles\n8 pt apart; Android: 48 dp icon buttons); when the header collapses they join the bar after the search button and\nbefore `endContent`, in one glass capsule with `endContent`'s icon buttons on iOS. `floating`: the controls row\nbeside the field, rising into the collapsed row (as `controls` did).",
    },
    {
      name: "search",
      type: "React.ReactElement",
      description: "The search field under the title: a `<SearchInput …/>` element (its label, placeholder, value, onChange, onEnter,\nonCancel, cancelLabel, onFocus, onBlur). The header adds Cancel (Back on Android) while it is edited. As the screen\nscrolls the field keeps its whole capsule, rises with its row and fades; past the row's middle a search button\nmaterializes in the bar (with `searchEndContent`'s buttons), which scrolls back to the top and focuses the field.\n`floating`: the field is drawn in the controls row and edited there (its own Cancel, clear button and end content);\nwhile it is edited the header keeps its resting layout, while it shows Cancel the controls row's buttons leave, and\nthe collapsed Search circle brings the field back and focuses it.",
    },
    {
      name: "scrollEdge",
      type: "HeaderScrollEdge",
      description: "The scroll edge under the bar. Default `soft` (`none` for `floating`, whose controls float with nothing behind them).",
      default: "'soft'",
    },
    {
      name: "collapseWith",
      type: "ChromeScroll | Animated.Value",
      description: "The scroll the header collapses with: a chrome scroll source (`useChromeScroll()`, `createChromeScroll()`) or a\nscroll offset. Default: the screen's. Given, the header draws in place (it does not become a stack screen's bar).",
    },
    {
      name: "render",
      type: "'auto' | 'system' | 'drawn'",
      description: "React Native only. Inside a stack: `auto` (default) follows the stack (the platform's bar under `render=\"system\"`,\nthe drawn bar otherwise); `system` asks for the platform's bar; `drawn` draws this header over the screen with the\nplatform's bar hidden. Outside a stack the header is always drawn (the platform has no bar to give it).",
      default: "'auto'",
    },
    {
      name: "placement",
      type: "'screen' | 'inline'",
      description: "`screen` (default): laid over the top of its parent under the safe area (the content scrolls under it). `inline`: in the layout flow, never a stack screen's bar.",
      default: "'screen'",
    },
    {
      name: "onHeightChange",
      type: "(height: number) => void",
      description: "Called with the header's resting height from its parent's top (the safe area included), for the content's top inset.\nNot called under the platform's bar (`render=\"system\"` in a stack), which insets the screen's content itself.",
    },
    {
      name: "onCollapsedChange",
      type: "(collapsed: boolean) => void",
      description: "Called when the header crosses into or out of its collapsed state as the screen scrolls (only at the crossings, never\non mount): `standard` with a search row, once the scroll passes the middle of the search row (the buttons join the\nbar); `standard` large with no search row, once the large title is 80 % gone; `standard` inline with no search row,\nnever; `floating`, past half its collapse.",
    },
  ],
  examples: [
    {
      label: "Large title, search and bar buttons",
      code: `
import {AppHeader, DropdownMenu, IconButton, SearchInput} from '@astryxdesign/react-native';

<AppHeader
  title="Library"
  titleDisplayMode="large"
  endContent={<>
    <IconButton icon="checkDouble" label="Select" onClick={select} />
    <DropdownMenu items={sortOptions} renderTrigger={trigger => <IconButton icon="moreHorizontal" label="More" onClick={trigger.onClick} />} />
  </>}
  search={<SearchInput label="Search files" placeholder="Search files" value={query} onChange={setQuery} />}
/>
`,
    },
    {
      label: "Buttons beside the search field (they join the bar’s glass when it collapses)",
      code: `
import {AppHeader, IconButton, SearchInput} from '@astryxdesign/react-native';

<AppHeader
  title="Inbox"
  titleDisplayMode="large"
  endContent={<IconButton icon="compose" label="New" onClick={compose} />}
  search={<SearchInput label="Search" value={query} onChange={setQuery} />}
  searchEndContent={<>
    <IconButton icon="funnel" label="Filter" onClick={filter} />
    <IconButton icon="grid" label="View" onClick={view} />
  </>}
  onCollapsedChange={setCollapsed}
/>
`,
    },
    {
      label: "With no router: one scroll source for the list, the header and the tab bar",
      code: `
import {Animated} from 'react-native';
import {AppHeader, ChromeScrollProvider, TabBar, useChromeScroll} from '@astryxdesign/react-native';

const scroll = useChromeScroll();
<ChromeScrollProvider source={scroll}>
  <Animated.FlatList {...scroll.scrollProps} contentContainerStyle={{paddingTop: clear}} />
  <AppHeader title="Library" titleDisplayMode="large" endContent={buttons} collapseWith={scroll} onHeightChange={setClear} />
  <TabBar label="Tabs" value={tab} onChange={setTab} minimize="onScrollDown">{tabs}</TabBar>
</ChromeScrollProvider>
`,
    },
    {
      label: "In a stack screen: the header is the screen’s bar, with Back",
      code: `
import {AppHeader, IconButton} from '@astryxdesign/react-native';
import {ScreenScroll} from '@astryxdesign/react-native/navigation';

// Inside a stack screen the AppHeader is that screen's bar: the platform's under render="system", the drawn one
// otherwise. Back comes first, named by the previous screen's AppHeader title.
function Detail() {
  return (
    <>
      <AppHeader title="Q3 Planning" endContent={<IconButton icon="share" label="Share" onClick={share} />} />
      <ScreenScroll>…</ScreenScroll>
    </>
  );
}
`,
    },
    {
      label: "Inline, with Back and a hard edge",
      code: `
import {AppHeader, IconButton} from '@astryxdesign/react-native';

<AppHeader titleDisplayMode="inline" title="Q3 Planning" startContent={<IconButton icon="chevronLeft" label="Back" onClick={goBack} />} endContent={buttons} scrollEdge="hard" />
`,
    },
    {
      label: "Floating (the reference app’s header)",
      code: `
import {AppHeader, IconButton, SearchInput} from '@astryxdesign/react-native';

<AppHeader variant="floating" title="Library" titleMenu={places} endContent={buttons} searchEndContent={<IconButton icon="funnel" label="Filter" onClick={filter} />} search={<SearchInput label="Search files" placeholder="Search files" value={query} onChange={setQuery} />} />
`,
    },
  ],
};
