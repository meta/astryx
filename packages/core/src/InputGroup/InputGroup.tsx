// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file InputGroup.tsx
 * @input Uses React, StyleX, theme tokens, InputGroupContext, Field
 * @output Exports InputGroup component with group label/description ARIA wiring
 *   and a status that shows a grouped input's own rejection
 * @position Groups input with prefix/suffix addons; consumed by index.ts
 *
 * Compatible input children consume InputGroup context to remove competing
 * border/radius geometry. Button addons consume it to join the same outer shape.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/InputGroup/InputGroup.doc.mjs
 * - /packages/core/src/InputGroup/InputGroup.test.tsx
 * - /packages/core/src/InputGroup/InputGroup.memberRejection.test.tsx
 * - /packages/core/src/InputGroup/index.ts
 * - /apps/storybook/stories/InputGroup.stories.tsx
 * - /packages/cli/assets/templates/blocks/components/InputGroup/
 */

import {
  use,
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {inputRowSizeStyles} from '../Field/inputStyles.stylex';
import {Field, type InputStatus} from '../Field';
import {SizeProvider, useSize} from '../SizeContext/SizeContext';
import {mergeProps} from '../utils/mergeProps';
import type {BaseProps} from '../BaseProps';
import {InputGroupContext} from './InputGroupContext';
import {
  InputGroupInternalContext,
  type InputGroupMemberRejection,
} from './InputGroupInternalContext';
import {themeProps} from '../utils/themeProps';

export type InputGroupSize = 'sm' | 'md' | 'lg';

const styles = stylex.create({
  group: {
    display: 'inline-flex',
    alignItems: 'stretch',
    backgroundColor: 'transparent',
  },
  disabled: {
    cursor: 'default',
    opacity: 0.5,
  },
});

// The group owns its row height, and its members fill it (`height: 100%`),
// so the row takes the one-line field height: the size, grown to a bordered
// text line when the text is larger.
const sizeStyles = inputRowSizeStyles;

const NO_MEMBER_REJECTIONS: ReadonlyArray<InputGroupMemberRejection> = [];

/** The members that hold a rejection, in document order. */
function membersInTreeOrder(positions: Map<string, Element>): string[] {
  return [...positions]
    .sort(([, a], [, b]) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    )
    .map(([memberID]) => memberID);
}

function inMemberOrder(
  rejections: ReadonlyArray<InputGroupMemberRejection>,
  memberIDs: string[],
): ReadonlyArray<InputGroupMemberRejection> {
  if (rejections.length === 0) {
    return NO_MEMBER_REJECTIONS;
  }
  return [...rejections].sort(
    (a, b) => memberIDs.indexOf(a.memberID) - memberIDs.indexOf(b.memberID),
  );
}

/**
 * The own rejections of the group's members, in tree order. A member holds
 * its rejection here from its alert's ref callback and releases it with the
 * cleanup. Each hold and each release reads the tree order again, because a
 * member that moves in the row runs no ref callback.
 */
function useMemberRejections() {
  const [held, setHeld] = useState(NO_MEMBER_REJECTIONS);
  // Where each holding member sits in the tree. Only `hold` reads it.
  const positionsRef = useRef<Map<string, Element> | null>(null);
  const hold = useCallback(
    (memberID: string, position: Element, message: string) => {
      const positions = (positionsRef.current ??= new Map());
      positions.set(memberID, position);
      const holders = membersInTreeOrder(positions);
      setHeld(prev =>
        inMemberOrder(
          [
            ...prev.filter(entry => entry.memberID !== memberID),
            {memberID, message},
          ],
          holders,
        ),
      );
      return () => {
        positions.delete(memberID);
        const remaining = membersInTreeOrder(positions);
        setHeld(prev =>
          inMemberOrder(
            prev.filter(entry => entry.memberID !== memberID),
            remaining,
          ),
        );
      };
    },
    [],
  );
  return {held, hold};
}

export interface InputGroupProps extends Omit<
  BaseProps<HTMLDivElement>,
  'children'
> {
  /** Ref forwarded to the group container element */
  ref?: React.Ref<HTMLDivElement>;

  /**
   * Input and addon children.
   */
  children: ReactNode;

  /**
   * Label text for the group (required for accessibility).
   */
  label: string;

  /**
   * Whether to visually hide the label.
   * @default false
   */
  isLabelHidden?: boolean;

  /**
   * Description text displayed between the label and input group.
   */
  description?: string;

  /**
   * Whether the group is disabled.
   * @default false
   */
  isDisabled?: boolean;

  /**
   * Whether the field is optional.
   * @default false
   */
  isOptional?: boolean;

  /**
   * Whether the field is required.
   * @default false
   */
  isRequired?: boolean;

  /**
   * Default size for inputs in the group.
   * @default 'md'
   */
  size?: InputGroupSize;

  /**
   * Validation status. Its message shows below the group. The group border
   * does not change; a theme can style the row from `data-status`. While a
   * grouped DateInput, TimeInput, or NumberInput rejects its own entry, the
   * message of that rejection shows here as an error status. When more than
   * one grouped field rejects its entry, the first one's message shows. An
   * error status with a message that the app passes stays shown in its place,
   * and a field whose own error status with a message replaces its message
   * shows none here.
   */
  status?: InputStatus;

  /**
   * Tooltip text at the end of the label.
   */
  labelTooltip?: string;

  /**
   * Test ID for testing frameworks.
   */
  'data-testid'?: string;
}

/**
 * Groups an input with prefix and suffix addons in one connected row. A
 * focused member stays above its neighbours, so its focus ring shows in full.
 *
 * @example
 * ```
 * <InputGroup label="Price">
 *   <InputGroupText>$</InputGroupText>
 *   <TextInput label="Price" isLabelHidden value={price} onChange={setPrice} />
 * </InputGroup>
 * ```
 */
export function InputGroup({
  children,
  label,
  isLabelHidden = false,
  description,
  isDisabled: isDisabledProp = false,
  isOptional = false,
  isRequired = false,
  size: sizeProp,
  status,
  labelTooltip,
  xstyle,
  className,
  style,
  ref,
  'data-testid': testId,
  ...rest
}: InputGroupProps) {
  const parentGroup = use(InputGroupInternalContext);
  const isDisabled = isDisabledProp || parentGroup.isDisabled;
  const size = useSize(sizeProp, 'md');
  const inputId = useId();
  const labelID = useId();
  const descriptionID = useId();
  const statusMessageId = useId();

  const {held, hold} = useMemberRejections();
  // The app words its own error, so an error status with a message stays.
  const shownMember =
    status?.type === 'error' && status.message ? undefined : held[0];
  const shownStatus: InputStatus | undefined =
    shownMember != null
      ? {type: 'error', message: shownMember.message}
      : status;
  const shownMemberID = shownMember?.memberID ?? null;
  const statusKey = shownStatus?.message
    ? `${shownStatus.type}:${shownStatus.message}`
    : null;

  const describedByIDs =
    [
      description ? descriptionID : null,
      shownStatus?.message ? statusMessageId : null,
    ]
      .filter(Boolean)
      .join(' ') || undefined;

  const contextValue = useMemo(
    () => ({isInGroup: true as const, labelID, describedByIDs}),
    [labelID, describedByIDs],
  );
  const isInvalid = status?.type === 'error';
  const internalContextValue = useMemo(
    () => ({
      isDisabled,
      isInvalid,
      memberRejections: {held, shownMemberID, statusKey, hold},
    }),
    [isDisabled, isInvalid, held, shownMemberID, statusKey, hold],
  );

  return (
    <InputGroupInternalContext value={internalContextValue}>
      <InputGroupContext value={contextValue}>
        <SizeProvider value={size}>
          <Field
            label={label}
            isLabelHidden={isLabelHidden}
            description={description}
            inputID={inputId}
            labelID={labelID}
            descriptionID={description ? descriptionID : undefined}
            isGroupLabel
            isOptional={isOptional}
            isRequired={isRequired}
            isDisabled={isDisabled}
            status={
              shownStatus
                ? {
                    type: shownStatus.type,
                    message: shownStatus.message,
                    messageID: shownStatus.message
                      ? statusMessageId
                      : undefined,
                  }
                : undefined
            }
            statusVariant="detached"
            labelTooltip={labelTooltip}>
            <div
              ref={ref}
              data-testid={testId}
              {...rest}
              role="group"
              aria-disabled={isDisabled || undefined}
              aria-labelledby={labelID}
              aria-describedby={describedByIDs}
              {...mergeProps(
                themeProps('input-group', {
                  size,
                  status: shownStatus?.type ?? null,
                }),
                stylex.props(
                  styles.group,
                  sizeStyles[size],
                  isDisabled && styles.disabled,
                  xstyle,
                ),
                className,
                style,
              )}>
              {children}
            </div>
          </Field>
        </SizeProvider>
      </InputGroupContext>
    </InputGroupInternalContext>
  );
}

InputGroup.displayName = 'InputGroup';
