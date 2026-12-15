// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The `./photos` contract: the thumbnail view's probe is a boolean and the view is a component (its behaviour is a view
 * test's); `AstryxPhotoLibrary` has the capability shape, `canPresentLimitedPicker()` is a boolean, `getAccess()` answers
 * one of the five access states without asking (`not-allowed` in a hosted project), a bad option is `invalid-option`
 * before anything crosses (a save's non-file URI too), an aborted signal is `cancelled`, and a change listener can be
 * removed — each a result, never a rejection. Nothing here asks the person for access, adds to the library or opens a
 * picker (the device runner runs it unattended).
 */
import type {PhotosCapabilityModule} from '../capabilities';
import {jestHarness} from './types';
import type {ContractHarness} from './types';
import {
  expectCapabilityShape,
  expectCommonFailure,
  expectComponent,
} from './shared';

const ACCESS = ['full', 'limited', 'denied', 'restricted', 'undetermined'];

export function describeContract(
  api: PhotosCapabilityModule,
  harness: ContractHarness = jestHarness(),
): void {
  const {test, expect} = harness;
  const {AstryxPhotoLibrary} = api;

  test('photo thumbnail: the probe is a boolean and the view is a component', () => {
    expect(typeof api.isPhotoThumbnailAvailable()).toBe('boolean');
    expectComponent(harness, api.PhotoThumbnail);
  });

  test('photo library: the capability shape, and canPresentLimitedPicker is a boolean', () => {
    expectCapabilityShape(harness, AstryxPhotoLibrary);
    expect(typeof AstryxPhotoLibrary.canPresentLimitedPicker()).toBe('boolean');
  });

  test('photo library: getAccess answers an access state without asking (not-allowed in a hosted project)', async () => {
    const result = await AstryxPhotoLibrary.getAccess();
    if (!AstryxPhotoLibrary.isAvailable()) {
      return expectCommonFailure(harness, result);
    }
    if (!result.ok) {
      expect(result.reason).toBe('not-allowed');
      return;
    }
    expect(ACCESS).toContain(result.access);
    expect(typeof result.canAsk).toBe('boolean');
  });

  test('photo library: a bad option is invalid-option before anything crosses; an aborted signal is cancelled', async () => {
    for (const options of [
      {pageSize: 0},
      {pageSize: 1.5},
      {pageSize: Number.NaN},
      {mediaTypes: []},
    ]) {
      const result = await AstryxPhotoLibrary.listAssets(options);
      expect(result.ok ? '' : result.reason).toBe('invalid-option');
    }
    expect(
      await AstryxPhotoLibrary.exportAssets([]).then(result =>
        result.ok ? '' : result.reason,
      ),
    ).toBe('invalid-option');
    for (const options of [{maxPixels: 0}, {quality: 2}]) {
      const result = await AstryxPhotoLibrary.exportAssets(
        ['contract-asset'],
        options,
      );
      expect(result.ok ? '' : result.reason).toBe('invalid-option');
    }
    const aborted = {
      aborted: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
    const cancelled = await AstryxPhotoLibrary.exportAssets(
      ['contract-asset'],
      {signal: aborted},
    );
    expect(cancelled.ok ? '' : cancelled.reason).toBe('cancelled');
  });

  test('photo library: saveToLibrary refuses a URI that is not a file as invalid-option before anything is written', async () => {
    for (const uri of [
      '',
      'https://example.com/contract.jpg',
      '/tmp/contract.jpg',
    ]) {
      const result = await AstryxPhotoLibrary.saveToLibrary(uri);
      expect(result.ok ? '' : result.reason).toBe('invalid-option');
    }
  });

  test('photo library: a change listener can be removed', () => {
    const subscription = AstryxPhotoLibrary.addChangeListener(() => undefined);
    expect(typeof subscription.remove).toBe('function');
    subscription.remove();
  });
}
