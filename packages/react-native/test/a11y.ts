// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Accessibility assertions for library tests (rn-library.md section 3.9). They check the properties a
 * view sets (role, label, hint, state, value, accessible) on host nodes. They do not show what
 * VoiceOver or TalkBack read; that is an integrator wave gate.
 */
import type {ReactTestInstance} from 'react-test-renderer';
import {isHost, roleOf} from './tree';

export interface ExpectedAccessibility {
  role?: string;
  label?: string | RegExp;
  hint?: string;
  /** Subset of the merged accessibilityState / aria-* state. */
  state?: Record<string, unknown>;
  /** Subset of the merged accessibilityValue / aria-value* value. */
  value?: Record<string, unknown>;
  accessible?: boolean;
}

const ARIA_STATE: Record<string, string> = {
  'aria-busy': 'busy',
  'aria-checked': 'checked',
  'aria-disabled': 'disabled',
  'aria-expanded': 'expanded',
  'aria-selected': 'selected',
};
const ARIA_VALUE: Record<string, string> = {
  'aria-valuemax': 'max',
  'aria-valuemin': 'min',
  'aria-valuenow': 'now',
  'aria-valuetext': 'text',
};

/** The accessibility properties a host node exposes, with aria-* props folded in. */
export function accessibilityOf(instance: ReactTestInstance): {
  role?: string;
  label?: string;
  hint?: string;
  state: Record<string, unknown>;
  value: Record<string, unknown>;
  accessible?: boolean;
} {
  const props = instance.props as Record<string, unknown>;
  const state: Record<string, unknown> = {
    ...(props.accessibilityState as object | undefined),
  };
  const value: Record<string, unknown> = {
    ...(props.accessibilityValue as object | undefined),
  };
  for (const [aria, key] of Object.entries(ARIA_STATE)) {
    if (props[aria] !== undefined) {
      state[key] = props[aria];
    }
  }
  for (const [aria, key] of Object.entries(ARIA_VALUE)) {
    if (props[aria] !== undefined) {
      value[key] = props[aria];
    }
  }
  const result: ReturnType<typeof accessibilityOf> = {state, value};
  const role = roleOf(instance);
  const label = (props.accessibilityLabel ?? props['aria-label']) as
    string | undefined;
  const hint = props.accessibilityHint as string | undefined;
  if (role !== undefined) {
    result.role = role;
  }
  if (label !== undefined) {
    result.label = label;
  }
  if (hint !== undefined) {
    result.hint = hint;
  }
  if (props.accessible !== undefined) {
    result.accessible = props.accessible as boolean;
  }
  return result;
}

export function expectAccessible(
  instance: ReactTestInstance,
  expected: ExpectedAccessibility,
): void {
  if (!isHost(instance)) {
    throw new Error(
      'expectAccessible: pass a host node (findByTestID / findAllByRole return one)',
    );
  }
  const actual = accessibilityOf(instance);
  if (expected.role !== undefined) {
    expect(actual.role).toBe(expected.role);
  }
  if (expected.label instanceof RegExp) {
    expect(actual.label).toMatch(expected.label);
  } else if (expected.label !== undefined) {
    expect(actual.label).toBe(expected.label);
  }
  if (expected.hint !== undefined) {
    expect(actual.hint).toBe(expected.hint);
  }
  if (expected.state !== undefined) {
    expect(actual.state).toMatchObject(expected.state);
  }
  if (expected.value !== undefined) {
    expect(actual.value).toMatchObject(expected.value);
  }
  if (expected.accessible !== undefined) {
    expect(actual.accessible).toBe(expected.accessible);
  }
}

function hiddenFromAccessibility(instance: ReactTestInstance): boolean {
  for (
    let current: ReactTestInstance | null = instance;
    current;
    current = current.parent
  ) {
    const props = current.props as Record<string, unknown>;
    if (
      props.accessibilityElementsHidden === true ||
      props.importantForAccessibility === 'no-hide-descendants' ||
      props['aria-hidden'] === true
    ) {
      return true;
    }
  }
  return false;
}

/** The host nodes a screen reader can focus as one element (`accessible`, not hidden). */
export function focusableNodes(root: ReactTestInstance): ReactTestInstance[] {
  const nodes = root.findAll(
    instance =>
      isHost(instance) &&
      instance.props.accessible === true &&
      !hiddenFromAccessibility(instance),
    {deep: true},
  );
  return isHost(root) &&
    root.props.accessible === true &&
    !hiddenFromAccessibility(root) &&
    !nodes.includes(root)
    ? [root, ...nodes]
    : nodes;
}

/** Exactly one focusable element under `root` (one control = one stop for a screen reader). */
export function expectSingleFocusable(root: ReactTestInstance): void {
  const nodes = focusableNodes(root);
  if (nodes.length !== 1) {
    throw new Error(
      `expectSingleFocusable: expected 1 focusable node, found ${nodes.length}${nodes.length ? ` (${nodes.map(node => `${String(node.type)}${node.props.testID ? `#${node.props.testID}` : ''}`).join(', ')})` : ''}`,
    );
  }
}
