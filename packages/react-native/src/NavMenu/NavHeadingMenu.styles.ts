// Copyright (c) Meta Platforms, Inc. and affiliates.

// NavHeadingMenu styles (rn-library.md section 4; proposal B §2.2). Core values (NavHeadingMenu.tsx, vendored): a
// column with a `space.s0_5` gap and a minimum width by size — sm 160, md 200, lg 240 — that `minWidth` overrides. The
// rows are B12's (DropdownMenuItem.styles) at the matching sm/md/lg density: element-height rows (`size.elementSm/Md/Lg`)
// with B12's block padding (`s0_5`/`s1`/`s1_5`), not core's item padding (`s1`/`s2`/`s3`, no minimum height); listed
// in the examples' gaps.
import {createStyles} from '../styles/createStyles';

/** Core's minimum widths by size (dp). */
export const NAV_HEADING_MENU_MIN_WIDTH = {sm: 160, md: 200, lg: 240} as const;

export const useNavHeadingMenuStyles = createStyles(a => {
  const {space} = a.tokens;
  return {
    root: {flexDirection: 'column', gap: space.s0_5, alignSelf: 'flex-start'},
    size: {
      sm: {minWidth: NAV_HEADING_MENU_MIN_WIDTH.sm},
      md: {minWidth: NAV_HEADING_MENU_MIN_WIDTH.md},
      lg: {minWidth: NAV_HEADING_MENU_MIN_WIDTH.lg},
    },
    /** Doc-site examples only. */
    sample: {frame: {alignSelf: 'flex-start', paddingVertical: space.s3}},
  };
});
