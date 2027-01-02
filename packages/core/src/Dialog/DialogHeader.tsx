// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file DialogHeader.tsx
 * @input Uses React, StyleX, LayoutHeader, Button, Icon, Heading, Text, DialogContext, isRenderable, mergeProps, themeProps
 * @output Exports DialogHeader component and DialogHeaderProps
 * @position Dialog header component; used with Dialog and Layout
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Dialog/Dialog.doc.mjs
 * - /packages/core/src/Dialog/DialogHeader.test.tsx
 * - /packages/core/src/Dialog/index.ts
 * - /apps/storybook/stories/Dialog.stories.tsx
 * - /packages/cli/assets/templates/blocks/components/Dialog/ (showcase blocks)
 */

import {useCallback, useEffect, useRef, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {spacingVars, sizeVars, typeScaleVars} from '../theme/tokens.stylex';
import {LayoutHeader} from '../Layout/LayoutHeader';
import {containerPaddingEscape} from '../Layout/edgeCompensation.internal.stylex';
import {Button} from '../Button/Button';
import {Icon} from '../Icon/Icon';
import {Heading} from '../Heading/Heading';
import {Text} from '../Text/Text';
import type {BaseProps} from '../BaseProps';
import {isRenderable} from '../utils/isRenderable';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {useDialogContext} from './DialogContext';
import {useMergedRefs} from '../hooks/useMergedRefs';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/Dialog/DialogHeader.generated';

registerEnglishFallback(english);

// Each slot keeps its released block offset from the header row. The title
// is centred on the medium close action. The close action bleeds by
// spacing-2. A negative margin on a slot makes the row shorter than that
// slot, so a painted row (a title bar) would not contain its title. The row
// takes the most negative offset instead. Each slot takes its own offset
// less the row's, which is never negative.
const TITLE_OFFSET = '--_dialog-header-title-offset';
const END_OFFSET = '--_dialog-header-end-offset';
const ROW_OFFSET = `min(var(${TITLE_OFFSET}), var(${END_OFFSET}), 0px)`;

const styles = stylex.create({
  container: {
    display: 'flex',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacingVars['--spacing-3'],
    // The title's centre on the close action's centre: half the medium
    // action, less its spacing-2 bleed, less half the title's line.
    [TITLE_OFFSET]: `calc(${sizeVars['--size-element-md']} / 2 - ${spacingVars['--spacing-2']} - ${typeScaleVars['--text-heading-2-size']} * ${typeScaleVars['--text-heading-2-leading']} / 2)`,
    [END_OFFSET]: '0px',
    marginBlock: ROW_OFFSET,
  },
  // Compensate for the medium icon button's visual padding on the end slot.
  // Set on the row as well, whose own offset reads it.
  endBlockEdgeCompensation: {
    [END_OFFSET]: `calc(-1 * ${spacingVars['--spacing-2']})`,
  },
  endInlineEdgeCompensation: {
    marginInlineEnd: `calc(-1 * ${spacingVars['--spacing-2']})`,
  },
  titleWrapper: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacingVars['--spacing-0'],
    flex: 1,
    minWidth: 0,
    marginBlock: `calc(var(${TITLE_OFFSET}) - ${ROW_OFFSET})`,
  },
  titleFocusable: {
    outline: 'none',
  },
  actions: {
    display: 'flex',
    alignItems: 'center',
    gap: spacingVars['--spacing-2'],
    flexShrink: 0,
  },
  startSlot: {
    marginBlock: `calc(0px - ${ROW_OFFSET})`,
  },
  endSlot: {
    marginBlock: `calc(var(${END_OFFSET}) - ${ROW_OFFSET})`,
  },
});

export interface DialogHeaderProps extends BaseProps<HTMLDivElement> {
  /** Ref forwarded to the root element */
  ref?: React.Ref<HTMLDivElement>;
  /**
   * The title of the dialog.
   * Rendered inside the dialog's focusable h2, so rich inline content (for
   * example a styled span) keeps the heading semantics. Keep it inline,
   * non-interactive, and non-empty: its text becomes the dialog's name.
   * This title receives focus when the dialog opens for screen reader
   * accessibility, and names the parent Dialog via aria-labelledby unless the
   * consumer passes an explicit aria-label/aria-labelledby to the Dialog. The
   * accessible name is the rendered title's text content.
   */
  title: ReactNode;

  /**
   * Optional subtitle displayed below the title in smaller, secondary text.
   * Accepts inline content such as a Link; it renders inside a span, so
   * avoid block elements. Nothing renders for `null`, `undefined`, booleans,
   * or an empty string.
   */
  subtitle?: ReactNode;

  /**
   * Callback fired when the dialog visibility changes.
   * Called with `false` when the close button is clicked.
   * If not provided, no close button will be rendered.
   */
  onOpenChange?: (isOpen: boolean) => unknown;

  /**
   * Content to render before the title (e.g., a back button).
   */
  startContent?: ReactNode;

  /**
   * Content to render after the title, before the close button (e.g., action buttons).
   */
  endContent?: ReactNode;

  /**
   * Overrides automatic end-slot compensation. When omitted, the slot keeps its
   * existing behavior: rendering the close action applies block and logical
   * inline-end compensation. Use `inline`, `block`, or `all` to select the axes
   * explicitly.
   */
  endContentEdgeCompensation?: 'inline' | 'block' | 'all';

  /**
   * Adds a themed border at the bottom edge.
   * When false, spacing collapse is applied automatically for seamless visual flow.
   * Defaults to the parent Layout's `defaultHasDividers` context value.
   */
  hasDivider?: boolean;
}

