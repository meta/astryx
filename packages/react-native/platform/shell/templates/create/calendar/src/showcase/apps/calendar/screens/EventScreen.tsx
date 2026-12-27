// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * An event's detail page (pushed): the calendar's colour and the title, when (the day and the time, or the days of a
 * multi-day event, and its repeat), then rows that an icon names — calendar, alert, place, notes — and the invitees
 * with their replies. Edit (in the header) opens the editor; Delete Event confirms through the library AlertDialog,
 * which offers "This Event Only" for a repeating event.
 */
import React, {useLayoutEffect, useState} from 'react';
import {AccessibilityInfo, Platform, ScrollView, View} from 'react-native';
import {
  AlertDialog,
  Avatar,
  Button,
  EmptyState,
  Heading,
  Icon,
  Text,
  useAstryx,
} from '@astryxdesign/react-native';
import type {IconName} from '@astryxdesign/react-native';
import {
  ALERT_LABELS,
  calendarOf,
  occurrenceOn,
  person,
  REPEAT_LABELS,
  RESPONSE_ICONS,
  RESPONSE_LABELS,
} from '../data';
import {addDays, daysBetween, longDate, timeLabel} from '../dates';
import {shownTime, useLocale} from '../hooks';
import type {CalendarRootParams} from '../routes';
import {useCalendarStore, useEvent} from '../store';
import {STRINGS} from '../strings';
import {calendarColors, useCalendarAppStyles} from '../styles';
import {
  StackHeaderButton,
  stackHeaderOptions,
  useNavigation,
  useScreenContentStyle,
  useScreenScrollProps,
} from '../../../../nav';
import type {StackScreenProps} from '../../../../nav';

function DetailRow({
  icon,
  label,
  children,
  testID,
}: {
  icon: IconName | React.ReactElement;
  label: string;
  children: React.ReactNode;
  testID?: string;
}): React.JSX.Element {
  const s = useCalendarAppStyles();
  return (
    <View
      style={s.detailRow}
      accessible
      accessibilityLabel={label}
      testID={testID}>
      <View style={s.detailIcon}>
        {typeof icon === 'string' ? (
          <Icon icon={icon} size="md" color="secondary" />
        ) : (
          icon
        )}
      </View>
      <View style={s.detailRowText}>{children}</View>
    </View>
  );
}

