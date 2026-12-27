// Copyright (c) Meta Platforms, Inc. and affiliates.

/** The strings preview InternationalizationProvider's examples render (private to the library). */
import React from 'react';
import {Text, View} from 'react-native';
import {textRamp} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {useInternationalizationProviderStyles} from '../InternationalizationProvider.styles';
import {useStrings, type Strings} from '../strings';

const SHOWN: ReadonlyArray<keyof Strings> = [
  'locale',
  'close',
  'clear',
  'selected',
  'loading',
  'more',
];

export function StringsSample(): React.JSX.Element {
  const s = useInternationalizationProviderStyles();
  const strings = useStrings();
  const {isRTL} = useAstryx();
  const rows: Array<[string, string]> = [
    ...SHOWN.map(key => [key, strings[key]] as [string, string]),
    ['direction', isRTL ? 'rtl' : 'ltr'],
  ];
  return (
    <View style={s.list}>
      {rows.map(([key, value]) => (
        <View key={key} style={s.row}>
          <Text style={s.key} {...textRamp('supporting')}>
            {key}
          </Text>
          <Text style={s.value} {...textRamp('body')}>
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}
