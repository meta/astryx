// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The event editor (a full-height form sheet): Cancel, the title (New Event / Edit Event) and Add / Done in its bar
 * (from the first accessibility text size the title takes its own line under Cancel and Add, which stay on the top line);
 * then the title and place; All-day; Starts and Ends with the library's DateInput and TimeInput (the platform's own
 * compact pickers where the native presentation host has them, the library's sheet elsewhere); Repeat and Alert
 * (library Selectors); the calendar as a row of colour swatches (a stand-in); notes. Moving the start keeps the duration; an end
 * before the start marks the end and holds Done. Leaving with changes asks first (library AlertDialog): Cancel, a swipe
 * down and Android back alike (React Navigation's `usePreventRemove` holds the form-sheet route; QA-A-4: Back used to
 * close a typed event without asking).
 */
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {AccessibilityInfo, ScrollView, View} from 'react-native';
import {
  AlertDialog,
  Button,
  DateInput,
  Heading,
  HStack,
  Selector,
  Switch,
  Text,
  TextArea,
  TextInput,
  TimeInput,
  VStack,
} from '@astryxdesign/react-native';
import {useStackAtLargeText} from '@astryxdesign/react-native';
import {
  ALERT_LABELS,
  ALERTS,
  draftAt,
  draftIsValid,
  draftOf,
  REPEAT_LABELS,
  REPEATS,
} from '../data';
import type {AlertChoice, EventDraft, Repeat} from '../data';
import {addDays, daysBetween, fromTimeValue, toTimeValue} from '../dates';
import {useClock} from '../hooks';
import type {CalendarRootParams} from '../routes';
import {useCalendarStore} from '../store';
import {STRINGS} from '../strings';
import {useCalendarAppStyles} from '../styles';
import {ColourSwatches} from '../_standins/ColourSwatches';
import {usePreventRemove} from '../../../../nav';
import type {NavigationAction, StackScreenProps} from '../../../../nav';

/** Start (date + minutes) as one number of minutes, for keeping the duration when the start moves. */
const absolute = (date: string, minutes: number, from: string) =>
  daysBetween(from, date) * 1440 + minutes;

