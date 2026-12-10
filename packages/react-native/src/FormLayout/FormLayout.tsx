// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FormLayout — arranges form fields: stacked, side by side, or with labels beside controls (core FormLayout).
 * @input direction, defaultOptionality, children; id/isHidden
 * @output a View: a column of fields, or a row with one equal track per field; FormLayoutContext for the fields
 * @position inside a form screen or a Dialog; nest a horizontal one in a vertical one for paired fields
 * RN/system control: React Native `View` flexbox. A system form (SwiftUI `Form`, a preference screen) is a list of
 * rows owned by the platform and cannot hold the library's fields, so it does not fit. React Native has no form
 * element; submission and state stay with the caller, as in core.
 * Composition: children render as given; fields read direction, defaultOptionality and label placement from
 * FormLayoutContext (label placement falls back to `top` under useStackAtLargeText()).
 */
import React from 'react';
import {useWindowDimensions, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {useStackAtLargeText} from '../platform/useSystemSettings';
import {
  FORM_LAYOUT_COLLAPSE_WIDTH,
  useFormLayoutStyles,
} from './FormLayout.styles';
import type {FormLayoutCoreProps} from './FormLayout.contract';
import {
  FormLayoutContext,
  type FormLayoutContextValue,
} from '../internal/formLayout';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type FormLayoutProps = FormLayoutCoreProps & RNBaseProps;

export function FormLayout({
  direction = 'vertical',
  defaultOptionality,
  children,
  ...base
}: FormLayoutProps): React.JSX.Element {
  useInspectable('FormLayout', base);
  const s = useFormLayoutStyles();
  const stackAtLargeText = useStackAtLargeText();
  const {width} = useWindowDimensions();
  const beside =
    direction === 'horizontal-labels' &&
    !stackAtLargeText &&
    width > FORM_LAYOUT_COLLAPSE_WIDTH;
  const labelPlacement = beside ? 'start' : 'top';
  const value = React.useMemo<FormLayoutContextValue>(
    () => ({direction, defaultOptionality, labelPlacement}),
    [direction, defaultOptionality, labelPlacement],
  );
  const baseProps = baseTargetProps(base);
  const content =
    direction === 'horizontal'
      ? React.Children.toArray(children).map((child, index) => (
          <View
            key={
              React.isValidElement(child) && child.key !== null
                ? child.key
                : index
            }
            style={s.track}>
            {child}
          </View>
        ))
      : children;
  return (
    <View
      {...baseProps}
      style={[
        s.direction[direction],
        beside && s.besideLabels,
        baseProps.style,
      ]}>
      <FormLayoutContext.Provider value={value}>
        {content}
      </FormLayoutContext.Provider>
    </View>
  );
}
