// Copyright (c) Meta Platforms, Inc. and affiliates.

// MediaTheme draws nothing itself. `surface`/`side` paint the backdrop its examples sit on (read outside the
// MediaTheme, from the ambient theme); `content` onwards style the words inside it, which read the flipped
// tokens (core onDark/onLight: text, icon and accent become the on-colour).
import {createStyles} from '../styles/createStyles';
import {textStyle} from './typography';

export const useMediaThemeStyles = createStyles(a => ({
  surface: {
    borderRadius: a.tokens.radius.container,
    padding: a.tokens.space.s4,
  },
  side: {
    dark: {backgroundColor: a.tokens.color.backgroundInverted},
    light: {backgroundColor: a.tokens.color.backgroundMuted},
  },
  content: {gap: a.tokens.space.s2},
  title: {
    ...textStyle(a, 'body'),
    ...a.fonts.resolve(a.tokens.font.family.body, a.tokens.font.weight.bold),
  },
  body: {...textStyle(a, 'supporting'), color: a.tokens.color.textSecondary},
  chip: {
    alignSelf: 'flex-start',
    justifyContent: 'center',
    borderColor: a.tokens.color.accent,
    borderWidth: a.tokens.size.borderWidth,
    borderRadius: a.tokens.radius.element,
    paddingHorizontal: a.tokens.space.s3,
    minHeight: a.scaled(a.tokens.size.elementSm),
  },
  chipLabel: {...textStyle(a, 'label'), color: a.tokens.color.textPrimary},
}));
