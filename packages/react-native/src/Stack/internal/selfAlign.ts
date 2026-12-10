// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Stack/internal/selfAlign.ts
 * @input The nearest enclosing stack (StackContext), if any
 * @output A content-width part's own cross-axis alignment: `alignSelf: 'flex-start'` only where its parent would
 *   stretch it, otherwise nothing, so the parent's alignment (hAlign, vAlign, alignItems) places the part
 * @position The one rule behind every part that is as wide (or tall) as its content: Badge, Chip, Token, Kbd,
 *   Citation, Spinner, IconBadge, AvatarRing, AvatarGroup, CheckboxInput, CodeBlock (`width="content"`), ButtonGroup,
 *   the DropdownMenu trigger anchor, ChatDictationButton, ToggleButton and the Button family (ButtonFrame,
 *   NativeButtonFrame, PasteButton). docs/architecture/content-width-alignment.md explains the rule and its limit.
 *
 * Why `flex-start` at all: a React Native View is a column whose children stretch across it (`alignItems: 'stretch'`),
 * so a pill or a button placed straight in a View would be as wide as the screen. `alignSelf: 'flex-start'` is the only
 * wrapper-free way to keep its content width there (Yoga 0.88 parses `width: 'fit-content'` but resolves it as `auto`,
 * so the child still stretches; auto margins move the child and push a row's siblings). But `alignSelf` also overrides
 * the parent's own alignment, so it is set only where that alignment is `stretch`:
 * - in a library stack (HStack, VStack, Stack, Center, Toolbar, EmptyState, the Layout and Card regions …) the part
 *   reads the stack's cross alignment: `stretch` → flex-start (hug, as before); anything else → no alignSelf;
 * - outside any library stack the parent is a plain View, whose direction and alignment a child cannot read: the
 *   part assumes React Native's default (a stretching column) and hugs. In a plain View that centres or end-aligns its
 *   children, or in a plain row, place the part in a library stack with the alignment, or give it `style={{alignSelf}}`
 *   (the caller's style comes last and wins).
 */
import type {ViewStyle} from 'react-native';
import {useParentStack, type StackContextValue} from './StackFrame';

/** The hug: keeps a stretching parent from widening (a column) or heightening (a row) a content-sized part. */
export const HUG_CONTENT: ViewStyle = {alignSelf: 'flex-start'};

/**
 * Whether the parent stretches its children across its cross axis: a library stack whose cross alignment is
 * `stretch`, or no library stack at all (a plain View, React Native's stretching column by default).
 */
export function parentStretches(stack: StackContextValue | null): boolean {
  return stack === null || stack.alignItems === 'stretch';
}

/** The self-alignment for a content-sized part under this stack: the hug where the parent stretches, else null. */
export function contentAlignSelf(
  stack: StackContextValue | null,
): ViewStyle | null {
  return parentStretches(stack) ? HUG_CONTENT : null;
}

/** contentAlignSelf for the nearest enclosing stack. */
export function useContentAlignSelf(): ViewStyle | null {
  return contentAlignSelf(useParentStack());
}
