// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file SheetConfirmation.tsx
 * @input Dialog, Layout, Heading, Text, Button; caller-owned copy
 * @output SheetConfirmation — the confirmation a touch sheet opens over
 *   itself for Clear all — and SheetConfirmationContent, the same shape with
 *   no dialog of its own, which a sheet's `renderConfirmation` returns for
 *   discarding a changed draft
 * @position Core-internal, shared by the Tokenizer sheet and the PowerSearch
 *   sheets; not a public export
 *
 * AlertDialog fixes its purpose to form and its safe action to ghost. A touch
 * sheet's confirmation allows scrim dismissal. Its two full-width large
 * actions are stacked and separated: the destructive action first in reading
 * order, the safe action focused first. The alert-dialog theme target stays.
 */

import {useCallback, useId, useRef} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Button} from '../Button/Button';
import {useCommittedRef} from '../hooks/useCommittedRef';
import {Dialog} from '../Dialog/Dialog';
import {Heading} from '../Heading/Heading';
import {Layout} from '../Layout/Layout';
import {LayoutContent} from '../Layout/LayoutContent';
import {LayoutFooter} from '../Layout/LayoutFooter';
import {Stack} from '../Stack/Stack';
import {Text} from '../Text/Text';
import {themeProps} from '../utils/themeProps';

export interface SheetConfirmationContentProps {
  title: string;
  description: string;
  cancelLabel: string;
  actionLabel: string;
  /** The destructive action: the sheet's `onConfirm`. */
  onConfirm: () => void;
  /** The safe action: the sheet's `onDismiss`. */
  onDismiss: () => void;
  /**
   * Called as the confirmation leaves without its destructive action: on the
   * safe action, Escape, or a press on its backdrop. The sheet has returned
   * focus by then, and this may move it.
   */
  onKeepEditing: () => void;
}

/**
 * The confirmation's content for a sheet's own confirmation layer: its
 * heading names the layer and its paragraph describes it. The safe action
 * takes focus first.
 */
export function SheetConfirmationContent({
  title,
  description,
  cancelLabel,
  actionLabel,
  onConfirm,
  onDismiss,
  onKeepEditing,
}: SheetConfirmationContentProps) {
  const isConfirmedRef = useRef(false);
  const onKeepEditingRef = useCommittedRef(onKeepEditing);
  // Escape and a backdrop press end the asking in the sheet, not here, so
  // the content learns of every dismissal as it leaves.
  const leaveRef = useCallback(
    (node: HTMLElement | null) => {
      if (node == null) {
        return;
      }
      isConfirmedRef.current = false;
      return () => {
        // After the commit, which puts back the focus it found, and only for
        // content that really left: StrictMode's second mount keeps it.
        queueMicrotask(() => {
          if (!node.isConnected && !isConfirmedRef.current) {
            onKeepEditingRef.current();
          }
        });
      };
    },
    [onKeepEditingRef],
  );
  return (
    <Stack ref={leaveRef} direction="vertical" gap={6} hAlign="stretch">
      <Stack direction="vertical" gap={2}>
        <Heading level={2}>{title}</Heading>
        <Text as="p" type="body" color="secondary">
          {description}
        </Text>
      </Stack>
      <Stack direction="vertical" gap={4} hAlign="stretch">
        <Button
          label={actionLabel}
          variant="destructive"
          size="lg"
          onClick={() => {
            isConfirmedRef.current = true;
            onConfirm();
          }}
          xstyle={styles.action}
        />
        <Button
          label={cancelLabel}
          variant="secondary"
          size="lg"
          onClick={onDismiss}
          data-autofocus
          xstyle={styles.action}
        />
      </Stack>
    </Stack>
  );
}

export interface SheetConfirmationProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  title: string;
  description: string;
  cancelLabel: string;
  actionLabel: string;
  onAction: () => void;
}

const styles = stylex.create({
  action: {width: '100%'},
});

export function SheetConfirmation({
  isOpen,
  onOpenChange,
  title,
  description,
  cancelLabel,
  actionLabel,
  onAction,
}: SheetConfirmationProps) {
  const titleId = useId();
  const descriptionId = useId();
  return (
    <Dialog
      {...themeProps('alert-dialog')}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      purpose="info"
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      width={400}>
      <Layout
        content={
          <LayoutContent>
            <Heading level={2} id={titleId}>
              {title}
            </Heading>
            <Text type="body" color="secondary" id={descriptionId}>
              {description}
            </Text>
          </LayoutContent>
        }
        footer={
          <LayoutFooter>
            <Stack direction="vertical" gap={4} hAlign="stretch">
              <Button
                label={actionLabel}
                variant="destructive"
                size="lg"
                onClick={onAction}
                xstyle={styles.action}
              />
              <Button
                label={cancelLabel}
                variant="secondary"
                size="lg"
                onClick={() => onOpenChange(false)}
                data-autofocus
                xstyle={styles.action}
              />
            </Stack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}