export function EventScreen({
  route,
}: StackScreenProps<CalendarRootParams, 'Event'>): React.JSX.Element {
  const a = useAstryx();
  const s = useCalendarAppStyles();
  const locale = useLocale();
  const navigation = useNavigation() as unknown as {
    setOptions: (options: object) => void;
    navigate: (name: 'Edit', params: object) => void;
    goBack: () => void;
  };
  const {dispatch} = useCalendarStore();
  const {id, start} = route.params;
  const event = useEvent(id);
  const [confirming, setConfirming] = useState(false);
  const scroll = useScreenScrollProps();
  const contentStyle = useScreenContentStyle(s.detail);

  useLayoutEffect(() => {
    navigation.setOptions({
      // iOS: a library Button in the system bar's slot; Android: the drawn header's bar item.
      ...(Platform.OS === 'ios'
        ? {
            headerRight: event
              ? () => (
                  <Button
                    id="calendar-edit"
                    label={STRINGS.edit}
                    variant="ghost"
                    size="sm"
                    onClick={() => navigation.navigate('Edit', {id})}
                  />
                )
              : undefined,
          }
        : stackHeaderOptions({
            endContent: event ? (
              <StackHeaderButton
                id="calendar-edit"
                label={STRINGS.edit}
                onClick={() => navigation.navigate('Edit', {id})}
              />
            ) : (
              []
            ),
          })),
    });
  }, [navigation, event, id]);

  if (!event) {
    return (
      <View style={s.screen} testID="calendar-event-missing">
        <EmptyState title={STRINGS.missing} icon="calendar" />
      </View>
    );
  }

  const calendar = calendarOf(event.calendarId);
  const colors = calendarColors(a, calendar.tone);
  const occurrence = occurrenceOn(event, start);
  const span = daysBetween(event.startDate, event.endDate);
  const end = addDays(start, span);
  const sameDay = span === 0;
  const when = event.isAllDay
    ? sameDay
      ? [longDate(start, locale), STRINGS.allDay]
      : [longDate(start, locale), longDate(end, locale)]
    : sameDay && occurrence
      ? [longDate(start, locale), shownTime(occurrence, locale)]
      : [
          `${longDate(start, locale)}, ${timeLabel(event.startMinutes, locale)}`,
          `${longDate(end, locale)}, ${timeLabel(event.endMinutes, locale)}`,
        ];

  const remove = (scope: 'all' | 'this') => {
    if (scope === 'this') {
      dispatch({type: 'deleteOccurrence', id, start});
    } else {
      dispatch({type: 'delete', id});
    }
    AccessibilityInfo.announceForAccessibility(STRINGS.deleted);
    navigation.goBack();
  };
  const actions =
    event.repeat === 'never'
      ? [
          {
            label: STRINGS.deleteEvent,
            variant: 'destructive' as const,
            onClick: () => remove('all'),
          },
        ]
      : [
          {
            label: STRINGS.deleteThis,
            variant: 'destructive' as const,
            onClick: () => remove('this'),
          },
          {
            label: STRINGS.deleteAll,
            variant: 'destructive' as const,
            onClick: () => remove('all'),
          },
        ];

  return (
    <ScrollView
      {...scroll}
      style={s.screen}
      contentContainerStyle={contentStyle}
      testID="calendar-event">
      <View style={s.detailTitleRow}>
        <View style={[s.detailSwatch, {backgroundColor: colors.ink}]} />
        <View style={s.detailTitle}>
          <Heading level={1} type="display-2">
            {event.title}
          </Heading>
        </View>
      </View>
      <View
        accessible
        accessibilityLabel={[
          ...when,
          event.repeat !== 'never' ? REPEAT_LABELS[event.repeat] : '',
        ]
          .filter(Boolean)
          .join(', ')}
        testID="calendar-event-when">
        <Text type="body">{when[0] ?? ''}</Text>
        <Text type="body" color="secondary">
          {when[1] ?? ''}
        </Text>
        {event.repeat !== 'never' ? (
          <View style={s.actions}>
            <Icon icon="repeat" size="sm" color="secondary" />
            <Text type="supporting" color="secondary">
              {REPEAT_LABELS[event.repeat]}
            </Text>
          </View>
        ) : null}
      </View>
      <DetailRow
        icon={<View style={[s.detailSwatch, {backgroundColor: colors.ink}]} />}
        label={`${STRINGS.calendarField}, ${calendar.name}`}
        testID="calendar-event-calendar">
        <Text type="body">{calendar.name}</Text>
      </DetailRow>
      {event.alert !== 'none' ? (
        <DetailRow
          icon="bell"
          label={`${STRINGS.alert}, ${ALERT_LABELS[event.alert]}`}
          testID="calendar-event-alert">
          <Text type="body">{ALERT_LABELS[event.alert]}</Text>
        </DetailRow>
      ) : null}
      {event.location ? (
        <DetailRow
          icon="location"
          label={`${STRINGS.location}, ${event.location}`}
          testID="calendar-event-location">
          <Text type="body">{event.location}</Text>
        </DetailRow>
      ) : null}
      {event.notes ? (
        <DetailRow
          icon="file"
          label={`${STRINGS.notes}, ${event.notes}`}
          testID="calendar-event-notes">
          <Text type="body">{event.notes}</Text>
        </DetailRow>
      ) : null}
      {event.attendees.length > 0 ? (
        <View testID="calendar-event-attendees">
          <Heading level={2} type="display-3">
            {STRINGS.attendees}
          </Heading>
          {event.attendees.map(attendee => {
            const who = person(attendee.personId);
            return (
              // One stop per attendee: the row names them, so the face inside is decorative (`alt=""`, and no tooltip, whose long
              // press would keep it a stop of its own).
              <View
                key={attendee.personId}
                style={s.attendee}
                accessible
                accessibilityLabel={`${who.name}, ${RESPONSE_LABELS[attendee.response]}`}>
                <Avatar name={who.name} alt="" size="sm" tooltip={false} />
                <View style={s.attendeeName}>
                  <Text type="body">{who.name}</Text>
                </View>
                <Icon
                  icon={RESPONSE_ICONS[attendee.response]}
                  size="sm"
                  color={
                    attendee.response === 'declined'
                      ? 'secondary'
                      : attendee.response === 'accepted' ||
                          attendee.response === 'organizer'
                        ? 'accent'
                        : 'secondary'
                  }
                />
              </View>
            );
          })}
        </View>
      ) : null}
      <Button
        id="calendar-delete"
        label={STRINGS.deleteEvent}
        variant="destructive"
        width="fill"
        onClick={() => setConfirming(true)}
      />
      <AlertDialog
        isOpen={confirming}
        onOpenChange={setConfirming}
        actions={actions}
        {...(event.repeat !== 'never'
          ? {title: STRINGS.deleteRepeatingTitle}
          : null)}
        cancelLabel={STRINGS.cancel}
      />
    </ScrollView>
  );
}
