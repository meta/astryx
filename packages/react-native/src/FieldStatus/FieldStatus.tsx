// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FieldStatus — validation feedback under a field or a custom control (core FieldStatus).
 * @input type (error | warning | success), message, variant (attached | detached); id (testID + nativeID, the target a
 *   control's accessibilityDescribedBy/aria-describedby can name), isHidden
 * @output a tinted message box; detached leads with the status icon; one text element read as the message
 * @position below a control: the library fields draw it themselves; use it directly beside a custom control
 * RN/system control: none fits (no system validation-message view); a token-tinted View with an RN Text.
 * Announcement: core uses persistent live regions (assertive for errors). Here a message that changes after mount is
 *   announced once through useAnnounceOnChange (errors interrupt). Inside a library field the field announces instead, so
 *   conditional mounting there is safe; a standalone FieldStatus that mounts with its message is not announced.
 */
import React from 'react';
import {Text, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {Icon} from '../Icon/Icon';
import {useAnnounceOnChange} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {textRamp} from '../theme/typography';
import type {FieldStatusCoreProps} from './FieldStatus.contract';
import {useComponentOverrides} from '../theme/componentOverrides';
import {
  FIELD_STATUS_ICON_SLOT,
  FIELD_STATUS_ICONS,
  useFieldStatusStyles,
} from './FieldStatus.styles';
import {FieldStatusAnnouncerContext, statusPriority} from './internal/announce';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type FieldStatusProps = FieldStatusCoreProps & RNBaseProps;

export function FieldStatus({
  type,
  message,
  variant = 'attached',
  ...base
}: FieldStatusProps): React.JSX.Element {
  useInspectable('FieldStatus', base, variant);
  const s = useFieldStatusStyles();
  const ownedByField = React.useContext(FieldStatusAnnouncerContext);
  useAnnounceOnChange(ownedByField ? undefined : message, {
    priority: statusPriority(type),
  });
  const baseProps = baseTargetProps(base);
  // Theme component overrides (DECISIONS I13): the status fill and words.
  const o = useComponentOverrides('FieldStatus', {type, variant});
  const words =
    o.text?.color !== undefined
      ? {...s.words[type], color: o.text.color}
      : s.words[type];
  return (
    <View
      {...baseProps}
      {...screenReaderElementProps()}
      accessibilityRole="text"
      style={[
        s.root,
        s.fill[type],
        variant === 'attached' ? s.attached : s.detached,
        o.root,
        baseProps.style,
      ]}>
      {variant === 'detached' ? (
        <SlotSizeContext.Provider value={FIELD_STATUS_ICON_SLOT}>
          <SurroundingText color={words.color}>
            <Icon icon={FIELD_STATUS_ICONS[type]} />
          </SurroundingText>
        </SlotSizeContext.Provider>
      ) : null}
      <Text style={[s.message, words]} {...textRamp('supporting')}>
        {message}
      </Text>
    </View>
  );
}
