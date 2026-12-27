// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {Pressable} from '@astryxdesign/react-native';
import {useAstryx} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {CALENDARS} from '../data';
import type {CalendarId} from '../data';
import {STRINGS} from '../strings';
import {calendarColors, useCalendarAppStyles} from '../styles';

export function ColourSwatches({
  value,
  onChange,
}: {
  value: CalendarId;
  onChange: (id: CalendarId) => void;
}): React.JSX.Element {
  const a = useAstryx();
  const s = useCalendarAppStyles();
  return (
    <View
      style={s.swatches}
      accessibilityRole="radiogroup"
      accessibilityLabel={STRINGS.colour}>
      {CALENDARS.map(calendar => {
        const isSelected = calendar.id === value;
        return (
          <Pressable
            key={calendar.id}
            testID={`calendar-edit-colour-${calendar.id}`}
            accessibilityRole="radio"
            accessibilityLabel={formatMessage(STRINGS.colourOption, {
              name: calendar.name,
            })}
            accessibilityState={{checked: isSelected}}
            onPress={() => onChange(calendar.id)}
            style={[s.swatch, isSelected && s.swatchSelected]}>
            <View
              style={[
                s.swatchDot,
                {backgroundColor: calendarColors(a, calendar.tone).ink},
              ]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}