export function EditEventSheet({
  route,
  navigation,
}: StackScreenProps<CalendarRootParams, 'Edit'>): React.JSX.Element {
  const s = useCalendarAppStyles();
  const clock = useClock();
  const {state, dispatch} = useCalendarStore();
  const params = route.params ?? {};
  const existing = params.id
    ? state.events.find(event => event.id === params.id)
    : undefined;
  const initial = useMemo<EventDraft>(() => {
    if (existing) {
      return draftOf(existing);
    }
    return draftAt(
      params.date ?? state.selected,
      params.minutes,
      params.isAllDay ?? false,
      clock.minutes,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the draft starts once, from the route that opened the sheet
  }, []);
  const [draft, setDraft] = useState<EventDraft>(initial);
  const [discarding, setDiscarding] = useState(false);
  const [isSaved, setSaved] = useState(false);
  const isDirty = !isSaved && JSON.stringify(draft) !== JSON.stringify(initial);
  // A leave held while the draft has changes (Cancel, a swipe down, Android back): replayed on Discard.
  const held = useRef<NavigationAction | null>(null);
  usePreventRemove(isDirty, ({data}) => {
    held.current = data.action;
    setDiscarding(true);
  });
  const isValid = draftIsValid(draft);
  const set = (patch: Partial<EventDraft>) =>
    setDraft(current => ({...current, ...patch}));

  // Moving the start moves the end with it (the duration stays), as the system editors do.
  const moveStart = (date: string, minutes: number) =>
    setDraft(current => {
      const duration =
        absolute(current.endDate, current.endMinutes, current.startDate) -
        current.startMinutes;
      const endAbsolute = minutes + Math.max(0, duration);
      const dayShift = Math.floor(endAbsolute / 1440);
      return {
        ...current,
        startDate: date,
        startMinutes: minutes,
        endDate: addDays(date, dayShift),
        endMinutes: endAbsolute - dayShift * 1440,
      };
    });

  const save = () => {
    if (!isValid) {
      return;
    }
    const finished = {...draft, title: draft.title.trim() || STRINGS.untitled};
    if (existing) {
      dispatch({type: 'update', id: existing.id, draft: finished});
    } else {
      dispatch({type: 'add', draft: finished});
    }
    if (!existing) {
      dispatch({type: 'select', date: finished.startDate});
    }
    AccessibilityInfo.announceForAccessibility(
      existing ? STRINGS.saved : STRINGS.added,
    );
    setSaved(true);
  };
  // Saved: the route is no longer held, so it closes.
  useEffect(() => {
    if (isSaved) {
      navigation.goBack();
    }
  }, [isSaved, navigation]);
  const cancel = () => navigation.goBack();
  const discard = () => {
    const action = held.current;
    held.current = null;
    if (action) {
      navigation.dispatch(action);
    } else {
      navigation.goBack();
    }
  };

  // From the first accessibility size (the library's large-text stacking point) the title gets a line of its own: between
  // Cancel and Add it had about 100 pt at AX5, so even "New" broke inside the word and the buttons dropped to its middle.
  const titleOnOwnLine = useStackAtLargeText();
  const title = (
    <Heading level={1} type="display-3">
      {existing ? STRINGS.editEvent : STRINGS.newEvent}
    </Heading>
  );
  const cancelButton = (
    <Button
      id="calendar-edit-cancel"
      label={STRINGS.cancel}
      variant="ghost"
      size="sm"
      onClick={cancel}
    />
  );
  const saveButton = (
    <Button
      id="calendar-edit-save"
      label={existing ? STRINGS.done : STRINGS.add}
      variant="primary"
      size="sm"
      isDisabled={!isValid}
      onClick={save}
    />
  );

  return (
    <View style={s.sheet} testID="calendar-edit">
      <View style={s.sheetBar}>
        {titleOnOwnLine ? (
          // Accessibility sizes: Cancel and Add stay on the bar's top line, as iOS keeps a sheet's bar items there at every
          // text size; the title takes the full width on the line under them, so its words never break inside.
          <VStack gap={1} paddingInline={2} paddingBlock={2}>
            <HStack hAlign="between" vAlign="center" gap={2}>
              {cancelButton}
              {saveButton}
            </HStack>
            <View style={s.sheetTitleLine}>{title}</View>
          </VStack>
        ) : (
          // A library stack centres Cancel and Add on the title: outside one, a content-width Button sits at the row's top.
          <HStack
            hAlign="between"
            vAlign="center"
            gap={2}
            paddingInline={2}
            paddingBlock={2}>
            {cancelButton}
            <View style={s.sheetTitle}>{title}</View>
            {saveButton}
          </HStack>
        )}
      </View>
      <ScrollView
        nestedScrollEnabled
        contentContainerStyle={s.form}
        keyboardShouldPersistTaps="handled">
        <View style={s.group}>
          <TextInput
            id="calendar-edit-title"
            label={STRINGS.title}
            isLabelHidden
            placeholder={STRINGS.title}
            value={draft.title}
            onChange={title => set({title})}
            hasAutoFocus={!existing}
          />
          <TextInput
            id="calendar-edit-location"
            label={STRINGS.location}
            isLabelHidden
            placeholder={STRINGS.location}
            startIcon="location"
            value={draft.location}
            onChange={location => set({location})}
          />
        </View>
        <View style={s.group}>
          <Switch
            id="calendar-edit-all-day"
            label={STRINGS.allDay}
            value={draft.isAllDay}
            onChange={isAllDay => set({isAllDay})}
          />
          <View style={s.dateRow}>
            <View style={s.dateRowLabel}>
              <Text type="body">{STRINGS.starts}</Text>
            </View>
            <View style={s.pills}>
              <DateInput
                id="calendar-edit-start-date"
                label={STRINGS.startDate}
                isLabelHidden
                value={draft.startDate}
                onChange={date => date && moveStart(date, draft.startMinutes)}
                presentation="adaptive-native"
                pickerStyle="compact"
                format="date"
              />
              {!draft.isAllDay ? (
                <TimeInput
                  id="calendar-edit-start-time"
                  label={STRINGS.startTime}
                  isLabelHidden
                  value={toTimeValue(draft.startMinutes)}
                  onChange={value => {
                    const minutes = fromTimeValue(value);
                    if (minutes !== null) {
                      moveStart(draft.startDate, minutes);
                    }
                  }}
                  presentation="adaptive-native"
                  pickerStyle="compact"
                  increment={5}
                />
              ) : null}
            </View>
          </View>
          <View style={s.dateRow}>
            <View style={s.dateRowLabel}>
              <Text type="body">{STRINGS.ends}</Text>
            </View>
            <View style={s.pills}>
              <DateInput
                id="calendar-edit-end-date"
                label={STRINGS.endDate}
                isLabelHidden
                value={draft.endDate}
                min={draft.startDate}
                onChange={endDate => endDate && set({endDate})}
                presentation="adaptive-native"
                pickerStyle="compact"
                format="date"
                {...(!isValid && draft.endDate < draft.startDate
                  ? {
                      status: {
                        type: 'error' as const,
                        message: STRINGS.endBeforeStart,
                      },
                    }
                  : null)}
              />
              {!draft.isAllDay ? (
                <TimeInput
                  id="calendar-edit-end-time"
                  label={STRINGS.endTime}
                  isLabelHidden
                  value={toTimeValue(draft.endMinutes)}
                  onChange={value => {
                    const minutes = fromTimeValue(value);
                    if (minutes !== null) {
                      set({endMinutes: minutes});
                    }
                  }}
                  presentation="adaptive-native"
                  pickerStyle="compact"
                  increment={5}
                  {...(!isValid && draft.endDate >= draft.startDate
                    ? {
                        status: {
                          type: 'error' as const,
                          message: STRINGS.endBeforeStart,
                        },
                      }
                    : null)}
                />
              ) : null}
            </View>
          </View>
        </View>
        <View style={s.group}>
          <Selector
            id="calendar-edit-repeat"
            label={STRINGS.repeat}
            value={draft.repeat}
            options={REPEATS.map(value => ({
              value,
              label: REPEAT_LABELS[value],
            }))}
            onChange={value => set({repeat: value as Repeat})}
          />
          <Selector
            id="calendar-edit-alert"
            label={STRINGS.alert}
            value={draft.alert}
            options={ALERTS.map(value => ({value, label: ALERT_LABELS[value]}))}
            onChange={value => set({alert: value as AlertChoice})}
          />
        </View>
        <View style={s.group}>
          <ColourSwatches
            value={draft.calendarId}
            onChange={calendarId => set({calendarId})}
          />
        </View>
        <View style={s.group}>
          <TextArea
            id="calendar-edit-notes"
            label={STRINGS.notes}
            isLabelHidden
            placeholder={STRINGS.notes}
            value={draft.notes}
            onChange={notes => set({notes})}
            rows={3}
          />
        </View>
      </ScrollView>
      <AlertDialog
        isOpen={discarding}
        onOpenChange={setDiscarding}
        actions={[
          {label: STRINGS.discard, variant: 'destructive', onClick: discard},
        ]}
        cancelLabel={STRINGS.keepEditing}
      />
    </View>
  );
}
