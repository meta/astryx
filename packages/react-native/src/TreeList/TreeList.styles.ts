// Copyright (c) Meta Platforms, Inc. and affiliates.

// TreeList styles (rn-library.md section 4; proposal B §2.2). The only TreeList file with visual values. Rows are B06
// Items (padding, fills, words) with core TreeListItem `contentWrapper`'s `space.s2` inline padding at every density
// (`rowInset`, laid over Item's density padding; core Item's spacious inset is `space.s3`). Core's theming vars give the metrics: `--tree-list-indent` = spacing 4 (`space.s4`) per
// level and `--tree-list-row-gap` = spacing 0.5 (`space.s0_5`) between rows. The header sits `space.s2` above the rows
// (core TreeList `header`). The chevron column is core's `space.s4` box (`chevronContainer`, grown with the text size)
// rounded by `radius.inner`. Guides are `color.borderEmphasized` (core TreeListBranches `verticalLine`) at
// `size.borderWidth`, drawn through the row gap above each row so the line stays continuous.
import type {ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import type {TreeListCoreProps} from './TreeList.contract';

type TreeListDensity = NonNullable<TreeListCoreProps['density']>;

/** Guide corner: core TreeListBranches `verticalLine` `borderRadius: 1` (a literal, not a token). */
export const TREE_LIST_GUIDE_RADIUS = 1;

export const useTreeListStyles = createStyles(a => ({
  root: {alignSelf: 'stretch'},
  header: {marginBottom: a.tokens.space.s2},
  row: {flexDirection: 'row', alignItems: 'stretch'},
  rowGap: {marginTop: a.tokens.space.s0_5},
  indent: {width: a.tokens.space.s4},
  item: {flexGrow: 1, flexShrink: 1, minWidth: 0},
  rowInset: {
    compact: {paddingHorizontal: a.tokens.space.s2},
    balanced: {paddingHorizontal: a.tokens.space.s2},
    spacious: {paddingHorizontal: a.tokens.space.s2},
  } satisfies Record<TreeListDensity, ViewStyle>,
  chevron: {
    width: a.scaled(a.tokens.space.s4),
    height: a.scaled(a.tokens.space.s4),
    borderRadius: a.tokens.radius.inner,
    alignItems: 'center',
    justifyContent: 'center',
  },
  guide: {
    position: 'absolute',
    top: -a.tokens.space.s0_5,
    bottom: 0,
    width: a.tokens.size.borderWidth,
    borderRadius: TREE_LIST_GUIDE_RADIUS,
    backgroundColor: a.tokens.color.borderEmphasized,
  },
  focusRing: {
    outlineStyle: 'solid',
    outlineWidth: a.tokens.focus.outlineWidth,
    outlineOffset: a.tokens.focus.outlineOffset,
    outlineColor: a.tokens.focus.outlineColor,
    borderRadius: a.tokens.radius.element,
  },
}));
