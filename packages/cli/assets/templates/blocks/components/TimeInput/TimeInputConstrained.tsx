// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import {createISOTimeString} from '@astryxdesign/core';
import {TimeInput, type ISOTimeString} from '@astryxdesign/core/TimeInput';
import {Stack} from '@astryxdesign/core/Layout';

export default function TimeInputConstrained() {
  const [evening, setEvening] = useState<ISOTimeString | undefined>(undefined);

  return (
    <Stack direction="vertical" gap={3}>
      <TimeInput
        label="Dinner reservation"
        min={createISOTimeString('17:00') ?? undefined}
        max={createISOTimeString('22:00') ?? undefined}
        description="Evening seating: 5 PM – 10 PM"
        placeholder="Select reservation time"
        presentation="adaptive-bottom-sheet"
        value={evening}
        onChange={setEvening}
        hasClear
      />
    </Stack>
  );
}
