// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file SelectableCardGroup.tsx
 * @input Uses SelectableCardInputContext (read by each SelectableCard with a
 *   `value`), Field (the group label and description), useFieldInputStyling,
 *   useId, StyleX and the spacing tokens
 * @output Exports SelectableCardGroup and its props
 * @position A set of selectable cards with the semantics of its selection
 *
 * SYNC: When modified, update these files to stay in sync:
 * - ./SelectableCardGroup.doc.mjs (props, usage)
 * - ./index.ts (exports)
 * - /apps/storybook/stories/SelectableCardGroup.stories.tsx (stories)
 * - /packages/cli/assets/templates/blocks/components/SelectableCardGroup/ (blocks)
 */

import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '../BaseProps';
import {Field} from '../Field/Field';
import {observeMutations} from '../utils/sharedMutationObserver';
import {
  useFieldInputStyling,
  type FieldPartStyleProps,
} from '../Field/fieldParts';
import {
  SelectableCardInputContext,
  type SelectableCardInput,
} from '../SelectableCard/selectableCardInput';
import {spacingVars} from '../theme/tokens.stylex';
import {chainEventHandlers} from '../utils/chainEventHandlers';
import {joinAriaIDs} from '../utils/inputAria';
import {useMergedRefs} from '../hooks/useMergedRefs';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {
  keepFirstRadioInTabOrder,
  useRadioGroupTabStop,
} from '../utils/radioGroupTabStop';

const styles = stylex.create({
  group: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: spacingVars['--spacing-3'],
  },
  vertical: {
    flexDirection: 'column',
    flexWrap: 'nowrap',
  },
});

// =============================================================================
// Props
// =============================================================================

/** One chosen value, or none yet. */
interface SingleSelection {
  /**
   * `single` (the default): a radio group, one value. `singleClearable`: the
   * same, and a second press on the chosen card clears it. `multiple`: a group
   * of checkboxes, any number of values.
   */
  type?: 'single';
  /** The chosen card's value, or `null` while none is chosen. */
  value: string | null;
  /** Called with the value of the card the user chose. */
  onChange: (value: string) => void;
}

/** One chosen value, or none; a second press on the chosen card clears it. */
interface ClearableSelection {
  type: 'singleClearable';
  /** The chosen card's value, or `null` while none is chosen. */
  value: string | null;
  /**
   * Called with the value of the card the user chose, or `null` when a click,
   * a tap, or Space on the chosen card clears it. Enter never clears.
   */
  onChange: (value: string | null) => void;
}

/** Any number of chosen values. */
interface MultipleSelection {
  type: 'multiple';
  /** The chosen cards' values. */
  value: ReadonlyArray<string>;
  /** Called with the new list of chosen values. The newest choice is last. */
  onChange: (value: string[]) => void;
}

// It composes Field, so it takes no root styling: `container*` styles the
// Field box and `control*` the group element (the input-fields family).
export type SelectableCardGroupProps = Omit<
  BaseProps,
  'onChange' | 'xstyle' | 'className' | 'style'
> &
  FieldPartStyleProps &
  (SingleSelection | ClearableSelection | MultipleSelection) & {
    /** Ref forwarded to the group element (role radiogroup or group). */
    ref?: Ref<HTMLDivElement>;
    /** The group's visible label and accessible name. */
    label: string;
    /** Hides the label visually; it still names the group. */
    isLabelHidden?: boolean;
    /** Helper text under the label, linked to the group. */
    description?: string;
    /**
     * The name the group's value is submitted under. The radios group by a
     * generated name. Defaults to a generated one.
     */
    htmlName?: string;
    /** Disables every card; they stay focusable and announce disabled. */
    isDisabled?: boolean;
    /**
     * `horizontal` (the default) wraps cards in rows; `vertical` stacks them.
     */
    orientation?: 'horizontal' | 'vertical';
    /**
     * The cards: SelectableCards, each with a `value` in place of
     * `isSelected` and `onChange`.
     */
    children: ReactNode;
  };

// =============================================================================
// Component
// =============================================================================

/**
 * A set of selectable cards with the semantics of its selection: one choice
 * is a radio group (one tab stop, arrow keys, "2 of 3" spoken), several are a
 * group of checkboxes.
 *
 * @example
 * ```
 * <SelectableCardGroup label="Plan" value={plan} onChange={setPlan}>
 *   <SelectableCard value="basic" label="Basic">Basic</SelectableCard>
 *   <SelectableCard value="pro" label="Pro">Pro</SelectableCard>
 * </SelectableCardGroup>
 * ```
 */
