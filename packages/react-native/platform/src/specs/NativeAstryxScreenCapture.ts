// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the Android screen-capture block (android/…/screenCapture/AstryxScreenCaptureModule.kt): JavaScript
 * holds `FLAG_SECURE` on the app's window — no screenshots, no screen recording, a blank recents thumbnail — for as
 * long as a restricted body shows, natively rendered or not (a web view's `preventsCapture` prop is one such hold; the
 * module is for everything else: a native Markdown or document body, an image, a sheet, a PDF). The wrapper is
 * `AstryxScreenCapture` in src/screenCapture/screenCapture.ts (`preventCapture()` → a release; `usePreventCapture`).
 *
 * Why native, and why synchronous: Android takes the recents snapshot when the activity pauses, which can be before a
 * JavaScript cover draws, so the flag — not a cover — is what keeps a restricted body out of the snapshot; and the flag
 * must be on the window before the first frame of the body, so `hold` is a synchronous method that applies the flag on
 * the UI thread before it returns where it safely can (the caller's thread waits for the UI thread up to a bound; on
 * the UI thread itself it applies directly), and reports `applied: false` when the UI thread did not get to it within
 * the bound (the change is still queued; `holds` counts it). Ordering: the apply is posted at the hold, and a body
 * rendered after the call is mounted on the same UI thread later, so the flag precedes the body's first frame either way.
 *
 * The count is process-wide and ref-counted: the flag is set with the first hold and cleared with the last, across
 * React Native runtimes and activity re-creation (the count is re-applied to the activity that resumes). Holds are
 * kept per runtime: a runtime that goes away (a reload, a host restart) takes its holds with it, so the flag never
 * sticks for the life of the process, and one runtime's release never lowers another's holds. A flag the app set
 * itself before the first hold is left alone by the last release. Other windows: React Native's Modal (the library's
 * sheets, dialogs, menus and drawers on Android) is a window of its own; a modal shown during a hold inherits the flag
 * (React Native's rule), a modal already up when the first hold comes gets it from the module, and both lose it with
 * the last release. A Preview project's runtime is answered `not-allowed` (the host app's window is the app's, not a
 * project's; a project's web view keeps `preventsCapture`).
 *
 * Owner: @astryxdesign/react-native. Platforms: Android. Since: 2026-11-12. Stability: exploration.
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type ScreenCaptureRequest = {
  /** Reserved (R4: payloads are objects in); nothing yet. */
  reserved?: boolean;
};

export type ScreenCaptureResult = {
  /** `ok` or `error`. */
  status: string;
  /** For `error`: `not-allowed` (a Preview project's runtime), `no-window` (no resumed activity to protect; the hold is counted and applied when one resumes), `error`. */
  reason: string;
  message: string;
  /** The process-wide hold count after the call — for the app's runtime; a refused call (`not-allowed`) answers 0, never the app's count. */
  holds: number;
  /** Whether the window's flag agrees with the count when the call returned (false: the UI thread had not applied it within the bound, or `no-window`). */
  applied: boolean;
};

export interface Spec extends TurboModule {
  getConstants(): {
    version: number;
    /** Whether this binary can hold the flag (Android: always; the engine says what it simulates). */
    isSupported?: boolean;
  };
  /** One more hold: the first sets `FLAG_SECURE` on the app's window, on the UI thread before this returns where it safely can. Optional (R3). */
  hold?(request: ScreenCaptureRequest): ScreenCaptureResult;
  /** One hold fewer: the last clears the flag (unless the app had set it itself). A release past zero is `ok` at zero. Optional (R3). */
  release?(request: ScreenCaptureRequest): ScreenCaptureResult;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxScreenCapture');
