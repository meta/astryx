// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The colour scheme the native hosts' system chrome takes (the stack host's bars, the tabs host's tab bar and accessory,
 * a modal route's sheet): the theme's chrome appearance — dark when the page fill is dark, from its luminance, as the
 * status bar already follows it. A dark page theme in light appearance (Gothic) gets dark glass bars and controls
 * instead of light ones over a dark page. Read from the nearest Astryx provider (without one, core's default theme in
 * the system mode). Apps never set it.
 *
 * `'unspecified'` (follow the system) when the provider follows the system appearance and the chrome appearance is the
 * system's anyway: UIKit then flips the bars with the system in the same frame, instead of one JavaScript render later.
 */
import {useAstryx} from '../../theme/useAstryx';
import {useAstryxContextValue} from '../../theme/internal/state';
import {chromeAppearance} from './color';

export function useChromeColorScheme(): 'unspecified' | 'light' | 'dark' {
  const appearance = chromeAppearance(useAstryx());
  const {inputs} = useAstryxContextValue();
  const followsSystem =
    inputs.modePreference === 'system' && inputs.media == null;
  return followsSystem && appearance === inputs.systemMode
    ? 'unspecified'
    : appearance;
}
