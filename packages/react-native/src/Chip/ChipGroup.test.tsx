// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChipGroup. These tests check the group's selection wiring, member roles, the scrolling row's gesture-owner
 * registration and touch-frame `owns` — responder- and render-model facts, not device scrolling or screen-reader output.
 */
import React from 'react';
import {I18nManager, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {finger} from '../../test/responder';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {findAllByRole, findByTestID, findByText, press} from '../../test/tree';
import {
  GestureOwnerProvider,
  useGestureOwnerRegistry,
  type GestureOwnerRegistry,
} from '../platform/gestureOwner';
import {
  GestureOwnerViewProvider,
  type GestureOwns,
  type OwnerViewProps,
} from '../platform/gestureOwnerView';
import {Chip} from './Chip';
import {ChipGroup} from './ChipGroup';
import {CHIP_GROUP_CONTRACT} from './ChipGroup.contract';
import {examples} from './ChipGroup.examples';
import {toggledSelection} from '../Token/internal/chipContext';

function group(props: Partial<React.ComponentProps<typeof ChipGroup>> = {}) {
  return (
    <ChipGroup id="g" label="Genres" {...props}>
      <Chip value="jazz" label="Jazz" />
      <Chip value="folk" label="Folk" />
      <Chip value="soul" label="Soul" />
    </ChipGroup>
  );
}

const scrollerOf = (root: ReactTestInstance) =>
  root.findAll(
    node => typeof node.type === 'string' && node.props.horizontal === true,
  )[0] as ReactTestInstance;

describe('ChipGroup', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: ToggleButtonGroup’s defaults (single, md, enabled); wraps by default', () => {
    expect(CHIP_GROUP_CONTRACT.core.type?.default).toBe('single');
    expect(CHIP_GROUP_CONTRACT.core.size?.default).toBe('md');
    expect(CHIP_GROUP_CONTRACT.core.layout?.default).toBe('wrap');
    const tree = renderWithTheme(group());
    expect(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).flexWrap === 'wrap',
      ),
    ).toHaveLength(1);
  });

  it('toggledSelection: single keeps zero or one value; multiple adds and removes', () => {
    expect(toggledSelection('single', [], 'a')).toEqual(['a']);
    expect(toggledSelection('single', ['a'], 'b')).toEqual(['b']);
    expect(toggledSelection('single', ['a'], 'a')).toEqual([]);
    expect(toggledSelection('multiple', ['a'], 'b')).toEqual(['a', 'b']);
    expect(toggledSelection('multiple', ['a', 'b'], 'a')).toEqual(['b']);
  });

  it('multiple: members are checkboxes; a press reports the new list', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      group({type: 'multiple', value: ['jazz'], onChange}),
    );
    const boxes = findAllByRole(tree.root, 'checkbox');
    expect(boxes.map(box => box.props.accessibilityState.checked)).toEqual([
      true,
      false,
      false,
    ]);
    press(boxes[1] as ReactTestInstance);
    expect(onChange).toHaveBeenLastCalledWith(['jazz', 'folk']);
  });

  it('single: members are radios; a press replaces the value', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(group({value: ['jazz'], onChange}));
    const radios = findAllByRole(tree.root, 'radio');
    expect(radios).toHaveLength(3);
    press(radios[2] as ReactTestInstance);
    expect(onChange).toHaveBeenLastCalledWith(['soul']);
  });

  it('without value/onChange the members are plain chips (no selection roles)', () => {
    const tree = renderWithTheme(group());
    expect(findAllByRole(tree.root, 'checkbox')).toHaveLength(0);
    expect(findAllByRole(tree.root, 'radio')).toHaveLength(0);
  });

  it('size and disabled flow to the members; the label is a leading region name', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      group({value: [], onChange, isDisabled: true, size: 'sm'}),
    );
    for (const radio of findAllByRole(tree.root, 'radio')) {
      expectAccessible(radio, {state: {disabled: true}});
      press(radio);
    }
    expect(onChange).not.toHaveBeenCalled();
    expect(findByText(tree.root, 'Genres')).toBeTruthy();
  });

  it('scroll: a horizontal gesture owner that wants only a direction it can still scroll', () => {
    let registry: GestureOwnerRegistry | null = null;
    function Probe() {
      registry = useGestureOwnerRegistry();
      return null;
    }
    const tree = renderWithTheme(
      <GestureOwnerProvider>
        <Probe />
        {group({layout: 'scroll'})}
      </GestureOwnerProvider>,
    );
    const scroller = scrollerOf(tree.root);
    act(() => {
      scroller.props.onLayout({
        nativeEvent: {layout: {width: 200, height: 40, x: 0, y: 0}},
      });
      scroller.props.onContentSizeChange(500, 40);
    });
    finger(scroller, 10, 10, 7);
    expect(registry!.wants(7, 'left')).toBe(true);
    expect(registry!.wants(7, 'right')).toBe(false);
    act(() =>
      scroller.props.onScroll({nativeEvent: {contentOffset: {x: 300, y: 0}}}),
    );
    finger(scroller, 10, 10, 8);
    expect(registry!.wants(8, 'left')).toBe(false);
    expect(registry!.wants(8, 'right')).toBe(true);
  });

  it('scroll: the touch frame owns the directions it can still scroll and marks releasesScroll; a wrapping group owns none', () => {
    const seen: Array<{owns: GestureOwns; releasesScroll?: boolean}> = [];
    function Frame({owns, releasesScroll, ...props}: OwnerViewProps) {
      seen.push({
        owns,
        ...(releasesScroll !== undefined ? {releasesScroll} : null),
      });
      return <View {...props} />;
    }
    const tree = renderWithTheme(
      <GestureOwnerViewProvider component={Frame}>
        {group({layout: 'scroll'})}
      </GestureOwnerViewProvider>,
    );
    const scroller = scrollerOf(tree.root);
    act(() => {
      scroller.props.onLayout({
        nativeEvent: {layout: {width: 200, height: 40, x: 0, y: 0}},
      });
      scroller.props.onContentSizeChange(500, 40);
    });
    expect(seen.at(-1)).toEqual({owns: {left: true}, releasesScroll: true});
    renderWithTheme(
      <GestureOwnerViewProvider component={Frame}>
        {group()}
      </GestureOwnerViewProvider>,
    );
    expect(seen.at(-1)).toEqual({owns: {}, releasesScroll: false});
  });

  it('scroll, right to left: the frame owns the forward (right) drag at the start, reading the reported offset from the left edge', () => {
    const rtl = jest.replaceProperty(I18nManager, 'isRTL', true);
    const seen: GestureOwns[] = [];
    function Frame({owns, releasesScroll, ...props}: OwnerViewProps) {
      seen.push(owns);
      expect(releasesScroll).toBe(true);
      return <View {...props} />;
    }
    const tree = renderWithTheme(
      <GestureOwnerViewProvider component={Frame}>
        {group({layout: 'scroll'})}
      </GestureOwnerViewProvider>,
    );
    const scroller = scrollerOf(tree.root);
    const metrics = (x: number) => ({
      contentOffset: {x, y: 0},
      contentSize: {width: 500, height: 40},
      layoutMeasurement: {width: 200, height: 40},
    });
    act(() => {
      scroller.props.onLayout({
        nativeEvent: {layout: {width: 200, height: 40, x: 0, y: 0}},
      });
      scroller.props.onContentSizeChange(500, 40);
    });
    expect(seen.at(-1)).toEqual({right: true});
    // The start, as React Native reports it right to left: the range (300).
    act(() => scroller.props.onScroll({nativeEvent: metrics(300)}));
    expect(seen.at(-1)).toEqual({right: true});
    act(() => scroller.props.onScroll({nativeEvent: metrics(150)}));
    expect(seen.at(-1)).toEqual({left: true, right: true});
    act(() => scroller.props.onScroll({nativeEvent: metrics(0)}));
    expect(seen.at(-1)).toEqual({left: true});
    rtl.restore();
  });

  it('base props: id → testID/nativeID on the frame; isHidden hides it', () => {
    expect(
      findByTestID(renderWithTheme(group()).root, 'g').props.nativeID,
    ).toBe('g');
    expect(
      flattenedStyle(
        findByTestID(renderWithTheme(group({isHidden: true})).root, 'g'),
      ).display,
    ).toBe('none');
  });
});
