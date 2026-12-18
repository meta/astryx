// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * The system tab accessory's measured height (`render="system"`: iOS 26's UITabAccessory, the docked view below 26 and
 * on Android), for content that reports when it does not fit (`useDockedBar`'s `onOverflowChange`).
 * @input children: the focused tab's accessory content
 * @output `SystemAccessorySlotContext`: the slot's laid-out height in points; `null` outside a system accessory and
 *   before its first layout
 * @position the system tabs host's accessory, around the accessory content
 * The platform sizes the system accessory itself, and content laid out taller is clipped there. The drawn surfaces grow
 * to their content instead, so they provide nothing. The probe is an empty, absolutely positioned view: it takes no room,
 * paints nothing, takes no touches and is not in the accessibility tree.
 */
import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';

export const SystemAccessorySlotContext = React.createContext<number | null>(
  null,
);
SystemAccessorySlotContext.displayName = 'AstryxSystemAccessorySlotContext';

export function SystemAccessorySlot({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const [height, setHeight] = React.useState<number | null>(null);
  const onLayout = React.useCallback((event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.height;
    setHeight(previous => (previous === next ? previous : next));
  }, []);
  return (
    <>
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={StyleSheet.absoluteFill}
        onLayout={onLayout}
        testID={SYSTEM_ACCESSORY_SLOT_PROBE_ID}
      />
      <SystemAccessorySlotContext.Provider value={height}>
        {children}
      </SystemAccessorySlotContext.Provider>
    </>
  );
}

/** The probe's test id. */
export const SYSTEM_ACCESSORY_SLOT_PROBE_ID = 'system-accessory-slot-probe';
