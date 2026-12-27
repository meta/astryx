// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `NativeWebView`: the web view for direct use over AstryxWebView (src/specs/AstryxWebViewNativeComponent.ts), hardened
 * per core's `NativeWebViewProps`. `<NativeWebView source={{uri}} />` is the hello world: no allowed origins (every
 * followed link opens outside), the `PlatformAppearanceProvider`'s colour scheme (`light` when told nothing), text at 1×,
 * a scrolling page. It maps the props onto the host's, turns the host's direct events into one-object callbacks
 * (`onLoad({url, title})`, `onProgress({progress})`, …), and exposes postMessage and reload through `ref` (`handleRef`
 * until 0.8.0). The library's `WebView` composes it (the `Native*` prefix keeps the two apart).
 */
import React from 'react';
import type {HostComponent, HostInstance} from 'react-native';
import {AstryxPlatform, usePlatformAppearance} from '../index';
import type {
  NativeWebViewHandle,
  NativeWebViewProps,
  WebContentErrorReason,
  WebNavigationBlockedReason,
} from '../index';
import {
  NATIVE_WEB_VIEW_NAME,
  registerTestingReset,
  useReportNoNativeView,
} from '../host';
import {webHandles} from './handles';
import {AstryxWebViewInfo} from './features';
import {
  isWebBundleName,
  isWebBundlePath,
  WEB_BUNDLE_SCHEME,
} from './webBundles';
import {linkMenuHostValue} from './linkMenu';
import {processEndedEvent, registerProcessEndTarget} from './processEnd';
import type {NativeProps as WebViewHostProps} from '../specs/web/AstryxWebViewNativeComponent';

export type {NativeWebViewCommands} from './handles';
import type {NativeWebViewCommands} from './handles';
import {HandedOnContext, isHandedOn, reportUnknownProps} from '../warnings';

const REASONS: readonly WebContentErrorReason[] = [
  'offline',
  'timeout',
  'ssl',
  'invalid-url',
  'invalid-config',
  'unsupported',
  'no-native-view',
  'error',
];

/** A native reason the seam names, else `error` (a newer binary may send a reason this JavaScript does not know). */
export function webErrorReason(reason: string): WebContentErrorReason {
  return (REASONS as readonly string[]).includes(reason)
    ? (reason as WebContentErrorReason)
    : 'error';
}

/** A native block reason the seam names, else `pin` (an older binary sends no reason: only the pin blocked then). */
export function blockedReason(
  reason: string | undefined,
): WebNavigationBlockedReason {
  return reason === 'newWindow' || reason === 'external' || reason === 'scheme'
    ? reason
    : 'pin';
}

/** A session the seam refuses before anything crosses: the reason `onError` reports and its message. */
export type SessionRefusal = {
  readonly reason: 'invalid-config' | 'unsupported';
  readonly message: string;
};

/**
 * Why the seam refuses a `session` before anything crosses (or null): `{sessionId}` naming no session (empty, or not a
 * string) — the host cannot tell an empty id from none (its `sessionId` prop is '' for both), so the page would load
 * without its session, in the shared store and outside its pin; the view loads nothing instead and reports
 * `invalid-config`, as it does for an unknown id (the README's revision-4 paragraph). And `allowsPageStorage: false`
 * on a binary whose web view is before revision 7 (`pageStorage` not supported): an older binary would ignore the key
 * and load the page with storage on, so nothing loads and `onError` reports `unsupported` (a privacy guarantee is never
 * silently dropped; the caller checks `useWebViewSupports('pageStorage')` or `AstryxWebViewInfo.supports` first).
 */
