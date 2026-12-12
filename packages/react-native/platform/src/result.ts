// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The one result vocabulary of the platform package.
 *
 * Every asynchronous API resolves an `AstryxResult`: `{ok: true, …}` with the operation's data, or
 * `{ok: false, reason, message?}`. Nothing rejects. `reason` is the only error field: a kebab-case token from the
 * API's own closed set plus the six common reasons — `no-module` (no native module or view at all: the web, Jest),
 * `not-linked` (the package's native code is there but the app did not opt this capability in; the caller's fallback
 * is the same as for `no-module`), `unsupported` (the binary predates the method or option),
 * `cancelled` (the person backed out: the one failure that is not an error — never logged or shown as one),
 * `not-allowed` (the Preview policy refused this capability for the calling project — blocked by the app or declined
 * by the person; the app runtime never sees it) and `error` (anything else; a token the JavaScript does not know maps
 * here). `message` is the platform's own text for logs: never shown as is, never carrying a URL's query, a cookie, a
 * key or a token.
 *
 * `unsupported` has one meaning: **this binary predates the method or option** — a newer build fixes it. A platform or
 * device limitation is never `unsupported`: it is a module reason — `unsupported-option` for an option this platform does
 * not implement (secure storage's `requireUserPresence` on Android), the module's own token for an operation
 * (`AstryxClientIdentity.bindToHosts` → `not-presentable`) — and `AstryxPlatformInfo.features` / `supports(name)` is the
 * machine-readable probe for it, so an app designs its fallback instead of waiting for a build.
 *
 * `unavailable`, where a module's own set lists it, always means **the module is linked and current, but this device or
 * this build cannot do it right now** — an environmental condition, not a missing module (`no-module`) or an older
 * binary (`unsupported`): the Keychain without an application identifier (an unsigned Simulator build), a runtime with no
 * cookie store, Android without permission to read the network state, a module torn down while the runtime reloads.
 * Retrying later, or in another build, may succeed; the caller's fallback is the same as for `no-module`.
 *
 * A module may add documented optional fields to its failure (`DownloadResult`'s `httpStatus?`); `reason` remains the
 * discriminator and the only field an app branches on, and such a field is read as a detail of that reason, never as a
 * second way to tell what happened.
 *
 * Views share one more reason, `no-native-view` (`AstryxViewReason`): the native view is not registered in this binary
 * (the web, Jest, a linked capability whose view class is missing). One contract for every view: a view that wraps
 * content (`MaterialView`, `GlassContainerView`, `NativeGlassView`, `NativeScrollEdgeView`, `SwipeRowView`, `DragSnapView`, `ZoomPagerView`, `GestureOwnerView`,
 * `TouchShieldView`) renders its children in a plain `View`; a leaf view (`SymbolView`, `NativeWebView`, `NativeVideoView`,
 * `PdfView`, `NativeButton`, `NativeTextField`, `PreviewHostView`) renders its `fallback` (nothing by default) and calls
 * `onError` once per mount — with the common reason `not-linked` (the message naming the opt-in) when core's native code
 * is here and the app left the view's capability out, else `no-native-view`; `CameraView` keeps its simulated camera
 * and reports `not-linked` the same way. `is<View>Available()` is the probe to ask first. Either way the view's
 * `AccessibilityProps` (src/accessibility.ts) reach what renders — the native view, or the plain `View` that stands in —
 * so a screen reader hears the same control; a leaf view's `fallback` carries its own.
 */

/**
 * The reasons every API may answer: `no-module` (no native code here), `not-linked` (the app did not opt the
 * capability in, opted in per app), `unsupported` (an older binary), `cancelled` (the
 * person backed out — not an error), `not-allowed` (the Preview policy refused this capability for the calling
 * project: blocked by the app or declined by the person; the app runtime never sees it) and `error` (anything else).
 */
export type AstryxCommonReason =
  | 'no-module'
  | 'not-linked'
  | 'unsupported'
  | 'cancelled'
  | 'not-allowed'
  | 'error';

/** The reason every view may report: its native side is not registered in this binary (see the file comment). */
export type AstryxViewReason = 'no-native-view';

/** The common reasons as a set, for the wrappers that read native tokens (`failureFrom`). */
export const ASTRYX_COMMON_REASONS: ReadonlySet<string> =
  new Set<AstryxCommonReason>([
    'no-module',
    'not-linked',
    'unsupported',
    'cancelled',
    'not-allowed',
    'error',
  ]);

/** A failed call: `reason` from the API's closed set or the common reasons, `message` for logs. */
export interface AstryxFailure<R extends string = never> {
  readonly ok: false;
  readonly reason: R | AstryxCommonReason;
  readonly message?: string;
}

/** A settled call: the data with `ok: true`, or an `AstryxFailure`. */
export type AstryxResult<
  T extends object = Record<never, never>,
  R extends string = never,
> = ({readonly ok: true} & T) | AstryxFailure<R>;

/** `{ok: true, …value}`. */
export function ok<T extends object = Record<never, never>>(
  value?: T,
): {readonly ok: true} & T {
  return {ok: true, ...(value as T)};
}

/** `{ok: false, reason, message?}` (an empty message is left out). */
export function fail<R extends string = never>(
  reason: R | AstryxCommonReason,
  message?: string,
): AstryxFailure<R> {
  return message !== undefined && message !== ''
    ? {ok: false, reason, message}
    : {ok: false, reason};
}

/** Whether a result is the person backing out (`reason: 'cancelled'`): not an error, so nothing to show or log. */
export function isCancelled(result: {
  readonly ok: boolean;
  readonly reason?: string;
}): boolean {
  return result.ok === false && result.reason === 'cancelled';
}

/** Whether a result failed (a type guard over the union). */
export function isFailure<T extends object, R extends string>(
  result: AstryxResult<T, R>,
): result is AstryxFailure<R> {
  return result.ok === false;
}
