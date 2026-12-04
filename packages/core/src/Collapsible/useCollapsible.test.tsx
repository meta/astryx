// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useCollapsible.test.tsx
 * @input Uses vitest, @testing-library/react, CollapsibleGroupContext
 * @output Unit tests for useCollapsible hook
 * @position Testing; validates config parsing, the three-mode state
 *   machine (group-controlled / controlled / uncontrolled), and the trigger
 *   and region props a separate button spreads
 */

import {describe, it, expect, vi} from 'vitest';
import type {ReactNode} from 'react';
import {act, renderHook} from '@testing-library/react';
import {useCollapsible} from './useCollapsible';
import {
  CollapsibleGroupContext,
  type CollapsibleGroupContextValue,
} from './CollapsibleGroupContext';

// =============================================================================
// Helpers
// =============================================================================

function withGroup(group: CollapsibleGroupContextValue) {
  return function GroupWrapper({children}: {children: ReactNode}) {
    return (
      <CollapsibleGroupContext value={group}>
        {children}
      </CollapsibleGroupContext>
    );
  };
}

// =============================================================================
// Config parsing
// =============================================================================

describe('useCollapsible — config parsing', () => {
  it('treats isCollapsible=true as an enabled config that starts open', () => {
    const {result} = renderHook(() => useCollapsible({isCollapsible: true}));

    expect(result.current.isEnabled).toBe(true);
    expect(result.current.isOpen).toBe(true);
  });

  it('is disabled when isCollapsible is undefined', () => {
    const {result} = renderHook(() => useCollapsible({}));

    expect(result.current.isEnabled).toBe(false);
  });

  it('is disabled when isCollapsible is false', () => {
    const {result} = renderHook(() => useCollapsible({isCollapsible: false}));

    expect(result.current.isEnabled).toBe(false);
  });

  it('treats an object config as enabled', () => {
    const {result} = renderHook(() => useCollapsible({isCollapsible: {}}));

    expect(result.current.isEnabled).toBe(true);
    expect(result.current.isOpen).toBe(true);
  });

  it('starts closed when defaultIsOpen is false', () => {
    const {result} = renderHook(() =>
      useCollapsible({isCollapsible: {defaultIsOpen: false}}),
    );

    expect(result.current.isEnabled).toBe(true);
    expect(result.current.isOpen).toBe(false);
  });
});

// =============================================================================
// Uncontrolled mode
// =============================================================================

describe('useCollapsible — uncontrolled mode', () => {
  it('toggle flips the state open → closed → open', () => {
    const {result} = renderHook(() => useCollapsible({isCollapsible: true}));

    act(() => {
      result.current.toggle();
    });
    expect(result.current.isOpen).toBe(false);

    act(() => {
      result.current.toggle();
    });
    expect(result.current.isOpen).toBe(true);
  });

  it('toggle updates internal state AND notifies onOpenChange', () => {
    // onOpenChange without isOpen is a notification callback, not a signal
    // that the component is controlled.
    const onOpenChange = vi.fn();
    const {result} = renderHook(() =>
      useCollapsible({isCollapsible: {onOpenChange}}),
    );

    act(() => {
      result.current.toggle();
    });
    expect(result.current.isOpen).toBe(false);
    expect(onOpenChange).toHaveBeenNthCalledWith(1, false);

    act(() => {
      result.current.toggle();
    });
    expect(result.current.isOpen).toBe(true);
    expect(onOpenChange).toHaveBeenNthCalledWith(2, true);
  });
});

// =============================================================================
// Controlled mode
// =============================================================================

describe('useCollapsible — controlled mode', () => {
  it('renders the isOpen prop and only notifies on toggle, never self-toggles', () => {
    const onOpenChange = vi.fn();
    const {result} = renderHook(() =>
      useCollapsible({isCollapsible: {isOpen: true, onOpenChange}}),
    );

    expect(result.current.isOpen).toBe(true);

    act(() => {
      result.current.toggle();
    });

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    // The parent owns the state — nothing changed internally.
    expect(result.current.isOpen).toBe(true);
  });

  it('reports the inverse of a closed controlled state', () => {
    const onOpenChange = vi.fn();
    const {result} = renderHook(() =>
      useCollapsible({isCollapsible: {isOpen: false, onOpenChange}}),
    );

    expect(result.current.isOpen).toBe(false);

    act(() => {
      result.current.toggle();
    });

    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(result.current.isOpen).toBe(false);
  });

  it('tolerates a controlled config without onOpenChange', () => {
    const {result} = renderHook(() =>
      useCollapsible({isCollapsible: {isOpen: true}}),
    );

    act(() => {
      result.current.toggle(); // must not throw
    });

    expect(result.current.isOpen).toBe(true);
  });
});

// =============================================================================
// Group mode
// =============================================================================