export function sessionRefusal(
  session: NativeWebViewProps['session'],
  supportsPageStorage: () => boolean = () =>
    AstryxWebViewInfo.supports('pageStorage'),
): SessionRefusal | null {
  if (session === undefined) {
    return null;
  }
  if ('sessionId' in session) {
    if (typeof session.sessionId !== 'string' || session.sessionId === '') {
      return {
        reason: 'invalid-config',
        message:
          'session.sessionId names no session: pass the id AstryxWebSessions.create(…) answered (nothing loads until it does).',
      };
    }
    return null;
  }
  if (session.allowsPageStorage === false && !supportsPageStorage()) {
    return {
      reason: 'unsupported',
      message:
        "session.allowsPageStorage needs web view revision 7 (feature 'pageStorage'); this binary would load the page with storage on, so nothing loads.",
    };
  }
  return null;
}

/** A bundle page's path: the one given, else `/index.html`. */
export function bundlePagePath(path: string | undefined): string {
  return path === undefined ? '/index.html' : path;
}

/** The URL a load failure names for `source` ('' for an inline document without a base; a bundle page's `astryx-bundle://<name><path>`). */
export function sourceUrl(source: NativeWebViewProps['source']): string {
  if ('bundle' in source) {
    return `${WEB_BUNDLE_SCHEME}://${typeof source.bundle?.name === 'string' ? source.bundle.name : ''}${bundlePagePath(typeof source.bundle?.path === 'string' ? source.bundle.path : undefined)}`;
  }
  if ('html' in source) {
    return source.baseUrl ?? '';
  }
  return 'uri' in source ? source.uri : source.url;
}

/**
 * Why the seam refuses a `bundle` source before anything crosses (or null): a name that is not a DNS label or a path
 * the handler would refuse (`invalid-config`: the host would otherwise load nothing and say nothing), and a binary whose
 * web view is before revision 8, or Android's bundles module before version 2 (`bundledOrigin` not supported: an older binary ignores `bundleName` and shows an
 * empty view, so nothing loads and `onError` reports `unsupported`; the caller checks `useWebViewSupports('bundledOrigin')`
 * or `AstryxWebViewInfo.supports` first) — or whose page channel cannot tell frames apart (`channelIsolation` not
 * supported: on an Android WebView without document-start scripts and WebMessageListener the channel runs over the
 * `@JavascriptInterface` bridge, which any frame of the page can reach; a bundle's page renders other users' content
 * in frames, so it never runs there: `unsupported`, nothing loads. The native view refuses the same way.)
 */
export function sourceRefusal(
  source: NativeWebViewProps['source'],
  supportsBundledOrigin: () => boolean = () =>
    AstryxWebViewInfo.supports('bundledOrigin'),
  session?: NativeWebViewProps['session'],
  supportsChannelIsolation: () => boolean = () =>
    AstryxWebViewInfo.supports('channelIsolation'),
): SessionRefusal | null {
  if (!('bundle' in source)) {
    return null;
  }
  if (!isWebBundleName(source.bundle?.name)) {
    return {
      reason: 'invalid-config',
      message:
        'source.bundle.name is a bundle name (a DNS label) registered with AstryxWebBundles.register.',
    };
  }
  if (
    source.bundle.path !== undefined &&
    !isWebBundlePath(source.bundle.path)
  ) {
    return {
      reason: 'invalid-config',
      message:
        "source.bundle.path starts with '/' and has no '..', '.', hidden or empty segment.",
    };
  }
  // The bundle origin is the pin and takes no cookies: a session that names either is a mistake, refused rather than ignored.
  let namesPinOrCookies =
    session !== undefined &&
    !('sessionId' in session) &&
    session.pin !== undefined;
  if (namesPinOrCookies) {
    return {
      reason: 'invalid-config',
      message:
        'A bundled page takes no session.pin or session.cookies: its origin is the pin and no https host takes the cookies.',
    };
  }
  if (!supportsBundledOrigin()) {
    return {
      reason: 'unsupported',
      message:
        "source.bundle needs web view revision 8 (feature 'bundledOrigin'); this binary would show an empty view, so nothing loads.",
    };
  }
  if (!supportsChannelIsolation()) {
    return {
      reason: 'unsupported',
      message:
        "source.bundle needs a page channel that tells frames apart (feature 'channelIsolation'); this device's WebView runs the channel over a bridge every frame can reach, so nothing loads.",
    };
  }
  return null;
}

