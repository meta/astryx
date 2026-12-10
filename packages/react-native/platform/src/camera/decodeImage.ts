// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxBarcode`: codes in a still image (a photo the person picked, a file) over the AstryxBarcode TurboModule (iOS
 * Vision, Android ZXing; src/specs/camera/NativeAstryxBarcode.ts). Generic: it reports what the image holds and knows nothing
 * of what a code means. Exploration-only.
 *
 * `AstryxBarcode.isAvailable()` is false in Jest, on the web, and with a binary older than the module (every method is
 * optional). `decodeImage({uri, types?})` (default: every type) resolves an `AstryxResult` (src/result.ts), never
 * rejects: `{ok: true, codes, imageSize}` (`codes` empty for an image without a code of those types; each code's box in
 * the image's upright pixels) or `{ok: false, reason, message?}` with `no-module` / `not-linked` (no decoder here),
 * `unavailable` (the module is here but its decoder cannot run on this device: `isSupported()` is false, so
 * `isAvailable()` is false too), `no-types`, `unreadable`, `not-allowed` or `error`.
 */
import {CODE_TYPES, fail} from '../index';
import type {
  AstryxBarcodeApi,
  AstryxCommonReason,
  BarcodeReason,
  CodeType,
  DecodeImageRequest,
  DecodeImageResult,
  ImageCode,
} from '../index';
import {moduleVersion, registerTestingSeam} from '../host';
import {cameraHandles} from './handles';
import type {
  DecodeImageResult as NativeDecodeImageResult,
  Spec,
} from '../specs/camera/NativeAstryxBarcode';
import {missingReason} from '../capabilityLink';

const KNOWN: ReadonlySet<string> = new Set(CODE_TYPES);
const REASONS: ReadonlySet<string> = new Set<
  BarcodeReason | AstryxCommonReason
>([
  'no-module',
  'not-linked',
  'unsupported',
  'unavailable',
  'no-types',
  'unreadable',
  'not-allowed',
  'error',
]);

let override: Spec | null | undefined;

function module(): Spec | null {
  return override !== undefined ? override : (cameraHandles().barcode ?? null);
}

/** @internal Test seam (core's `/testing` `setBarcodeModuleForTesting`): replace the module (`undefined` restores it). */
export function setBarcodeModuleForTesting(
  next: Spec | null | undefined,
): void {
  override = next;
}
registerTestingSeam('barcode', (next: unknown) =>
  setBarcodeModuleForTesting(next as Spec | null | undefined),
);

function decoderAvailable(decoder: Spec | null): boolean {
  if (!decoder || typeof decoder.decodeImage !== 'function') return false;
  try {
    return typeof decoder.isSupported === 'function'
      ? decoder.isSupported()
      : true;
  } catch {
    return false;
  }
}

/** The result for a native module result, read defensively (rule 4). Exported for tests. */
export function imageDecodeResult(
  raw: Partial<NativeDecodeImageResult> | null | undefined,
): DecodeImageResult {
  const status = raw?.status;
  if (status === 'found' || status === 'none') {
    const codes: ImageCode[] = [];
    for (const code of raw?.codes ?? []) {
      if (
        !code ||
        typeof code.value !== 'string' ||
        code.value === '' ||
        !KNOWN.has(code.type)
      )
        continue;
      const box = [code.x, code.y, code.width, code.height];
      if (!box.every(Number.isFinite)) continue;
      codes.push({
        type: code.type as CodeType,
        value: code.value,
        bounds: {x: code.x, y: code.y, width: code.width, height: code.height},
      });
    }
    return {
      ok: true,
      codes,
      imageSize: {
        width: Number(raw?.imageWidth) || 0,
        height: Number(raw?.imageHeight) || 0,
      },
    };
  }
  const reason = REASONS.has(raw?.reason ?? '')
    ? (raw?.reason as BarcodeReason | AstryxCommonReason)
    : 'error';
  return fail<BarcodeReason>(
    reason,
    typeof raw?.message === 'string' ? raw.message : undefined,
  );
}

export const AstryxBarcode: AstryxBarcodeApi = {
  /** Whether codes can be read from images here (the module and its `decodeImage`, and its own probe). */
  isAvailable(): boolean {
    return decoderAvailable(module());
  },
  /** The decoder's behaviour revision (spec evolution rules), or null without one. */
  version(): number | null {
    return moduleVersion(module());
  },
  async decodeImage(request) {
    const decoder = module();
    if (!decoder || typeof decoder.decodeImage !== 'function')
      return fail<BarcodeReason>(missingReason('camera'));
    // The module is here but its decoder cannot run on this device (`isSupported()` false): `unavailable`, as `isAvailable()` says.
    if (!decoderAvailable(decoder))
      return fail<BarcodeReason>(
        'unavailable',
        'This device cannot decode image codes',
      );
    try {
      return imageDecodeResult(
        await decoder.decodeImage({
          uri: request.uri,
          types: [...(request.types ?? CODE_TYPES)],
        }),
      );
    } catch (error) {
      return fail<BarcodeReason>(
        'error',
        error instanceof Error ? error.message : String(error),
      );
    }
  },
};

/** @deprecated Use `AstryxBarcode.isAvailable()`. Removed in 0.2.0. */
export function isImageDecodingAvailable(): boolean {
  return AstryxBarcode.isAvailable();
}

/** @deprecated Use `AstryxBarcode.version()`. Removed in 0.2.0. */
export function imageDecoderVersion(): number | null {
  return AstryxBarcode.version();
}

/** @deprecated Use `AstryxBarcode.decodeImage(request)`; the result is an `AstryxResult`. Removed in 0.2.0. */
export function decodeImageCodes(
  request: DecodeImageRequest,
): Promise<DecodeImageResult> {
  return AstryxBarcode.decodeImage(request);
}
