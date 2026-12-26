// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file AlertDialog.tsx
 * @input Uses React, StyleX, Dialog, Layout, Text's type styles, Button, the
 *   action-group tracking (hooks/useActionGroupTracking), the press-group
 *   context (hooks/pressGroupContext), the group pointers
 *   (hooks/useGroupPressTracking) and the touch motion (useAlertMotion)
 * @output Exports AlertDialog component, AlertDialogProps type
 * @position Core implementation; consumed by index.ts, tested by AlertDialog.test.tsx
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/AlertDialog/AlertDialog.doc.mjs (props table, features, examples)
 * - /packages/core/src/AlertDialog/AlertDialog.test.tsx (tests for new/changed behavior)
 * - /packages/core/src/AlertDialog/index.ts (exports if types change)
 * - /packages/core/src/AlertDialog/__tests__/AlertDialog.interaction.browser.spec.ts (touch tracking)
 * - /packages/core/src/AlertDialog/__tests__/AlertDialog.motion.interaction.browser.spec.ts (touch motion)
 * - /apps/storybook/stories/AlertDialog.stories.tsx (storybook stories)
 * - /packages/cli/assets/templates/blocks/components/AlertDialog/ (showcase blocks)
 */

import React, {useId, useCallback, useRef} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Dialog} from '../Dialog/Dialog';
import {Layout} from '../Layout/Layout';
import {LayoutContent} from '../Layout/LayoutContent';
import {LayoutFooter} from '../Layout/LayoutFooter';
import {Stack} from '../Stack/Stack';
import {spacingVars} from '../theme/tokens.stylex';
import {
  colorStyles,
  defaultWeightByTypeStyles,
  displayStyles,
  sizeByLevelStyles,
  sizeByTypeStyles,
} from '../Text/text.stylex';
import {Button} from '../Button/Button';
import type {ButtonVariant} from '../Button';
import type {BaseProps} from '../BaseProps';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {useMediaQuery} from '../hooks/useMediaQuery';
import {useMergedRefs} from '../hooks/useMergedRefs';
import {useTouchPresentation} from '../utils/touchPresentation';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/AlertDialog/AlertDialog.generated';
import {
  resolveNearestAction,
  useActionGroupTracking,
} from '../hooks/useActionGroupTracking';
import {PressGroupContext} from '../hooks/pressGroupContext';
import {GROUP_PRESS_POINTERS} from '../hooks/useGroupPressTracking';
import {alertController} from '../motion/uikit/alert';
import {useAlertMotion} from './useAlertMotion';

registerEnglishFallback(english);

const SMALL_SCREEN_QUERY = '(max-width: 640px)';

/** iOS's alert is 320 px wide on a phone, in every theme. */
const PHONE_WIDTH = 320;

const styles = stylex.create({
  // The browser may pinch-zoom on the actions but never pans there. Chrome on
  // Android cancels a pointer it pans, which would cancel the group's press.
  // The gesture host keeps an author's narrower touch-action.
  trackingRow: {
    touchAction: 'pinch-zoom',
  },
  // The touch motion drives the dialog, so the theme's entrance keyframes do
  // not play. The animator promotes the dimming through this custom property
  // on the dialog. Without it, Mobile Safari keeps an unlayered backdrop's
  // animation on the main thread at its first commit.
  touchMotion: {
    animationName: 'none',
    '::backdrop': {
      willChange: 'var(--astryx-motion-will-change-backdrop, auto)',
    },
  },
  action: {
    maxWidth: '100%',
    minWidth: 0,
  },
  stackedAction: {
    width: '100%',
  },
  // Under a finger on a compact window, the action comes first in the DOM and
  // the row reverses it, so Cancel leads. The row wraps when one label is
  // wider than its half, and the action then sits above Cancel. Where the
  // browser supports it, tab and reading order follow the screen.
  compactTouchRow: {
    flexDirection: 'row-reverse',
    flexWrap: 'wrap',
    alignItems: 'stretch',
    readingFlow: 'flex-visual',
  },
  // Half the row, or the label's width when it is wider, up to the whole row.
  // An automatic minimum keeps the label whole and is clamped by the maximum.
  compactTouchAction: {
    flexGrow: 1,
    flexShrink: 0,
    flexBasis: `calc((100% - ${spacingVars['--spacing-2']}) / 2)`,
    minWidth: 'auto',
    maxWidth: '100%',
  },
});

