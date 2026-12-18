// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The focused tab's `bottomAccessory` as the drawn tabs view (`render="drawn"`) draws it: the app's content on the same
 * chrome the system tabs host gives it, in the drawn bar's look (the surface `BottomAccessory` draws). iOS: the chrome
 * glass capsule the drawn TabBar's pill uses (48 pt above the bar, 44 pt beside the minimized bar; with Reduce
 * Transparency, Increase Contrast or an opaque theme, the bar's solid fill). Android: Material 3's surface card above the
 * navigation bar, the bar's own fill. The content fills the surface edge to edge, as it fills the system accessory's
 * frame (it lays out its own padding), and is told the placement the bar gives it (`useBottomAccessoryPlacement`).
 * `chromeHidden` (`bottomAccessoryChromeHidden`) draws the content alone, at the same size and place, with no surface.
 * On Android the surface is a row, and the router's docked bar (`useDockedBar`) fills its width.
 */
import React from 'react';
import {CoreSizeScope} from '../../internal/mobileSizing';
import {StyleSheet, View} from 'react-native';
import {useBottomAccessoryPlacement} from '../../BottomAccessory/BottomAccessory';
import {useBottomAccessoryStyles} from '../../BottomAccessory/BottomAccessory.styles';
import {DockedBarFillsSlotContext} from '../../BottomAccessory/internal/dockedBar';
import {
  GlassSurface,
  useGlassPaint,
} from '../../platform/capabilities/GlassSurface';
import {isIOS} from '../../platform/constants';
import type {TabsOptions} from './options';

export type DrawnTabAccessoryProps = {
  render: NonNullable<TabsOptions['bottomAccessory']>;
  chromeHidden?: boolean | undefined;
};

/** The accessory surface's test id (`drawn-tab-accessory`; `drawn-tab-accessory-bare` while its chrome is hidden). */
export const DRAWN_TAB_ACCESSORY_ID = 'drawn-tab-accessory';

export function DrawnTabAccessory({
  render,
  chromeHidden = false,
}: DrawnTabAccessoryProps): React.JSX.Element {
  const placement = useBottomAccessoryPlacement();
  const s = useBottomAccessoryStyles();
  const glass = useGlassPaint();
  const ios = isIOS();
  // What the bar holds keeps the theme's sizes and type without the platform layers (internal/mobileSizing).
  const rendered = <CoreSizeScope>{render({placement})}</CoreSizeScope>;
  // Android's surface is a row that sizes each child from its content: the router's docked bar (`useDockedBar`) fills
  // it instead, so its `flex: 1` content gets the slot's width. iOS keeps the system accessory's layout.
  const content = ios ? (
    rendered
  ) : (
    <DockedBarFillsSlotContext.Provider value>
      {rendered}
    </DockedBarFillsSlotContext.Provider>
  );
  const frame = ios ? (placement === 'inline' ? s.inline : s.expanded) : s.m3;
  if (chromeHidden) {
    // The surface's frame without its paint: the content keeps its size and place while the app hides the chrome.
    return (
      <View
        pointerEvents="box-none"
        style={[s.root, frame, styles.edgeToEdge, !ios && styles.unpainted]}
        testID={`${DRAWN_TAB_ACCESSORY_ID}-bare`}>
        {content}
      </View>
    );
  }
  if (!ios) {
    return (
      <View
        pointerEvents="box-none"
        style={[s.root, frame, styles.edgeToEdge, styles.clip]}
        testID={DRAWN_TAB_ACCESSORY_ID}>
        {content}
      </View>
    );
  }
  return (
    <GlassSurface
      paintState={glass}
      isInteractive
      cornerRadius="capsule"
      style={[s.root, frame, styles.edgeToEdge]}
      testID={DRAWN_TAB_ACCESSORY_ID}>
      {content}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  edgeToEdge: {paddingHorizontal: 0},
  // Press feedback inside the card stays inside its rounded corners.
  clip: {overflow: 'hidden'},
  unpainted: {backgroundColor: 'transparent', borderColor: 'transparent'},
});
