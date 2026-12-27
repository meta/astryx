// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Field/internal/fieldA11y.ts
 * @input A field's label parts, status, description and disabled reason
 * @output The control's accessibility name and hint, composed in core slot order (A §4.3)
 * @position Shared by every control the field family draws. The visible label is hidden from screen readers and
 *   the control carries the name (A §4.1 text field), so nothing is read twice. Name: [group label], label,
 *   required word, then for an error the message and the invalid word. Hint: description, a warning/success
 *   message, the disabled reason.
 */
import {composeLabel} from '../../internal/a11y';
import type {Strings} from '../../i18n/strings';

export interface FieldStatusValue {
  readonly type: 'error' | 'warning' | 'success';
  readonly message?: string;
}

export interface FieldNameParts {
  readonly groupLabel?: string | undefined;
  readonly label: string;
  readonly isRequired: boolean;
  readonly status?: FieldStatusValue | undefined;
  readonly description?: string | undefined;
  readonly disabledMessage?: string | undefined;
  readonly isDisabled: boolean;
}

export function fieldAccessibility(
  strings: Strings,
  parts: FieldNameParts,
): {accessibilityLabel: string; accessibilityHint?: string} {
  const isError = parts.status?.type === 'error';
  const accessibilityLabel = composeLabel(strings, [
    parts.groupLabel,
    parts.label,
    parts.isRequired && strings.required,
    isError && parts.status?.message,
    isError && strings.invalid,
  ]);
  const hint = composeLabel(strings, [
    parts.description,
    !isError && parts.status?.message,
    parts.isDisabled && parts.disabledMessage,
  ]);
  return hint
    ? {accessibilityLabel, accessibilityHint: hint}
    : {accessibilityLabel};
}
