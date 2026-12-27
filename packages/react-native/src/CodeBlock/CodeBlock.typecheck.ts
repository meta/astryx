// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for CodeBlock (rn-library.md section 4). No runtime.
import type {CodeBlockProps} from './CodeBlock';
import {syntaxThemes} from '../theme/generated/syntaxPresets';

export const accepted: CodeBlockProps[] = [
  {code: 'x'},
  {
    code: 'x',
    language: 'tsx',
    title: 'a.tsx',
    hasLanguageLabel: false,
    hasLineNumbers: true,
    highlightLines: [1, 2],
    isDiff: true,
    hasCopyButton: false,
    onCopy: () => undefined,
  },
  {
    code: 'x',
    isWrapped: true,
    maxHeight: 200,
    size: 'sm',
    width: 'fill',
    container: 'section',
    syntaxTheme: syntaxThemes.nord,
    isCollapsible: true,
    collapsibleThreshold: 5,
    id: 'c',
    isHidden: false,
  },
];

export const rejected: CodeBlockProps[] = [
  // prettier-ignore
  // @ts-expect-error code is required
  {language: 'ts'},
  // prettier-ignore
  // @ts-expect-error maxHeight is a number (dp); CSS lengths are web-only
  {code: 'x', maxHeight: '20rem'},
  // prettier-ignore
  // @ts-expect-error width is the content/fill projection; other CSS widths are web-only
  {code: 'x', width: '50%'},
  // prettier-ignore
  // @ts-expect-error size is a closed set
  {code: 'x', size: 'lg'},
  // prettier-ignore
  // @ts-expect-error tokenizer returns a value; web-only
  {code: 'x', tokenizer: () => []},
  // prettier-ignore
  // @ts-expect-error highlightMode is a web rendering strategy
  {code: 'x', highlightMode: 'spans'},
  // prettier-ignore
  // @ts-expect-error language takes a name, not a language object
  {code: 'x', language: {name: 'graphql'}},
  // prettier-ignore
  // @ts-expect-error data-testid is web-only
  {code: 'x', 'data-testid': 'x'},
  // prettier-ignore
  // @ts-expect-error ref is web-only
  {code: 'x', ref: null},
  // prettier-ignore
  // @ts-expect-error className is web-only
  {code: 'x', className: 'x'},
  // prettier-ignore
  // @ts-expect-error style is web-only
  {code: 'x', style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is web styling
  {code: 'x', xstyle: {}},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {code: 'x', testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is not a prop
  {code: 'x', accessibilityLabel: 'x'},
];
