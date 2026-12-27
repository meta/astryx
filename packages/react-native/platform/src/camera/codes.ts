// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Code detection on the shared camera layer (CameraView `codeTypes`, `scanRegion`, `onCodesScanned`): the types, the
 * native event's mapping, and the de-duplication a scanner wants on top of the native stream. Lab code: not a support
 * claim.
 *
 * The native view (iOS AVCaptureMetadataOutput, Android CameraX + ZXing) already throttles: one `onCodesScanned` at
 * most every 100 ms while codes are in view, and one empty list when they leave. `createCodeDetector` turns that
 * stream into "a code was found" moments: a value fires once, and again only after it has been out of view, or after
 * `repeatAfterMs` (a scanner that rejected a code should not reject it ten times a second).
 */
/** The camera view's `onCodesScanned` native event (the camera package's spec), read structurally. */
export type CameraCodesEvent = Readonly<{
  codes: readonly {
    value: string;
    type: string;
    corners: readonly {x: number; y: number}[];
  }[];
}>;

/** The machine-readable codes the camera layer detects. */
export type CodeType =
  | 'qr'
  | 'ean13'
  | 'ean8'
  | 'upce'
  | 'code128'
  | 'code39'
  | 'code93'
  | 'itf14'
  | 'codabar'
  | 'pdf417'
  | 'aztec'
  | 'datamatrix';

export const CODE_TYPES: readonly CodeType[] = [
  'qr',
  'ean13',
  'ean8',
  'upce',
  'code128',
  'code39',
  'code93',
  'itf14',
  'codabar',
  'pdf417',
  'aztec',
  'datamatrix',
];

/** A point in the camera view's own coordinates (dp/pt). */
export interface CodePoint {
  readonly x: number;
  readonly y: number;
}

export interface ScannedCode {
  /** The code's text payload. */
  readonly value: string;
  readonly type: CodeType;
  /** The code's corners in the view's coordinates, clockwise from the top-leading corner as the code sits (4 points). */
  readonly corners: readonly CodePoint[];
}

/** Where to look for codes, in the view's own coordinates; omit (or a zero size) for the whole view. */
export interface ScanRegion {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** The simulated camera's codes: reported as found after `afterMs`, centred in the scan region. */
export interface SimulatedCode {
  readonly value: string;
  readonly type?: CodeType;
  readonly afterMs?: number;
}

/** How long the simulated camera takes to "find" a code, unless the code says otherwise. */
export const SIMULATED_CODE_DELAY_MS = 1200;
/** How often the simulated camera reports a code it holds in view (the native views report every 100 ms or so). */
export const SIMULATED_CODE_REPEAT_MS = 500;

const KNOWN: ReadonlySet<string> = new Set(CODE_TYPES);

/** The native event's codes, keeping only known types with a value and at least one corner. */
export function codesFromEvent(event: CameraCodesEvent): ScannedCode[] {
  const codes: ScannedCode[] = [];
  for (const code of event.codes ?? []) {
    if (!code || !code.value || !KNOWN.has(code.type)) {
      continue;
    }
    const corners = (code.corners ?? [])
      .filter(point => Number.isFinite(point.x) && Number.isFinite(point.y))
      .map(point => ({x: point.x, y: point.y}));
    if (corners.length === 0) {
      continue;
    }
    codes.push({value: code.value, type: code.type as CodeType, corners});
  }
  return codes;
}

/** The axis-aligned box around a code's corners. */
export function codeBounds(code: Pick<ScannedCode, 'corners'>): ScanRegion {
  const xs = code.corners.map(point => point.x);
  const ys = code.corners.map(point => point.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y};
}

/**
 * The square a simulated code occupies: centred in the region, 60% of its shorter side (a code held up to the
 * viewfinder); the four corners clockwise from the top-leading one.
 */
export function simulatedCorners(region: ScanRegion): CodePoint[] {
  const side = Math.min(region.width, region.height) * 0.6;
  const left = region.x + (region.width - side) / 2;
  const top = region.y + (region.height - side) / 2;
  return [
    {x: left, y: top},
    {x: left + side, y: top},
    {x: left + side, y: top + side},
    {x: left, y: top + side},
  ];
}

export interface CodeDetectorOptions {
  /** A value still in view fires again after this long (default 2000 ms); 0 never repeats while it stays in view. */
  readonly repeatAfterMs?: number;
}

/**
 * A detector over the camera's stream: call it with each `onCodesScanned` list and the time; it returns the code to act
 * on (the first one not reported recently), or null.
 */
export function createCodeDetector({
  repeatAfterMs = 2000,
}: CodeDetectorOptions = {}): (
  codes: readonly ScannedCode[],
  now: number,
) => ScannedCode | null {
  const reported = new Map<string, number>();
  return (codes, now) => {
    // A value that left the view may fire again when it comes back.
    const inView = new Set(codes.map(code => code.value));
    for (const value of [...reported.keys()]) {
      if (!inView.has(value)) {
        reported.delete(value);
      }
    }
    for (const code of codes) {
      const at = reported.get(code.value);
      if (
        at === undefined ||
        (repeatAfterMs > 0 && now - at >= repeatAfterMs)
      ) {
        reported.set(code.value, now);
        return code;
      }
    }
    return null;
  };
}
