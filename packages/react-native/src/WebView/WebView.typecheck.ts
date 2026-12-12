// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level assertions for WebView (rn-library.md section 4). No runtime.
import type {NativeWebViewProps} from '../../platform/src/web/types';
import type {WebViewProps} from './WebView';

// The events are the platform's own types: a handler written for `NativeWebView` is a handler for WebView, and the
// other way round, under strictFunctionTypes (the library README's claim).
type Handlers = Required<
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
>;
declare const platformHandlers: Handlers;
export const fromPlatform: WebViewProps = {
  label: 'x',
  html: '',
  ...platformHandlers,
};
declare const libraryProps: Required<WebViewProps>;
export const toPlatform: Handlers = {
  onLoadStart: libraryProps.onLoadStart,
  onLoad: libraryProps.onLoad,
  onError: libraryProps.onError,
  onProgress: libraryProps.onProgress,
  onContentHeight: libraryProps.onContentHeight,
  onMessage: libraryProps.onMessage,
  onOpenExternal: libraryProps.onOpenExternal,
  onNavigationBlocked: libraryProps.onNavigationBlocked,
  onContentProcessEnded: libraryProps.onContentProcessEnded,
};
// Revision 13: an app that shows its own card opts out of the reload and narrows on the reason.
export const processEnd: WebViewProps = {
  label: 'x',
  url: 'https://example.com',
  reloadsOnContentProcessEnd: false,
  onContentProcessEnded: event =>
    event.reason === 'killed-for-memory' && !event.willReload
      ? undefined
      : undefined,
};
// The failure's reason is the platform's closed union: a handler may narrow on `invalid-config`; `ok: false` rides along.
export const narrowing: WebViewProps = {
  label: 'x',
  html: '',
  onError: failure =>
    failure.ok === false && failure.reason === 'invalid-config'
      ? undefined
      : undefined,
};
// A registered session (revision 4) is accepted beside the options.
export const sessions: WebViewProps[] = [
  {label: 'x', url: 'https://example.com', session: {sessionId: 'session-1'}},
  {
    label: 'x',
    url: 'https://example.com',
    session: {
      isEphemeral: true,
      pin: {origin: 'https://example.com', pathPrefix: '/docs'},
    },
  },
];

export const accepted: WebViewProps[] = [
  {label: 'Artifact', html: '<h1>Notes</h1>'},
  {
    label: 'Help',
    html: '<a href="/faq">FAQ</a>',
    baseUrl: 'https://example.com',
    grantsOrigin: true,
  },
  {
    label: 'Sign in',
    url: 'https://example.com/login',
    allowedOrigins: ['https://example.com'],
    isScrollEnabled: false,
    layerTypeAndroid: 'hardware',
    onLoadStart: (_event: {url: string}) => undefined,
    onProgress: (_event: {progress: number}) => undefined,
    onContentHeight: (_event: {height: number}) => undefined,
    onMessage: (_event: {data: string}) => undefined,
    onNavigationBlocked: (_event: {url: string; reason: string}) => undefined,
    id: 'view',
    isHidden: false,
  },
];

export const rejected: WebViewProps[] = [
  // prettier-ignore
  // @ts-expect-error label (the view's name) is required
  {html: '<p>x</p>'},
  // prettier-ignore
  // @ts-expect-error layerTypeAndroid is software or hardware
  {label: 'x', html: '', layerTypeAndroid: 'gpu'},
  // prettier-ignore
  // @ts-expect-error onMessage takes one event object with the page's string, not a native event
  {label: 'x', html: '', onMessage: (_event: {nativeEvent: unknown}) => undefined},
  // prettier-ignore
  // @ts-expect-error the events are one object each, not positional arguments
  {label: 'x', html: '', onNavigationBlocked: (_url: string, _reason: string) => undefined},
  // prettier-ignore
  // @ts-expect-error style is not a prop
  {label: 'x', html: '', style: {}},
  // prettier-ignore
  // @ts-expect-error the content process end's reason is a closed union
  {label: 'x', html: '', onContentProcessEnded: (_event: {reason: 'anything'; willReload: boolean; url: string}) => undefined},
  // prettier-ignore
  // @ts-expect-error the failure's reason is the platform's closed union, not any string
  {label: 'x', html: '', onError: (_failure: {reason: 'anything'; message: string; url: string}) => undefined},
];
