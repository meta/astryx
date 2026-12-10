// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/SearchField/internal/clear.tsx
 * @input The clear button's spoken name, the colour the field shows (opaque: the glyph's cut-out), onClick
 * @output iOS: UISearchTextField's clear button: a filled 17 pt circle in the secondary icon colour with an 8 pt × cut
 *   out of it in the field's own fill, one size at every text size (as the system field's), its touch target grown to
 *   the platform floor by hit slop so it never makes the field taller. A button named "Clear <label>".
 * @position SearchField (iOS), at the field's end.
 */
import React from 'react';
import {View} from 'react-native';
import type {HostInstance} from 'react-native';
import type {ColorValue} from '../../theme/generated/Tokens';
import {Icon} from '../../Icon/Icon';
import {useTargetAudit} from '../../internal/a11y';
import {IconFrameContext} from '../../internal/iconFrame';
import {SurroundingText} from '../../internal/surroundingText';
import {useHitSlopLayout} from '../../platform/hitTarget';
import {Pressable} from '../../platform/Pressable';
import {useAstryx} from '../../theme/useAstryx';

/** UISearchTextField's clear circle (pt) and the × inside it (pt), one size at every text size. */
export const SEARCH_CLEAR_CIRCLE = 17;
export const SEARCH_CLEAR_GLYPH = 8;

export function SearchClearButton({
  label,
  cutOut,
  onClick,
  id,
}: {
  label: string;
  cutOut: ColorValue;
  onClick: () => void;
  id?: string | undefined;
}): React.JSX.Element {
  const a = useAstryx();
  const ref = React.useRef<HostInstance>(null);
  const {hitSlop, onLayout} = useHitSlopLayout();
  useTargetAudit(ref, {component: 'SearchField', part: 'clear', hitSlop});
  return (
    <Pressable
      ref={ref}
      onLayout={onLayout}
      hitSlop={hitSlop}
      onPress={onClick}
      accessibilityRole="button"
      accessibilityLabel={label}
      {...(id !== undefined ? {testID: id} : null)}
      // Pressed: the circle dims, as the system clear button does (the one exception to SearchField's colour-only states).
      style={({pressed}) => ({opacity: pressed ? 0.6 : 1, flexShrink: 0})}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          width: SEARCH_CLEAR_CIRCLE,
          height: SEARCH_CLEAR_CIRCLE,
          borderRadius: SEARCH_CLEAR_CIRCLE / 2,
          backgroundColor: a.tokens.color.iconSecondary,
          alignItems: 'center',
          justifyContent: 'center',
        }}>
        <IconFrameContext.Provider value={SEARCH_CLEAR_GLYPH}>
          <SurroundingText color={cutOut}>
            <Icon icon="close" />
          </SurroundingText>
        </IconFrameContext.Provider>
      </View>
    </Pressable>
  );
}
