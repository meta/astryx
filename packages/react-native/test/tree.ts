// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * react-test-renderer query helpers for library tests (rn-library.md section 3.9). Queries look at host
 * nodes (`View`, `Text`, `TextInput`, …) so a testID passed through several components matches once.
 */
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';

export function isHost(instance: ReactTestInstance): boolean {
  return typeof instance.type === 'string';
}

function hostMatches(
  root: ReactTestInstance,
  predicate: (instance: ReactTestInstance) => boolean,
): ReactTestInstance[] {
  const found = root.findAll(
    instance => isHost(instance) && predicate(instance),
    {deep: true},
  );
  return isHost(root) && predicate(root) && !found.includes(root)
    ? [root, ...found]
    : found;
}

export function queryByTestID(
  root: ReactTestInstance,
  id: string,
): ReactTestInstance | null {
  const found = hostMatches(root, instance => instance.props.testID === id);
  if (found.length > 1) {
    throw new Error(
      `queryByTestID: ${found.length} host nodes carry testID "${id}"`,
    );
  }
  return found[0] ?? null;
}

export function findByTestID(
  root: ReactTestInstance,
  id: string,
): ReactTestInstance {
  const found = queryByTestID(root, id);
  if (!found) {
    throw new Error(`findByTestID: no host node carries testID "${id}"`);
  }
  return found;
}

/** The role a host node exposes: `accessibilityRole`, else `role`. */
export function roleOf(instance: ReactTestInstance): string | undefined {
  return (instance.props.accessibilityRole ?? instance.props.role) as
    string | undefined;
}

export function findAllByRole(
  root: ReactTestInstance,
  role: string,
): ReactTestInstance[] {
  return hostMatches(root, instance => roleOf(instance) === role);
}

/** The concatenated string children of a node and its descendants. */
export function textContent(instance: ReactTestInstance | string): string {
  if (typeof instance === 'string') {
    return instance;
  }
  return instance.children.map(child => textContent(child)).join('');
}

/** The innermost host `Text` whose full text equals the string or matches the RegExp. */
export function findByText(
  root: ReactTestInstance,
  text: string | RegExp,
): ReactTestInstance {
  const matches = (instance: ReactTestInstance) => {
    const content = textContent(instance);
    return typeof text === 'string' ? content === text : text.test(content);
  };
  const candidates = hostMatches(
    root,
    instance => (instance.type as unknown) === 'Text' && matches(instance),
  );
  const innermost = candidates.filter(
    candidate =>
      !candidates.some(
        other => other !== candidate && isAncestor(candidate, other),
      ),
  );
  if (innermost.length === 0) {
    throw new Error(`findByText: no Text matches ${String(text)}`);
  }
  if (innermost.length > 1) {
    throw new Error(
      `findByText: ${innermost.length} Text nodes match ${String(text)}`,
    );
  }
  return innermost[0] as ReactTestInstance;
}

function isAncestor(
  ancestor: ReactTestInstance,
  node: ReactTestInstance,
): boolean {
  for (let current = node.parent; current; current = current.parent) {
    if (current === ancestor) {
      return true;
    }
  }
  return false;
}

function isDisabled(instance: ReactTestInstance): boolean {
  const state = instance.props.accessibilityState as
    {disabled?: boolean} | undefined;
  return (
    instance.props.disabled === true ||
    state?.disabled === true ||
    instance.props['aria-disabled'] === true
  );
}

function closestHandler(
  instance: ReactTestInstance,
  name: string,
): {owner: ReactTestInstance; handler: (...args: unknown[]) => unknown} | null {
  for (
    let current: ReactTestInstance | null = instance;
    current;
    current = current.parent
  ) {
    const handler = current.props[name];
    if (typeof handler === 'function') {
      return {
        owner: current,
        handler: handler as (...args: unknown[]) => unknown,
      };
    }
  }
  return null;
}

/** Calls the nearest `onPress` (the node or an ancestor) inside act(). A disabled target is not pressed. */
export function press(instance: ReactTestInstance): void {
  const found = closestHandler(instance, 'onPress');
  if (!found) {
    throw new Error('press: no onPress on the node or its ancestors');
  }
  if (isDisabled(found.owner) || isDisabled(instance)) {
    return;
  }
  act(() => {
    found.handler({nativeEvent: {}, persist() {}});
  });
}

/** Calls the nearest `onChangeText` inside act(). A non-editable field is not changed. */
export function changeText(instance: ReactTestInstance, text: string): void {
  const found = closestHandler(instance, 'onChangeText');
  if (!found) {
    throw new Error('changeText: no onChangeText on the node or its ancestors');
  }
  if (found.owner.props.editable === false) {
    return;
  }
  act(() => {
    found.handler(text);
  });
}

/**
 * The vector glyphs drawn in a tree: the platform vector view's host instances (their `scene` is the serialised
 * `VectorScene`); the built-in icons draw through it, so an `Icon` is one of these where a PNG `Image` once was.
 */
export function iconGlyphs(root: ReactTestInstance): ReactTestInstance[] {
  return root.findAll(isIconGlyph);
}

/** A drawn glyph's scene, parsed: its shapes carry the icon's paint (`stroke` / `fill` as `#rrggbbaa`) and stroke width. */
export function glyphScene(instance: ReactTestInstance): {
  viewBox: readonly number[] | null;
  shapes: Array<{
    path: number[];
    stroke?: string;
    fill?: string;
    strokeWidth?: number;
    strokeCap?: string;
    strokeJoin?: string;
  }>;
} {
  return JSON.parse(instance.props.scene as string) as ReturnType<
    typeof glyphScene
  >;
}

/** Whether a host instance is a drawn icon glyph (the platform vector view's host; see `iconGlyphs`). */
export function isIconGlyph(node: ReactTestInstance): boolean {
  return isHost(node) && typeof node.props.scene === 'string';
}

/** A drawn glyph's colour: the `#rrggbbaa` paint of its first shape (what `tintColor` was on the PNG mask). */
export function iconTint(instance: ReactTestInstance): string | undefined {
  const [first] = glyphScene(instance).shapes;
  return first?.stroke ?? first?.fill;
}

/**
 * A mouse or trackpad press on every node that listens for pointer events, inside act(): the date family's fields
 * (usePointerKind) turn to their typed field, as when a mouse or trackpad first touches them. Touch is the default.
 */
export function pointWithMouse(root: ReactTestInstance): void {
  act(() => {
    for (const node of root.findAll(
      instance =>
        !isHost(instance) && typeof instance.props.onPointerDown === 'function',
    )) {
      (node.props.onPointerDown as (event: unknown) => void)({
        nativeEvent: {pointerType: 'mouse'},
      });
    }
  });
}
