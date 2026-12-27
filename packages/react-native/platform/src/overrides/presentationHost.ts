// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A component standing in for the native presentation host in tests (`/testing`'s `mockPresentationHost`). Core,
 * outside `testing/` because production code reads it (a release bundle reaches nothing under `testing/`,
 * check:release-graph); the presentation host reads it: while set, `nativePresentationHost` reports
 * itself available, supports the given kinds and presents through this component.
 */
import type React from 'react';
import type {
  PresentationHostProps,
  PresentationKind,
} from '../presentation/types';
import type {ModalWindowProps} from '../modal/ModalWindow';

/**
 * `modalWindow`: a stand-in for the drawn sheets' sibling windows (the native modal host); `null` = none (one shared
 * Modal, as an older binary); absent = the binary's.
 */
export const presentationHostOverride: {
  component?: React.ComponentType<PresentationHostProps>;
  kinds?: ReadonlySet<PresentationKind>;
  modalWindow?: React.ComponentType<ModalWindowProps> | null;
} = {};

/** A component and the kinds it presents; `undefined` puts the binary's host back. */
export function setPresentationHostForTesting(
  next:
    | {
        component: React.ComponentType<PresentationHostProps>;
        kinds: ReadonlySet<PresentationKind>;
      }
    | undefined,
): void {
  delete presentationHostOverride.component;
  delete presentationHostOverride.kinds;
  if (next) {
    presentationHostOverride.component = next.component;
    presentationHostOverride.kinds = next.kinds;
  }
}

/** A stand-in for the drawn sheets' sibling windows (`null`: none, as an older binary); `undefined` puts the binary's back. */
export function setModalWindowForTesting(
  next: React.ComponentType<ModalWindowProps> | null | undefined,
): void {
  if (next === undefined) {
    delete presentationHostOverride.modalWindow;
  } else {
    presentationHostOverride.modalWindow = next;
  }
}
