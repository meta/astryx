// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `useClipboard()`: the system pasteboard through the platform's `AstryxClipboard`, as the library's copy affordances
 * use it (useCopy, CodeBlock, Timestamp). `isAvailable` is false without the native module (Jest, the web, an app
 * without the platform's pod) and under the provider's `isPlatformEnabled={false}`; components hide copy affordances
 * then. Both calls resolve the platform's own result (`AstryxResult`: `ok`, else `reason` and `message`) and never
 * reject: a refused copy or read is data the caller shows (useCopy confirms only an `ok`). With the platform off, both
 * answer `no-module`, as if the module were absent; with it on, the object answers for itself (`no-module`,
 * `unavailable`, `not-allowed` for a Preview project's read, `error`).
 */
import React from 'react';
import {AstryxClipboard} from '../../../platform/src/clipboard/clipboard';
import {fail} from '../../../platform/src/result';
import type {
  GetStringResult,
  WriteTextRequest,
  WriteTextResult,
} from '../../../platform/src/index';
import {probe, usePlatformEnabled} from './context';

export interface Clipboard {
  /** The platform's probe under the provider's switch: false means a copy will not land (components hide the affordance). */
  readonly isAvailable: boolean;
  /** Puts `text` on the pasteboard; `{ok: true}`, or the platform's reason (`no-module`, `unavailable`, `not-allowed`, `error`). */
  write(request: WriteTextRequest): Promise<WriteTextResult>;
  /** @deprecated Use `write({text})`. Removed in 0.8.0. */
  setString(text: string): Promise<WriteTextResult>;
  /** Reads the pasteboard's text; `{ok: true, value}` (`null` when it holds no text), or the reason (`not-allowed` for a Preview project). */
  getString(): Promise<GetStringResult>;
}

let warnedClipboard = false;

/** Test seam: let the unavailable clipboard warn again. */
export function resetClipboardWarning(): void {
  warnedClipboard = false;
}

function warnOnce(): void {
  if (!__DEV__ || warnedClipboard) return;
  warnedClipboard = true;
  console.warn(
    'Astryx: the clipboard is not available here (no AstryxClipboard module, or the platform is off), so the copy did nothing. Components hide their copy affordances while useClipboard().isAvailable is false.',
  );
}

const message = (error: unknown) =>
  error instanceof Error ? error.message : String(error);

/** The clipboard in effect (see the file comment). */
export function useClipboard(): Clipboard {
  const isPlatformEnabled = usePlatformEnabled();
  return React.useMemo(() => {
    const isAvailable =
      isPlatformEnabled && probe(() => AstryxClipboard.isAvailable());
    const write = async (
      request: WriteTextRequest,
    ): Promise<WriteTextResult> => {
      if (!isPlatformEnabled) {
        warnOnce();
        return fail(
          'no-module',
          'The platform is off (AstryxCapabilitiesProvider isPlatformEnabled={false}).',
        );
      }
      try {
        const result = await AstryxClipboard.write(request);
        if (!result.ok && result.reason === 'no-module') warnOnce();
        return result;
      } catch (error) {
        return fail('error', message(error));
      }
    };
    return {
      isAvailable,
      write,
      setString: text => write({text}),
      getString: async (): Promise<GetStringResult> => {
        if (!isPlatformEnabled)
          return fail(
            'no-module',
            'The platform is off (AstryxCapabilitiesProvider isPlatformEnabled={false}).',
          );
        try {
          return await AstryxClipboard.getString();
        } catch (error) {
          return fail('error', message(error));
        }
      },
    };
  }, [isPlatformEnabled]);
}
