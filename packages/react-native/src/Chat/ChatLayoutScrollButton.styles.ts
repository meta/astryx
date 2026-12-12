// Copyright (c) Meta Platforms, Inc. and affiliates.

// ChatLayoutScrollButton styles (rn-library.md section 4; proposal B §2.2). Core ChatLayoutScrollButton: a pill
// (`radius.full`, `color.backgroundPopover`, `shadow.med`, one `size.elementMd` tall) holding a ghost md B03 Button (with
// a label) or IconButton (without) and a chevron. The pill clips the button's press feedback to its shape. The fade uses
// the theme's medium motion through useMotion (none under Reduce Motion).
import {shadowStyle} from '../platform/shadowStyle';
import {createStyles} from '../styles/createStyles';

export const CHAT_SCROLL_ICON = 'chevronDown' as const;

export const useChatLayoutScrollButtonStyles = createStyles(a => ({
  frame: {alignSelf: 'center', alignItems: 'center'},
  pill: {
    borderRadius: a.tokens.radius.full,
    backgroundColor: a.tokens.color.backgroundPopover,
    minHeight: a.scaled(a.tokens.size.elementMd),
    overflow: 'hidden',
    ...shadowStyle(a.tokens.shadow.med),
  },
  /** A material pill (capabilities surfaceMaterial): the backdrop paints, so the pill's own fill goes. */
  pillMaterial: {backgroundColor: 'transparent'},
}));