/**
 * Header component designed specifically for Dialog.
 *
 * Renders a title that receives focus when a modal dialog opens (for screen reader accessibility)
 * and an optional close button. Inline documentation previews suppress this autofocus.
 * The title is an h2 element with tabIndex={-1} so it can be programmatically focused but
 * doesn't appear in the tab order. The title also names the parent Dialog via
 * aria-labelledby (unless the Dialog receives an explicit aria-label/aria-labelledby).
 *
 * Uses LayoutHeader internally for consistent styling with other layout headers.
 *
 * @example
 * ```
 * <Dialog isOpen={isOpen} onOpenChange={open => setIsOpen(open)}>
 *   <Layout
 *     header={<DialogHeader title="Modal Title" onOpenChange={open => setIsOpen(open)} />}
 *     content={<LayoutContent>Content</LayoutContent>}
 *     footer={<LayoutFooter hasDivider>Actions</LayoutFooter>}
 *   />
 * </Dialog>
 * ```
 */
export function DialogHeader({
  title,
  subtitle,
  onOpenChange,
  startContent,
  endContent,
  endContentEdgeCompensation,
  hasDivider,
  xstyle,
  className,
  style,
  ref,
  ...rest
}: DialogHeaderProps) {
  const t = useComponentTranslator();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const dialogContext = useDialogContext();
  const shouldAutoFocus = dialogContext?.isInline !== true;
  const titleId = dialogContext?.titleId;
  const syncDefaultName = dialogContext?.syncDefaultName;
  // The title names its dialog while it is mounted, also when the header
  // mounts after the dialog. On the dialog's first commit the dialog finds
  // the title itself.
  const nameDialog = useCallback(
    (node: HTMLHeadingElement | null) => {
      if (node == null) {
        return;
      }
      syncDefaultName?.(true);
      return () => syncDefaultName?.(false);
    },
    [syncDefaultName],
  );
  const titleRefs = useMergedRefs(titleRef, nameDialog);
  const hasSubtitle = isRenderable(subtitle);
  const hasStartContent = isRenderable(startContent);
  const hasEndContent = isRenderable(endContent);
  const shouldCompensateEndBlock =
    endContentEdgeCompensation == null
      ? onOpenChange != null
      : endContentEdgeCompensation === 'block' ||
        endContentEdgeCompensation === 'all';
  const shouldCompensateEndInline =
    endContentEdgeCompensation == null
      ? onOpenChange != null
      : endContentEdgeCompensation === 'inline' ||
        endContentEdgeCompensation === 'all';

  // Auto-focus the title when mounted for screen reader accessibility.
  // Inline dialogs are documentation/showcase previews, so suppress focus to
  // avoid stealing scroll position from the surrounding page.
  // The native dialog is not modal yet when the header mounts in its opening
  // render. Dialog focuses the title after showModal().
  // A header that mounts in a dialog already open (content that loads late, a
  // step that swaps its header) takes focus only when nothing inside the
  // dialog holds it yet: it never takes focus from a field the person is in.
  useEffect(() => {
    const title = titleRef.current;
    if (!shouldAutoFocus || title == null) {
      return;
    }
    const nativeDialog = title.closest('dialog');
    if (nativeDialog == null) {
      title.focus();
      return;
    }
    if (!nativeDialog.open) {
      return;
    }
    const active = nativeDialog.ownerDocument.activeElement;
    const isFocusInside =
      active != null &&
      active !== nativeDialog &&
      nativeDialog.contains(active);
    if (!isFocusInside) {
      title.focus();
    }
  }, [shouldAutoFocus]);

  return (
    <LayoutHeader
      ref={ref}
      hasDivider={hasDivider}
      // Cancel the container's published padding, so LayoutHeader's inset is
      // the only one. A Layout zeroes these variables, so the escape is zero
      // in its slots.
      xstyle={[containerPaddingEscape.inlineAndBlockStart, xstyle]}
      className={className}
      style={style}
      {...rest}>
      <div
        {...mergeProps(
          themeProps('dialog-header'),
          stylex.props(
            styles.container,
            shouldCompensateEndBlock &&
              (hasEndContent || onOpenChange != null) &&
              styles.endBlockEdgeCompensation,
          ),
        )}>
        {hasStartContent && (
          <div
            {...mergeProps(
              themeProps('dialog-header-start-content'),
              stylex.props(styles.actions, styles.startSlot),
            )}>
            {startContent}
          </div>
        )}
        <div
          {...mergeProps(
            themeProps('dialog-header-title-block'),
            stylex.props(styles.titleWrapper),
          )}>
          <Heading
            ref={titleRefs}
            id={titleId}
            level={2}
            tabIndex={-1}
            data-autofocus={shouldAutoFocus ? 'dialog-title' : undefined}
            xstyle={styles.titleFocusable}>
            {title}
          </Heading>
          {hasSubtitle && (
            <Text type="body" size="sm" color="secondary">
              {subtitle}
            </Text>
          )}
        </div>
        {(hasEndContent || onOpenChange != null) && (
          <div
            {...mergeProps(
              themeProps('dialog-header-end-content'),
              stylex.props(
                styles.actions,
                styles.endSlot,
                shouldCompensateEndBlock && styles.endBlockEdgeCompensation,
                shouldCompensateEndInline && styles.endInlineEdgeCompensation,
              ),
            )}>
            {endContent}
            {onOpenChange && (
              <Button
                variant="ghost"
                label={t('@astryx.dialog.close')}
                tooltip={t('@astryx.dialog.close')}
                icon={
                  <Icon
                    icon="close"
                    color="inherit"
                    {...themeProps('dialog-header-close-icon')}
                  />
                }
                onClick={() => {
                  onOpenChange?.(false);
                }}
                isIconOnly
              />
            )}
          </div>
        )}
      </div>
    </LayoutHeader>
  );
}

DialogHeader.displayName = 'DialogHeader';
