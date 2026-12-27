// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Field/internal/FieldGlyphButton.tsx
 * @input An accessible label (and optional hint), an icon name, disabled, onClick; optional ref report for focus return
 * @output A bare `sm` glyph (16 pt) with no padding of its own — core's padding-free `<button>` around a secondary
 *   icon (DateInput's calendar toggle, InputClearButton) — whose touch target is grown to the platform floor by hit
 *   slop (R8) instead of by its size, so it never makes a control box taller. Pressed: the glyph's own small radius
 *   fills with `overlayPressed` (core's button radius, `radius.element`).
 * @position Inside a field's control box: the date toggle in the leading slot, the clear (×) button at the end.
 */
import React from 'react';
import {View} from 'react-native';
import type {HostInstance} from 'react-native';
import {Icon} from '../../Icon/Icon';
import type {IconName} from '../../icons/registry';
import {useTargetAudit} from '../../internal/a11y';
import {SurroundingText} from '../../internal/surroundingText';
import {useHitSlopLayout} from '../../platform/hitTarget';
import {Pressable} from '../../platform/Pressable';
import {useFieldGlyphButtonStyles} from './FieldGlyphButton.styles';

export interface FieldGlyphButtonProps {
  readonly label: string;
  readonly hint?: string | undefined;
  readonly icon: IconName;
  readonly isDisabled: boolean;
  readonly onClick: () => void;
  /** The component it belongs to, for the target audit. */
  readonly component: string;
  readonly part: string;
  /** Receives the host node (focus return after a sheet closes). */
  readonly reportRef?: ((node: HostInstance | null) => void) | undefined;
}

export function FieldGlyphButton({
  label,
  hint,
  icon,
  isDisabled,
  onClick,
  component,
  part,
  reportRef,
}: FieldGlyphButtonProps): React.JSX.Element {
  const s = useFieldGlyphButtonStyles();
  const ref = React.useRef<HostInstance>(null);
  const {hitSlop, onLayout} = useHitSlopLayout();
  useTargetAudit(ref, {component, part, hitSlop});
  const setRef = React.useCallback(
    (node: HostInstance | null) => {
      ref.current = node;
      reportRef?.(node);
    },
    [reportRef],
  );
  return (
    <Pressable
      ref={setRef}
      onLayout={onLayout}
      hitSlop={hitSlop}
      onPress={onClick}
      {...(isDisabled ? {disabled: true} : null)}
      accessibilityRole="button"
      accessibilityLabel={label}
      {...(hint !== undefined ? {accessibilityHint: hint} : null)}
      accessibilityState={{disabled: isDisabled}}
      style={({pressed}) => [s.root, pressed && !isDisabled && s.pressed]}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <SurroundingText
          color={isDisabled ? s.glyphDisabled.color : s.glyph.color}>
          <Icon icon={icon} size="sm" />
        </SurroundingText>
      </View>
    </Pressable>
  );
}
