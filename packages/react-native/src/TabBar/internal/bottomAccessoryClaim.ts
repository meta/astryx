// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Who draws the focused tab's bottom accessory under the router's drawn tabs view (`render="drawn"`). The tabs view
 * provides this claim; a `TabBar` inside it that draws a `bottomAccessory` claims it (from a layout effect, before the
 * frame is painted), and the tabs view then docks no copy of its own above the bar. A tab bar that draws no accessory
 * claims nothing, and the tabs view docks the focused tab's `bottomAccessory` above it. `false` withdraws the claim
 * (the bar left, or stopped drawing its accessory). Outside a drawn tabs view there is nothing to claim.
 */
import {createContext, useContext, useLayoutEffect} from 'react';

export const BottomAccessoryClaimContext = createContext<
  ((claimed: boolean) => void) | null
>(null);

/** Claims the drawn tabs view's bottom accessory while `draws` is true (a no-op outside a drawn tabs view). */
export function useClaimBottomAccessory(draws: boolean): void {
  const claim = useContext(BottomAccessoryClaimContext);
  useLayoutEffect(() => {
    if (claim === null || !draws) {
      return undefined;
    }
    claim(true);
    return () => claim(false);
  }, [claim, draws]);
}
