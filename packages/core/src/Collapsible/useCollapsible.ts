// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useCollapsible.ts
 * @input Uses React useState/use/useId, CollapsibleGroupContext
 * @output Exports useCollapsible hook, CollapsibleConfig,
 *   UseCollapsibleOptions, UseCollapsibleReturn and the trigger and region
 *   prop types a separate button and its region spread
 * @position Reusable hook for collapsible behavior — used by Card, Section, etc.
 *
 * Encapsulates the full collapsible state machine:
 * - Parsing boolean | config into normalized config
 * - Checking for CollapsibleGroup context (group-controlled mode)
 * - Managing internal state for uncontrolled mode
 * - Providing a unified toggle handler
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Collapsible/index.ts (exports)
 * - /packages/core/src/Collapsible/Collapsible.doc.mjs
 *
 * NOTE: Public hooks use the `useXDS` prefix per Astryx naming conventions.
 */

import {useId, useState, use} from 'react';
import {CollapsibleGroupContext} from './CollapsibleGroupContext';

/**
 * Configuration for collapsible behavior.
 */
export type CollapsibleConfig = {
  /** Default open state for uncontrolled usage. @default true */
  defaultIsOpen?: boolean;
  /** Controlled open state. */
  isOpen?: boolean;
  /** Callback when open state changes. */
  onOpenChange?: (isOpen: boolean) => void;
};

export interface UseCollapsibleOptions {
  /**
   * Whether the component is collapsible.
   * - `true` — self-managed, starts open
   * - `{ defaultIsOpen: false }` — self-managed, starts collapsed
   * - `{ isOpen, onOpenChange }` — controlled externally
   */
  isCollapsible?: boolean | CollapsibleConfig;
  /**
   * Unique identifier within an CollapsibleGroup.
   * When present and inside a group, defers state to the group.
   */
  value?: string;
}

/**
 * Props for a separate button that opens and closes the region. While the
 * hook isn't collapsible, the region always shows, so they carry only the
 * pointer.
 */
export interface CollapsibleTriggerProps {
  /** Toggles the region. Absent while the hook isn't collapsible. */
  onClick?: () => void;
  /** Whether the region is open. Absent while the hook isn't collapsible. */
  'aria-expanded'?: boolean;
  /** The region's id, from `regionProps`. */
  'aria-controls': string;
}

/** Props for the element the trigger opens. */
export interface CollapsibleRegionProps {
  /** The id the trigger's `aria-controls` names. */
  id: string;
}

export interface UseCollapsibleReturn {
  /** Whether collapsible behavior is enabled. */
  isEnabled: boolean;
  /** Whether the content is currently open/expanded. */
  isOpen: boolean;
  /** Toggle the open/closed state. */
  toggle: () => void;
  /**
   * Set the open state, for a region whose own close control reports
   * `false`, such as a Drawer's `onOpenChange`.
   */
  setIsOpen: (next: boolean) => void;
  /**
   * Spread on a separate button that opens the region, so it says whether
   * the region is open and points at it.
   */
  triggerProps: CollapsibleTriggerProps;
  /**
   * Spread on the element the trigger opens. The hook writes no hiding: that
   * element decides how it hides.
   */
  regionProps: CollapsibleRegionProps;
}

/**
 * Hook that encapsulates collapsible state management.
 *
 * Supports three modes:
 * 1. **Group-controlled**: When inside a CollapsibleGroup with a `value`, defers to group.
 * 2. **Controlled**: When `isOpen` is provided in config, the parent owns state;
 *    `toggle` only calls `onOpenChange` and never mutates internal state.
 * 3. **Uncontrolled**: Self-managed internal state with optional `defaultIsOpen`.
 *    `onOpenChange`, if supplied, is invoked in addition to the internal update —
 *    it is a notification callback, not a signal that the component is controlled.
 *
 * @example
 * ```
 * const {isEnabled, isOpen, toggle} = useCollapsible({
 *   isCollapsible: true,
 *   value: 'section-1',
 * });
 *
 * // A separate button that opens a region:
 * const details = useCollapsible({isCollapsible: {defaultIsOpen: false}});
 * <Button {...details.triggerProps} label="Details" />
 * <div {...details.regionProps} hidden={!details.isOpen}>…</div>
 * ```
 */
export function useCollapsible(
  options: UseCollapsibleOptions,
): UseCollapsibleReturn {
  const {isCollapsible, value} = options;

  // Check for CollapsibleGroup context
  const group = use(CollapsibleGroupContext);
  const isControlledByGroup = group != null && value != null;

  // Parse config: true → empty config, object → as-is, false/undefined → null
  const config: CollapsibleConfig | null =
    isCollapsible === true ? {} : isCollapsible ? isCollapsible : null;
  const isEnabled = config != null;

  // Internal state for uncontrolled mode
  const [internalIsOpen, setInternalIsOpen] = useState(() => {
    if (isControlledByGroup) {
      return true;
    } // group manages this
    if (config?.isOpen !== undefined) {
      return config.isOpen;
    }
    return config?.defaultIsOpen ?? true;
  });

  // Determine open state from the appropriate source
  let isOpen: boolean;
  if (isControlledByGroup && value != null) {
    isOpen = group.isOpen(value);
  } else if (config?.isOpen !== undefined) {
    isOpen = config.isOpen;
  } else {
    isOpen = internalIsOpen;
  }

  // Toggle handler dispatches to the appropriate controller.
  //
  // Controlled vs uncontrolled is decided by whether `isOpen` was provided —
  // mirroring how `isOpen` is derived above. `onOpenChange` is a notification
  // callback, not a signal of control: an uncontrolled component may still want
  // to observe changes. So in uncontrolled mode we drive internal state AND
  // fire the callback; only in controlled mode do we defer entirely to the
  // parent via the callback.
  const setIsOpen = (next: boolean) => {
    // A hook that isn't collapsible keeps its region shown.
    if (!isEnabled) {
      return;
    }
    if (isControlledByGroup && value != null) {
      if (next !== isOpen) {
        group.toggle(value);
      }
      return;
    }
    // Uncontrolled: internal state is the source of truth, so update it.
    if (config?.isOpen === undefined) {
      setInternalIsOpen(next);
    }
    // Always notify — for both controlled and uncontrolled usage.
    config?.onOpenChange?.(next);
  };
  const toggle = () => setIsOpen(!isOpen);

  // The id stays the same for the hook's life, so `aria-controls` names the
  // region whether or not the region is rendered.
  const regionId = useId();

  return {
    isEnabled,
    isOpen,
    toggle,
    setIsOpen,
    triggerProps: isEnabled
      ? {onClick: toggle, 'aria-expanded': isOpen, 'aria-controls': regionId}
      : {'aria-controls': regionId},
    regionProps: {id: regionId},
  };
}