/** The host's flat props for a seam `session` (absent keys stay absent, so an older binary sees nothing new). A refused session (`sessionRefusal`) crosses as nothing. */
export function sessionHostProps(
  session: NativeWebViewProps['session'],
): Partial<WebViewHostProps> {
  if (!session) {
    return {};
  }
  if ('sessionId' in session) {
    return typeof session.sessionId === 'string' && session.sessionId !== ''
      ? {sessionId: session.sessionId}
      : {};
  }
  return {
    ...(session.isEphemeral ? {ephemeral: true} : null),
    ...(session.allowsPageStorage === false
      ? {allowsPageStorage: false}
      : null),
    ...(session.pin
      ? {
          pinnedOrigin: session.pin.origin,
          ...(session.pin.pathPrefix
            ? {pinnedPathPrefix: session.pin.pathPrefix}
            : null),
        }
      : null),
  };
}

/** The host's source props: `{html, baseUrl?, grantsOrigin?}`, `url` from `uri` (or the older `url` spelling), or `{bundleName, bundlePath?}` (revision 8). */
export function sourceHostProps(
  source: NativeWebViewProps['source'],
): Partial<WebViewHostProps> {
  if ('bundle' in source) {
    return {
      bundleName: source.bundle.name,
      ...(source.bundle.path !== undefined
        ? {bundlePath: source.bundle.path}
        : null),
    };
  }
  if ('html' in source) {
    return {
      html: source.html,
      ...(source.baseUrl !== undefined ? {baseUrl: source.baseUrl} : null),
      ...(source.grantsOrigin ? {grantsOrigin: true} : null),
    };
  }
  return {url: 'uri' in source ? source.uri : source.url};
}

const NO_ORIGINS: readonly string[] = [];

