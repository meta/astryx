// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * useDragOwner (platform/dragOwner): one declaration feeds the JS protocol and the native touch frame. Defaults per
 * component (Resizable and Slider own the screen edge too; the swipe row, scrollers and Calendar do not) and the
 * `backGesture` declaration (and its deprecated `isBackSwipeAllowed`). Render- and responder-model facts only; what a native frame does is the bridge's evidence.
 */
import React from 'react';
import {View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID} from '../../test/tree';
import {BackGestureView} from '../../platform/src/BackGestureView';
import {Calendar} from '../Calendar/Calendar';
import {Carousel} from '../Carousel/Carousel';
import {ChipGroup} from '../Chip/ChipGroup';
import {Pager} from '../Pager/Pager';
import {Item} from '../Item/Item';
import type {ItemSwipeAction} from '../Item/itemSwipe';
import {LayerProvider} from '../Layer/LayerProvider';
import {ResizeHandle} from '../Resizable/ResizeHandle';
import type {ResizableProps} from '../Resizable/ResizeHandle.contract';
import {Slider} from '../Slider/Slider';
import {resolveBackGesture, useDragOwner} from './dragOwner';
import {createGestureOwnerRegistry, GestureOwnerContext} from './gestureOwner';
import {GestureOwnerViewProvider} from './gestureOwnerView';
import type {GestureOwns, OwnerViewProps} from './gestureOwnerView';

jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const mounted: renderer.ReactTestRenderer[] = [];
function mount(node: React.ReactElement) {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
}
afterEach(() => act(() => mounted.splice(0).forEach(tree => tree.unmount())));

/** A provided frame that records what each owner hands it, by testID. */
function recordingFrame() {
  const seen = new Map<
    string,
    {
      owns: GestureOwns;
      releasesScroll: boolean;
      ownsEdge: boolean;
      backGesture?: string;
    }
  >();
  function Frame({
    owns,
    releasesScroll,
    ownsEdge,
    backGesture,
    depth: _depth,
    ref,
    ...props
  }: OwnerViewProps): React.JSX.Element {
    seen.set(props.testID ?? 'frame', {
      owns,
      releasesScroll: releasesScroll === true,
      ownsEdge: ownsEdge === true,
      ...(backGesture !== undefined ? {backGesture} : null),
    });
    return <View ref={ref} {...props} />;
  }
  return {Frame, seen};
}

const REGION: ResizableProps = {
  _direction: 'horizontal',
  _size: 200,
  _minSizePx: 100,
  _maxSizePx: 400,
  _onResizeStart: () => undefined,
  _onResizeMove: () => undefined,
  _onResizeEnd: () => undefined,
};

