// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The `./camera` contract: `AstryxBarcode` and the camera view's probe. A decode resolves an `AstryxResult` (codes and the
 * image size, or a reason from the closed set) and never rejects; an empty type list is refused before any native work.
 */
import type {CameraCapabilityModule} from '../capabilities';
import {jestHarness} from './types';
import type {ContractHarness} from './types';
import {
  COMMON_REASONS,
  expectCapabilityShape,
  expectCommonFailure,
  expectComponent,
} from './shared';

const BARCODE_REASONS = [
  'no-types',
  'unreadable',
  'unavailable',
  ...COMMON_REASONS,
];

export function describeContract(
  api: CameraCapabilityModule,
  harness: ContractHarness = jestHarness(),
): void {
  const {test, expect} = harness;
  const {AstryxBarcode, isCameraViewAvailable, CameraView} = api;

  test('barcode: the capability shape', () =>
    expectCapabilityShape(harness, AstryxBarcode));

  test('camera view: the probe is a boolean and the view is a component', () => {
    expect(typeof isCameraViewAvailable()).toBe('boolean');
    expectComponent(harness, CameraView);
  });

  test('barcode: decodeImage resolves codes and an image size, or a reason from the closed set; never rejects', async () => {
    const result = await AstryxBarcode.decodeImage({
      uri: 'file:///astryx-contract/missing.png',
      types: ['qr'],
    });
    if (!AstryxBarcode.isAvailable()) {
      return expectCommonFailure(harness, result);
    }
    if (result.ok) {
      expect(Array.isArray(result.codes)).toBe(true);
      expect(typeof result.imageSize.width).toBe('number');
      expect(typeof result.imageSize.height).toBe('number');
    } else {
      expect(BARCODE_REASONS).toContain(result.reason);
    }
  });

  test('barcode: an empty type list is no-types', async () => {
    const result = await AstryxBarcode.decodeImage({
      uri: 'file:///astryx-contract/missing.png',
      types: [],
    });
    if (!AstryxBarcode.isAvailable()) {
      return expectCommonFailure(harness, result);
    }
    expect(result).toMatchObject({ok: false, reason: 'no-types'});
  });
}
