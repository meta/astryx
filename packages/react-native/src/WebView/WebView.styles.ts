// Copyright (c) Meta Platforms, Inc. and affiliates.

// WebView styles: the view fills its parent; the fallback stacks its text or button.
import {createStyles} from '../styles/createStyles';

export const useWebViewStyles = createStyles(a => ({
  root: {flex: 1},
  view: {flex: 1, backgroundColor: 'transparent'},
  fallback: {gap: a.tokens.space.s3},
}));
