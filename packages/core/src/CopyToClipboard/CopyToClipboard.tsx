// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file CopyToClipboard.tsx
 * @input Uses IconButton, Icon, useClipboardCopy, useComponentTranslator
 * @output Exports CopyToClipboard component and CopyToClipboardProps type
 * @position Thin wrapper over IconButton; delegates clipboard behavior to useClipboardCopy
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/CopyToClipboard/index.ts (exports if types change)
 * - /packages/core/src/CopyToClipboard/CopyToClipboard.doc.mjs (props table)
 * - /packages/core/src/CopyToClipboard/__tests__/CopyToClipboard.test.tsx
 * - /apps/storybook/stories/CopyToClipboard.stories.tsx (storybook stories)
 */

import type React from 'react';
import type {ReactNode} from 'react';

import {IconButton} from '../IconButton/IconButton';
import type {ButtonSize, ButtonVariant} from '../Button';
import {Icon} from '../Icon/Icon';
import {useClipboardCopy} from '../hooks/useClipboard';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/CopyToClipboard/CopyToClipboard.generated';
import type {BaseProps} from '../BaseProps';

registerEnglishFallback(english);

// =============================================================================
// Types
// =============================================================================

export interface CopyToClipboardProps extends BaseProps<HTMLButtonElement> {
  /** Ref forwarded to the root button element */
  ref?: React.Ref<HTMLButtonElement>;

  /** The visual style variant of the underlying button. @default 'secondary' */
  variant?: ButtonVariant;

  /** The size of the underlying button. @default 'md' */
  size?: ButtonSize;

  /** Whether the button is disabled. @default false */
  isDisabled?: boolean;

  /**
   * The text written to the clipboard when the control is activated.
   */
  text: string;

  /**
   * Accessible label. Used as aria-label and names only the button; it is not
   * shown as visible text.
   */
  label: string;

  /**
   * Tooltip text shown on hover and keyboard focus in the resting state.
   * Defaults to the localized "Copy to clipboard".
   */
  tooltip?: string;

  /**
   * Called after the clipboard write succeeds. A rejected write calls nothing
   * and shows the failed state instead.
   */
  onCopy?: () => void;
}

// =============================================================================
// Component
// =============================================================================

/**
 * An icon-only button that copies text to the clipboard. The icon flips from
 * copy to check while the copied confirmation is active, and to a cross while
 * a failed write is shown. Both the polite confirmation and the assertive
 * failure are announced.
 *
 * @example
 * ```
 * <CopyToClipboard text="npm install @astryxdesign/core" label="Copy install command" />
 *
 * <CopyToClipboard
 *   text="AASH-2026-11-17"
 *   label="Copy invitation code"
 *   onCopy={() => setInvited(true)}
 * />
 * ```
 */
export function CopyToClipboard({
  ref,
  text,
  onCopy,
  label,
  tooltip: tooltipProp,
  variant,
  size,
  isDisabled,
  onClick,
  ...props
}: CopyToClipboardProps): ReactNode {
  const t = useComponentTranslator();
  const {
    copy,
    isCopied,
    isFailed: copyFailed,
  } = useClipboardCopy({
    announce: t('@astryx.copyToClipboard.copied'),
    announceFailure: t('@astryx.copyToClipboard.copyFailed'),
  });

  const defaultTooltip = t('@astryx.copyToClipboard.copy');
  const failedLabel = t('@astryx.copyToClipboard.copyFailed');
  // The tooltip stays on the resting text after a successful copy: the copy →
  // check icon flip is the confirmation, not a tooltip change. A failed write
  // says so in the tooltip and the label.
  const tooltip = copyFailed ? failedLabel : (tooltipProp ?? defaultTooltip);
  const accessibleLabel = copyFailed
    ? failedLabel
    : isCopied
      ? t('@astryx.copyToClipboard.copied')
      : label;

  return (
    <IconButton
      {...props}
      ref={ref}
      variant={variant}
      size={size}
      isDisabled={isDisabled}
      tooltip={tooltip}
      label={accessibleLabel}
      onClick={event => {
        onClick?.(event);
        void copy(text).then(succeeded => {
          if (succeeded) {
            onCopy?.();
          }
        });
      }}
      icon={
        <Icon
          icon={copyFailed ? 'close' : isCopied ? 'check' : 'copy'}
          color="inherit"
        />
      }
    />
  );
}

CopyToClipboard.displayName = 'CopyToClipboard';
