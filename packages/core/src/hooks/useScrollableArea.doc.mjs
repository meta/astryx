// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useScrollableArea.doc.mjs
 * @input Shared scroll hook's fixed and entry-time keyboard policies
 * @output Consumer guidance for named viewports and safe focus delegation
 * @position Hook documentation consumed by the CLI and docsite
 */

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useScrollableArea',
  displayName: 'useScrollableArea',
  keywords: [
    'scroll',
    'overflow',
    'logical axis',
    'keyboard',
    'overscroll',
    'sticky',
    'resize',
  ],
  params: [
    {
      name: 'options',
      type: 'UseScrollableAreaOptions',
      description:
        'Logical scroll intent, fixed or automatic keyboard owner, overscroll policy, and fitting Sticky containment.',
      required: true,
    },
    {
      name: 'options.axis',
      type: "'inline' | 'block' | 'both'",
      description: 'Logical axis or axes where native scrolling is allowed.',
      required: true,
    },
    {
      name: 'options.keyboardAccess',
      type: "{owner: 'content'} | {owner: 'viewport' | 'contentOrViewport'; label: string; role?: 'group' | 'region'}",
      description:
        "Where keyboard scrolling is reached. 'content': your content holds the focusable elements. 'viewport': the viewport joins the tab order while it scrolls, named by the required label. 'contentOrViewport': a named viewport that passes forward Tab entry into its content. role sets the named viewport's role.",
      required: true,
    },
    {
      name: 'options.overscroll',
      type: "'allow' | 'contain'",
      description: "Whether a scrolling axis passes scroll gestures to its ancestors at an edge. 'contain' stops scroll chaining.",
      default: "'allow'",
      required: false,
    },
    {
      name: 'options.stickyContainment',
      type: "'whenScrollable' | 'always'",
      description: "When the viewport is a Sticky containing boundary. 'always' keeps it one while its content fits.",
      default: "'whenScrollable'",
      required: false,
    },
  ],
  returns: [
    {
      name: 'getViewportProps',
      type: '<E extends HTMLElement>(props?: ScrollableElementProps<E>) => ScrollableElementProps<E>',
      description:
        'Consumes caller viewport props, xstyle, and refs; composes fitting/active overflow, Sticky containment, accessibility, chaining, and owner registration.',
    },
    {
      name: 'getContentProps',
      type: '<E extends HTMLElement>(props?: ScrollableElementProps<E>) => ScrollableElementProps<E>',
      description:
        'Composes caller content-box props, xstyle, and refs with content observation.',
    },
    {
      name: 'state',
      type: 'ScrollableAreaState',
      description:
        'Stable inline and block effective-scroll and logical-edge state.',
    },
  ],
  usage: {
    description:
      'Adds canonical axis-aware scroll behavior to structure owned by the caller. An axis is effective only when its computed overflow is scroll-capable and geometry exceeds the shared 1px tolerance. Both viewport and content boxes are observed.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Pass already-resolved props and refs through both prop getters, then spread each returned object once.',
      },
      {
        guidance: true,
        description:
          'Use viewport keyboard ownership only when the viewport itself should enter the tab order; provide a concise accessible label.',
      },
      {
        guidance: true,
        description:
          'Use contentOrViewport to delegate forward Tab entry to the first sequential native link or button when it preserves native scroll keys. Inputs, composite widgets, and nested scroll areas retain the named viewport stop. Shift+Tab from the delegated first child skips the viewport; pointer and programmatic focus stay on it.',
      },
      {
        guidance: true,
        description:
          'Use content keyboard ownership when your integration already supplies keyboard access to the full scroll range. Automatic delegation checks current content at each keyboard entry without continuously tracking its focusability.',
      },
      {
        guidance: true,
        description:
          'Pass caller `xstyle` through `getViewportProps`; the getter composes it with fitting clip, active overflow, and Sticky containment.',
      },
      {
        guidance: true,
        description:
          'Give a viewport-owned tab stop a visible focus indicator; compose `focusOutlineStyles.focusVisible` (or an equivalent) into the viewport `xstyle`, as ScrollableArea does.',
      },
      {
        guidance: false,
        description:
          'Attach only the viewport getter. A real observed content box is required for live overflow changes.',
      },
      {
        guidance: false,
        description:
          'Declare overflow through caller props on the viewport; the getter owns overflow declarations and strips conflicting inline values.',
      },
    ],
  },
  relatedComponents: ['ScrollableArea'],
  relatedHooks: ['useScrollOverflow'],
  importPath: '@astryxdesign/core/hooks',
  category: 'layout',
};

/** @type {import('@astryxdesign/cli/authoring').HookTranslationDoc} */
export const docsDense = {
  description:
    'Composes logical-axis scrolling into caller-owned viewport/content elements with stable effective-axis and edge state.',
  paramDescriptions: {
    options:
      'axis, fixed/automatic keyboard owner, allow/contain overscroll policy, and fitting Sticky containment.',
    'options.axis': "'inline' | 'block' | 'both'; required.",
    'options.keyboardAccess':
      "required. {owner:'content'} | {owner:'viewport'|'contentOrViewport', label (required), role?:'group'|'region'}; named viewport joins tab order while scrollable; contentOrViewport passes forward Tab into content.",
    'options.overscroll': "'allow' (default) | 'contain' (stops scroll chaining at edges).",
    'options.stickyContainment': "'whenScrollable' (default) | 'always' (Sticky boundary even while fitting).",
  },
  returnDescriptions: {
    getViewportProps:
      'safe viewport prop/ref/xstyle composition with behavior-owned overflow, accessibility, and chaining.',
    getContentProps: 'safe observed content-box prop/ref/xstyle composition.',
    state: 'inline/block isScrollable, atStart, and atEnd state.',
  },
  usage: {
    description:
      'Use for existing structures that need ScrollableArea behavior without another wrapper.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Spread each prop getter result once on its owner element.',
      },
      {guidance: false, description: 'Skip the real content-box getter.'},
    ],
  },
};
