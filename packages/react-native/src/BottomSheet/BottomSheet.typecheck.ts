// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for BottomSheet, shared view (rn-library.md section 4): core props only. No runtime.
import type {RNBaseProps} from '../contract/base';
import type {BottomSheetProps} from './BottomSheet';
import type {BottomSheetCoreProps} from './BottomSheet.contract';

export const accepted: BottomSheetProps[] = [
  {label: 'Filters', children: null},
  {
    label: 'Filters',
    children: null,
    isOpen: true,
    onOpenChange: (isOpen: boolean) => isOpen,
    purpose: 'form',
    padding: 0,
    height: 'tall',
    hasScrim: false,
    id: 'b',
    isHidden: false,
  },
  {label: 'Route', children: null, snapPoints: [0.12, 0.5]},
  // Library additions (gap wave 2).
  {
    label: 'Places',
    children: null,
    snapPoints: [0.14, 0.5],
    detentIndex: 2,
    onDetentChange: (index: number) => index,
    header: null,
    onDismissAttempt: () => undefined,
  },
];

export const rejected: BottomSheetProps[] = [
  // prettier-ignore
  // @ts-expect-error label is required (the sheet has no heading to derive a name from)
  {children: null},
  // prettier-ignore
  // @ts-expect-error children is required
  {label: 'x'},
  // prettier-ignore
  // @ts-expect-error height projects to hug | capped | tall; a number or CSS length is web-only
  {label: 'x', children: null, height: 320},
  // prettier-ignore
  // @ts-expect-error snapPoints are viewport fractions; core's '50%' / '96px' strings are not offered
  {label: 'x', children: null, snapPoints: ['50%']},
  // prettier-ignore
  // @ts-expect-error finalFocusRef is web-only (web element reference)
  {label: 'x', children: null, finalFocusRef: {current: null}},
  // prettier-ignore
  // @ts-expect-error sheetId is not offered: removed with BottomSheetSwitcher (deprecated in core)
  {label: 'x', children: null, sheetId: 's'},
  // prettier-ignore
  // @ts-expect-error padding is a spacing step
  {label: 'x', children: null, padding: 7},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', children: null, style: {}},
  // prettier-ignore
  // @ts-expect-error xstyle is not a prop
  {label: 'x', children: null, xstyle: {}},
  // prettier-ignore
  // @ts-expect-error className is not a prop
  {label: 'x', children: null, className: 'x'},
  // prettier-ignore
  // @ts-expect-error onPress is not a core event name
  {label: 'x', children: null, onPress: () => undefined},
  // prettier-ignore
  // @ts-expect-error testID comes from id
  {label: 'x', children: null, testID: 'x'},
  // prettier-ignore
  // @ts-expect-error accessibilityLabel is the label
  {label: 'x', children: null, accessibilityLabel: 'x'},
];

/**
 * The shared view's prop type (BottomSheet.tsx): core + base, no platform prop. Written out because this file is also
 * compiled by the ios/android configs, where `./BottomSheet` resolves to that platform's view (moduleSuffixes).
 */
type SharedBottomSheetProps = BottomSheetCoreProps & RNBaseProps;

export const sharedView: SharedBottomSheetProps[] = [
  // prettier-ignore
  // @ts-expect-error presentation is an iOS prop: absent from the shared view
  {label: 'x', children: null, presentation: 'native'},
];
