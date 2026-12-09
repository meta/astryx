// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useState} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Field} from '@astryxdesign/core/Field';
import {Stack} from '@astryxdesign/core/Layout';
import {
  colorVars,
  focusVars,
  radiusVars,
  spacingVars,
} from '@astryxdesign/core/theme/tokens.stylex';

const styles = stylex.create({
  input: {
    boxSizing: 'border-box',
    width: '100%',
    minHeight: 36,
    paddingInline: spacingVars['--spacing-3'],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: colorVars['--color-border-emphasized'],
    borderRadius: radiusVars['--radius-element'],
    backgroundColor: 'transparent',
    color: 'inherit',
    fontFamily: 'inherit',
    fontSize: 'inherit',
    outlineWidth: {
      default: 0,
      ':focus-visible': focusVars['--focus-outline-width'],
    },
    outlineStyle: {
      default: 'none',
      ':focus-visible': focusVars['--focus-outline-style'],
    },
    outlineColor: {
      default: null,
      ':focus-visible': focusVars['--focus-outline-color'],
    },
    outlineOffset: {
      default: 0,
      ':focus-visible': focusVars['--focus-outline-offset'],
    },
  },
});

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
    <Stack direction="vertical" gap={3} style={{width: 320}}>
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
          {...stylex.props(styles.input)}
        />
      </Field>
    </Stack>
  );
}