export function createNativeWebView(
  Host: HostComponent<WebViewHostProps>,
  commands: NativeWebViewCommands | null,
): React.ComponentType<NativeWebViewProps> {
  function NativeWebViewHost(
    props: NativeWebViewProps,
  ): React.JSX.Element | null {
    const {
      source,
      allowedOrigins = NO_ORIGINS,
      colorScheme,
      textScale = 1,
      isScrollEnabled = true,
      layerTypeAndroid,
      session,
      allowedExternalSchemes,
      preventsCapture,
      applicationNameForUserAgent,
      userAgent,
      externalNavigation,
      linkMenu,
      onLinkMenuAction,
      warm,
      reloadsOnContentProcessEnd,
      onContentProcessEnded,
      onNavigationBlocked,
      onLoadStart,
      onLoad,
      onError,
      onProgress,
      onContentHeight,
      onMessage,
      onOpenExternal,
      ref,
      style,
      testID,
    } = props;
    const host = React.useRef<HostInstance>(null);
    const appearance = usePlatformAppearance();
    // A session or a bundle source the seam refuses: the native view is not rendered (nothing loads) and `onError` gets
    // `invalid-config` (or `unsupported`) once per refusal and page, as the view itself reports a session it cannot resolve.
    const refusal =
      sessionRefusal(session) ?? sourceRefusal(source, undefined, session);
    const url = sourceUrl(source);
    const latestOnError = React.useRef(onError);
    latestOnError.current = onError;
    const refusalReason = refusal?.reason;
    const refusalMessage = refusal?.message;
    React.useEffect(() => {
      if (refusalReason === undefined || refusalMessage === undefined) {
        return;
      }
      latestOnError.current?.({
        ok: false,
        reason: refusalReason,
        message: refusalMessage,
        url,
      });
    }, [refusalReason, refusalMessage, url]);
    // An explicit scheme wins; else the provider's; told nothing is `system` (the OS decides) — the same rule as PdfView.
    // `system` crosses as the host's own `system`.
    const scheme =
      colorScheme ??
      (appearance.colorScheme === 'dark' || appearance.colorScheme === 'light'
        ? appearance.colorScheme
        : 'system');
    // Revision 10: the link menu crosses as JSON (absent when there is nothing to show, so the view keeps previews off).
    const linkMenuValue = React.useMemo(
      () => linkMenuHostValue(linkMenu),
      [linkMenu],
    );
    // Revision 13: the content process ended. One handler for the host's event and for a test's scripted one
    // (`/testing`'s emitWebContentProcessEnded), reading the latest callback and default.
    const latestProcessEnd = React.useRef({
      onContentProcessEnded,
      reloads: reloadsOnContentProcessEnd !== false,
      testID,
    });
    latestProcessEnd.current = {
      onContentProcessEnded,
      reloads: reloadsOnContentProcessEnd !== false,
      testID,
    };
    const deliverProcessEnded = React.useCallback(
      (nativeEvent: {
        url?: unknown;
        reason?: unknown;
        willReload?: unknown;
      }) => {
        latestProcessEnd.current.onContentProcessEnded?.(
          processEndedEvent(nativeEvent, latestProcessEnd.current.reloads),
        );
      },
      [],
    );
    React.useEffect(
      () =>
        registerProcessEndTarget({
          get testID() {
            return latestProcessEnd.current.testID;
          },
          reloads: () => latestProcessEnd.current.reloads,
          deliver: deliverProcessEnded,
        }),
      [deliverProcessEnded],
    );
    // The handle comes through `ref` (React 19: a prop).
    let handle = ref;
    React.useImperativeHandle<NativeWebViewHandle, NativeWebViewHandle>(
      handle,
      () => ({
        postMessage: (data: string) => {
          if (host.current && commands) {
            commands.postMessage(host.current, data);
          }
        },
        reload: () => {
          if (host.current && commands) {
            commands.reload(host.current);
          }
        },
      }),
      [],
    );
    if (refusal !== null) {
      return null;
    }
    return (
      <Host
        ref={host}
        {...sourceHostProps(source)}
        allowedOrigins={allowedOrigins}
        colorScheme={scheme}
        textScale={textScale}
        scrollEnabled={isScrollEnabled}
        {...(layerTypeAndroid !== undefined ? {layerTypeAndroid} : null)}
        {...sessionHostProps(session)}
        {...(allowedExternalSchemes !== undefined
          ? allowedExternalSchemes.length === 0
            ? {noExternalSchemes: true}
            : {
                allowedExternalSchemes: allowedExternalSchemes.map(name =>
                  name.toLowerCase(),
                ),
              }
          : null)}
        {...(preventsCapture ? {preventsCapture: true} : null)}
        {...(applicationNameForUserAgent !== undefined
          ? {applicationNameForUserAgent}
          : null)}
        {...(userAgent !== undefined ? {userAgent} : null)}
        {...(externalNavigation !== undefined ? {externalNavigation} : null)}
        {...(linkMenuValue !== undefined ? {linkMenu: linkMenuValue} : null)}
        {...(warm === true && 'bundle' in source ? {warm: true} : null)}
        {...(reloadsOnContentProcessEnd === false
          ? {reloadsOnContentProcessEnd: false}
          : null)}
        {...(onContentProcessEnded
          ? {
              onWebContentProcessEnded: event =>
                deliverProcessEnded(event.nativeEvent),
            }
          : null)}
        {...(onLinkMenuAction
          ? {
              onWebLinkMenuAction: event =>
                onLinkMenuAction({
                  id: event.nativeEvent.id,
                  href: event.nativeEvent.href,
                }),
            }
          : null)}
        {...(onNavigationBlocked
          ? {
              onWebNavigationBlocked: event =>
                onNavigationBlocked({
                  url: event.nativeEvent.url,
                  reason: blockedReason(event.nativeEvent.reason),
                }),
            }
          : null)}
        {...(onLoadStart
          ? {onWebLoadStart: event => onLoadStart({url: event.nativeEvent.url})}
          : null)}
        {...(onLoad
          ? {
              onWebLoad: event =>
                onLoad({
                  url: event.nativeEvent.url,
                  title: event.nativeEvent.title,
                }),
            }
          : null)}
        {...(onError
          ? {
              onWebError: event =>
                onError({
                  ok: false,
                  reason: webErrorReason(event.nativeEvent.reason),
                  message: event.nativeEvent.message,
                  url: event.nativeEvent.url,
                }),
            }
          : null)}
        {...(onProgress
          ? {
              onWebProgress: event =>
                onProgress({progress: event.nativeEvent.progress}),
            }
          : null)}
        {...(onContentHeight
          ? {
              onWebContentHeight: event =>
                onContentHeight({height: event.nativeEvent.height}),
            }
          : null)}
        {...(onMessage
          ? {
              onWebMessage: event => {
                // Revision 11 adds who sent it; an older binary sends `data` alone (the fields stay undefined).
                const {data, origin, isMainFrame} = event.nativeEvent as {
                  data: string;
                  origin?: unknown;
                  isMainFrame?: unknown;
                };
                onMessage({
                  data,
                  ...(typeof origin === 'string' ? {origin} : null),
                  ...(typeof isMainFrame === 'boolean' ? {isMainFrame} : null),
                });
              },
            }
          : null)}
        {...(onOpenExternal
          ? {
              onWebOpenExternal: event =>
                onOpenExternal({url: event.nativeEvent.url}),
            }
          : null)}
        style={style}
        {...(testID !== undefined ? {testID} : null)}
      />
    );
  }
  return NativeWebViewHost;
}

