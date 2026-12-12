// Copyright (c) Meta Platforms, Inc. and affiliates.

// WebContent styles: the region, its loading and failure layers over the page, and the fallback's text.
import {createStyles} from '../styles/createStyles';

export const useWebContentStyles = createStyles(a => {
  const {space} = a.tokens;
  return {
    root: {position: 'relative', overflow: 'hidden'},
    fill: {flex: 1},
    view: {flex: 1},
    /** A page that failed stays mounted (Try again reloads it) but out of sight. */
    hiddenView: {position: 'absolute', width: 1, height: 1, opacity: 0},
    /** Before the page reports its height (auto): room for the spinner. */
    pending: {minHeight: space.s10},
    overlay: {
      position: 'absolute',
      top: 0,
      start: 0,
      end: 0,
      bottom: 0,
      alignItems: 'center',
      justifyContent: 'center',
      gap: space.s2,
      padding: space.s4,
    },
    failed: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: space.s2,
      padding: space.s4,
    },
    fallback: {gap: space.s3},
  };
});
