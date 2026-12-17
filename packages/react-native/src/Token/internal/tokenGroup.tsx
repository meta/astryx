// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Token group — TokenGroup: a named set of selectable tokens, single or multiple selection, wrapping or in one scrolling row.
 * @input children (Chip elements with `value`), label, type, value, onChange, size, isDisabled, layout; id/isHidden
 * @output the chips with `space.s2` gaps, wrapping or in a horizontal scroller; with value/onChange the members are
 *   filter chips (checkboxes, or radios when single) whose presses change the selected values
 * @position filter bars under a search field, prompt suggestions above a composer, category rows on a map sheet
 * RN/system control: React Native horizontal `ScrollView` for the scrolling row; a wrapping View otherwise.
 * Gesture ownership: the scrolling row is a horizontal owner through OwnedScrollView, and the
 *   frame a touch frame owning only the directions it can still scroll, so at its leading
 *   edge a swipe toward it is released to a navigator's back swipe.
 * Composition: members read the group through a context (selection, size, disabled); the label is a leading
 *   VisuallyHidden region name, read before the first chip.
 */
import React from 'react';
import {View} from 'react-native';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
} from 'react-native';
import type {RNBaseProps} from '../../contract/base';
import {baseTargetProps} from '../../internal/base';
import {logicalOffsetFromScrollEvent} from '../../internal/horizontalScrollOffset';
import {OwnedScrollView} from '../../internal/OwnedScrollView';
import {RegionName} from '../../Layout/internal/content';
import {resolveBackGesture, useDragOwner} from '../../platform/dragOwner';
import {NO_OWNS, scrollOwns} from '../../platform/gestureOwnerView';
import {useAstryx} from '../../theme/useAstryx';
import type {TokenGroupCoreProps} from '../TokenGroup';
import {useTokenGroupStyles} from './tokenGroup.styles';
import {
  ChipGroupContext,
  toggledSelection,
  type ChipGroupContextValue,
} from './chipContext';
import {reportUnsupportedNames} from '../../../platform/src/unsupportedNames';

/** The group's props, plus the component name the drag owner's warnings use. */
export type TokenGroupViewProps = TokenGroupCoreProps &
  RNBaseProps & {
    inspectName: 'TokenGroup';
  };

/** Within this of a scroll edge counts as at the edge (sub-pixel rounding). */
const EDGE_EPSILON = 0.5;

export function TokenGroupView(props: TokenGroupViewProps): React.JSX.Element {
  reportUnsupportedNames('TokenGroupCoreProps', props);
  const {
    inspectName,
    children,
    label,
    type = 'single',
    value,
    onChange,
    size = 'md',
    isDisabled = false,
    layout = 'wrap',
    backGesture,
    ...base
  } = props;
  const s = useTokenGroupStyles();
  const a = useAstryx();
  const [extent, setExtent] = React.useState({
    offset: 0,
    viewport: 0,
    content: 0,
  });
  const update = (patch: Partial<typeof extent>) =>
    setExtent(current => {
      const next = {...current, ...patch};
      return next.offset === current.offset &&
        next.viewport === current.viewport &&
        next.content === current.content
        ? current
        : next;
    });
  const values = React.useMemo(() => value ?? [], [value]);
  const isSelectable = value !== undefined && onChange !== undefined;
  const context = React.useMemo<ChipGroupContextValue>(
    () => ({
      type,
      isSelectable,
      selected: new Set(values),
      size,
      isDisabled,
      toggle: member => onChange?.(toggledSelection(type, values, member)),
    }),
    [type, isSelectable, values, size, isDisabled, onChange],
  );

  const baseProps = baseTargetProps(base);
  const range = extent.content - extent.viewport;
  // One declaration (platform/dragOwner); the scroll view inside does the JavaScript protocol (OwnedScrollView).
  // a11y-alternative: the drag only scrolls the ScrollView, which the screen reader scrolls with its own actions.
  const drag = useDragOwner({
    owns:
      layout === 'scroll' && range > EDGE_EPSILON
        ? scrollOwns({
            canScrollPrev: extent.offset > EDGE_EPSILON,
            canScrollNext: extent.offset < range - EDGE_EPSILON,
            isRTL: a.isRTL,
          })
        : NO_OWNS,
    releasesScroll: layout === 'scroll',
    // A scrolling row declares its own default, so an enclosing BackGestureView's value does not reach it.
    backGesture:
      resolveBackGesture(inspectName, backGesture) ??
      (layout === 'scroll' ? 'atLeadingEdge' : undefined),
    isRTL: a.isRTL,
  });
  const OwnerView = drag.Frame;
  const body =
    layout === 'scroll' ? (
      <OwnedScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onLayout={(event: LayoutChangeEvent) =>
          update({viewport: event.nativeEvent.layout.width})
        }
        onContentSizeChange={(width: number) => update({content: width})}
        // The offset from the start edge (internal/horizontalScrollOffset: React Native reports it from the left).
        onScroll={(event: NativeSyntheticEvent<NativeScrollEvent>) =>
          update({
            offset: logicalOffsetFromScrollEvent(event.nativeEvent, a.isRTL),
          })
        }
        contentContainerStyle={s.row}>
        {children}
      </OwnedScrollView>
    ) : (
      <View style={s.wrap}>{children}</View>
    );
  return (
    <ChipGroupContext.Provider value={context}>
      <OwnerView
        {...drag.frameProps}
        accessible={false}
        {...baseProps}
        style={[s.root, baseProps.style]}>
        <RegionName label={label} />
        {body}
      </OwnerView>
    </ChipGroupContext.Provider>
  );
}
