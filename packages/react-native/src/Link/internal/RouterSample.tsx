// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Link/internal/RouterSample.tsx
 * @input Links to place under a sample LinkProvider
 * @output The doc-site sample for LinkProvider: an in-memory "router" that records the last href it was given
 * @position LinkProvider examples only (no navigation library; nothing leaves the app). Not exported.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import {textRamp} from '../../theme/typography';
import {LinkProvider} from '../LinkProvider';
import {useLinkProviderStyles} from '../LinkProvider.styles';

export function RouterSample({
  children,
  id,
}: {
  children: React.ReactNode;
  id?: string;
}): React.JSX.Element {
  const s = useLinkProviderStyles();
  const [route, setRoute] = React.useState('/');
  return (
    <View style={s.sample}>
      <LinkProvider component={setRoute} {...(id !== undefined ? {id} : null)}>
        {children}
      </LinkProvider>
      <RNText style={s.route} {...textRamp('code')}>{`route: ${route}`}</RNText>
    </View>
  );
}
