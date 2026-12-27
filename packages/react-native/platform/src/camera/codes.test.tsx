// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Code detection on the shared camera layer, JavaScript side: the native view's props (`codeTypes`, `scanRegion`) and
 * its `onCodesScanned` events mapped to `ScannedCode`s, the simulated camera's found codes (timing, centring, the
 * empty list when detection stops), and `createCodeDetector`'s de-duplication. What AVFoundation or ZXing detect is
 * device evidence this file cannot give.
 */
import React from 'react';
import {UIManager} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {codeBounds, codesFromEvent, createCodeDetector} from '../index';
import type {ScannedCode} from '../index';
import {CameraSimulation} from '../simulation/index';
import {
  CAMERA_VIEW_COMPONENT_NAME,
  resetPlatformRegistryForTesting,
} from '../testing/index';
import {CameraView} from './index';

const SIMULATED_CODE_DELAY_MS = CameraSimulation.CODE_DELAY_MS;
const SIMULATED_CODE_REPEAT_MS = CameraSimulation.CODE_REPEAT_MS;
const simulatedCorners = CameraSimulation.corners;

const manager = UIManager as {hasViewManagerConfig: (name: string) => boolean};
const original = manager.hasViewManagerConfig;
const mounted: renderer.ReactTestRenderer[] = [];
beforeEach(() => jest.useFakeTimers());
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.useRealTimers();
  manager.hasViewManagerConfig = original;
  resetPlatformRegistryForTesting();
});

function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  mounted.push(tree);
  return tree;
}
const nativeHost = (tree: renderer.ReactTestRenderer) =>
  tree.root.findAll(
    node => String(node.type) === CAMERA_VIEW_COMPONENT_NAME,
  )[0]!;
const REGION = {x: 50, y: 100, width: 200, height: 300};
const CORNERS = [
  {x: 10, y: 20},
  {x: 110, y: 22},
  {x: 108, y: 120},
  {x: 8, y: 118},
];

test('the native view gets codeTypes and the scan region; its events become ScannedCodes', () => {
  manager.hasViewManagerConfig = name => name === CAMERA_VIEW_COMPONENT_NAME;
  resetPlatformRegistryForTesting();
  const seen: ScannedCode[][] = [];
  const tree = mount(
    <CameraView
      codeTypes={['qr', 'ean13']}
      scanRegion={REGION}
      onCodesScanned={({codes}) => seen.push(codes)}
    />,
  );
  const host = nativeHost(tree);
  expect(host.props.codeTypes).toEqual(['qr', 'ean13']);
  expect(host.props.scanRegion).toEqual(REGION);
  act(() =>
    host.props.onCodesScanned({
      nativeEvent: {codes: [{value: 'hello', type: 'qr', corners: CORNERS}]},
    }),
  );
  act(() => host.props.onCodesScanned({nativeEvent: {codes: []}}));
  expect(seen).toEqual([[{value: 'hello', type: 'qr', corners: CORNERS}], []]);
});

test('without codeTypes the native view is asked for no codes and no region', () => {
  manager.hasViewManagerConfig = name => name === CAMERA_VIEW_COMPONENT_NAME;
  resetPlatformRegistryForTesting();
  const host = nativeHost(mount(<CameraView />));
  expect(host.props.codeTypes).toEqual([]);
  expect(host.props.scanRegion).toBeUndefined();
});

test('codesFromEvent drops unknown types, empty values, codes without corners and non-finite points', () => {
  expect(
    codesFromEvent({
      codes: [
        {value: 'a', type: 'qr', corners: CORNERS},
        {value: 'b', type: 'hologram', corners: CORNERS},
        {value: '', type: 'qr', corners: CORNERS},
        {value: 'c', type: 'ean13', corners: []},
        {
          value: 'd',
          type: 'code128',
          corners: [
            {x: Number.NaN, y: 1},
            {x: 1, y: 2},
          ],
        },
      ],
    }),
  ).toEqual([
    {value: 'a', type: 'qr', corners: CORNERS},
    {value: 'd', type: 'code128', corners: [{x: 1, y: 2}]},
  ]);
});

test('the simulated camera finds its code after the delay, centred in the region, repeats it, and clears it when detection stops', () => {
  const seen: ScannedCode[][] = [];
  const tree = mount(
    <CameraView
      codeTypes={['qr']}
      scanRegion={REGION}
      simulation={{codes: [{value: 'astryx'}]}}
      onCodesScanned={({codes}) => seen.push(codes)}
    />,
  );
  act(() => jest.advanceTimersByTime(SIMULATED_CODE_DELAY_MS - 1));
  expect(seen).toEqual([]);
  act(() => jest.advanceTimersByTime(1));
  expect(seen).toEqual([
    [{value: 'astryx', type: 'qr', corners: simulatedCorners(REGION)}],
  ]);
  act(() => jest.advanceTimersByTime(SIMULATED_CODE_REPEAT_MS * 2));
  expect(seen).toHaveLength(3);
  act(() =>
    tree.update(
      <CameraView
        codeTypes={[]}
        scanRegion={REGION}
        simulation={{codes: [{value: 'astryx'}]}}
        onCodesScanned={({codes}) => seen.push(codes)}
      />,
    ),
  );
  expect(seen[seen.length - 1]).toEqual([]);
  act(() => jest.advanceTimersByTime(SIMULATED_CODE_REPEAT_MS * 4));
  expect(seen).toHaveLength(4);
});

test('the simulated camera only finds codes of the requested types, and nothing while paused', () => {
  const seen: ScannedCode[][] = [];
  mount(
    <CameraView
      codeTypes={['ean13']}
      scanRegion={REGION}
      simulation={{codes: [{value: 'qr only'}]}}
      onCodesScanned={({codes}) => seen.push(codes)}
    />,
  );
  mount(
    <CameraView
      codeTypes={['qr']}
      isActive={false}
      scanRegion={REGION}
      simulation={{codes: [{value: 'paused'}]}}
      onCodesScanned={({codes}) => seen.push(codes)}
    />,
  );
  act(() => jest.advanceTimersByTime(SIMULATED_CODE_DELAY_MS * 3));
  expect(seen).toEqual([]);
});

test('simulatedCorners: a square of 60% of the shorter side, centred; codeBounds: the box around corners', () => {
  const corners = simulatedCorners(REGION);
  expect(corners).toEqual([
    {x: 90, y: 190},
    {x: 210, y: 190},
    {x: 210, y: 310},
    {x: 90, y: 310},
  ]);
  expect(codeBounds({corners})).toEqual({
    x: 90,
    y: 190,
    width: 120,
    height: 120,
  });
  expect(codeBounds({corners: CORNERS})).toEqual({
    x: 8,
    y: 20,
    width: 102,
    height: 100,
  });
});

test('createCodeDetector: a value fires once while in view, again after it left, or after repeatAfterMs', () => {
  const detect = createCodeDetector({repeatAfterMs: 1000});
  const a = {value: 'a', type: 'qr' as const, corners: CORNERS};
  const b = {value: 'b', type: 'qr' as const, corners: CORNERS};
  expect(detect([a], 0)).toBe(a);
  expect(detect([a], 100)).toBeNull();
  expect(detect([a, b], 200)).toBe(b);
  expect(detect([a, b], 900)).toBeNull();
  expect(detect([a, b], 1000)).toBe(a);
  expect(detect([], 1100)).toBeNull();
  expect(detect([b], 1200)).toBe(b);
  const once = createCodeDetector({repeatAfterMs: 0});
  expect(once([a], 0)).toBe(a);
  expect(once([a], 100000)).toBeNull();
});
