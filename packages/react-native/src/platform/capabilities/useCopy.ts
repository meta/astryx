// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A copy affordance's state over the platform's clipboard (useClipboard): `isAvailable` (draw the button only when
 * true), `copy(text)` resolving the platform's result, and the outcome of the last copy — `status` `copied` for
 * COPY_CONFIRMATION_MS after one the platform confirmed (`isCopied` is true then, so the button shows its check glyph
 * and the catalog's "Copied" announcement), `failed` for the same window after one it refused, with the failure in
 * `failure` and one development warning naming the reason. A refused copy never confirms.
 *
 *   const {isAvailable, isCopied, copy} = useCopy({onCopied: () => haptics.commit()});
 */
import React from 'react';
import type {WriteTextResult} from '../../../platform/src/index';
import {useClipboard} from './useClipboard';

/** A refused copy: the platform's failure (`reason`, `message`). */
export type CopyFailure = Extract<WriteTextResult, {readonly ok: false}>;

/** How long a copy button shows its confirmation (core CodeBlock's copied state). */
export const COPY_CONFIRMATION_MS = 2000;

/** The last copy's outcome: at rest, confirmed by the platform, or refused by it. */
export type CopyStatus = 'idle' | 'copied' | 'failed';

export interface CopyAction {
  readonly isAvailable: boolean;
  /** `copied` or `failed` for COPY_CONFIRMATION_MS after a copy, then `idle`. */
  readonly status: CopyStatus;
  /** True while `status` is `copied` (the confirmation window). */
  readonly isCopied: boolean;
  /** @deprecated Use `isCopied`. Removed in 0.2.0. */
  readonly copied: boolean;
  /** The refused copy's failure while `status` is `failed`; null otherwise. */
  readonly failure: CopyFailure | null;
  /** Copies `text`; resolves the platform's result (also reported through `status`, `onCopied` and `onCopyFailed`). */
  copy(text: string): Promise<WriteTextResult>;
}

export interface UseCopyOptions {
  /** Called once the platform confirmed the copy (the moment for a haptic). */
  readonly onCopied?: () => void;
  /** Called when the platform refused it, with its failure. */
  readonly onCopyFailed?: (failure: CopyFailure) => void;
}

let warnedRefusal = false;

/** Test seam: let a refused copy warn again. */
export function resetCopyWarning(): void {
  warnedRefusal = false;
}

export function useCopy(options?: UseCopyOptions): CopyAction;
/** @deprecated Pass one options object: `useCopy({onCopied, onCopyFailed})`. Removed in 0.2.0. */
export function useCopy(
  onCopied?: () => void,
  onCopyFailed?: (failure: CopyFailure) => void,
): CopyAction;
export function useCopy(
  optionsOrOnCopied?: UseCopyOptions | (() => void),
  positionalOnCopyFailed?: (failure: CopyFailure) => void,
): CopyAction {
  const onCopied =
    typeof optionsOrOnCopied === 'function'
      ? optionsOrOnCopied
      : optionsOrOnCopied?.onCopied;
  const onCopyFailed =
    typeof optionsOrOnCopied === 'function'
      ? positionalOnCopyFailed
      : optionsOrOnCopied?.onCopyFailed;
  const clipboard = useClipboard();
  const [outcome, setOutcome] = React.useState<{
    status: CopyStatus;
    failure: CopyFailure | null;
  }>({status: 'idle', failure: null});
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = React.useRef({onCopied, onCopyFailed});
  latest.current = {onCopied, onCopyFailed};
  React.useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );
  const copy = React.useCallback(
    async (text: string): Promise<WriteTextResult> => {
      const result = await clipboard.write({text});
      if (result.ok) {
        latest.current.onCopied?.();
        setOutcome({status: 'copied', failure: null});
      } else {
        if (__DEV__ && !warnedRefusal) {
          warnedRefusal = true;
          console.warn(
            `Astryx: the platform refused a copy (${result.reason}${result.message !== undefined ? `: ${result.message}` : ''}); the button shows no confirmation. useCopy's onCopyFailed receives the failure.`,
          );
        }
        latest.current.onCopyFailed?.(result);
        setOutcome({status: 'failed', failure: result});
      }
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        timer.current = null;
        setOutcome({status: 'idle', failure: null});
      }, COPY_CONFIRMATION_MS);
      return result;
    },
    [clipboard],
  );
  const isCopied = outcome.status === 'copied';
  return {
    isAvailable: clipboard.isAvailable,
    status: outcome.status,
    isCopied,
    copied: isCopied,
    failure: outcome.failure,
    copy,
  };
}
