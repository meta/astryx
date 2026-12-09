// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import {Field} from '@astryxdesign/core/Field';
import {Stack} from '@astryxdesign/core/Layout';

// Field labels, describes and shows status for a control that has no field
// shell of its own. The control takes Field's ids: inputID for the label,
// and `${inputID}-desc` and `${inputID}-status` for aria-describedby.
export default function FieldShowcase() {
  const [email, setEmail] = useState('');

  const isInvalid = email.length > 0 && !email.includes('@');
  const status = isInvalid
    ? {type: 'error' as const, message: 'Enter a valid email address.'}
    : undefined;

  return (
    <Stack direction="vertical" gap={3} width={320}>
      <Field
        label="Email"
        inputID="field-email"
        description="We will never share your email."
        isRequired
        status={status}>
        <input
          id="field-email"
          type="email"
          required
          aria-describedby={
            isInvalid
              ? 'field-email-desc field-email-status'
              : 'field-email-desc'
          }
          aria-invalid={isInvalid || undefined}
          value={email}
          onChange={event => setEmail(event.target.value)}
          placeholder="you@example.com"
        />
      </Field>
    </Stack>
  );
}
