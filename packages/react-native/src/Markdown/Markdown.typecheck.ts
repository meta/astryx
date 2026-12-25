// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for Markdown (rn-library.md section 4). No runtime.
import type {MarkdownProps} from './Markdown';

export const accepted: MarkdownProps[] = [
  {children: '# Title'},
  {
    children: 'Text',
    display: 'inline',
    density: 'compact',
    headingLevelStart: 3,
    isStreaming: true,
    contentWidth: 480,
    contentAlign: 'center',
    autolink: 'gfm',
  },
  {
    children: '[a](https://example.com)',
    onLinkClick: (_href: string) => undefined,
    id: 'doc',
    isHidden: false,
  },
  // Library additions (gap wave 4): selectable prose and the code block's copy report.
  {children: 'Text', isSelectable: true, onCodeCopy: (code: string) => code},
];

export const rejected: MarkdownProps[] = [
  // prettier-ignore
  // @ts-expect-error children (the Markdown source) are required
  {display: 'block'},
  // prettier-ignore
  // @ts-expect-error isSelectable is a boolean
  {children: 'x', isSelectable: 'yes'},
  // prettier-ignore
  // @ts-expect-error children are a string, not elements
  {children: 42},
  // prettier-ignore
  // @ts-expect-error contentWidth takes dp only (CSS strings are web-only)
  {children: 'x', contentWidth: '40rem'},
  // prettier-ignore
  // @ts-expect-error headingLevelStart is 1–6
  {children: 'x', headingLevelStart: 7},
  // prettier-ignore
  // @ts-expect-error sources is web-only
  {children: 'x', sources: {}},
  // prettier-ignore
  // @ts-expect-error citationStyle is web-only
  {children: 'x', citationStyle: 'number'},
  // prettier-ignore
  // @ts-expect-error plugins are web-only
  {children: 'x', plugins: []},
  // prettier-ignore
  // @ts-expect-error inlinePlugins are web-only
  {children: 'x', inlinePlugins: []},
  // prettier-ignore
  // @ts-expect-error codeLanguages are web-only
  {children: 'x', codeLanguages: []},
  // prettier-ignore
  // @ts-expect-error components are web-only
  {children: 'x', components: {}},
  // prettier-ignore
  // @ts-expect-error data-testid is web-only (use id)
  {children: 'x', 'data-testid': 'x'},
  // prettier-ignore
  // @ts-expect-error xstyle is web styling
  {children: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {children: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {children: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {children: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {children: 'x', accessibilityLabel: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {children: 'x', onPress: () => undefined},
];
