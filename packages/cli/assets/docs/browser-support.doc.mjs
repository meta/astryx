// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */

export const docs = {
  name: 'browser-support',
  title: 'Browser support',
  category: 'guide',
  description:
    'What browsers Astryx targets, which modern platform features it depends on, and how to support older browsers for your own audience.',

  sections: [
    {
      title: 'Overview',
      content: [
        {
          type: 'prose',
          text: 'Astryx is built on modern web platform features: the [`Popover`](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API) API, CSS anchor positioning, CSS `light-dark()`, and CSS `@scope`. These let components stay small, accessible, and dependency-free, but they also set a floor on which browsers render everything correctly.',
        },
        {
          type: 'prose',
          text: 'A design system does not own its traffic; the products built on it do. Their audiences range from evergreen-Chrome-only internal tools to public sites with meaningful older-Safari share. So Astryx does not declare a single hard browser floor the way an app would. Instead it defines tiers that describe what works at each level, and hands the final decision to you. Pick the tier that matches your audience.',
        },
      ],
    },
    {
      title: 'Support Tiers',
      content: [
        {
          type: 'prose',
          text: 'Astryx officially supports Tier 1 and Tier 2. Tier 3 is best-effort: components will not crash, but positioning and theming may degrade.',
        },
        {
          type: 'table',
          headers: [
            'Tier',
            'Baseline',
            'Representative versions',
            'What your users experience',
          ],
          rows: [
            [
              'Tier 1: Full fidelity',
              'Current Baseline (2026)',
              'Chrome 125+, Edge 125+, Safari 26+, Firefox 147+',
              "Everything works, including CSS anchor positioning. This is the reference target. Two Safari `@scope` gaps remain: in Safari 26.0–26.3 a theme's rules do not apply to `<input>` or `<textarea>` elements, and in Safari 26.4 and later 26 releases they do not apply to elements slotted into a shadow tree.",
            ],
            [
              'Tier 2: Functional',
              'Baseline − 2 years (2024)',
              'Chrome 123+, Edge 123+, Safari 17.5+, Firefox 125+',
              "Components open, dismiss, and work. Anchor positioning is missing, so layered surfaces (tooltips, menus, popovers) may not be positioned next to their trigger. Firefox 125–145 is a reduced fallback: it lacks `@scope`, so components keep Core's default tokens, with their text contrast, and lose the product's theme, its component overrides and its adaptations.",
            ],
            [
              'Tier 3: Below Tier 2',
              'Older than Baseline − 2',
              'Anything older',
              'Best-effort. The only guarantee is "does not crash." Without `light-dark()`, Core\'s token colors and every light and dark color pair do not apply, so backgrounds and borders lose those colors; a theme color written as one value still applies where `@scope` works. Without `@scope`, the theme\'s rules do not apply.',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'Versions are the first release with each feature in MDN browser-compat-data, read on 2026-12-09.',
        },
      ],
    },
    {
      title: 'Which Features Set the Floor',
      content: [
        {
          type: 'prose',
          text: 'Only four modern features carry a browser requirement. The layout and structure features Astryx uses (`:has()`, `color-mix()`, container queries, the `<dialog>` element) have been widely available since 2023 or earlier and need no special handling.',
        },
        {
          type: 'table',
          headers: ['Feature', 'Role in Astryx', 'Widely available'],
          rows: [
            [
              'CSS Anchor Positioning',
              'Positions layered surfaces relative to their trigger (tooltips, menus, popovers, dropdowns).',
              'Baseline 2026: the tightest requirement.',
            ],
            [
              '`Popover` API',
              'Opens, stacks, and light-dismisses layered surfaces via the top layer.',
              'Baseline 2025.',
            ],
            [
              'CSS light-dark()',
              'Compiles every theme color tuple into a single value that responds to color scheme. Underpins the whole theming system.',
              'Widely available since mid-2024.',
            ],
            [
              'CSS `@scope`',
              "Scopes a theme stylesheet's rules (its tokens, prose styles, component overrides and adaptations) to the `Theme` component that renders it. Without it, none of those rules applies.",
              "Chrome 118, Safari 17.4, Firefox 146: later than the Tier 2 floor in Firefox only. Safari 17.4–18.6 support it fully. Safari 26.0–26.3 apply no `@scope` rule to `<input>` or `<textarea>` (fixed in 26.4), and Safari 26.4 and later 26 releases none to elements slotted into a shadow tree from outside it (fixed in 27), so a theme's rules on those elements are lost there.",
            ],
          ],
        },
        {
          type: 'prose',
          text: 'The gap that matters is between Tier 1 and Tier 2: the `Popover` API and `light-dark()` reached wide availability well before anchor positioning, and `@scope` did everywhere but Firefox. So in Tier 2 browsers, layered surfaces open and dismiss correctly; they just are not positioned. Anchor positioning is the feature most consumers need to reason about; in Firefox 125–145, `@scope` is a second.',
        },
      ],
    },
    {
      title: 'Which Components Are Affected',
      content: [
        {
          type: 'prose',
          text: 'Any component that opens a menu, popover, tooltip, or dropdown carries the browser requirement: it renders that surface in an overlay positioned against its trigger. That includes:',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            '`Tooltip`, `HoverCard`, and `Popover`, and any prop that shows one (such as the `Button` `tooltip`)',
            '`DropdownMenu`, `MoreMenu`, and `ContextMenu`',
            '`Selector`, `MultiSelector`, `ComplexSelector`, `Typeahead`, and `PowerSearch` (dropdown surfaces)',
            '`DateInput`, `DateRangeInput`, and `DateTimeInput` (calendar popovers)',
            '`Tokenizer` (suggestion menu)',
            'The overflow and flyout menus in `Breadcrumbs`, `TabList`, `TopNav`, and `SideNav`',
            '`Carousel` (anchored controls)',
            '`Outline` (the active-item indicator is anchored to the active item)',
            'The keyboard hints of `Toolbar`, `TabList`, `SegmentedControl`, and a reorderable `List`',
          ],
        },
        {
          type: 'prose',
          text: 'If your product opens no menus, popovers, tooltips, or dropdowns and uses none of the components above, it has no anchor-positioning requirement; it needs only `light-dark()` and `@scope` for correct theme colors (Tier 2 and up, and Firefox 146 or later). Page layout, typography, forms, buttons, cards, and tables work down to Tier 2 with no special handling.',
        },
      ],
    },
    {
      title: 'What Astryx Guarantees',
      content: [
        {
          type: 'list',
          style: 'do',
          items: [
            'Components never throw on missing platform APIs. Where a browser lacks the `Popover` API, layers fall back to plain visibility instead of crashing.',
            'Tier 1 and Tier 2 are officially supported and tested.',
            "Non-layered components render correctly down to Tier 2. In Firefox 125–145 they render with Core's default tokens in place of the theme. In Safari 26.0–26.3, theme rules do not apply to `<input>` or `<textarea>` elements, and in Safari 26.4 and later 26 releases they do not apply to elements slotted into a shadow tree.",
          ],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            'Astryx does not guarantee correct layer positioning below Tier 1 (anchor positioning). Closing that gap for a Tier 2 audience is a consumer choice; see below.',
            'Astryx does not guarantee top-layer stacking without the `Popover` API. A layer then opens in place, and content with a higher `z-index` can cover it. A layer anchored to a trigger stays in the page flow, so an ancestor that clips overflow can clip it. A transformed ancestor can move and clip a fixed-position layer.',
            'Astryx does not ship a `light-dark()` or `@scope` fallback, so theme colors are not guaranteed below Tier 2, or in Firefox before 146.',
          ],
        },
      ],
    },
    {
      title: 'The On-Screen Keyboard',
      content: [
        {
          type: 'prose',
          text: "On a phone, the components that respond to the on-screen keyboard, a fully expanded `height='tall'` `BottomSheet` and `ChatLayout`'s composer, measure it the same way: the layout viewport's height minus the visual viewport's height times its scale. Where the visual viewport shrinks for the keyboard, as in Safari on iOS in the browser and as a home-screen app, in Firefox for Android and in Chrome on Android, they keep the focused field and the surface around it above the keyboard and leave the page where it was. If Firefox for Android pans to the field, they put the page back within a couple of frames.",
        },
        {
          type: 'prose',
          text: 'In Chrome on Android, `ChatLayout`\u2019s composer rides the keyboard as Gboard slides it up and down. A Tall `BottomSheet`\u2019s focused field rides the keyboard as Gboard slides it up, and as Gboard slides it down after the field loses focus. The scroll room stays until the keyboard is down. A hide Chrome reports late, such as Back, which keeps the focus, rides down from Chrome\u2019s report. When the keyboard is reported, the sheet places the field just above it in that same frame, so Chrome has no covered field to pan to; if Chrome pans anyway, the sheet puts the page back when that pan ends. Chrome follows your viewport setting, which Astryx documents and never sets: your app owns its viewport `<meta>` element. By default (`interactive-widget=resizes-visual`) Chrome lays the keyboard over the page and pans to a focused field elsewhere on the page. With `interactive-widget=resizes-content` it shrinks the layout viewport instead, so content anchored to the bottom sits above the keyboard, and those components measure no keyboard and change nothing: the browser has already made the room.',
        },
        {
          type: 'code',
          lang: 'html',
          label: 'Chrome on Android resizes the page for the keyboard',
          code: `<meta
  name="viewport"
  content="width=device-width, initial-scale=1, interactive-widget=resizes-content" />`,
        },
      ],
    },
    {
      title: 'Supporting Older Browsers',
      content: [
        {
          type: 'prose',
          text: 'If your audience includes Tier 2 browsers and you need correct layer positioning, you have three options, cheapest first. All of them are decisions you make for your audience; Astryx does not impose one.',
        },
        {
          type: 'list',
          style: 'ordered',
          items: [
            'Polyfill anchor positioning. Load a CSS anchor positioning polyfill conditionally behind an `@supports` check so it costs nothing on Tier 1. This is the lowest-effort way to get correct positioning; polyfills may not cover every position-fallback feature.',
            'Provide a JS positioning fallback. Detect missing support with `CSS.supports("anchor-name", "--x")` and position layers with a measurement-based library (e.g. a floating-element positioner) when it returns false. More code, full control.',
            'Accept degraded positioning. Document for your users that on Tier 2 browsers, layered surfaces open correctly but may not sit next to their trigger. Cheapest, and often fine for internal tools on evergreen browsers.',
          ],
        },
        {
          type: 'prose',
          text: 'Feature-detect at runtime rather than sniffing user agents:',
        },
        {
          type: 'code',
          lang: 'js',
          label: 'Feature detection',
          code: `// Popover API (Tier 2 and up)
const hasPopover = typeof HTMLElement !== 'undefined'
  && typeof HTMLElement.prototype.showPopover === 'function';

// CSS anchor positioning (Tier 1)
const hasAnchorPositioning = CSS.supports('anchor-name', '--x');

// CSS light-dark() (Tier 2 and up)
const hasLightDark = CSS.supports('color', 'light-dark(#000, #fff)');

// CSS @scope (Tier 2 and up; Firefox 146 and up)
const hasScope = typeof CSSScopeRule !== 'undefined';`,
        },
      ],
    },
    {
      title: 'How These Tiers Move Over Time',
      content: [
        {
          type: 'prose',
          text: 'The tiers are rolling, not frozen to specific versions. They track the Web Baseline year:',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Tier 1 tracks the current Baseline year.',
            'Tier 2 tracks Baseline minus two years.',
            'Tier 3 is everything older, and remains best-effort.',
          ],
        },
        {
          type: 'prose',
          text: 'This is not an arbitrary window: Baseline − 2 is close to where anchor positioning stops being available while the `Popover` API and `light-dark()` still are, so the tier boundary tracks a real capability edge, not a guessed date. The version floors above are reviewed and advanced roughly once a year as new Baseline years land. Always feature-detect rather than hardcoding version numbers, so your app adapts automatically as the platform moves.',
        },
      ],
    },
  ],
};
