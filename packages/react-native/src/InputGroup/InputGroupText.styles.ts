// Copyright (c) Meta Platforms, Inc. and affiliates.

// InputGroupText styles (rn-library.md section 4; proposal B §2.2). A muted addon box with secondary words; inside
// an InputGroup a divider line (the group's border) separates it from the input on the side it faces.
import {createStyles} from '../styles/createStyles';
import {textStyle} from '../theme/typography';

export const useInputGroupTextStyles = createStyles(a => ({
  root: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: a.tokens.space.s1,
    paddingHorizontal: a.tokens.space.s2,
    backgroundColor: a.tokens.color.backgroundMuted,
    flexShrink: 0,
  },
  standalone: {
    borderRadius: a.tokens.radius.element,
    alignSelf: 'flex-start',
    paddingVertical: a.tokens.space.s1,
  },
  // The divider is the member border core draws between addon and input: `borderEmphasized`, as the group frame.
  leading: {
    borderEndWidth: a.tokens.size.borderWidth,
    borderEndColor: a.tokens.color.borderEmphasized,
  },
  trailing: {
    borderStartWidth: a.tokens.size.borderWidth,
    borderStartColor: a.tokens.color.borderEmphasized,
  },
  words: {...textStyle(a, 'body'), color: a.tokens.color.textSecondary},
  disabledWords: {color: a.tokens.color.textDisabled},
}));
