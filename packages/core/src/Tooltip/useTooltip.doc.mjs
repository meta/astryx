// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useTooltip',
  displayName: 'useTooltip',
  group: 'Tooltip',
  keywords: ['tooltip', 'hint', 'label', 'hover', 'info', 'title', 'floating'],
  params: [
    {
      name: 'placement',
      type: "'above' | 'below' | 'start' | 'end'",
      description:
        "Position relative to the trigger. Logical: start/end resolve against the popover\'s own inherited direction (RTL mirrors in pure CSS).",
      default: "'above'",
    },
    {
      name: 'alignment',
      type: "'start' | 'center' | 'end'",
      description:
        "Alignment along the placement axis. Logical: start/end resolve against the popover\'s own inherited direction (RTL mirrors in pure CSS).",
      default: "'center'",
    },
    {
      name: 'delay',
      type: 'number',
      description:
        'Delay before showing on hover, in milliseconds. It starts when a mouse or pen first moves over the trigger, so a trigger that appears under a still pointer does not open. While a tooltip that a hover opened is still open, and keyboard focus has not reached its trigger since, moving the pointer to this trigger in the same document skips the delay.',
      default: '200',
    },
    {
      name: 'hideDelay',
      type: 'number',
      description:
        'Delay before hiding after mouse or focus leaves, in milliseconds. At 0 the tooltip still waits 100 ms so the pointer can move onto the tooltip; a larger value replaces that wait.',
      default: '0',
    },
    {
      name: 'focusTrigger',
      type: "'auto' | 'always' | 'none'",
      description:
        'When focus should open the tooltip. auto opens when the trigger itself takes focus, or focus lands inside a trigger that is focusable at that moment, so a roving-tabindex member opens when the arrow keys reach it. always opens on focus on the trigger or inside it; none opens on no focus (the deprecated never, DEP-0020, does the same; astryx upgrade rewrites it).',
      default: "'auto'",
    },
    {
      name: 'touchTrigger',
      type: "'auto' | 'always' | 'none'",
      description:
        'What a tap does where there is no hover. auto opens on tap unless the trigger performs an action of its own (an aria-disabled control performs none); always opens on every tap (a button whose only job is revealing the tooltip; the deprecated tap, DEP-0020, does the same; astryx upgrade rewrites it); none never opens on touch.',
      default: "'auto'",
    },
    {
      name: 'clickTrigger',
      type: "'none' | 'toggle'",
      description:
        'What a click on the trigger does. none: a press closes a showing preview and nothing pins it; toggle makes the trigger your own button: a click pins the tooltip open, and the next click closes it. Spread triggerProps on that button, which keeps its own accessible name. Hover and focus previews keep their behavior.',
      default: "'none'",
    },
    {
      name: 'isEnabled',
      type: 'boolean',
      description: 'Whether hover and focus triggers are enabled.',
      default: 'true',
    },
    {
      name: 'isOpen',
      type: 'boolean',
      description:
        'Controlled open state. true force-shows; false force-hides, and focus that would show it calls onShow; undefined lets hover/focus manage visibility.',
    },
    {
      name: 'isDefaultOpen',
      type: 'boolean',
      description: 'Whether the tooltip should be shown on mount.',
      default: 'false',
    },
    {
      name: 'maxWidth',
      type: 'SizeValue',
      description:
        'Maximum width of the tooltip, padding included, before its content wraps. A number is pixels; a string is a plain positive length, an unsigned number with no exponent, then a unit, such as `24rem`. Any other value keeps the default 300 px cap: a number that is not positive and finite, or a string such as a percentage, a keyword, a function (`calc()`, `var()`), a zero or negative length, a number without a unit, or a unit the browser rejects.',
      default: '300',
    },
    {
      name: 'onShow',
      type: '() => void',
      description:
        'Callback fired when the tooltip becomes visible. Under isOpen={false}, it reports focus that would show the tooltip.',
    },
    {
      name: 'onHide',
      type: '() => void',
      description: 'Callback fired when the tooltip is hidden.',
    },
  ],
  returns: [
    {
      name: 'ref',
      type: 'RefCallback<HTMLElement>',
      description:
        'Combined ref that sets both position and interaction on the same trigger element.',
    },
    {
      name: 'positionRef',
      type: 'RefCallback<HTMLElement>',
      description: 'Ref for the positioning anchor element.',
    },
    {
      name: 'interactionRef',
      type: 'RefCallback<HTMLElement>',
      description: 'Ref for the hover/focus interaction element.',
    },
    {
      name: 'anchorId',
      type: 'string',
      description: 'CSS anchor name for advanced positioning cases.',
    },
    {
      name: 'describedBy',
      type: 'string',
      description:
        "ID to compose into aria-describedby on the trigger. It names the tooltip's text description: a hidden copy (the hidden attribute) after the trigger until the tooltip first shows, then the tooltip's content. It is not the tooltip element's id.",
    },
    {
      name: 'renderTooltip',
      type: "(children: ReactNode, props?: Omit<ContextRenderProps, 'positioning'>) => ReactNode",
      description:
        'Render function for the anchor-positioned tooltip content. The positioning opt-out is excluded: the tooltip always derives its position from placement/alignment.',
    },
    {
      name: 'show',
      type: '() => void',
      description:
        'Opens the tooltip now and keeps it open until hide(), Escape, a press or touch scroll outside, or focus leaving its trigger. When show() runs during a press on the trigger, the hold also ends if that press ends off the trigger. Its text is announced once, and onShow fires. Under a controlled isOpen it only calls onShow. Does nothing while isEnabled is false.',
    },
    {
      name: 'hide',
      type: '() => void',
      description:
        'Closes the tooltip now, and onHide fires. Under a controlled isOpen it only calls onHide.',
    },
    {
      name: 'triggerProps',
      type: "{ref, 'aria-describedby', 'aria-expanded'?, onClick?, role?, tabIndex?, onKeyDown?, onKeyUp?}",
      description:
        "Props to spread on the trigger: ref and aria-describedby, present in server markup. With clickTrigger: 'toggle' while the tooltip is enabled, also aria-expanded (true while the tooltip is pinned) and the onClick that pins or closes it. On an element that is not a native button it also gives the button role, one Tab stop, and Enter and Space as a click. Compose your own onClick, onKeyDown or aria-describedby with these yourself.",
    },
  ],
  usage: {
    description:
      'Headless hook for hover/focus-triggered tooltips. Builds on useLayer with hover intent, keyboard focus handling, and accessible aria-describedby linking. Use for custom trigger elements that need tooltip behavior without the wrapper component.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use for brief text labels that describe icon buttons, truncated text, abbreviations, or compact controls.',
      },
      {
        guidance: true,
        description:
          'Prefer the Tooltip component for standard wrapping; use the hook when the trigger is not a simple child.',
      },
      {
        guidance: true,
        description:
          "For a toggle-style trigger, pass clickTrigger: 'toggle' and spread triggerProps on your own button; it keeps its own accessible name, and the hook sets the ARIA state. For an info icon, use InfoTip instead.",
      },
      {
        guidance: false,
        description:
          'Put interactive content inside tooltips: use Popover or HoverCard instead.',
      },
    ],
  },
  relatedComponents: ['Tooltip', 'HoverCard', 'Popover'],
  relatedHooks: ['useLayer', 'useHoverCard', 'usePopover'],
  importPath: '@astryxdesign/core/Tooltip',
  category: 'interaction',
};

