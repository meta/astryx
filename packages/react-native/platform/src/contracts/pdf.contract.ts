// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The `./pdf` contract: the PDF view's probe is a boolean and the view is a component (its behaviour is a view test's);
 * `AstryxPdfModule` has the capability shape, `canRenderPage()` is a boolean, a bad option is `invalid-option` before
 * anything crosses, an aborted signal is `cancelled`, and a document that is not there is `missing-file` (`not-allowed`
 * in a namespaced runtime, which may not read that path) — each a result, never a rejection.
 */
import type {PdfCapabilityModule} from '../capabilities';
import {jestHarness} from './types';
import type {ContractHarness} from './types';
import {
  expectCapabilityShape,
  expectCommonFailure,
  expectComponent,
} from './shared';

/** A document no runtime has: outside every app container and namespaced runtime folder. */
const MISSING_DOCUMENT = 'file:///astryx-contract-missing/none.pdf';

export function describeContract(
  api: PdfCapabilityModule,
  harness: ContractHarness = jestHarness(),
): void {
  const {test, expect} = harness;
  const {AstryxPdfModule} = api;

  test('pdf view: the probe is a boolean and the view is a component', () => {
    expect(typeof api.isPdfViewAvailable()).toBe('boolean');
    expectComponent(harness, api.PdfView);
  });

  test('pdf module: the capability shape, and canRenderPage is a boolean', () => {
    expectCapabilityShape(harness, AstryxPdfModule);
    expect(typeof AstryxPdfModule.canRenderPage()).toBe('boolean');
    if (AstryxPdfModule.canRenderPage()) {
      expect(AstryxPdfModule.isAvailable()).toBe(true);
    }
  });

  test('pdf module: a bad option is invalid-option before anything crosses; an aborted signal is cancelled', async () => {
    for (const options of [
      {maxPixels: 0},
      {maxPixels: Number.NaN},
      {maxPixels: 64, pageIndex: -1},
      {maxPixels: 64, pageIndex: 0.5},
    ]) {
      const result = await AstryxPdfModule.renderPage(
        MISSING_DOCUMENT,
        options,
      );
      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.reason).toBe('invalid-option');
      }
    }
    const empty = await AstryxPdfModule.renderPage({uri: ''}, {maxPixels: 64});
    expect(empty.ok ? '' : empty.reason).toBe('invalid-option');
    const aborted = {
      aborted: true,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
    const cancelled = await AstryxPdfModule.renderPage(MISSING_DOCUMENT, {
      maxPixels: 64,
      signal: aborted,
    });
    expect(cancelled.ok ? '' : cancelled.reason).toBe('cancelled');
  });

  test('pdf module: a document that is not there is missing-file (not-allowed in a namespaced runtime), never a rejection', async () => {
    const result = await AstryxPdfModule.renderPage(
      {uri: MISSING_DOCUMENT},
      {maxPixels: 64},
    );
    if (!AstryxPdfModule.canRenderPage()) {
      return expectCommonFailure(harness, result);
    }
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(['missing-file', 'not-allowed']).toContain(result.reason);
    }
  });
}
