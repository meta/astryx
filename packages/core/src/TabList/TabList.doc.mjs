// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'TabList',
  displayName: 'Tab List',
  group: 'Tabs',
  category: 'Navigation',
  keywords: [
    'tabs',
    'tabbar',
    'tabstrip',
    'navigation',
    'tabpanel',
    'tabgroup',
    'segmented',
    'navtabs',
    'tab',
  ],
  playground: {
    defaults: {
      value: 'tab-1',
      children: [
        {__element: 'Tab', props: {value: 'tab-1', label: 'Overview'}},
        {__element: 'Tab', props: {value: 'tab-2', label: 'Activity'}},
      ],
    },
  },
  theming: {
    targets: [
      {className: 'astryx-tab-list', visualProps: ['size']},
      {className: 'astryx-tab-strip'},
      {className: 'astryx-tab-scroll-button'},
      {className: 'astryx-tab', states: ['selected']},
      {className: 'astryx-tab-indicator', states: ['selected']},
      {className: 'astryx-tab-menu'},
      {className: 'astryx-tab-menu-dropdown'},
      {className: 'astryx-tab-menu-item'},
    ],
    vars: [
      {
        name: '--_tab-indicator-bottom',
        description:
          'Vertical offset of the selected-tab indicator from the tab bottom edge. A host that draws its own bottom divider (Toolbar) sets this so the indicator sits on the divider instead of above it.',
        default: '-1px',
        private: true,
      },
      {
        name: '--_tab-inset-inline-start',
        description:
          "The start inline inset of a Tab or TabMenu trigger. Its start padding, the start inset of its selected indicator and its start edge correction under an `edge` value that moves the labels read it. A theme sets it with `paddingInline` (its first value), `paddingInlineStart`, or a `padding` shorthand whose left and right match, on `tab` or `tab-menu`. On the base `tab` target, in a color-mode block too, that padding also sets how far TabList's `edge` moves the tabs. A `paddingLeft`, a `paddingRight` or a shorthand whose left and right differ does not set it.",
        default: 'var(--spacing-3)',
        private: true,
      },
      {
        name: '--_tab-inset-inline-end',
        description:
          "The end inline inset of a Tab or TabMenu trigger. Its end padding, the end inset of its selected indicator and its end edge correction under an `edge` value that moves the labels read it. A theme sets it with `paddingInline` (its last value), `paddingInlineEnd`, or a `padding` shorthand whose left and right match, on `tab` or `tab-menu`. On the base `tab` target, in a color-mode block too, that padding also sets how far TabList's `edge` moves the tabs. A `paddingLeft`, a `paddingRight` or a shorthand whose left and right differ does not set it.",
        default: 'var(--spacing-3)',
        private: true,
      },
    ],
    derived: [
      {
        property: 'paddingInline',
        vars: ['--_tab-inset-inline-start', '--_tab-inset-inline-end'],
      },
      {
        property: 'paddingInline',
        vars: ['--_tab-inset-inline-start', '--_tab-inset-inline-end'],
      },
    ],
  },
  description:
    'Tab strip that provides TabListContext (value, onChange, size) to Tab and TabMenu children; a nav landmark, or the WAI-ARIA tabs pattern where role="tablist" asks for it.',
  props: [
    {
      name: 'value',
      type: 'string',
      description: 'The currently selected tab value.',
      required: true,
    },
    {
      name: 'onChange',
      type: '(value: string) => void',
      description: 'Callback fired when a tab is selected.',
      required: true,
    },
    {
      name: 'size',
      type: "'sm' | 'md' | 'lg'",
      description: 'Size variant applied to all child tabs. Unset, it takes the size of the nearest size-providing parent (such as a Toolbar), else md.',
      default: "inherited size, else 'md'",
    },
    {
      name: 'layout',
      type: "'hug' | 'fill'",
      description:
        "Layout mode for tab sizing. 'hug': each tab hugs its content width. 'fill': tabs stretch equally to fill the container width.",
      default: "'hug'",
    },
    {
      name: 'hasDivider',
      type: 'boolean',
      description:
        'Whether to show a bottom border divider under the tab list.',
      default: 'false',
    },
    {
      name: 'edge',
      type: "'padded' | 'outset' | 'outsetStart' | 'outsetEnd' | 'bleed'",
      description:
        "Where the first and last tab sit relative to the content line of the container around the TabList: the line that a heading above the strip and the content below it start on. 'padded' keeps each tab's own padding, so the first label starts that padding in from the line. 'outset' moves the first label to the line, and the last one too when the tabs reach the end of the row; the edge tabs keep their padding, so their hover, press, and focus paint reaches past it into the container's padding, while the TabList box and its hasDivider divider stay on the line. 'outsetStart' and 'outsetEnd' do the same at one edge only. 'bleed' moves the labels the same way and also stretches the TabList box and its divider to the container's padding edges. The outset values and 'bleed' read the padding of the nearest container that publishes it: a Card, Section, Dialog, BottomSheet, or Drawer, a Layout region, or a padded ScrollableArea. Outside such a container they place the tabs as 'padded' does, and when the container's padding is smaller than a tab's own, the label moves only as far as that padding. The outset values also place the tabs as 'padded' does in a layout=\"fill\" strip, a toolbar or a banner, which aligns its own edge items. 'outset' is for a tab bar that spans its container: when other content shares the row, use 'outsetStart' if the content comes after the tabs and 'outsetEnd' if it comes before them, so the tabs do not reach over it. A theme's paddingInline, paddingInlineStart, paddingInlineEnd or padding shorthand whose left and right match on the base tab target sets how far the edge tabs move, also when it is set only in a dark or light block (a physical side, or a shorthand whose left and right differ, does not); a selected-state, size or TabMenu padding wider than it moves its tab only as far as the base padding, so that label stays the difference inside the line. Inline edges only: block-edge docking stays with the surrounding layout.",
      default: "'padded'",
    },
    {
      name: 'isFullBleed',
      type: 'boolean',
      description:
        'Deprecated (DEP-0019): use edge="bleed", which this sets. It still works, and edge wins when both are set. `astryx upgrade` rewrites existing usage.',
    },
    {
      name: 'role',
      type: 'AriaRole',
      description:
        'ARIA role for the strip. \'tablist\' asks for the WAI-ARIA tabs pattern: role="tablist" / role="tab" and aria-selected, with each tab pointing at the panel it controls via its panelId; only tabs may live in a tablist strip, and an href on a tab is ignored there. There, every aria-* attribute goes to the tablist element, except aria-hidden, which stays on the root, and aria-orientation, which TabList drops because the tablist is horizontal. Left unset, the strip is a nav landmark marking the current tab with aria-current. Any other value is passed through to the element unchanged.',
    },
    {
      name: 'overflow',
      type: "'auto' | 'scroll' | 'visible'",
      description:
        "What happens when the tabs are wider than the strip. 'auto' lets the component choose, which today always scrolls. 'scroll' scrolls the tabs horizontally, with edge fades and arrow affordances for pointers that can hover. 'visible' turns overflow handling off and lets the tabs spill out of the strip. The selected tab is always scrolled back into view.",
      default: "'auto'",
    },
    {
      name: 'children',
      type: 'ReactNode',
      description: 'Tab and TabMenu items to render inside the strip. TabMenu is for the navigation pattern: under role="tablist" put only Tab children in the strip, and render menus and other controls outside it.',
      slotElements: [
        {
          __element: 'Tab',
          props: {
            label: 'Tab',
            value: 'tab',
          },
        },
      ],
      required: true,
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description:
        'StyleX styles for layout customization (margins, positioning, sizing). Must be a stylex.create() value: not an inline style object like style={{}}.',
    },
  ],
  components: [{name: 'Tab'}, {name: 'TabMenu'}],
  usage: {
    accessibility: [
      {
        name: 'Tab label',
        category: 'Color contrast',
        criterion: '1.4.3 Contrast (Minimum)',
        requirement: '4.5:1',
        states: ['Rest', 'Hover', 'Pointer down', 'Selected'],
        description:
          'Each label must have at least 4.5:1 contrast with the tab surface behind it. For Hover and Pointer down, measure the final background after the overlay layer is applied.',
      },
    ],
    description:
      'TabList provides tab-style navigation for organizing content into categorized sections. Use it to let users switch between related views without leaving the page. A strip narrower than its tabs scrolls horizontally and keeps the selected tab in view.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Keep tab labels short and descriptive so users can quickly scan available sections.',
      },
      {
        guidance: true,
        description:
          'Leave overflow handling on: a strip narrower than its tabs scrolls, and the selected tab is kept in view. Use TabMenu when you want a curated group of extra options rather than a scrolling strip.',
      },
      {
        guidance: true,
        description:
          'When using hasDivider with action buttons alongside tabs, match the Button size to the TabList size (both md, both sm); the divided tab strip reserves space so tabs and same-size buttons align to a shared baseline above the rail.',
      },
      {
        guidance: true,
        description:
          'Reach for role="tablist" when the strip switches panels in place, and give each tab a panelId pointing at the panel it opens: that link is how a screen reader gets from a tab to its content. Leave it off for navigation between views.',
      },
      {
        guidance: true,
        description:
          'Set edge="outset" when a tab bar sits under a heading or above content in a padded Card, Section, or page region, so its first label lines up with them when the container\'s padding is at least the tab\'s own inset, instead of reaching for negative-margin CSS. Set edge="bleed" when its divider should also reach the container\'s edges. When other content shares the row, set edge="outsetStart" if it comes after the tabs, or edge="outsetEnd" if it comes before them.',
      },
      {
        guidance: false,
        description:
          'Use tabs for sequential steps or workflows; use a stepper or wizard pattern instead.',
      },
      {
        guidance: false,
        description:
          'Place more than 6–8 visible tabs before the overflow menu; prioritize the most important categories.',
      },
      {
        guidance: false,
        description:
          'Confuse TabList with SegmentedControl or ToggleButton. TabList is for navigation between views. SegmentedControl and ToggleButton are input controls: SegmentedControl always has exactly one selected option, while ToggleButton can be toggled on or off.',
      },
    ],
    anatomy: [
      {
        name: 'Root',
        required: true,
        description: 'A nav landmark, or a div when role="tablist" is set.',
      },
      {
        name: 'Tab strip',
        required: true,
        description: 'One scrolling row that holds the Tab and TabMenu children.',
      },
      {
        name: 'Tab',
        required: true,
        description: 'One destination or view in the strip.',
      },
      {
        name: 'Selected indicator',
        required: false,
        description: 'The line under the selected tab.',
      },
      {
        name: 'Scroll buttons',
        required: false,
        description: 'Start and end arrows shown when the strip overflows, for hover-capable pointers only.',
      },
      {
        name: 'TabMenu',
        required: false,
        description: 'A tab that opens a menu of more destinations, in the navigation pattern only.',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsZh = {
  usage: {
    description:
      'TabList provides tab-style navigation for organizing content into categorized sections. Use it to let users switch between related views without leaving the page. A strip narrower than its tabs scrolls horizontally and keeps the selected tab in view.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Keep tab labels short and descriptive so users can quickly scan available sections.',
      },
      {
        guidance: true,
        description:
          'Leave overflow handling on: a strip narrower than its tabs scrolls, and the selected tab is kept in view. Use TabMenu when you want a curated group of extra options rather than a scrolling strip.',
      },
      {
        guidance: true,
        description:
          'When using hasDivider with action buttons alongside tabs, match the Button size to the TabList size (both md, both sm); the divided tab strip reserves space so tabs and same-size buttons align to a shared baseline above the rail.',
      },
      {
        guidance: true,
        description:
          'Reach for role="tablist" when the strip switches panels in place, and give each tab a panelId pointing at the panel it opens: that link is how a screen reader gets from a tab to its content. Leave it off for navigation between views.',
      },
      {
        guidance: true,
        description:
          'Set edge="outset" when a tab bar sits under a heading or above content in a padded Card, Section, or page region, so its first label lines up with them when the container\'s padding is at least the tab\'s own inset, instead of reaching for negative-margin CSS. Set edge="bleed" when its divider should also reach the container\'s edges. When other content shares the row, set edge="outsetStart" if it comes after the tabs, or edge="outsetEnd" if it comes before them.',
      },
      {
        guidance: false,
        description:
          'Use tabs for sequential steps or workflows; use a stepper or wizard pattern instead.',
      },
      {
        guidance: false,
        description:
          'Place more than 6–8 visible tabs before the overflow menu; prioritize the most important categories.',
      },
      {
        guidance: false,
        description:
          'Confuse TabList with SegmentedControl or ToggleButton. TabList is for navigation between views. SegmentedControl and ToggleButton are input controls: SegmentedControl always has exactly one selected option, while ToggleButton can be toggled on or off.',
      },
    ],
    anatomy: [
      {
        name: 'Root',
        required: true,
        description: '导航地标（nav）；设置 role="tablist" 时为 div。',
      },
      {
        name: 'Tab strip',
        required: true,
        description: '可滚动的一行，容纳 Tab 和 TabMenu 子项。',
      },
      {
        name: 'Tab',
        required: true,
        description: '标签条中的一个目标或视图。',
      },
      {
        name: 'Selected indicator',
        required: false,
        description: '选中标签下方的线条。',
      },
      {
        name: 'Scroll buttons',
        required: false,
        description: '标签条溢出时显示的起始和末尾箭头，仅适用于支持悬停的指针。',
      },
      {
        name: 'TabMenu',
        required: false,
        description: '打开更多目标菜单的标签，仅用于导航模式。',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'Tab strip w/ overflow scrolling; nav landmark by default, WAI-ARIA tabs pattern under role="tablist".',
  usage: {
    description:
      'TabList provides tab-style navigation for organizing content into categorized sections. Use it to let users switch between related views without leaving the page. A strip narrower than its tabs scrolls horizontally and keeps the selected tab in view.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Keep tab labels short and descriptive so users can quickly scan available sections.',
      },
      {
        guidance: true,
        description:
          'Leave overflow handling on: a strip narrower than its tabs scrolls, and the selected tab is kept in view. Use TabMenu when you want a curated group of extra options rather than a scrolling strip.',
      },
      {
        guidance: true,
        description:
          'When using hasDivider with action buttons alongside tabs, match the Button size to the TabList size (both md, both sm); the divided tab strip reserves space so tabs and same-size buttons align to a shared baseline above the rail.',
      },
      {
        guidance: true,
        description:
          'Reach for role="tablist" when the strip switches panels in place, and give each tab a panelId pointing at the panel it opens: that link is how a screen reader gets from a tab to its content. Leave it off for navigation between views.',
      },
      {
        guidance: true,
        description:
          'Set edge="outset" when a tab bar sits under a heading or above content in a padded Card, Section, or page region, so its first label lines up with them when the container\'s padding is at least the tab\'s own inset, instead of reaching for negative-margin CSS. Set edge="bleed" when its divider should also reach the container\'s edges. When other content shares the row, set edge="outsetStart" if it comes after the tabs, or edge="outsetEnd" if it comes before them.',
      },
      {
        guidance: false,
        description:
          'Use tabs for sequential steps or workflows; use a stepper or wizard pattern instead.',
      },
      {
        guidance: false,
        description:
          'Place more than 6–8 visible tabs before the overflow menu; prioritize the most important categories.',
      },
      {
        guidance: false,
        description:
          'Confuse TabList with SegmentedControl or ToggleButton. TabList is for navigation between views. SegmentedControl and ToggleButton are input controls: SegmentedControl always has exactly one selected option, while ToggleButton can be toggled on or off.',
      },
    ],
    anatomy: [
      {name: 'Root', required: true, description: 'nav landmark; div under role="tablist".'},
      {name: 'Tab strip', required: true, description: 'one scrolling row holding Tab + TabMenu children.'},
      {name: 'Tab', required: true, description: 'one destination / view.'},
      {name: 'Selected indicator', required: false, description: 'line under the selected tab.'},
      {name: 'Scroll buttons', required: false, description: 'start/end arrows on overflow; hover pointers only.'},
      {name: 'TabMenu', required: false, description: 'tab opening a menu of more destinations; nav pattern only.'},
    ],
  },
};
