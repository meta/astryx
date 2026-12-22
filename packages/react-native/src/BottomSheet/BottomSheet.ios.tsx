// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BottomSheet — a touch sheet that rises from the bottom edge, with a grabber, swipe-to-dismiss and purpose-controlled
 * dismissal (core BottomSheet), iOS view.
 * @input isOpen, onOpenChange, purpose, label, children, padding, height, snapPoints, hasScrim; id/isHidden, presentation (auto | native | drawn)
 * @output the platform's own sheet through a PresentationHostProvider host that supports sheets, else the drawn sheet
 * @position Anywhere; several open sheets stack
 * RN/system control: UIKit's sheet through the platform package's presentation host (iOS); RN `Modal` + a drawn panel otherwise.
 * Composition: one body in BottomSheet.shared.tsx (see its header for the behaviour).
 */
import type React from 'react';
import type {RNBaseProps} from '../contract/base';
import type {
  BottomSheetCoreProps,
  BottomSheetIOSProps,
} from './BottomSheet.contract';
import {BottomSheetBody} from './BottomSheet.shared';

/** How a held dismissal was tried (`onDismissAttempt`'s event). */
export type {
  BottomSheetDismissAttemptEvent,
  BottomSheetDismissReason,
} from './internal/close';

export type BottomSheetProps = BottomSheetCoreProps &
  BottomSheetIOSProps &
  RNBaseProps;

export const BottomSheet: (
  props: BottomSheetProps,
) => React.JSX.Element | null = BottomSheetBody;