describe('useCollapsible — group mode', () => {
  it('reads isOpen from the group for its own value', () => {
    const group: CollapsibleGroupContextValue = {
      isOpen: vi.fn((value: string) => value === 'a'),
      toggle: vi.fn(),
    };

    const {result: itemA} = renderHook(
      () => useCollapsible({isCollapsible: true, value: 'a'}),
      {wrapper: withGroup(group)},
    );
    const {result: itemB} = renderHook(
      () => useCollapsible({isCollapsible: true, value: 'b'}),
      {wrapper: withGroup(group)},
    );

    expect(itemA.current.isOpen).toBe(true);
    expect(itemB.current.isOpen).toBe(false);
    expect(group.isOpen).toHaveBeenCalledWith('a');
    expect(group.isOpen).toHaveBeenCalledWith('b');
  });

  it('toggle defers to the group and skips local state and onOpenChange', () => {
    const onOpenChange = vi.fn();
    const group: CollapsibleGroupContextValue = {
      isOpen: vi.fn(() => true),
      toggle: vi.fn(),
    };
    const {result} = renderHook(
      () => useCollapsible({isCollapsible: {onOpenChange}, value: 'a'}),
      {wrapper: withGroup(group)},
    );

    act(() => {
      result.current.toggle();
    });

    expect(group.toggle).toHaveBeenCalledTimes(1);
    expect(group.toggle).toHaveBeenCalledWith('a');
    // Group owns the state: the config callback is not invoked and the open
    // state still comes from the group.
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(result.current.isOpen).toBe(true);
  });

  it('falls back to standalone state inside a group when no value is given', () => {
    const group: CollapsibleGroupContextValue = {
      isOpen: vi.fn(() => false),
      toggle: vi.fn(),
    };
    const {result} = renderHook(() => useCollapsible({isCollapsible: true}), {
      wrapper: withGroup(group),
    });

    // Standalone default: open.
    expect(result.current.isOpen).toBe(true);

    act(() => {
      result.current.toggle();
    });

    expect(result.current.isOpen).toBe(false);
    expect(group.toggle).not.toHaveBeenCalled();
  });
});

// =============================================================================
// Trigger and region props for a separate button
// =============================================================================

describe('useCollapsible — trigger and region props', () => {
  it('gives a separate button its expanded state and a pointer at the region', () => {
    const {result} = renderHook(() =>
      useCollapsible({isCollapsible: {defaultIsOpen: false}}),
    );

    const {triggerProps, regionProps} = result.current;
    expect(triggerProps['aria-expanded']).toBe(false);
    expect(regionProps.id).not.toBe('');
    expect(triggerProps['aria-controls']).toBe(regionProps.id);

    act(() => {
      result.current.triggerProps.onClick?.();
    });
    expect(result.current.isOpen).toBe(true);
    expect(result.current.triggerProps['aria-expanded']).toBe(true);
  });

  it('gives a trigger no open state and no click while the hook is not collapsible', () => {
    const {result} = renderHook(() => useCollapsible({isCollapsible: false}));

    // The region always shows, so the trigger announces no open or closed
    // state, and it still points at the region.
    expect(result.current.triggerProps).toEqual({
      'aria-controls': result.current.regionProps.id,
    });
    expect(result.current.regionProps.id).not.toBe('');
  });

  it('keeps the region shown through setIsOpen and toggle while the hook is not collapsible', () => {
    const {result} = renderHook(() => useCollapsible({isCollapsible: false}));

    act(() => result.current.setIsOpen(false));
    expect(result.current.isOpen).toBe(true);
    act(() => result.current.toggle());
    expect(result.current.isOpen).toBe(true);
  });

  it('keeps the same region id across renders', () => {
    const {result, rerender} = renderHook(() =>
      useCollapsible({isCollapsible: {defaultIsOpen: false}}),
    );
    const firstId = result.current.regionProps.id;

    act(() => {
      result.current.toggle();
    });
    rerender();

    expect(result.current.regionProps.id).toBe(firstId);
    expect(result.current.triggerProps['aria-controls']).toBe(firstId);
  });

  it('opens and closes through setIsOpen when uncontrolled, and notifies', () => {
    const onOpenChange = vi.fn();
    const {result} = renderHook(() =>
      useCollapsible({isCollapsible: {defaultIsOpen: false, onOpenChange}}),
    );

    act(() => {
      result.current.setIsOpen(true);
    });
    expect(result.current.isOpen).toBe(true);
    expect(onOpenChange).toHaveBeenLastCalledWith(true);

    act(() => {
      result.current.setIsOpen(false);
    });
    expect(result.current.isOpen).toBe(false);
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('only reports through onOpenChange when the caller controls the state', () => {
    const onOpenChange = vi.fn();
    const {result} = renderHook(() =>
      useCollapsible({isCollapsible: {isOpen: false, onOpenChange}}),
    );

    act(() => {
      result.current.setIsOpen(true);
    });
    act(() => {
      result.current.triggerProps.onClick?.();
    });

    expect(onOpenChange).toHaveBeenNthCalledWith(1, true);
    expect(onOpenChange).toHaveBeenNthCalledWith(2, true);
    // The caller owns the state: it stays closed until the caller opens it.
    expect(result.current.isOpen).toBe(false);
    expect(result.current.triggerProps['aria-expanded']).toBe(false);
  });

  it('asks the group to change only when setIsOpen differs from its state', () => {
    const group: CollapsibleGroupContextValue = {
      isOpen: vi.fn(() => true),
      toggle: vi.fn(),
    };
    const {result} = renderHook(
      () => useCollapsible({isCollapsible: true, value: 'a'}),
      {wrapper: withGroup(group)},
    );

    act(() => {
      result.current.setIsOpen(true);
    });
    expect(group.toggle).not.toHaveBeenCalled();

    act(() => {
      result.current.setIsOpen(false);
    });
    expect(group.toggle).toHaveBeenCalledTimes(1);
    expect(group.toggle).toHaveBeenCalledWith('a');
  });
});
