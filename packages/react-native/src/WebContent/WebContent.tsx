// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * WebContent — an inline document: an HTML string or a web page as tall as its content, with loading and failure
 * states. Built on
 * WebView, the primitive.
 * @input html (wins) with baseUrl and grantsOrigin, or url; label; height (auto, fill); allowedOrigins; layerTypeAndroid; onMessage,
 *   onLoad, onError, onOpenExternal; ref → WebViewHandle (postMessage, reload); id/isHidden
 * @output a WebView: `auto` grows to the page's height inside the screen's scroll view (the page does not scroll
 *   itself), `fill` takes the parent's space and scrolls; a spinner until the first load ends; a failure line with Try
 *   again when it does not load. Without a web view (the web package not installed, Jest, the web, the platform off):
 *   WebView's fallback, the page's text for `html`, an Open in browser button for `url`.
 * @position A screen's body (an artifact viewer, help, terms), a sheet's content.
 * RN/system control: WebView's (WKWebView / android.webkit.WebView through the platform package).
 * Composition: the region carries `label`; the page's own elements are read by VoiceOver and TalkBack inside it.
 */
import React from 'react';
import {View} from 'react-native';
import {Button} from '../Button/Button';
import type {RNBaseProps} from '../contract/base';
import {useStrings} from '../i18n/strings';
import {baseTargetProps} from '../internal/base';
import {useNativeWebView} from '../platform/capabilities/useWebView';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {Spinner} from '../Spinner/Spinner';
import {Text} from '../Text/Text';
import {webSource, WebFallback} from '../WebView/internal/WebFallback';
import {WebView, type WebViewHandle} from '../WebView/WebView';
import type {WebContentCoreProps} from './WebContent.contract';
import {useWebContentStyles} from './WebContent.styles';

export type WebContentProps = WebContentCoreProps &
  RNBaseProps & {ref?: React.Ref<WebViewHandle>};

type Status = 'loading' | 'ready' | 'failed';

export function WebContent({
  html,
  baseUrl,
  grantsOrigin = false,
  url,
  label,
  height = 'auto',
  allowedOrigins,
  layerTypeAndroid,
  onMessage,
  onLoad,
  onError,
  onOpenExternal,
  ref,
  ...base
}: WebContentProps): React.JSX.Element {
  useInspectable('WebContent', base);
  const s = useWebContentStyles();
  const strings = useStrings();
  const hasWebView = useNativeWebView() !== null;
  const baseProps = baseTargetProps(base);
  const view = React.useRef<WebViewHandle>(null);
  const [status, setStatus] = React.useState<Status>('loading');
  const [contentHeight, setContentHeight] = React.useState<number | null>(null);
  const source = webSource(html, baseUrl, url, grantsOrigin);
  const sourceKey =
    source === null
      ? ''
      : 'html' in source
        ? `html:${source.baseUrl ?? ''}:${grantsOrigin ? 'origin' : ''}:${source.html}`
        : 'bundle' in source
          ? `bundle:${source.bundle.name}:${source.bundle.path ?? ''}`
          : `url:${'uri' in source ? source.uri : source.url}`;

  React.useEffect(() => {
    setStatus('loading');
    setContentHeight(null);
  }, [sourceKey]);

  const reload = React.useCallback(() => {
    setStatus('loading');
    view.current?.reload();
  }, []);
  React.useImperativeHandle<WebViewHandle, WebViewHandle>(
    ref,
    () => ({
      postMessage: (data: string) => view.current?.postMessage(data),
      reload,
    }),
    [reload],
  );

  const isAuto = height === 'auto';
  if (!hasWebView || source === null) {
    return (
      <WebFallback
        source={source}
        label={label}
        style={[s.fallback, !isAuto && s.fill, baseProps.style]}
        rootProps={baseProps}
      />
    );
  }
  const sized = isAuto
    ? contentHeight !== null && status !== 'failed'
      ? {height: contentHeight}
      : s.pending
    : s.fill;
  return (
    <View {...baseProps} style={[s.root, sized, baseProps.style]}>
      {status === 'failed' ? (
        <View style={s.failed}>
          <Text color="secondary">{strings.webContentFailed}</Text>
          <Button
            label={strings.webContentRetry}
            variant="secondary"
            onClick={reload}
          />
        </View>
      ) : null}
      <View style={status === 'failed' ? s.hiddenView : s.view}>
        <WebView
          ref={view}
          label={label}
          {...(html !== undefined ? {html} : null)}
          {...(baseUrl !== undefined ? {baseUrl} : null)}
          grantsOrigin={grantsOrigin}
          {...(url !== undefined ? {url} : null)}
          {...(allowedOrigins !== undefined ? {allowedOrigins} : null)}
          {...(layerTypeAndroid !== undefined ? {layerTypeAndroid} : null)}
          isScrollEnabled={!isAuto}
          onContentHeight={event => setContentHeight(event.height)}
          onLoad={page => {
            setStatus(current => (current === 'failed' ? current : 'ready'));
            onLoad?.(page);
          }}
          onError={error => {
            setStatus('failed');
            onError?.(error);
          }}
          {...(onMessage !== undefined ? {onMessage} : null)}
          {...(onOpenExternal !== undefined ? {onOpenExternal} : null)}
        />
      </View>
      {status === 'loading' ? (
        <View style={s.overlay} pointerEvents="none">
          <Spinner size="lg" />
        </View>
      ) : null}
    </View>
  );
}

WebContent.astryxPart = 'WebContent';