/** @type {import('@astryxdesign/cli/authoring').HookTranslationDoc} */
export const docsDense = {
  description:
    'Headless hover/focus tooltip hook. Builds on useLayer w/ hover intent, keyboard focus handling, aria-describedby. Use for custom triggers without wrapper component.',
  paramDescriptions: {
    placement:
      "position relative to trigger. logical: start/end follow the popover's inherited direction (RTL mirrors).",
    alignment:
      "alignment along placement axis. logical: start/end follow the popover's inherited direction (RTL mirrors).",
    delay:
      'show delay in ms, from the first pointer move over the trigger; skipped while a hover-opened tooltip in the same document is still open and keyboard focus has not reached it.',
    hideDelay:
      'hide delay after mouse/focus leave in ms. 0 still waits 100 ms so the pointer can reach the tooltip; larger replaces it.',
    focusTrigger:
      'when focus opens tooltip; auto = focus on the trigger, or inside a trigger focusable when focus arrives; always = the trigger or inside it; none = no focus (deprecated never the same, DEP-0020; astryx upgrade rewrites it).',
    touchTrigger:
      'tap behavior with no hover; auto = tap unless trigger acts, always = always (deprecated tap the same, DEP-0020; astryx upgrade rewrites it), none = never.',
    clickTrigger:
      "click behavior; none = a press closes a preview, toggle = own button's click pins/unpins (spread triggerProps).",
    isEnabled: 'whether hover/focus triggers are enabled.',
    isOpen:
      'controlled open state: true force-show, false force-hide, undefined unmanaged.',
    isDefaultOpen: 'show on mount.',
    maxWidth:
      'max width before wrapping; number = px, string = unsigned positive length with a unit, no exponent, like 24rem. Anything else keeps 300.',
    onShow: 'fires when tooltip becomes visible.',
    onHide: 'fires when tooltip hides.',
  },
  returnDescriptions: {
    ref: 'combined position + interaction ref.',
    positionRef: 'position anchor ref.',
    interactionRef: 'hover/focus interaction ref.',
    anchorId: 'CSS anchor name.',
    describedBy:
      "ID for aria-describedby: the tooltip's text description (a hidden copy until the first show, then its content), not the tooltip element.",
    renderTooltip: 'renders anchor-positioned tooltip content.',
    show: 'opens + holds until hide()/Escape/outside press or touch scroll/focus leave (called during a trigger press: also that press ending off the trigger); announces once; onShow. Controlled: onShow only. No-op when disabled.',
    hide: 'closes; onHide. Controlled: onHide only.',
    triggerProps:
      'spread on trigger: ref + aria-describedby (in SSR); toggle adds aria-expanded + onClick, and on a non-button element role=button, tabIndex 0, Enter/Space.',
  },
  usage: {
    description:
      'Headless hover/focus tooltip hook. Builds on useLayer w/ hover intent, keyboard focus handling, aria-describedby. Use for custom triggers without wrapper component.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Use for brief text labels describing icon buttons, truncated text, abbreviations, compact controls.',
      },
      {
        guidance: true,
        description:
          'Prefer Tooltip for standard wrapping; use hook when trigger is not simple child.',
      },
      {
        guidance: true,
        description:
          "Toggle-style trigger: clickTrigger: 'toggle' + spread triggerProps on own button; keeps its own name, hook sets ARIA. Info icon: use InfoTip.",
      },
      {
        guidance: false,
        description:
          'Put interactive content in tooltips: use Popover / HoverCard instead.',
      },
    ],
  },
};
