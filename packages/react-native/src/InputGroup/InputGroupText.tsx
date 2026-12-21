// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * InputGroupText — a static prefix or suffix inside an InputGroup ("$", "kg", "https://") (core InputGroupText).
 * @input children (words or an Icon); id/isHidden on the root
 * @output a muted addon box with secondary words; a divider on the side that faces the input
 * @position the first or last part of an InputGroup (standalone it draws a rounded muted box)
 * RN/system control: RN `View` + `Text`. Plain string children are wrapped in a themed Text (RN views cannot hold
 *   bare strings); an Icon child takes the addon colour through SurroundingText.
 * Accessibility: the words are read as their own text element (they qualify the value: "https://", "$").
 * Composition: reads PositionContext (from InputGroup's withPositions) for its edge and InputGroupContext for disabled.
 */
import React from 'react';
import {Text, View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {usePosition} from '../internal/composition';
import {SurroundingText} from '../internal/surroundingText';
import {textRamp} from '../theme/typography';
import type {InputGroupTextCoreProps} from './InputGroupText.contract';
import {useComponentOverrides} from '../theme/componentOverrides';
import {useInputGroupTextStyles} from './InputGroupText.styles';
import {useInputGroup} from './internal/context';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type InputGroupTextProps = InputGroupTextCoreProps & RNBaseProps;

export function InputGroupText({
  children,
  ...base
}: InputGroupTextProps): React.JSX.Element {
  useInspectable('InputGroupText', base);
  const s = useInputGroupTextStyles();
  const group = useInputGroup();
  // Theme component overrides (DECISIONS I13) on the addon box and its divider (iOS Default: no fill of its own in a group).
  const o = useComponentOverrides('InputGroupText', {
    inputGroup: group !== null,
  });
  const position = usePosition();
  const baseProps = baseTargetProps(base);
  const words = [s.words, group?.isDisabled === true && s.disabledWords];
  const color =
    group?.isDisabled === true ? s.disabledWords.color : s.words.color;
  const isLeading =
    group !== null &&
    position !== null &&
    position.index === 0 &&
    position.count > 1;
  const isTrailing =
    group !== null &&
    position !== null &&
    position.index === position.count - 1 &&
    position.count > 1;
  return (
    <View
      {...baseProps}
      style={[
        s.root,
        group === null && s.standalone,
        isLeading && s.leading,
        isTrailing && s.trailing,
        o.root,
        baseProps.style,
      ]}>
      <SurroundingText color={color} textStyle={s.words}>
        {React.Children.map(children, child =>
          typeof child === 'string' || typeof child === 'number' ? (
            <Text style={words} {...textRamp('body')}>
              {child}
            </Text>
          ) : (
            child
          ),
        )}
      </SurroundingText>
    </View>
  );
}

InputGroupText.astryxPart = 'InputGroupText';
