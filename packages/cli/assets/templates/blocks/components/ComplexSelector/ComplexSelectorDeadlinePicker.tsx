// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import {ComplexSelector} from '@astryxdesign/core/ComplexSelector';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {DateInput} from '@astryxdesign/core/DateInput';
import {TimeInput} from '@astryxdesign/core/TimeInput';
import {Button} from '@astryxdesign/core/Button';
import {VStack} from '@astryxdesign/core/Layout';

type ISODate =
  `${number}${number}${number}${number}-${number}${number}-${number}${number}`;
type ISOTime = string & {readonly __brand: 'ISOTimeString'};

interface Deadline {
  preset: 'today' | 'next-week' | 'custom';
  date: ISODate;
  time: ISOTime;
}

const presetLabels: Record<Deadline['preset'], string> = {
  today: 'Today',
  'next-week': 'Next week',
  custom: 'Custom date',
};

function formatDeadline(value: Deadline) {
  if (value.preset === 'custom') {
    return `${value.date} at ${value.time}`;
  }
  return presetLabels[value.preset];
}

function DeadlineEditor({
  value,
  onApply,
}: {
  value: Deadline;
  onApply: (next: Deadline) => void;
}) {
  const [draft, setDraft] = useState(value);
  const set = (patch: Partial<Deadline>) =>
    setDraft(previous => ({...previous, ...patch}));

  return (
    <VStack gap={4} style={{width: 320}}>
      <RadioList
        label="When is it due?"
        value={draft.preset}
        onChange={preset => set({preset: preset as Deadline['preset']})}>
        <RadioListItem label="Today" value="today" />
        <RadioListItem label="Next week" value="next-week" />
        <RadioListItem label="Custom date" value="custom" />
      </RadioList>

      {draft.preset === 'custom' && (
        <VStack gap={3}>
          <DateInput
            label="Date"
            value={draft.date}
            onChange={date => date && set({date})}
          />
          <TimeInput
            label="Time"
            value={draft.time}
            onChange={time => time && set({time})}
          />
        </VStack>
      )}

      <Button label="Apply" variant="primary" onClick={() => onApply(draft)} />
    </VStack>
  );
}

export default function ComplexSelectorDeadlinePicker() {
  const [value, setValue] = useState<Deadline>({
    preset: 'today',
    date: '2026-04-06' as ISODate,
    time: '17:00' as ISOTime,
  });

  return (
    <ComplexSelector<Deadline>
      label="Deadline"
      description="Choose a preset or set a custom date and time."
      value={value}
      onChange={setValue}
      triggerLabel={formatDeadline(value)}
      controlStyle={{width: 320}}>
      {(selectedValue, onChange, close, {isOpen}) => (
        // The popup content stays mounted while closed. A new key on each
        // open starts the draft from the committed value, so a dismissed
        // edit is discarded.
        <DeadlineEditor
          key={isOpen ? 'open' : 'closed'}
          value={selectedValue}
          onApply={next => {
            onChange(next);
            close();
          }}
        />
      )}
    </ComplexSelector>
  );
}
