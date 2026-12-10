// Copyright (c) Meta Platforms, Inc. and affiliates.

// `color.textPrimary` (supporting: `color.textSecondary`). Entities are `color.textAccent`: mentions and hashtags in the
// semibold body weight, links underlined; a lead run (gap wave 3) is the semibold weight in the paragraph's own colour.
// ExpandableText reuses these for its spans.
import type {TextStyle} from 'react-native';
import {createStyles} from '@astryxdesign/react-native/styles';
import {textStyle} from '@astryxdesign/react-native';
import {fontWeights} from '../internal/copies';
import type {RichTextCoreProps} from './RichText.contract';

type ReadingType = NonNullable<RichTextCoreProps['type']>;

export const useRichTextStyles = createStyles(a => {
  const c = a.tokens.color;
  return {
    type: {
      body: textStyle(a, 'body'),
      large: textStyle(a, 'large'),
      label: textStyle(a, 'label'),
      supporting: textStyle(a, 'supporting'),
    } satisfies Record<ReadingType, TextStyle>,
    primary: {color: c.textPrimary},
    secondary: {color: c.textSecondary},
    mention: {
      color: c.textAccent,
      ...fontWeights(a).body.semibold,
    } satisfies TextStyle,
    hashtag: {
      color: c.textAccent,
      ...fontWeights(a).body.semibold,
    } satisfies TextStyle,
    link: {
      color: c.textAccent,
      textDecorationLine: 'underline',
    } satisfies TextStyle,
    // The lead run (gap wave 3): the semibold body weight (core Text `weight="semibold"`) in the paragraph's colour.
    lead: {...fontWeights(a).body.semibold} satisfies TextStyle,
  };
});
