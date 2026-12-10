// Copyright (c) Meta Platforms, Inc. and affiliates.

// MetadataList styles (rn-library.md section 4; proposal B §2.2). The only MetadataList file with visual values.
// Spacing is core's (MetadataList `styles`): `space.s3` under the title; rows `space.s2` apart beside a start label
// (`gridSingle`) and `space.s3` under top labels (`gridStackedSingle`); `space.s4` between multi-column rows and
// columns and between horizontal entries. A `multi` layout fits as many columns as are at least
// `a.scaled(200)` dp wide (a label-and-value pair grows with the text size).
import {createStyles} from '../styles/createStyles';

export const useMetadataListStyles = createStyles(a => ({
  root: {alignSelf: 'stretch'},
  title: {marginBottom: a.tokens.space.s3},
  vertical: {
    start: {rowGap: a.tokens.space.s2},
    top: {rowGap: a.tokens.space.s3},
  },
  multi: {flexDirection: 'row', flexWrap: 'wrap', rowGap: a.tokens.space.s4},
  multiCell: {paddingEnd: a.tokens.space.s4},
  horizontal: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: a.tokens.space.s4,
    columnGap: a.tokens.space.s4,
  },
  /** The ghost toggle pulled back by its own inline padding (Button sm `space.s3`), so its words line up with the labels. */
  toggle: {
    marginTop: a.tokens.space.s2,
    alignItems: 'flex-start',
    marginStart: -a.tokens.space.s3,
  },
  multiColumnMin: {width: a.scaled(200)},
}));
