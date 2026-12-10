// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxPageSnapshots`: a picture of an HTML document drawn inert by an offscreen web view — a grid card's thumbnail of
 * a page, or of an SVG composed into one (docs/architecture/inert-page-snapshot.md). The contract is the native side's
 * and nothing in it is an option: JavaScript off; one document served from a private origin with a sandboxing CSP header,
 * every other request refused (only the `data:` images the content carries draw); the initial load only; a store that
 * keeps nothing; no bridge, client identity, cookies or base URL; one at a time. The picture is a PNG in the app's
 * AstryxFiles cache: a thumbnail of private content is that content, so it lives there only and goes with the cache's
 * clear (a sign-out). The app's runtime only. Every call resolves an `AstryxResult`, never rejects.
 *
 *   if (AstryxPageSnapshots.isAvailable()) {
 *     const shot = await AstryxPageSnapshots.capture({html}, {width: 390, height: 292, timeoutMs: 2000, signal});
 *     if (shot.ok && !shot.isBlank) show(shot.file);
 *   }
 *   // An SVG: compose it into a page.
 *   AstryxPageSnapshots.capture({html: `<img src="data:image/svg+xml;base64,${base64}" style="width:100%">`}, {width: 390, height: 292});
 */
import type {AstryxFailure} from '../index';
import {
  callNative,
  failed,
  failureFrom,
  moduleVersion,
  num,
  str,
} from '../host';
import type {RawResult} from '../nativeCall';
import {webHandles} from './handles';
import type {Spec as PageSnapshotsSpec} from '../specs/web/NativeAstryxPageSnapshots';
import {linkFailure} from '../capabilityLink';
import type {
  AstryxPageSnapshotsApi,
  PageSnapshotOptions,
  PageSnapshotResult,
  PageSnapshotSource,
  PageSnapshotsReason,
} from './types';

export type {
  AstryxPageSnapshotsApi,
  PageSnapshotAbortSignal,
  PageSnapshotOptions,
  PageSnapshotResult,
  PageSnapshotSource,
  PageSnapshotsReason,
} from './types';

const REASONS: ReadonlySet<string> = new Set<PageSnapshotsReason | 'error'>([
  'timeout',
  'unsupported-content',
  'unavailable',
  'invalid-option',
  'error',
]);

/** The default load window (Swift's PageSnapshots.timeout) and canvas (a browser's light page). */
export const PAGE_SNAPSHOT_DEFAULT_TIMEOUT_MS = 2000;
export const PAGE_SNAPSHOT_DEFAULT_BACKGROUND = '#ffffff';
/** The prefix of every snapshot's AstryxFiles cache name (`AstryxFiles.clear({prefix})` drops them all). */
export const PAGE_SNAPSHOT_NAME_PREFIX = 'page-snapshot-';

const HEX_COLOUR = /^#[0-9a-fA-F]{6}$/;

let override: PageSnapshotsSpec | null | undefined;
const module = (): PageSnapshotsSpec | null =>
  override !== undefined ? override : (webHandles().pageSnapshots ?? null);

/** @internal Test seam (`/testing`): replace the module (`undefined` restores it, `null` simulates its absence). */
export function setPageSnapshotsModuleForTesting(
  next: PageSnapshotsSpec | null | undefined,
): void {
  override = next;
}

/** The native side's word that this device keeps the contract (`isSupported`); absent or unreadable is false (fail closed). */
function isSupported(current: PageSnapshotsSpec | null): boolean {
  if (current === null || typeof current.getConstants !== 'function')
    return false;
  try {
    return (
      (current.getConstants() as {isSupported?: unknown} | null | undefined)
        ?.isSupported === true
    );
  } catch {
    return false;
  }
}

function invalid(message: string): AstryxFailure<PageSnapshotsReason> {
  return {ok: false, reason: 'invalid-option', message};
}

const positive = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;

let nextRequest = 0;
/** A job id unique in this runtime (the native side keys `cancel` by it). */
function requestId(): string {
  nextRequest += 1;
  return `snap-${Date.now().toString(36)}-${nextRequest}`;
}

/** The checked request, or the refusal (before anything crosses). */
function checked(
  source: PageSnapshotSource,
  options: PageSnapshotOptions,
):
  | {
      html: string;
      width: number;
      height: number;
      timeoutMs: number;
      background: string;
      maxPixels: number;
    }
  | AstryxFailure<PageSnapshotsReason> {
  if (
    typeof source !== 'object' ||
    source === null ||
    Object.keys(source).some(key => key !== 'html') ||
    typeof source.html !== 'string'
  ) {
    return invalid(
      'The source is {html: string}, the only kind (compose an SVG into a page as an <img src="data:image/svg+xml;base64,…">).',
    );
  }
  if (
    typeof options !== 'object' ||
    options === null ||
    !positive(options.width) ||
    !positive(options.height)
  )
    return invalid(
      'width and height are the layout size in CSS pixels, finite and above 0.',
    );
  const timeoutMs =
    options.timeoutMs === undefined
      ? PAGE_SNAPSHOT_DEFAULT_TIMEOUT_MS
      : options.timeoutMs;
  if (!positive(timeoutMs))
    return invalid('timeoutMs is a finite number of milliseconds above 0.');
  const background =
    options.background === undefined
      ? PAGE_SNAPSHOT_DEFAULT_BACKGROUND
      : options.background;
  if (typeof background !== 'string' || !HEX_COLOUR.test(background))
    return invalid('background is a #rrggbb colour.');
  const maxPixels = options.maxPixels;
  if (
    maxPixels !== undefined &&
    !(Number.isInteger(maxPixels) && maxPixels >= 1)
  )
    return invalid('maxPixels is a whole number of pixels, 1 or more.');
  return {
    html: source.html,
    width: options.width,
    height: options.height,
    timeoutMs,
    background: background.toLowerCase(),
    maxPixels: maxPixels ?? 0,
  };
}

export const AstryxPageSnapshots: AstryxPageSnapshotsApi = {
  isAvailable: () => isSupported(module()),
  version: () => moduleVersion(module()),
  async capture(source, options): Promise<PageSnapshotResult> {
    const request = checked(source, options);
    if ('ok' in request) return request;
    const signal = options.signal;
    if (signal?.aborted) return {ok: false, reason: 'cancelled'};
    const current = module();
    const id = requestId();
    const abort = () => {
      callNative(module(), 'cancel', {requestId: id}).catch(() => undefined);
    };
    signal?.addEventListener('abort', abort);
    let raw: RawResult | AstryxFailure<never>;
    try {
      raw = await callNative(current, 'capture', {requestId: id, ...request});
    } finally {
      signal?.removeEventListener('abort', abort);
    }
    if (failed(raw)) return linkFailure('web', raw as AstryxFailure<never>);
    const status = str(raw?.status);
    if (status === 'cancelled') return {ok: false, reason: 'cancelled'};
    if (status !== 'ok') return failureFrom<PageSnapshotsReason>(raw, REASONS);
    return {
      ok: true,
      file: str(raw?.file),
      name: str(raw?.name),
      width: num(raw?.width),
      height: num(raw?.height),
      isBlank: raw?.isBlank === true,
    };
  },
};
