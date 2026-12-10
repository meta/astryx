// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Field/internal/samples.tsx
 * @input A value, its choices and a setter
 * @output A small custom control for the Field examples: a row of B03 Buttons, the chosen one primary
 * @position Doc-site sample only (core's examples wrap a native `<input type="range">`, which RN has no host for).
 *   Never exported. Each button is its own element; the field's label is read before them.
 */
import React from 'react';
import {Button} from '../../Button/Button';
import {HStack} from '../../HStack/HStack';

export function ChoiceRow({
  choices,
  value,
  onChange,
  isDisabled = false,
}: {
  choices: readonly string[];
  value: string;
  onChange: (value: string) => void;
  isDisabled?: boolean;
}): React.JSX.Element {
  return (
    <HStack gap={2} wrap="wrap">
      {choices.map(choice => (
        <Button
          key={choice}
          label={choice}
          size="sm"
          variant={choice === value ? 'primary' : 'secondary'}
          isDisabled={isDisabled}
          onClick={() => onChange(choice)}
        />
      ))}
    </HStack>
  );
}
