// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the clipboard TurboModule (ios/clipboard/AstryxClipboard.mm: UIPasteboard;
 * android/…/AstryxClipboardModule.kt: ClipboardManager). Plain text only.
 *
 * Version history: 1 — initial.
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-05. Stability:
 * exploration.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type ClipboardWriteRequest = {
  /** The plain text to put on the pasteboard (replacing what is there). */
  text: string;
};

export type ClipboardWriteResult = {
  /** `ok` or `error`. */
  status: string;
  /**
   * For `error`: `not-allowed` (a Preview project whose `clipboard-write` the app blocked: nothing was copied, and the
   * host's onPreviewCapabilityDenied carries the refusal), `unavailable` (no pasteboard on this device) or `error`.
   */
  reason: string;
  message: string;
};

export type ClipboardDetectPatternsRequest = {
  /** Look for a probable web URL. */
  webURL?: boolean;
  /** Look for a probable web search (text that is not a URL). */
  webSearch?: boolean;
  /** Look for a number. */
  number?: boolean;
};

export type ClipboardDetectPatternsResult = {
  /** `ok` or `error`. */
  status: string;
  /** For `error`: `not-allowed` (a Preview project whose `clipboard-read` was refused), `unavailable` or `error`. */
  reason: string;
  message: string;
  /** For `ok`, one key per requested pattern the platform could tell (left out when it cannot). */
  webURL?: boolean;
  webSearch?: boolean;
  number?: boolean;
};

export interface Spec extends TurboModule {
  /**
   * Spec evolution rules (README): `version` is this module's behaviour revision (see the history above). JavaScript
   * reads it through moduleVersion() (src/modules.ts), which answers null for a binary built before it existed.
   */
  getConstants(): {version: number};
  isSupported(): boolean;
  /** The first release's write: void, so a write the Preview policy dropped is indistinguishable from one that landed. */
  setString(text: string): void;
  getString(): Promise<string>;
  /** Version 2: writes `text` and resolves whether it landed (R11: `status`, `reason`, `message`). */
  write?(request: ClipboardWriteRequest): Promise<ClipboardWriteResult>;
  /**
   * Version 3: which of the requested patterns the pasteboard probably holds, never reading its content (no paste notice). A key the
   * platform cannot tell is left out (Android has no web-search or number classifier; below Android 12, none).
   */
  detectPatterns?(
    request: ClipboardDetectPatternsRequest,
  ): Promise<ClipboardDetectPatternsResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxClipboard');