let ready: React.ComponentType<NativeWebViewProps> | null | undefined;

/** Whether the native web view is linked here (`is<View>Available()`). */
export function isNativeWebViewAvailable(): boolean {
  return (
    webHandles().WebView != null &&
    AstryxPlatform.isRegistered(NATIVE_WEB_VIEW_NAME)
  );
}

/** The absent-view failure's documented detail: nothing was asked for (the hook's own message and reason win). */
const NO_URL: {readonly url: string; readonly message: string} = {
  url: '',
  message: '',
};

/**
 * The web view over this binary's host view (WKWebView; Android WebView), hardened per core's `NativeWebViewProps`.
 * Where the view is absent (the web, Jest, an app without the package) it renders `fallback` (nothing by default) and
 * reports `onError({ok: false, reason: 'no-native-view', message, url: ''})` once (the absent-view contract, core's
 * result.ts); `isNativeWebViewAvailable()` says which.
 */
export function NativeWebView(
  props: NativeWebViewProps,
): React.JSX.Element | null {
  if (ready === undefined) {
    const Host = webHandles().WebView ?? null;
    ready =
      Host === null
        ? null
        : createNativeWebView(Host, webHandles().WebViewCommands ?? null);
  }
  const handedOn = React.useContext(HandedOnContext);
  // The check runs before the absent check, so an unknown prop reports where the view draws its fallback too. WebView
  // checks the session it renders this view with; this view skips that one value.
  if (__DEV__) {
    reportUnknownProps('NativeWebView', props);
  }
  if (
    __DEV__ &&
    !isHandedOn(handedOn, 'NativeWebView session', props.session)
  ) {
    reportUnknownProps('NativeWebView session', props.session);
  }
  const Component = ready;
  const isAbsent = Component === null || !isNativeWebViewAvailable();
  useReportNoNativeView(isAbsent, props.onError, 'web view', NO_URL, 'web');
  if (isAbsent) {
    return props.fallback === undefined ? null : <>{props.fallback}</>;
  }
  return <Component {...props} />;
}

/** @internal Forgets the built component (tests swap the host). */
export function resetWebViewForTesting(): void {
  ready = undefined;
}
registerTestingReset('WebView', resetWebViewForTesting);
