// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/FormLayout/internal/FieldSample.tsx
 * @input A label and whether the field is marked required or optional
 * @output An example-only stand-in field that reads FormLayoutContext the way a real Field would
 * @position Used by FormLayout's examples and tests until Field and TextInput (B07) exist; not exported. It shows
 *   the label beside the box when the context says `start`, and the optional/required word only for the exception
 *   to `defaultOptionality`.
 */
import React from 'react';
import {View} from 'react-native';
import {useStrings} from '../../i18n/strings';
import {Text} from '../../Text/Text';
import {useFormLayoutStyles} from '../FormLayout.styles';
import {useFormLayout} from '../../internal/formLayout';

export function FieldSample({
  label,
  isRequired = false,
  isOptional = false,
}: {
  label: string;
  isRequired?: boolean;
  isOptional?: boolean;
}): React.JSX.Element {
  const s = useFormLayoutStyles();
  const strings = useStrings();
  const form = useFormLayout();
  const placement = form?.labelPlacement ?? 'top';
  const marker =
    form?.defaultOptionality === 'optional'
      ? isRequired && strings.required
      : form?.defaultOptionality === 'required'
        ? isOptional && strings.optional
        : false;
  return (
    <View style={s.sample.field[placement]}>
      <View style={s.sample.label[placement]}>
        <Text type="label">{marker ? `${label} (${marker})` : label}</Text>
      </View>
      <View style={s.sample.control} />
    </View>
  );
}