describe('useDragOwner', () => {
  function Probe({
    onOwner,
    ...options
  }: Parameters<typeof useDragOwner>[0] & {
    onOwner: (owner: ReturnType<typeof useDragOwner>) => void;
  }) {
    const owner = useDragOwner(options);
    onOwner(owner);
    return (
      <owner.Frame {...owner.frameProps} {...owner.touchProps} testID="probe" />
    );
  }

  it('feeds the frame and the JS registry from one declaration', () => {
    const registry = createGestureOwnerRegistry();
    const {Frame, seen} = recordingFrame();
    let owner: ReturnType<typeof useDragOwner> | null = null;
    const tree = mount(
      <GestureOwnerContext.Provider value={registry}>
        <GestureOwnerViewProvider component={Frame}>
          <Probe
            owns={{left: true, right: true}}
            ownsEdge
            onOwner={o => (owner = o)}
          />
        </GestureOwnerViewProvider>
      </GestureOwnerContext.Provider>,
    );
    expect(seen.get('probe')).toEqual({
      owns: {left: true, right: true},
      releasesScroll: false,
      ownsEdge: true,
    });
    act(() =>
      findByTestID(tree.root, 'probe').props.onTouchStart({
        nativeEvent: {timestamp: 7, touches: [{}]},
      }),
    );
    expect(registry.wants(7, 'right')).toBe(true);
    expect(registry.wants(7, 'up')).toBe(false);
    expect(owner).not.toBeNull();
  });

  function declared(
    options: Omit<Parameters<typeof useDragOwner>[0], 'owns'> & {
      owns: GestureOwns;
    },
    timestamp: number,
  ) {
    const registry = createGestureOwnerRegistry();
    const {Frame, seen} = recordingFrame();
    const tree = mount(
      <GestureOwnerContext.Provider value={registry}>
        <GestureOwnerViewProvider component={Frame}>
          <Probe {...options} onOwner={() => undefined} />
        </GestureOwnerViewProvider>
      </GestureOwnerContext.Provider>,
    );
    act(() =>
      findByTestID(tree.root, 'probe').props.onTouchStart({
        nativeEvent: {timestamp, touches: [{}]},
      }),
    );
    return {
      frame: seen.get('probe'),
      wants: (direction: 'left' | 'right' | 'up' | 'down') =>
        registry.wants(timestamp, direction),
    };
  }

  it("backGesture 'always' gives only the back direction back (frame, edge, native declaration and JS answer alike); the other way stays the component's", () => {
    const {frame, wants} = declared(
      {
        owns: {left: true, right: true, up: true},
        ownsEdge: true,
        backGesture: 'always',
        isRTL: false,
      },
      9,
    );
    expect(frame).toEqual({
      owns: {left: true, up: true},
      releasesScroll: false,
      ownsEdge: false,
      backGesture: 'always',
    });
    expect([wants('right'), wants('left'), wants('up')]).toEqual([
      false,
      true,
      true,
    ]);
  });

  it('the back direction is left under right-to-left', () => {
    const {frame, wants} = declared(
      {owns: {left: true, right: true}, backGesture: 'always', isRTL: true},
      10,
    );
    expect(frame?.owns).toEqual({right: true});
    expect([wants('left'), wants('right')]).toEqual([false, true]);
  });

  it("backGesture 'never' keeps the back direction, also on a scroller at its leading edge", () => {
    // A scroller at its leading edge can only scroll forward (left in LTR): `never` keeps the back direction too.
    const {frame, wants} = declared(
      {
        owns: {left: true},
        releasesScroll: true,
        backGesture: 'never',
        isRTL: false,
      },
      11,
    );
    expect(frame).toEqual({
      owns: {left: true, right: true},
      releasesScroll: true,
      ownsEdge: false,
      backGesture: 'never',
    });
    expect(wants('right')).toBe(true);
  });

  it("backGesture 'atLeadingEdge' keeps a scroller's own answer, and acts as 'always' on a component that does not scroll", () => {
    const scroller = declared(
      {
        owns: {right: true},
        releasesScroll: true,
        backGesture: 'atLeadingEdge',
        isRTL: false,
      },
      12,
    );
    expect(scroller.frame).toEqual({
      owns: {right: true},
      releasesScroll: true,
      ownsEdge: false,
      backGesture: 'atLeadingEdge',
    });
    const control = declared(
      {
        owns: {left: true, right: true},
        ownsEdge: true,
        backGesture: 'atLeadingEdge',
        isRTL: false,
      },
      13,
    );
    expect(control.frame).toEqual({
      owns: {left: true},
      releasesScroll: false,
      ownsEdge: false,
      backGesture: 'atLeadingEdge',
    });
  });

  it("undeclared: the component's own rule, no native declaration; the deprecated isBackSwipeAllowed is 'always'", () => {
    expect(
      declared({owns: {left: true, right: true}, ownsEdge: true}, 14).frame,
    ).toEqual({
      owns: {left: true, right: true},
      releasesScroll: false,
      ownsEdge: true,
    });
    expect(
      declared(
        {
          owns: {left: true, right: true},
          isBackSwipeAllowed: true,
          isRTL: false,
        },
        15,
      ).frame,
    ).toEqual({
      owns: {left: true},
      releasesScroll: false,
      ownsEdge: false,
      backGesture: 'always',
    });
  });

  it('resolveBackGesture: backGesture wins; the deprecated boolean maps true to always and warns once per component in development', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    expect(resolveBackGesture('ProbeA', 'never', true)).toBe('never');
    expect(resolveBackGesture('ProbeA', undefined, true)).toBe('always');
    expect(resolveBackGesture('ProbeB', undefined, false)).toBeUndefined();
    expect(resolveBackGesture('ProbeC', undefined, undefined)).toBeUndefined();
    expect(warn.mock.calls.map(call => String(call[0]))).toEqual([
      "ProbeA: isBackSwipeAllowed is deprecated and removed in 0.2.0; use backGesture ('always' for true).",
      "ProbeB: isBackSwipeAllowed is deprecated and removed in 0.2.0; use backGesture ('always' for true).",
    ]);
    warn.mockRestore();
  });

  it('owns nothing while disabled', () => {
    const {Frame, seen} = recordingFrame();
    mount(
      <GestureOwnerViewProvider component={Frame}>
        <Probe
          owns={{left: true}}
          enabled={false}
          ownsEdge
          onOwner={() => undefined}
        />
      </GestureOwnerViewProvider>,
    );
    expect(seen.get('probe')?.owns).toEqual({});
  });
});

