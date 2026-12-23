// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ScrollableArea — a native scroll viewport on one or both logical axes (core ScrollableArea).
 * @input axis, label, overscroll, stickyContainment, padding (+ inline/block and start/end edges), isFullBleed,
 *   children; id/isHidden
 * @output a ScrollView (vertical for `block`, horizontal for `inline`, a horizontal one inside a vertical one for
 *   `both`) whose content box carries the padding
 * @position a bounded region whose content may overflow: a code sample, a wide table, a long list of settings
 * RN/system control: React Native `ScrollView`, the platform scroll view (UIScrollView / Android ScrollView and
 * HorizontalScrollView; Android scrolls one axis per view, hence the nesting for `both`). It measures its viewport
 * and content; while the content overflows a requested axis, `label` names the area (read first, B04's group pattern).
 * Composition: children render as given; `isFullBleed` cancels the inline padding of the B03 StackContext container.
 */
import React from 'react';
import {ScrollView} from 'react-native';
import {OwnedScrollView} from '../internal/OwnedScrollView';
import type {LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import {RegionName, textContent} from '../Layout/internal/content';
import {useLogicalPadding} from '../Layout/internal/spacing';
import {useParentStack} from '../Stack/internal/StackFrame';
import {useScrollableAreaStyles} from './ScrollableArea.styles';
import type {ScrollableAreaCoreProps} from './ScrollableArea.contract';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {KEYBOARD_PERSIST_TAPS} from '../internal/scroll/keyboardTaps';

export type ScrollableAreaProps = ScrollableAreaCoreProps & RNBaseProps;

interface Size {
  readonly width: number;
  readonly height: number;
}
const NONE: Size = {width: 0, height: 0};

export function ScrollableArea({
  axis = 'block',
  label,
  overscroll = 'allow',
  stickyContainment = 'whenScrollable',
  padding = 0,
  paddingInline,
  paddingInlineStart,
  paddingInlineEnd,
  paddingBlock,
  paddingBlockStart,
  paddingBlockEnd,
  isFullBleed = false,
  children,
  ...base
}: ScrollableAreaProps): React.JSX.Element {
  useInspectable('ScrollableArea', base);
  const s = useScrollableAreaStyles();
  const stack = useParentStack();
  const {style} = useLogicalPadding({
    padding,
    paddingInline,
    paddingInlineStart,
    paddingInlineEnd,
    paddingBlock,
    paddingBlockStart,
    paddingBlockEnd,
  });
  const [viewport, setViewport] = React.useState<Size>(NONE);
  const [content, setContent] = React.useState<Size>(NONE);
  // Neither has a React Native equivalent (see gaps): accepted on purpose, and the omission is listed, not hidden.
  // eslint-disable-next-line no-void -- read on purpose (see above)
  void overscroll;
  // eslint-disable-next-line no-void -- read on purpose (see above)
  void stickyContainment;
  const onLayout = React.useCallback((event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    setViewport(previous =>
      previous.width === width && previous.height === height
        ? previous
        : {width, height},
    );
  }, []);
  const onContentWidth = React.useCallback(
    (width: number) =>
      setContent(previous =>
        previous.width === width ? previous : {...previous, width},
      ),
    [],
  );
  const onContentHeight = React.useCallback(
    (_: number, height: number) =>
      setContent(previous =>
        previous.height === height ? previous : {...previous, height},
      ),
    [],
  );
  const blockOverflows =
    (axis === 'block' || axis === 'both') && content.height > viewport.height;
  const inlineOverflows =
    (axis === 'inline' || axis === 'both') && content.width > viewport.width;
  const isScrollable = blockOverflows || inlineOverflows;
  const bleed =
    isFullBleed && stack
      ? {marginStart: -stack.padding.start, marginEnd: -stack.padding.end}
      : undefined;
  const baseProps = baseTargetProps(base);
  const body = (
    <>
      {isScrollable && <RegionName label={label} />}
      {textContent(children)}
    </>
  );
  const viewportStyle = [s.viewport, bleed, baseProps.style];
  if (axis === 'both') {
    return (
      <ScrollView
        {...KEYBOARD_PERSIST_TAPS}
        {...baseProps}
        style={viewportStyle}
        contentContainerStyle={s.content}
        onLayout={onLayout}
        onContentSizeChange={onContentHeight}
        nestedScrollEnabled>
        <OwnedScrollView
          horizontal
          contentContainerStyle={[s.content, ...style]}
          onContentSizeChange={onContentWidth}
          nestedScrollEnabled>
          {body}
        </OwnedScrollView>
      </ScrollView>
    );
  }
  const horizontal = axis === 'inline';
  return (
    <OwnedScrollView
      {...baseProps}
      horizontal={horizontal}
      style={viewportStyle}
      contentContainerStyle={[s.content, ...style]}
      onLayout={onLayout}
      onContentSizeChange={horizontal ? onContentWidth : onContentHeight}
      nestedScrollEnabled>
      {body}
    </OwnedScrollView>
  );
}
