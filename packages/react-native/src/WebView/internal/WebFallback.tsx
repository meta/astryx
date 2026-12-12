// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * What WebView and WebContent show without a web view (no engine, Jest, web): the page's text for an HTML source
 * (internal/htmlToText), or an Open in browser button for a URL (the host's links). The region keeps its label.
 */
import React from 'react';
import {View} from 'react-native';
import type {StyleProp, ViewStyle} from 'react-native';
import {Button} from '../../Button/Button';
import {useStrings} from '../../i18n/strings';
import type {NativeWebViewSource} from '../../../platform/src/index';
import {useHostServices} from '../../platform/hostServices';
import {Text} from '../../Text/Text';
import {htmlToText} from './htmlToText';

export function WebFallback({
  source,
  label,
  style,
  rootProps,
}: {
  source: NativeWebViewSource | null;
  label: string;
  style: StyleProp<ViewStyle>;
  rootProps: object;
}): React.JSX.Element {
  const strings = useStrings();
  const {links} = useHostServices();
  const text = React.useMemo(
    () =>
      source !== null && 'html' in source ? htmlToText(source.html) : null,
    [source],
  );
  return (
    <View {...rootProps} accessibilityLabel={label} style={style}>
      {text !== null ? (
        <Text>{text}</Text>
      ) : source !== null && ('uri' in source || 'url' in source) ? (
        <Button
          label={strings.webContentOpenInBrowser}
          icon="externalLink"
          variant="secondary"
          onClick={() => {
            // A page by address opens in the browser; a bundled folder's page (`{bundle}`) has no address outside the app.
            links
              .open('uri' in source ? source.uri : source.url)
              .catch(() => undefined);
          }}
        />
      ) : null}
    </View>
  );
}

/** The platform's source for html (wins) or url (`{uri}`, as React Native spells it), or null when neither is set. */
export function webSource(
  html: string | undefined,
  baseUrl: string | undefined,
  url: string | undefined,
  grantsOrigin = false,
): NativeWebViewSource | null {
  if (html !== undefined && html !== '') {
    // `grantsOrigin` is the platform web view's revision-4 key (HTML takes `baseUrl`'s origin only with it); an earlier
    // binary ignores it, so it rides on the source whenever it is asked for.
    const source: {html: string; baseUrl?: string; grantsOrigin?: boolean} = {
      html,
      ...(baseUrl !== undefined ? {baseUrl} : null),
      ...(grantsOrigin ? {grantsOrigin: true} : null),
    };
    return source;
  }
  return url !== undefined && url !== '' ? {uri: url} : null;
}
