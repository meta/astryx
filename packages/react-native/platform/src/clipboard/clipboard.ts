// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxClipboard`: the system pasteboard. `write({text})` puts text on it and says whether it landed; `getString`
 * reads the current text (`value: null` for an empty or non-text pasteboard). Both answer `not-allowed` (a common
 * reason) in a Preview project the policy refused: a read the person declined, or a write the app's block override
 * dropped — on a Clipboard 1 binary a dropped write still reads `ok` (its native write is void; the host alone learns
 * of it through onPreviewCapabilityDenied), which Clipboard 2's `write` fixes. Reading shows the system's paste notice
 * on iOS 16+ and Android 12+; apps read only on a person's action (the library's copy buttons never read). Without the
 * module (web, Jest, an app without the package) every call answers `no-module`; with the module linked but
 * `isSupported()` false (no pasteboard on this device or build) it answers `unavailable` (src/result.ts: linked and
 * current, but this device cannot do it now) and `isAvailable()` is false either way. The engine reports available and
 * keeps an in-memory string. `setString(text)` stays as a deprecated alias of `write({text})` until 0.2.0.
 * `detectPatterns(patterns)` (Clipboard 3) says whether the pasteboard probably holds a web URL, a web search or a
 * number without reading it (no paste notice); a key the platform cannot tell is left out of the answer.
 */
import type {AstryxCapability} from '../capability';
import {moduleVersion} from '../modules';
import {callNative, failed, failureFrom, str} from '../nativeCall';
import {handles} from '../nativeHandles';
import {fail, ok, type AstryxResult} from '../result';

/** The reason `AstryxClipboard` answers besides the common ones: the module is linked but this device has no pasteboard. */
export type ClipboardReason = 'unavailable';
/**
 * `write`'s result: `ok` once the text is on the pasteboard; `not-allowed` (a common reason) when the app's Preview
 * block override dropped it (Clipboard 2; a Clipboard 1 binary cannot tell and answers `ok`).
 */
export type WriteTextResult = AstryxResult<
  Record<never, never>,
  ClipboardReason
>;
/** @deprecated Use `WriteTextResult`. Removed in 0.2.0. */
export type SetStringResult = WriteTextResult;
/** `not-allowed` (a common reason): a Preview project whose read the person declined, or the app blocked (README § Preview boundary). */
export type GetStringResult = AstryxResult<
  {readonly value: string | null},
  ClipboardReason
>;

/** A pattern `detectPatterns` looks for: a probable web URL, a probable web search (text that is not a URL), a number. */
export type ClipboardPattern = 'webURL' | 'webSearch' | 'number';
/**
 * `detectPatterns`' answer: one key per requested pattern the platform could tell — `true` probably there, `false`
 * not — and the key left out when it cannot tell (Android: `webSearch` and `number` always, every key below Android 12;
 * a Clipboard 2 binary answers `unsupported`). `not-allowed` (a common reason): a Preview project's refused
 * `clipboard-read`.
 */
export type DetectPatternsResult = AstryxResult<
  {
    readonly webURL?: boolean;
    readonly webSearch?: boolean;
    readonly number?: boolean;
  },
  ClipboardReason
>;

/** What `write` puts on the pasteboard. */
export interface WriteTextRequest {
  readonly text: string;
}

export interface AstryxClipboardApi extends AstryxCapability {
  /**
   * Replaces the pasteboard's contents with `text`. `ok` means it is there; `not-allowed` means the app's Preview block
   * override dropped it (Clipboard 2 — a Clipboard 1 binary answers `ok` for a dropped write too); `unavailable`, no
   * pasteboard on this device.
   */
  write(request: WriteTextRequest): Promise<WriteTextResult>;
  /** @deprecated Use `write({text})`. Removed in 0.2.0. */
  setString(text: string): Promise<WriteTextResult>;
  /** The pasteboard's text (`value: null` when empty or not text); `not-allowed` when a Preview project's read was refused. */
  getString(): Promise<GetStringResult>;
  /**
   * Which of `patterns` the pasteboard probably holds, without reading its content or showing a paste notice (iOS 14+
   * pattern detection; Android 12+ the clip's URL confidence). A key the platform cannot tell is left out; `[]` answers
   * `ok` with no keys; an unknown pattern name is an `error`.
   */
  detectPatterns(
    patterns: readonly ClipboardPattern[],
  ): Promise<DetectPatternsResult>;
}

