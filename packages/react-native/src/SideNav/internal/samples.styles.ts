// Copyright (c) Meta Platforms, Inc. and affiliates.

// Doc-site frames for the SideNav family's examples (not exported).
import {createStyles} from '../../styles/createStyles';

export const useSideNavSampleStyles = createStyles(a => ({
  panel: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    borderWidth: a.tokens.size.borderWidth,
    borderColor: a.border(),
    borderRadius: a.tokens.radius.container,
    backgroundColor: a.tokens.color.backgroundSurface,
    overflow: 'hidden',
  },
  /** Tall enough for every zone of a short nav; grown with the text size so the zones still fit at large text. */
  tall: {height: a.scaled(420)},
  /** Beside a content pane the panel takes the stage's width. */
  withContent: {alignSelf: 'stretch'},
  /** The nav's slot beside the pane: a column, so the nav keeps its own width and fills the height. */
  nav: {flexDirection: 'column'},
  /** The screen's content area: the muted surface, a hairline from the nav. */
  content: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    backgroundColor: a.tokens.color.backgroundMuted,
    borderStartWidth: a.tokens.size.borderWidth,
    borderStartColor: a.border(),
  },
}));
