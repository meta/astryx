// Copyright (c) Meta Platforms, Inc. and affiliates.



/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'VisuallyHidden',
  displayName: 'VisuallyHidden',
  category: 'Utility',
  keywords: ["visually hidden","sr-only","screen reader","accessibility","a11y","aria-live","hidden label","assistive technology"],
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description: 'Content exposed to assistive technology while hidden from sight.',
      required: true,
    },
    {
      name: 'as',
      type: 'ElementType',
      description: 'HTML tag to render as.',
      default: "'span'",
    },
  ],
  usage: {
    description: 'Renders content in the accessibility tree while hiding it visually. Use for accessible names on icon-only controls and supplementary screen-reader context. To announce a change, call `useAnnounce`. Deliberately has no styling props; the whole point is to stay invisible. `xstyle` is still accepted and ignored, only so code written against 0.7.2 keeps compiling; a planned minor removes it.',
    bestPractices: [
      { guidance: true, description: 'Use to give icon-only buttons and controls an accessible name that screen readers announce.' },
      { guidance: true, description: 'Announce dynamic updates like drag-and-drop or result counts with `useAnnounce`; VisuallyHidden adds no role or live region of its own.' },
      { guidance: false, description: 'Use it to hide content from everyone; it stays in the accessibility tree; use conditional rendering or `hidden` to remove content entirely.' },
      { guidance: false, description: 'Put interactive controls inside it; the content is not visible and cannot receive pointer input.' },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docsZh = {
  name: 'VisuallyHidden',
  displayName: 'VisuallyHidden',
  props: [
    {
      name: 'children',
      type: 'ReactNode',
      description: '对辅助技术公开但对视觉隐藏的内容。',
      required: true,
    },
    {
      name: 'as',
      type: 'ElementType',
      description: '要渲染的 HTML 标签。',
      default: "'span'",
    },
  ],
  usage: {
    description: 'Renders content in the accessibility tree while hiding it visually. Use for accessible names on icon-only controls and supplementary screen-reader context. To announce a change, call `useAnnounce`. xstyle 仍被接受但会被忽略，仅为让基于 0.7.2 编写的代码继续通过编译。',
    bestPractices: [
      { guidance: true, description: 'Use to give icon-only buttons and controls an accessible name that screen readers announce.' },
      { guidance: true, description: 'Announce dynamic updates like drag-and-drop or result counts with `useAnnounce`; VisuallyHidden adds no role or live region of its own.' },
      { guidance: false, description: 'Use it to hide content from everyone; it stays in the accessibility tree; use conditional rendering or `hidden` to remove content entirely.' },
      { guidance: false, description: 'Put interactive controls inside it; the content is not visible and cannot receive pointer input.' },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description: 'renders content in the a11y tree while hiding it visually (sr-only)',
  usage: {
    description: 'Renders content in the accessibility tree while hiding it visually. Use for accessible names on icon-only controls and supplementary screen-reader context. To announce a change, call `useAnnounce`. xstyle is accepted only for 0.7.2 compatibility and is ignored.',
    bestPractices: [
      { guidance: true, description: 'Use to give icon-only buttons and controls an accessible name that screen readers announce.' },
      { guidance: true, description: 'Announce dynamic updates like drag-and-drop or result counts with `useAnnounce`; VisuallyHidden adds no role or live region of its own.' },
      { guidance: false, description: 'Use it to hide content from everyone; it stays in the accessibility tree; use conditional rendering or `hidden` to remove content entirely.' },
      { guidance: false, description: 'Put interactive controls inside it; the content is not visible and cannot receive pointer input.' },
    ],
  },
  propDescriptions: {
    children: 'content exposed to AT while visually hidden',
    as: 'HTML tag to render as',
  },
};
