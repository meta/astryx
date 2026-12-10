// Copyright (c) Meta Platforms, Inc. and affiliates.

// LinkPreview styles (gap wave 4, LIBRARY ADDITION). The card is ClickableCard with no padding (its `radius.container`
// clips the media to the card's corners); the words sit under the media with `space.s3` inline and `space.s2` block
// padding and `space.s0_5` between the domain, the title and the description.
import type {ViewStyle} from 'react-native';
import {createStyles} from '@astryxdesign/react-native/styles';

export const useLinkPreviewStyles = createStyles(a => ({
  words: {
    paddingHorizontal: a.tokens.space.s3,
    paddingVertical: a.tokens.space.s2,
    gap: a.tokens.space.s0_5,
  } satisfies ViewStyle,
}));
