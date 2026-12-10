// Copyright (c) Meta Platforms, Inc. and affiliates.

// LinkProvider styles (rn-library.md section 4). The component draws nothing; this table styles only its doc-site
// sample (internal/RouterSample.tsx): a muted panel that shows the last route the app opener received.
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const useLinkProviderStyles = createStyles(a => ({
  sample: {
    gap: a.tokens.space.s2,
    padding: a.tokens.space.s3,
    borderRadius: a.tokens.radius.container,
    backgroundColor: a.tokens.color.backgroundMuted,
  },
  route: {...textStyle(a, 'code'), color: a.tokens.color.textSecondary},
}));