export interface AlertDialogProps extends BaseProps<HTMLDialogElement> {
  ref?: React.Ref<HTMLDialogElement>;
  /**
   * Whether the dialog is open.
   */
  isOpen: boolean;

  /**
   * Renders alert dialog content inline without modal behavior.
   * For documentation previews and showcases only. The inline path is not a
   * modal, so it renders `role="group"` rather than `role="alertdialog"`.
   * @default false
   */
  isInline?: boolean;

  /**
   * Callback fired when the dialog visibility changes.
   * Called with `false` when cancel is clicked or Escape is pressed.
   */
  onOpenChange: (isOpen: boolean) => unknown;

  /**
   * Dialog title. Linked to the dialog via `aria-labelledby`.
   */
  title: string;

  /**
   * Consequence description. Linked to the dialog via `aria-describedby`.
   */
  description: string;

  /**
   * Label for the cancel button. Rendered as a ghost Button.
   * Clicking cancel calls `onOpenChange(false)`.
   * @default 'Cancel'
   */
  cancelLabel?: string;

  /**
   * Label for the action button.
   */
  actionLabel: string;

  /**
   * Variant for the action button.
   * @default 'destructive'
   */
  actionVariant?: ButtonVariant;

  /**
   * Whether the action button shows a loading spinner.
   */
  isActionLoading?: boolean;

  /**
   * Callback fired when the action button is clicked.
   * The dialog does NOT auto-close — call `onOpenChange(false)` when done.
   */
  onAction: () => unknown;

  /**
   * The width of the dialog.
   * Numbers are treated as pixels, strings are used as-is. On a phone (a
   * compact window under a coarse primary pointer) the default is iOS's alert
   * width, 320, in every theme. A width set here wins there too.
   * @default 400
   */
  width?: number | string;
}

/**
 * A confirmation dialog for destructive or irreversible actions.
 *
 * Implements the WAI-ARIA APG Alert Dialog pattern:
 * https://www.w3.org/WAI/ARIA/apg/patterns/alertdialog/
 *
 * Uses `role="alertdialog"` and requires explicit user action to dismiss.
 * Cannot be dismissed by clicking outside. Escape key triggers cancel.
 * Initial focus goes to the cancel button (least destructive action), pinned
 * with `data-autofocus` so it survives any change to the footer's order.
 *
 * The `isInline` preview path is not modal, so it renders `role="group"`
 * instead — the alertdialog role would promise modality it does not have.
 *
 * @example
 * ```
 * <AlertDialog
 *   isOpen={isOpen}
 *   onOpenChange={setIsOpen}
 *   title="Delete item?"
 *   description="This action cannot be undone."
 *   actionLabel="Delete"
 *   onAction={async () => { await deleteItem(); setIsOpen(false); }}
 * />
 * ```
 */
