// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Week view's header: one head per day over its grid column (after the hour gutter), the weekday over the day's
 * numeral, today's numeral on the accent marker. A tap opens that day.
 *
 * The heads are the grid's seven columns, so their width is fixed by the screen and the gutter, not by the text size (as
 * Calendar's own week). At the accessibility sizes the marker is a square side grown with the text size until it fills
 * its column less a gap, and the weekday and numeral grow with the text until they would leave their column or marker
 * (maxFontSizeMultiplier on the library Text, which keeps the line height to the capped size on Android too): each day
 * reads whole inside its own
 * column, never cut, never shrunk away, and the marker never stretches into a bar. Below the accessibility sizes the
 * marker keeps its token circle (the element size grown with the text, at least that wide), as before.
 */
import React, {useState} from 'react';
import {View, useWindowDimensions} from 'react-native';
import {Text, textStyle, useAstryx} from '@astryxdesign/react-native';
import {SurroundingText} from '@astryxdesign/react-native';
import {Pressable, STACK_AT_TEXT_SCALE} from '@astryxdesign/react-native';
import {discSide, numeralCap, stripColumnWidth} from '../discs';
import {dayNumber, longDate, weekdayNarrow, weekdayShort} from '../dates';
import type {ISODate} from '../dates';
import {useLocale} from '../hooks';
import {STRINGS} from '../strings';
import {gridMetrics, useCalendarAppStyles} from '../styles';

export interface WeekHeadProps {
  days: readonly ISODate[];
  today: ISODate;
  onPickDay?: (date: ISODate) => void;
}

export function WeekHead({
  days,
  today,
  onPickDay,
}: WeekHeadProps): React.JSX.Element {
  const a = useAstryx();
  const s = useCalendarAppStyles();
  const locale = useLocale();
  const {gutter} = gridMetrics(a);
  const {space} = a.tokens;
  // Seven heads fit their short weekday names up to large text sizes; past that they take the narrow form (S M T …) and
  // the column-bounded layout below.
  const isLarge = a.textScale >= STACK_AT_TEXT_SCALE;
  // The header spans the window, so the first frame sizes the columns from the window's width; its own layout refines it.
  const windowSize = useWindowDimensions();
  const [measured, setColumnWidth] = useState<number | undefined>(undefined);
  const column = measured ?? stripColumnWidth(windowSize.width, 0, gutter);
  const scaledSide = a.scaled(a.tokens.size.elementMd);
  const side = discSide(scaledSide, column, space.s1);
  // The marker is bounded by its column at the accessibility sizes, and also just below them wherever the token circle
  // would outgrow its column (it would otherwise meet its neighbours).
  const isBounded = isLarge || scaledSide > column - space.s1;
  const label = textStyle(a, 'label');
  const supporting = textStyle(a, 'supporting');
  return (
    <View
      style={s.weekHead}
      accessibilityRole="tablist"
      accessibilityLabel={STRINGS.weekDays}
      testID="calendar-week-head"
      onLayout={event =>
        setColumnWidth(
          stripColumnWidth(event.nativeEvent.layout.width, 0, gutter),
        )
      }>
      {days.map(day => {
        const isToday = day === today;
        const weekday = isLarge
          ? weekdayNarrow(day, locale)
          : weekdayShort(day, locale);
        const numeral = dayNumber(day, locale);
        const numeralText = (
          <SurroundingText
            color={isToday ? a.tokens.color.onAccent : undefined}>
            <Text
              type="label"
              weight="semibold"
              color={isToday ? 'inherit' : 'primary'}
              hasTabularNumbers
              {...(isBounded
                ? {
                    maxFontSizeMultiplier: numeralCap(
                      numeral,
                      Math.max(0, side - space.s1 * 2),
                      side,
                      label.fontSize,
                      label.lineHeight,
                    ),
                  }
                : null)}>
              {numeral}
            </Text>
          </SurroundingText>
        );
        return (
          <Pressable
            key={day}
            testID={`calendar-week-head-${day}`}
            accessibilityRole="button"
            accessibilityLabel={
              isToday
                ? `${STRINGS.today}, ${longDate(day, locale)}`
                : longDate(day, locale)
            }
            accessibilityState={{selected: isToday}}
            onPress={() => onPickDay?.(day)}
            style={s.weekHeadDay}>
            {isLarge ? (
              <Text
                id={`calendar-week-weekday-${day}`}
                type="supporting"
                color="secondary"
                maxFontSizeMultiplier={numeralCap(
                  weekday,
                  Math.max(0, column - space.s1),
                  Infinity,
                  supporting.fontSize,
                  supporting.lineHeight,
                )}>
                {weekday}
              </Text>
            ) : (
              <Text type="supporting" color="secondary">
                {weekday}
              </Text>
            )}
            <View
              testID={`calendar-week-disc-${day}`}
              style={[
                s.stripDisc,
                isBounded
                  ? [isLarge && s.weekDiscLarge, {width: side, height: side}]
                  : {minWidth: scaledSide, height: scaledSide},
                isToday && s.stripDiscSelected,
              ]}>
              {numeralText}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
