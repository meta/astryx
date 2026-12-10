// Copyright (c) Meta Platforms, Inc. and affiliates.

// Alert Dialog actions-list styles (the action sheet presentation; also the deprecated ActionSheet's): the drawn sheet's column — the title and description centred in
// supporting text (`color.textSecondary`, the title semibold), then full-width Buttons `space.s2` apart, the Cancel
// button separated by `space.s2` more (the system sheet's separate Cancel group).
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../../styles/createStyles';
import {fontWeights} from '../../Text/Text.styles';
import {textStyle} from '../../theme/typography';

export const useActionSheetStyles = createStyles(a => {
  const {space: sp, color: c} = a.tokens;
  const supporting = textStyle(a, 'supporting');
  return {
    column: {gap: sp.s2} satisfies ViewStyle,
    heading: {gap: sp.s1, paddingBottom: sp.s2} satisfies ViewStyle,
    title: {
      ...supporting,
      ...fontWeights(a).body.semibold,
      color: c.textSecondary,
      textAlign: 'center',
    } satisfies TextStyle,
    description: {
      ...supporting,
      color: c.textSecondary,
      textAlign: 'center',
    } satisfies TextStyle,
    cancel: {marginTop: sp.s2} satisfies ViewStyle,
  };
});