export function AlertDialog({
  ref,
  isOpen,
  isInline,
  onOpenChange,
  title,
  description,
  cancelLabel: cancelLabelFromProps,
  actionLabel,
  actionVariant = 'destructive',
  isActionLoading,
  onAction,
  width: widthProp,
  xstyle,
  className,
  style,
  'data-testid': testId,
  ...rest
}: AlertDialogProps) {
  const t = useComponentTranslator();
  const cancelLabel = cancelLabelFromProps ?? t('@astryx.alertDialog.cancel');
  const titleId = useId();
  const descriptionId = useId();
  // Width stays delegated to Dialog. This query exists only so AlertDialog can
  // keep narrow visual, DOM and tab order aligned for its destructive/cancel
  // semantics. With a mouse the actions stack at 640px and below.
  const isSmallScreen = useMediaQuery(SMALL_SCREEN_QUERY);

  // Only under the touch presentation does a press slide across the
  // actions, and does the alert scale in and fade out. A desktop press stays
  // the native button's, and a mouse keeps the theme's entrance.
  const {isTouch, isCompact} = useTouchPresentation();
  const isCompactTouch = isTouch && isCompact;
  const width = widthProp ?? (isCompactTouch ? PHONE_WIDTH : 400);
  // The action leads the DOM where the layout can put it above Cancel.
  const isActionFirst = isCompactTouch || isSmallScreen;
  const motion = useAlertMotion({
    isOpen,
    isEnabled: isTouch && isInline !== true,
  });
  // While the alert fades out, its content is inert. The dialog's own Escape
  // still fires (inert content does not stop its cancel event), so it is
  // ignored here until the alert is hidden.
  const isLeaving = motion.isDriving && motion.isPresented && !isOpen;
  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!isLeaving) {
        onOpenChange(next);
      }
    },
    [isLeaving, onOpenChange],
  );
  const mergedRef = useMergedRefs(ref, motion.ref);

  const handleCancel = useCallback(() => {
    onOpenChange(false);
  }, [onOpenChange]);

  // Through the group's context, each action's Button writes the press-group
  // marker from its first render. So the tracker is its only painter.
  const actionsRef = useRef<HTMLElement>(null);
  const isTracking = isOpen && isInline !== true && isTouch;
  useActionGroupTracking(actionsRef, {
    // The actions row holds only the two buttons.
    itemSelector: 'button',
    highlightOnsetMs: alertController.actions.highlightOnsetMs,
    highlightExpansion: alertController.actions.highlightExpansion,
    // A mouse press acts as a native button's under any presentation.
    pointerTypes: GROUP_PRESS_POINTERS,
    // A finger or a pen picks the nearest action whose grown target holds it,
    // so a tap on an action's band runs that action.
    resolveTarget: resolveNearestAction,
    isEnabled: isTracking,
  });

  const buttonActionStyle = [
    styles.action,
    isCompactTouch
      ? styles.compactTouchAction
      : isSmallScreen && styles.stackedAction,
  ];
  const cancelButton = (
    <Button
      key="cancel"
      variant="ghost"
      label={cancelLabel}
      onClick={handleCancel}
      xstyle={buttonActionStyle}
      // Dialog focuses [data-autofocus] itself after showModal(), because
      // React's autoFocus runs during commit while the dialog is invisible.
      // Cancel is least destructive, so it remains the autofocus target even
      // when small-screen visual order places the destructive action above it.
      data-autofocus
    />
  );
  const actionButton = (
    <Button
      key="action"
      variant={actionVariant}
      label={actionLabel}
      onClick={onAction}
      isLoading={isActionLoading}
      xstyle={buttonActionStyle}
    />
  );

  return (
    <Dialog
      {...rest}
      ref={mergedRef}
      isOpen={motion.isPresented}
      isInline={isInline}
      onOpenChange={handleOpenChange}
      width={width}
      purpose="form"
      // `alertdialog` is a modal role: it promises an interruption the user
      // has to deal with, a focus trap, and an inert page behind it. The
      // inline path renders a plain always-present div with none of that, so
      // the role would misdescribe it. `group` keeps the title and
      // description associated with a container without claiming a dialog.
      role={isInline ? 'group' : 'alertdialog'}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      {...mergeProps(themeProps('alert-dialog'), {className, style})}
      xstyle={[motion.isDriving && styles.touchMotion, xstyle]}
      data-testid={testId}>
      <Layout
        content={
          <LayoutContent>
            {/* The title and description draw as a level-2 heading and
                secondary body text, but carry only their own targets: a
                theme rule on a heading or text state never outranks them. */}
            <h2
              id={titleId}
              {...mergeProps(
                themeProps('alert-dialog-title'),
                stylex.props(
                  colorStyles.primary,
                  sizeByLevelStyles[2],
                  displayStyles.block,
                ),
              )}>
              {title}
            </h2>
            <span
              id={descriptionId}
              {...mergeProps(
                themeProps('alert-dialog-description'),
                stylex.props(
                  colorStyles.secondary,
                  sizeByTypeStyles.body,
                  defaultWeightByTypeStyles.body,
                  displayStyles.inline,
                ),
              )}>
              {description}
            </span>
          </LayoutContent>
        }
        footer={
          <LayoutFooter>
            {/* Generic Dialog footers should wrap, but their consumers own
                action semantics and order. AlertDialog keeps this
                destructive-above-Cancel narrow order because confirmation
                actions have component-specific meaning here. */}
            <Stack
              ref={actionsRef}
              xstyle={[
                isTracking && styles.trackingRow,
                isCompactTouch && styles.compactTouchRow,
              ]}
              direction={
                isSmallScreen && !isCompactTouch ? 'vertical' : 'horizontal'
              }
              gap={2}
              hAlign={isSmallScreen || isCompactTouch ? 'stretch' : 'end'}
              wrap={isSmallScreen && !isCompactTouch ? 'nowrap' : 'wrap'}>
              <PressGroupContext
                value={isTracking ? GROUP_PRESS_POINTERS : null}>
                {isActionFirst
                  ? [actionButton, cancelButton]
                  : [cancelButton, actionButton]}
              </PressGroupContext>
            </Stack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

AlertDialog.displayName = 'AlertDialog';
