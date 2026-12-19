// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `useAstryx()` (rn-library.md section 3.3): the theme every component reads. With no provider it returns
 * core's default theme in the system mode with system settings off; AstryxProvider reads the settings.
 * Direction follows the nearest InternationalizationProvider when one is present (its `dir`, else the
 * locale's), otherwise `I18nManager.isRTL`. Like core, the provider's direction is what Astryx reads; the
 * app keeps React Native's layout direction (I18nManager) in step with it.
 */
import {useContext, useMemo} from 'react';
import {InternationalizationContext} from '../i18n/context';
import {useAstryxContextValue, type Astryx} from './internal/state';

export type {Astryx} from './internal/state';

export function useAstryx(): Astryx {
  const {astryx} = useAstryxContextValue();
  const direction = useContext(InternationalizationContext)?.direction;
  return useMemo(() => {
    if (direction === undefined || (direction === 'rtl') === astryx.isRTL) {
      return astryx;
    }
    return {...astryx, isRTL: direction === 'rtl'};
  }, [astryx, direction]);
}