export function SelectableCardGroup(props: SelectableCardGroupProps) {
  const {
    ref,
    label,
    isLabelHidden,
    description,
    htmlName,
    isDisabled = false,
    orientation = 'horizontal',
    children,
    containerXstyle,
    containerClassName,
    containerStyle,
    controlXstyle,
    controlClassName,
    controlStyle,
    type: _type,
    value: _value,
    onChange: _onChange,
    ...rest
  } = props;
  const {type, value, onChange} = props;
  const labelID = useId();
  const inputID = useId();
  const descriptionID = useId();
  const generatedName = useId();
  const submitName = htmlName ?? generatedName;
  const {rest: groupProps, container} = useFieldInputStyling(
    'SelectableCardGroup',
    rest,
    {containerXstyle, containerClassName, containerStyle},
  );
  const {
    'aria-labelledby': callerLabelledBy,
    'aria-describedby': callerDescribedBy,
    ...otherGroupProps
  } = groupProps;
  const labelledBy = joinAriaIDs(labelID, callerLabelledBy);
  const describedBy = joinAriaIDs(
    description ? descriptionID : undefined,
    callerDescribedBy,
  );
  const isMultiple = type === 'multiple';
  const tabStop = useRadioGroupTabStop(generatedName);
  const clearPendingRef = useRef(false);
  const isClearedSingle = type === 'singleClearable' && value == null;
  // React calls a new ref callback after the commit that clears the value,
  // also when the parent applies the clear in a transition. A parent that
  // keeps its value commits no change, so nothing moves.
  const keepTabStopAfterClear = useCallback(
    (group: HTMLDivElement | null) => {
      if (group != null && isClearedSingle && clearPendingRef.current) {
        clearPendingRef.current = false;
        keepFirstRadioInTabOrder(group, generatedName);
      }
    },
    [isClearedSingle, generatedName],
  );
  const membersRef = useRef(new Map<string, Element>());
  const [memberOrder, setMemberOrder] = useState<ReadonlyArray<string>>([]);
  const orderRef = useRef<ReadonlyArray<string>>([]);
  // How many members read their index. Only then does the group sort its
  // members and watch them move.
  const readersRef = useRef(0);
  const stopWatchingRef = useRef<(() => void) | null>(null);
  const groupRootRef = useRef<HTMLDivElement | null>(null);
  const orderMembers = useCallback(() => {
    if (readersRef.current === 0) {
      return;
    }
    const next = [...membersRef.current]
      .sort(([, a], [, b]) =>
        a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
          ? -1
          : 1,
      )
      .map(([key]) => key);
    if (JSON.stringify(next) !== JSON.stringify(orderRef.current)) {
      orderRef.current = next;
      setMemberOrder(next);
    }
  }, []);
  // A keyed reorder moves the members' elements without a new registration.
  // So, while a member reads its index, the group watches its own element for
  // moves through Core's shared observer.
  const watchMoves = useCallback(() => {
    const root = groupRootRef.current;
    if (
      stopWatchingRef.current == null &&
      root != null &&
      readersRef.current > 0
    ) {
      stopWatchingRef.current = observeMutations(
        root,
        {childList: true, subtree: true},
        orderMembers,
      );
    }
  }, [orderMembers]);
  const stopWatching = () => {
    stopWatchingRef.current?.();
    stopWatchingRef.current = null;
  };
  const groupRoot = useCallback(
    (element: HTMLDivElement | null) => {
      groupRootRef.current = element;
      watchMoves();
      // An inline caller ref gives a new group ref on each render. That can
      // stop the watch in a commit that also moved members, so sort here.
      orderMembers();
      return () => {
        stopWatching();
        groupRootRef.current = null;
      };
    },
    [watchMoves, orderMembers],
  );
  const registerMember = useCallback(
    (member: string, element: Element, readsIndex: boolean) => {
      membersRef.current.set(member, element);
      if (readsIndex) {
        readersRef.current += 1;
        watchMoves();
      }
      orderMembers();
      return () => {
        if (membersRef.current.get(member) === element) {
          membersRef.current.delete(member);
        }
        if (readsIndex) {
          readersRef.current -= 1;
          if (readersRef.current === 0) {
            stopWatching();
          }
        }
        orderMembers();
      };
    },
    [orderMembers, watchMoves],
  );

  const membership = useMemo<SelectableCardInput>(() => {
    if (type === 'multiple') {
      return {
        inputType: 'checkbox',
        inputName: submitName,
        submitName,
        isDisabled,
        isClearable: false,
        memberOrder,
        registerMember,
        isSelected: v => value.includes(v),
        onMemberChange: (v, isSelected) =>
          onChange(
            isSelected
              ? [...value.filter(x => x !== v), v]
              : value.filter(x => x !== v),
          ),
      };
    }
    // The radios leave the form, so a page-unique name keeps each group
    // apart, even from another form's group with the same `htmlName`.
    return {
      inputType: 'radio',
      inputName: generatedName,
      submitName,
      isDisabled,
      isClearable: type === 'singleClearable',
      memberOrder,
      registerMember,
      isSelected: v => value === v,
      onMemberChange: (v, isSelected) => {
        if (isSelected) {
          onChange(v);
        } else if (type === 'singleClearable' && value === v) {
          clearPendingRef.current = true;
          onChange(null);
        }
      },
    };
  }, [
    type,
    value,
    onChange,
    generatedName,
    submitName,
    isDisabled,
    memberOrder,
    registerMember,
  ]);

  return (
    <Field
      label={label}
      isLabelHidden={isLabelHidden}
      description={description}
      inputID={inputID}
      labelID={labelID}
      isGroupLabel
      descriptionID={description ? descriptionID : undefined}
      isDisabled={isDisabled}
      {...container}>
      <div
        {...otherGroupProps}
        ref={useMergedRefs(ref, keepTabStopAfterClear, groupRoot)}
        role={isMultiple ? 'group' : 'radiogroup'}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        aria-disabled={isDisabled || undefined}
        // A re-render writes each radio's `name`; with none checked, Chromium
        // then stops Tab on the next radio. A caller's handlers run even when
        // a card prevents the key's default.
        onKeyDown={
          isMultiple
            ? otherGroupProps.onKeyDown
            : chainEventHandlers(tabStop.onKeyDown, otherGroupProps.onKeyDown)
        }
        onBlur={
          isMultiple
            ? otherGroupProps.onBlur
            : chainEventHandlers(tabStop.onBlur, otherGroupProps.onBlur)
        }
        {...mergeProps(
          themeProps('selectable-card-group', {
            orientation,
            type: type ?? 'single',
          }),
          stylex.props(
            styles.group,
            orientation === 'vertical' && styles.vertical,
            controlXstyle,
          ),
          controlClassName,
          controlStyle,
        )}>
        <SelectableCardInputContext value={membership}>
          {children}
        </SelectableCardInputContext>
      </div>
    </Field>
  );
}

SelectableCardGroup.displayName = 'SelectableCardGroup';
