// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import type {ComponentOverrideTarget} from '../generated/componentTargets';
import {
  overrideRules,
  useComponentOverrides,
  type ComponentOverrideOptions,
  type ComponentOverrideStyles,
  type OverrideSelection,
} from '../componentOverrides';
import {layersOf} from './overrideLayers';
import {useAstryxContextValue} from './state';

/**
 * useComponentOverrides for a press control whose animated style cannot be a function of the press state: `pressed` is
 * true while a finger is down and the control is not `isInactive`. A press re-renders the control only when a rule reads
 * `pressed`.
 */
export function usePressableOverrides(
  name: ComponentOverrideTarget,
  selection: OverrideSelection,
  options: ComponentOverrideOptions,
  isInactive: boolean,
): {
  readonly styles: ComponentOverrideStyles;
  readonly onPressIn: () => void;
  readonly onPressOut: () => void;
} {
  const value = useAstryxContextValue();
  const readsPressed = React.useMemo(
    () =>
      overrideRules(name, layersOf(value)).some(rule => 'pressed' in rule.when),
    [name, value],
  );
  const [isDown, setDown] = React.useState(false);
  const styles = useComponentOverrides(
    name,
    {...selection, pressed: isDown && !isInactive},
    options,
  );
  const onPressIn = React.useCallback(
    () => setDown(readsPressed),
    [readsPressed],
  );
  const onPressOut = React.useCallback(() => setDown(false), []);
  return {styles, onPressIn, onPressOut};
}
