// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * WebView — a web page or an HTML string in a native web view: the primitive WebContent is built on.
 * @input html (wins) with baseUrl and grantsOrigin, or url; label; allowedOrigins; isScrollEnabled; layerTypeAndroid; session (cookies,
 *   isEphemeral, pin); applicationNameForUserAgent, userAgent, externalNavigation; externalNavigation; onLoadStart, onLoad, onError, onProgress, onContentHeight, onMessage, onOpenExternal,
 *   onNavigationBlocked; reloadsOnContentProcessEnd, onContentProcessEnded; ref → WebViewHandle (postMessage, reload);
 *   id/isHidden
 * @output the page in the platform's web view (`@astryxdesign/react-native/web`: iOS WKWebView, Android
 *   WebView), filling the space its parent gives; no chrome, loading or failure states of its own (WebContent has those).
 *   Without a web view (the package not installed, Jest, the web, the platform off): the page's text for `html`, an Open
 *   in browser button for `url`.
 * @position Where a screen hosts a page: an artifact or help viewer, a payment page shown in place.
 * RN/system control: WKWebView / android.webkit.WebView through the platform package (safe defaults: no file access,
 *   no pop-ups, the one message channel `window.astryx.postMessage`, which only the page's own origin and the allowed
 *   origins can use; links to other origins open in the system browser; the theme's mode and the text size followed).
 * Composition: the region carries `label`; the page's own elements are read by VoiceOver and TalkBack inside it.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {baseTargetProps} from '../internal/base';
import type {
  NativeWebViewFailure,
  NativeWebViewHandle,
  NativeWebViewProps,
} from '../../platform/src/index';
import {useNativeWebView} from '../platform/capabilities/useWebView';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {useAstryx} from '../theme/useAstryx';
import type {WebViewCoreProps} from './WebView.contract';
import {webSource, WebFallback} from './internal/WebFallback';
import {useWebViewStyles} from './WebView.styles';
import {HandedOnContext, reportUnknownProps} from '../../platform/src/warnings';

/** What a WebView's `ref` can do. */
export interface WebViewHandle {
  /** Delivers `data` to the page as a `message` event on `window` (`event.data`). No-op without a web view. */
  postMessage(data: string): void;
  /** Loads the page again. */
  reload(): void;
}

export type WebViewProps = WebViewCoreProps &
  RNBaseProps & {ref?: React.Ref<WebViewHandle>};

const NO_ORIGINS: readonly string[] = [];

export function WebView({
  html,
  baseUrl,
  grantsOrigin = false,
  url,
  label,
  allowedOrigins,
  isScrollEnabled = true,
  layerTypeAndroid = 'software',
  session,
  applicationNameForUserAgent,
  userAgent,
  externalNavigation,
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
  ...base
}: WebViewProps): React.JSX.Element {
  useInspectable('WebView', base);
  // Before the fallback, so an unknown name reports where no native view draws the page too.
  if (__DEV__) {
    reportUnknownProps('WebView', base);
    // WebView checks the session on every render under its own name; the platform web view skips that session object.
    reportUnknownProps('WebView session', session);
  }
  // The hand-off only skips a development check, so a release build hands on nothing.
  const handedOn = React.useMemo(
    () => (__DEV__ ? {inner: 'NativeWebView session', value: session} : null),
    [session],
  );
  const s = useWebViewStyles();
  const a = useAstryx();
  const NativeWebView = useNativeWebView();
  const baseProps = baseTargetProps(base);
  const view = React.useRef<NativeWebViewHandle>(null);
  const source = webSource(html, baseUrl, url, grantsOrigin);

  React.useImperativeHandle<WebViewHandle, WebViewHandle>(
    ref,
    () => ({
      postMessage: (data: string) => view.current?.postMessage(data),
      reload: () => view.current?.reload(),
    }),
    [],
  );

  // Stable handlers that read the latest callbacks, so a parent's new closures never re-render the native view. The
  // platform's events (`NativeWebViewProps`) and this contract's are the same one-object shapes, handed on as they are.
  const latest = React.useRef({
    onLoadStart,
    onLoad,
    onError,
    onProgress,
    onContentHeight,
    onMessage,
    onOpenExternal,
    onNavigationBlocked,
    onContentProcessEnded,
  });
  latest.current = {
    onLoadStart,
    onLoad,
    onError,
    onProgress,
    onContentHeight,
    onMessage,
    onOpenExternal,
    onNavigationBlocked,
    onContentProcessEnded,
  };
  const handlers = React.useMemo<
    Pick<
      NativeWebViewProps,
      | 'onLoadStart'
      | 'onLoad'
      | 'onError'
      | 'onProgress'
      | 'onContentHeight'
      | 'onMessage'
      | 'onOpenExternal'
      | 'onNavigationBlocked'
      | 'onContentProcessEnded'
    >
  >(
    () => ({
      onLoadStart: event => latest.current.onLoadStart?.(event),
      onLoad: event => latest.current.onLoad?.(event),
      onError: (failure: NativeWebViewFailure) =>
        latest.current.onError?.(failure),
      onProgress: event => latest.current.onProgress?.(event),
      onContentHeight: event => latest.current.onContentHeight?.(event),
      onMessage: event => latest.current.onMessage?.(event),
      onOpenExternal: event => latest.current.onOpenExternal?.(event),
      onNavigationBlocked: event => latest.current.onNavigationBlocked?.(event),
      onContentProcessEnded: event =>
        latest.current.onContentProcessEnded?.(event),
    }),
    [],
  );

  if (NativeWebView === null || source === null) {
    return (
      <WebFallback
        source={source}
        label={label}
        style={[s.fallback, baseProps.style]}
        rootProps={baseProps}
      />
    );
  }
  return (
    <View
      {...baseProps}
      accessibilityLabel={label}
      style={[s.root, baseProps.style]}>
      <HandedOnContext.Provider value={handedOn}>
        <NativeWebView
          source={source}
          allowedOrigins={allowedOrigins ?? NO_ORIGINS}
          colorScheme={a.mode}
          textScale={a.textScale}
          isScrollEnabled={isScrollEnabled}
          layerTypeAndroid={layerTypeAndroid}
          {...(session !== undefined ? {session} : null)}
          {...(applicationNameForUserAgent !== undefined
            ? {applicationNameForUserAgent}
            : null)}
          {...(userAgent !== undefined ? {userAgent} : null)}
          {...(externalNavigation !== undefined ? {externalNavigation} : null)}
          {...(reloadsOnContentProcessEnd === false
            ? {reloadsOnContentProcessEnd: false}
            : null)}
          ref={view}
          style={s.view}
          {...handlers}
        />
      </HandedOnContext.Provider>
    </View>
  );
}

WebView.astryxPart = 'WebView';