const PATTERNS: ReadonlySet<string> = new Set<ClipboardPattern>([
  'webURL',
  'webSearch',
  'number',
]);

const WRITE_REASONS: ReadonlySet<string> = new Set<ClipboardReason | 'error'>([
  'unavailable',
  'error',
]);

let supported: boolean | undefined;

export const AstryxClipboard: AstryxClipboardApi = {
  isAvailable: () => {
    const module = handles().clipboard;
    if (module === null) return false;
    supported ??= module.isSupported() === true;
    return supported;
  },
  version: () => moduleVersion(handles().clipboard),
  async write(request) {
    const module = handles().clipboard;
    if (module === null) return fail('no-module');
    if (!AstryxClipboard.isAvailable())
      return fail<ClipboardReason>(
        'unavailable',
        'The pasteboard is not supported on this device',
      );
    const text = request?.text;
    if (typeof text !== 'string')
      return fail('error', 'write takes {text: string}');
    if (typeof module.write === 'function') {
      const raw = await callNative(module, 'write', {text});
      if (failed(raw)) return raw;
      return str(raw?.status) === 'ok'
        ? ok()
        : failureFrom<ClipboardReason>(raw, WRITE_REASONS);
    }
    // Clipboard 1: the write is void, so a write the Preview policy dropped reads as ok here (the host is told).
    try {
      module.setString(text);
      return ok();
    } catch (error) {
      return fail(
        'error',
        error instanceof Error ? error.message : String(error),
      );
    }
  },
  setString(text) {
    return AstryxClipboard.write({text});
  },
  async getString() {
    if (handles().clipboard === null) return fail('no-module');
    if (!AstryxClipboard.isAvailable())
      return fail<ClipboardReason>(
        'unavailable',
        'The pasteboard is not supported on this device',
      );
    try {
      const value = await handles().clipboard?.getString();
      return ok({
        value: typeof value === 'string' && value.length > 0 ? value : null,
      });
    } catch (error) {
      // A Preview project's refused read rejects natively with code `not-allowed` (the spec's type stays a string).
      if (
        typeof error === 'object' &&
        error !== null &&
        (error as {code?: unknown}).code === 'not-allowed'
      )
        return fail('not-allowed', (error as {message?: string}).message);
      return fail(
        'error',
        error instanceof Error ? error.message : String(error),
      );
    }
  },
  async detectPatterns(patterns) {
    const module = handles().clipboard;
    if (module === null) return fail('no-module');
    if (!AstryxClipboard.isAvailable())
      return fail<ClipboardReason>(
        'unavailable',
        'The pasteboard is not supported on this device',
      );
    if (!Array.isArray(patterns))
      return fail('error', 'detectPatterns takes an array of pattern names');
    const unknown = patterns.find(pattern => !PATTERNS.has(pattern));
    if (unknown !== undefined)
      return fail('error', `Unknown clipboard pattern: ${String(unknown)}`);
    const wanted = new Set<ClipboardPattern>(patterns);
    if (wanted.size === 0) return ok({});
    const raw = await callNative(module, 'detectPatterns', {
      webURL: wanted.has('webURL'),
      webSearch: wanted.has('webSearch'),
      number: wanted.has('number'),
    });
    if (failed(raw)) return raw;
    if (str(raw?.status) !== 'ok')
      return failureFrom<ClipboardReason>(raw, WRITE_REASONS);
    const answer: {webURL?: boolean; webSearch?: boolean; number?: boolean} =
      {};
    for (const pattern of wanted) {
      const value = raw?.[pattern];
      if (typeof value === 'boolean') answer[pattern] = value;
    }
    return ok(answer);
  },
};

/** @internal Forgets the remembered `isSupported` answer (tests swap the module). */
export function resetClipboardForTesting(): void {
  supported = undefined;
}