describe('component defaults', () => {
  it("library scrollers declare atLeadingEdge on their own frame, so an enclosing BackGestureView's value does not reach them; drag controls stay undeclared", () => {
    const {Frame, seen} = recordingFrame();
    mount(
      <GestureOwnerViewProvider component={Frame}>
        <BackGestureView backGesture="always">
          <Pager label="Pages" id="pager">
            <View />
            <View />
          </Pager>
          <Carousel id="carousel">
            <View />
            <View />
          </Carousel>
          <ChipGroup label="Chips" layout="scroll" id="chips">
            <View />
          </ChipGroup>
          <Slider
            label="Volume"
            value={3}
            min={0}
            max={10}
            onChange={() => undefined}
            id="slider"
          />
        </BackGestureView>
      </GestureOwnerViewProvider>,
    );
    const scrollers = [...seen.values()].filter(v => v.releasesScroll);
    expect(scrollers.length).toBeGreaterThanOrEqual(3);
    expect(scrollers.every(v => v.backGesture === 'atLeadingEdge')).toBe(true);
    const slider = [...seen.values()].find(v => v.ownsEdge);
    expect(slider?.backGesture).toBeUndefined();
  });

  const ENTRY: ItemSwipeAction = {
    label: 'Archive',
    variant: 'destructive',
    onActivate: () => undefined,
  };

  it("Resizable: a horizontal handle owns left and right at the screen edge too; backGesture 'always' gives the back direction back", () => {
    const {Frame, seen} = recordingFrame();
    mount(
      <GestureOwnerViewProvider component={Frame}>
        <ResizeHandle id="h" resizable={REGION} />
        <ResizeHandle
          id="v"
          direction="vertical"
          resizable={{...REGION, _direction: 'vertical'}}
        />
        <ResizeHandle id="allowed" resizable={REGION} backGesture="always" />
        <ResizeHandle id="off" resizable={REGION} isDisabled />
      </GestureOwnerViewProvider>,
    );
    expect(seen.get('h')).toEqual({
      owns: {left: true, right: true},
      releasesScroll: false,
      ownsEdge: true,
    });
    expect(seen.get('v')).toEqual({
      owns: {up: true, down: true},
      releasesScroll: false,
      ownsEdge: true,
    });
    expect(seen.get('allowed')).toEqual({
      owns: {left: true},
      releasesScroll: false,
      ownsEdge: false,
      backGesture: 'always',
    });
    expect(seen.get('off')?.owns).toEqual({});
  });

  it('Slider owns the screen edge; a swipe row and the month swipe do not', () => {
    const {Frame, seen} = recordingFrame();
    mount(
      <LayerProvider>
        <GestureOwnerViewProvider component={Frame}>
          <Slider
            label="Volume"
            value={3}
            min={0}
            max={10}
            onChange={() => undefined}
            id="slider"
          />
          <Item label="Row" swipeActions={{trailing: [ENTRY]}} id="row" />
          <Calendar
            value="2026-11-07"
            onChange={() => undefined}
            hasSwipeNavigation
          />
        </GestureOwnerViewProvider>
      </LayerProvider>,
    );
    const slider = [...seen.values()].find(
      v => v.owns.left === true && v.owns.right === true && v.ownsEdge,
    );
    expect(slider).toBeDefined();
    const others = [...seen.values()].filter(v => !v.ownsEdge);
    // The swipe row (toward its trailing side) and Calendar's month grid (left and right) leave the edge swipe alone.
    expect(
      others.some(v => v.owns.left === true && v.owns.right !== true),
    ).toBe(true);
    expect(
      others.some(v => v.owns.left === true && v.owns.right === true),
    ).toBe(true);
  });
});
