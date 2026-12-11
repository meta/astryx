// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import {createISOTimeString} from '@astryxdesign/core';
import {TimeInput, type ISOTimeString} from '@astryxdesign/core/TimeInput';
import {Stack} from '@astryxdesign/core/Layout';

export default function TimeInputStates() {
  const [disabledVal, setDisabledVal] = useState<ISOTimeString | undefined>(
    createISOTimeString('10:00') ?? undefined,
  );
  const [errorVal, setErrorVal] = useState<ISOTimeString | undefined>(
    createISOTimeString('22:00') ?? undefined,
  );
  const [warningVal, setWarningVal] = useState<ISOTimeString | undefined>(
    createISOTimeString('07:00') ?? undefined,
  );
  const [successVal, setSuccessVal] = useState<ISOTimeString | undefined>(
    createISOTimeString('10:00') ?? undefined,
  );

  return (
    <Stack direction="vertical" gap={3}>
      <TimeInput
        label="Disabled field"
        value={disabledVal}
        onChange={setDisabledVal}
        isDisabled
      />
      <TimeInput
        label="Error message"
        value={errorVal}
        onChange={setErrorVal}
        status={{type: 'error', message: 'Time must be during business hours'}}
      />
      <TimeInput
        label="Warning message"
        value={warningVal}
        onChange={setWarningVal}
        status={{type: 'warning', message: 'Early morning — are you sure?'}}
      />
      <TimeInput
        label="Success message"
        value={successVal}
        onChange={setSuccessVal}
        status={{type: 'success', message: 'Time slot is available'}}
      />
    </Stack>
  );
}
