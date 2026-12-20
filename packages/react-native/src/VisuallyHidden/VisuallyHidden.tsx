// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * VisuallyHidden — words for screen readers that take no space and paint nothing (core VisuallyHidden).
 * @input children (the words); isHeading (the heading trait: a screen's or region's name); id/isHidden
 * @output One RN Text: an accessibility element of its own, 1 × 1, absolutely positioned, transparent
 * @position A group's name, read first: the leading child of an `accessible={false}` container whose items
 *   stay separate elements (a container's accessibilityLabel does not name or merge its children,
 *   so the group name is this element). Also supplementary words beside visible content.
 * RN/system control: RN `Text` (no system "screen-reader only" view exists). Not a live region: core's
 *   `as`/aria-live are web-only; announcements go through useAnnounceOnChange. Never put a press target inside.
 * Composition: none. Inside a parent Text it becomes a span of that Text (see the examples' gaps). A hidden heading
 *   is `isHeading`, not a Heading child: a View nested in this Text is dropped from the iOS accessibility tree.
 */
import React from 'react';
import {Platform, Text} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import type {VisuallyHiddenCoreProps} from './VisuallyHidden.contract';
import {useVisuallyHiddenStyles} from './VisuallyHidden.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type VisuallyHiddenProps = VisuallyHiddenCoreProps & RNBaseProps;

export function VisuallyHidden({
  children,
  id,
  isHidden,
  isHeading = false,
}: VisuallyHiddenProps): React.JSX.Element {
  const inspectBase = {
    ...(id !== undefined ? {id} : null),
    ...(isHidden !== undefined ? {isHidden} : null),
  };
  useInspectable('VisuallyHidden', inspectBase);
  const styles = useVisuallyHiddenStyles();
  const base = baseTargetProps(inspectBase);
  // A screen reader stops here (a group name must be its own stop); keyboard focus does not. On Android `accessible`
  // makes the view focusable, so Tab would stop on it; `screenReaderFocusable` makes it a TalkBack stop only (API 28+).
  // No accessibilityLabel: the words are the element's text, so they are read as written.
  const stop =
    Platform.OS === 'android'
      ? {accessible: false, screenReaderFocusable: !isHidden}
      : {accessible: !isHidden};
  return (
    <Text
      {...base}
      {...stop}
      {...(isHeading ? {accessibilityRole: 'header' as const} : null)}
      style={[styles.root.clip, base.style]}>
      {children}
    </Text>
  );
}
