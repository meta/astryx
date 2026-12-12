// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Item swipe-action types (core Item's `ItemSwipeAction`, `ItemSwipeActions`, `ItemSwipeBehavior`), declared here so
 * the generated Item and ListItem contracts import them (`typeImports`). Types only; no runtime.
 */
import type * as React from 'react';

/** How a swipe action looks: ordinary, the one you mean, the dangerous one. */
export type ItemSwipeActionVariant = 'neutral' | 'accent' | 'destructive';

/** One verb a sideways drag uncovers (core ItemSwipeAction). */
export interface ItemSwipeAction {
  /** A stable key for the entry; the label is used when omitted. */
  readonly id?: string;
  /** The verb's name: the entry's words and the row's accessibility action label. */
  readonly label: string;
  /** Drawn above the label. */
  readonly icon?: React.ReactNode;
  /** Fires at activation: a tap on a resting entry, the full-swipe accelerator, a commit release or the accessibility action. */
  readonly onActivate: () => void | Promise<void>;
  /** Drawn but inert, and left out of the row's accessibility actions. */
  readonly isDisabled?: boolean;
  /** The verb's colour. Default 'accent'. */
  readonly variant?: ItemSwipeActionVariant;
  /** After it fires, the row holds out at the edge it travelled toward instead of springing back. */
  readonly hasRemoval?: boolean;
  /**
   * LIBRARY ADDITION (demo-board gap: Move to folder): choices the entry opens instead of firing (an action sheet
   * titled by the entry's label; SwiftUI's Menu inside .swipeActions). `onActivate` is not called while a menu is given.
   */
  readonly menu?: ReadonlyArray<ItemSwipeMenuItem>;
}

/** One choice of a swipe entry's menu. */
export interface ItemSwipeMenuItem {
  readonly label: string;
  readonly onActivate: () => void;
  /** `destructive` draws it in red. Default ordinary. */
  readonly variant?: 'default' | 'destructive';
}

/** `leading` is uncovered by a drag toward the inline end, `trailing` toward the inline start; outermost last. */
export interface ItemSwipeActions {
  readonly leading?: ReadonlyArray<ItemSwipeAction>;
  readonly trailing?: ReadonlyArray<ItemSwipeAction>;
}

export type ItemSwipeBehavior = 'reveal' | 'commit';
