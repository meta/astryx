// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file RadioList.tsx
 * @input Uses React useId, useCallback, useRef, useState, useSyncExternalStore, layer-scoped context, ReactNode, Field, InputStatus
 * @output Exports RadioList component, RadioListProps, RadioListContext, RadioListFormContext
 * @position Core implementation; consumed by index.ts, tested by RadioList.test.tsx
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/RadioList/RadioList.doc.mjs
 * - /packages/core/src/RadioList/RadioList.test.tsx
 * - /packages/core/src/RadioList/index.ts
 * - /apps/storybook/stories/RadioList.stories.tsx
 * - /packages/cli/assets/templates/blocks/components/RadioList/ (showcase blocks)
 */

import {RadioListClearContext} from './RadioListClearContext';
import {RadioListReasonContext} from './RadioListReasonContext';
import {createLayerScopedContext} from '../Layer/layerScopedContext';
import React, {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {touchHitAreaStyles} from '../internal/touchHitArea.stylex';
import {spacingVars} from '../theme/tokens.stylex';
import {Field} from '../Field/Field';
import type {InputStatus} from '../Field/types';
import {useTooltip} from '../Tooltip/tooltipTrigger';
import {useResolvedRequired} from '../hooks/useResolvedRequired';
import {composeEventHandlers} from '../utils/composeEventHandlers';
import {mergeProps} from '../utils/mergeProps';
import {joinAriaIDs} from '../utils/inputAria';
import {
  type FieldInputBaseProps,
  useFieldInputStyling,
} from '../Field/fieldParts';
import type {SizeValue} from '../utils/types';
import {themeProps} from '../utils/themeProps';
import {useRadioGroupTabStop} from '../utils/radioGroupTabStop';
import {isElement} from '../utils/nodeType';
import {useInteractionModalityTracking} from '../utils/interactionModality';

/**
 * Size of the radio controls, matching CheckboxInput sizes.
 */
export type RadioListSize = 'sm' | 'md';

export interface RadioListContextValue {
  name: string;
  value: string;
  onChange: (value: string) => void;
  isDisabled: boolean;
  /**
   * True when the whole group is disabled *and* a `disabledMessage` is set, so
   * the group shows its disabled-reason tooltip. The radios of a disabled
   * group stay focusable via `aria-disabled` either way; selection is blocked
   * in the item's onChange guard.
   */
  hasDisabledMessage: boolean;
  isRequired: boolean;
  size: RadioListSize;
  status?: InputStatus;
}

/**
 * Counts the checked, disabled options a group shows. Options register from a
 * ref callback, and the group reads the count with `useSyncExternalStore`.
 */
function createSelectedDisabledStore() {
  let holds = 0;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach(listener => listener());
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    hasHolds: () => holds > 0,
    hold() {
      holds += 1;
      notify();
      return () => {
        holds -= 1;
        notify();
      };
    },
  };
}

/**
 * The group's form membership, internal to RadioList and its items (not part
 * of the public `RadioListContextValue`).
 */
interface RadioListFormContextValue {
  /**
   * Whether every radio leaves the form: the group is disabled, or its checked
   * option is. A disabled value is not submitted, and the radios leave
   * together so they stay one native radio group.
   */
  detachesFromForm: boolean;
  /** Called by a checked, disabled option while it shows; returns its release. */
  holdSelectedDisabled: () => () => void;
}

export const RadioListFormContext =
  createLayerScopedContext<RadioListFormContextValue | null>(
    'RadioListFormContext',
    1,
    null,
  );
RadioListFormContext.displayName = 'RadioListFormContext';

export const RadioListContext =
  createLayerScopedContext<RadioListContextValue | null>(
    'RadioListContext',
    1,
    null,
  );
RadioListContext.displayName = 'RadioListContext';

const styles = stylex.create({
  radiogroup: {
    display: 'flex',
  },
  vertical: {
    flexDirection: 'column',
    gap: spacingVars['--spacing-2'],
  },
  horizontal: {
    flexDirection: 'row',
    gap: spacingVars['--spacing-5'],
  },
});

/** One chosen value; activating the checked radio changes nothing. */
interface RadioListSelection {
  /**
   * Whether a click, a tap, or Space on the checked radio clears the group.
   * @default false
   */
  isClearable?: false;
  /**
   * The currently selected value; `''` while none is chosen.
   */
  value: string;
  /**
   * Callback fired when the selected value changes.
   */
  onChange: (value: string) => void;
}

/** One chosen value or none; a second press on the checked radio clears it. */
interface RadioListClearableSelection {
  /**
   * Whether a click, a tap, or Space on the checked radio clears the group.
   */
  isClearable: true;
  /**
   * The currently selected value; `null` (or `''`) while none is chosen.
   */
  value: string | null;
  /**
   * Callback fired with the chosen value, or `null` when a click, a tap, or
   * Space on the checked radio clears the group.
   */
  onChange: (value: string | null) => void;
}

/** The props of a RadioList whose checked radio does not clear. */
export interface RadioListProps
  extends RadioListBaseProps, RadioListSelection {}

/** The props of a RadioList whose checked radio clears on a second press. */
interface RadioListClearableProps
  extends RadioListBaseProps, RadioListClearableSelection {}

type RadioListAnyProps = RadioListBaseProps &
  (RadioListSelection | RadioListClearableSelection);

interface RadioListBaseProps extends Omit<
  FieldInputBaseProps<HTMLDivElement>,
  'onChange'
> {
  /** Ref forwarded to the `role="radiogroup"` element. */
  ref?: React.Ref<HTMLDivElement>;
  /**
   * Label text for the radio group (always rendered for accessibility).
   */
  label: string;
  /**
   * Whether to visually hide the label (still accessible to screen readers).
   * @default false
   */
  isLabelHidden?: boolean;
  /**
   * Description text displayed below the label.
   */
  description?: string;
  /**
   * Layout direction of the radio items.
   * @default "vertical"
   */
  orientation?: 'vertical' | 'horizontal';
  /**
   * Whether all radio items are disabled. The radios stay focusable (via
   * `aria-disabled`), so keyboard users can still reach the group; selection
   * stays blocked.
   * @default false
   */
  isDisabled?: boolean;

  /**
   * The HTML name attribute shared by the radio inputs in the group.
   * Useful for form submissions; when omitted, a unique internal name is
   * generated so the group still roves correctly.
   */
  htmlName?: string;
  /**
   * Explains why the radio group is disabled. Applies to the whole-group
   * disabled state (`isDisabled`), not individual items. When set together with
   * `isDisabled`, the group shows a tooltip with this text on hover and keyboard
   * focus, and each radio is described by it.
   *
   * Use this instead of wrapping a disabled group in `Tooltip` — disabled
   * controls don't emit the pointer events an external tooltip needs.
   */
  disabledMessage?: string;
  /**
   * Whether the radio group is required.
   * @default false
   */
  isRequired?: boolean;
  /**
   * Whether the field is optional. Mutually exclusive with isRequired.
   * @default false
   */
  isOptional?: boolean;
  /**
   * Status indicator for the radio group.
   * When set with a message, displays a colored message box below the group.
   */
  status?: InputStatus;
  /**
   * The size of the radio controls.
   * - 'sm': Compact size (20px radio)
   * - 'md': Default size (24px radio)
   * @default 'md'
   */
  size?: RadioListSize;
  /**
   * Width of the field. Numbers are treated as pixels, strings are used as-is
   * (e.g. `'100%'`). Sizes the whole field (label, control, and status) so they
   * stay aligned, unlike setting width via `xstyle`/`className`/`style`.
   */
  width?: SizeValue;
  /**
   * Tooltip text to display in an info icon at the end of the label.
   */
  labelTooltip?: string;
  /**
   * Test ID for the `role="radiogroup"` element.
   */
  'data-testid'?: string;
  /**
   * Radio list items to render.
   */
  children: ReactNode;
}

/**
 * A radio group component for single-value selection.
 *
 * @example
 * ```
 * <RadioList
 *   label="Notification preference"
 *   value={selected}
 *   onChange={setSelected}>
 *   <RadioListItem label="Email" value="email" />
 *   <RadioListItem label="SMS" value="sms" />
 *   <RadioListItem label="Push" value="push" />
 * </RadioList>
 * ```
 */
export function RadioList(props: RadioListClearableProps): ReactNode;
// Either shape, for a caller that picks one at run time.
export function RadioList(props: RadioListAnyProps): ReactNode;
// Last, so a type read from the component is the one without `isClearable`.
export function RadioList(props: RadioListProps): ReactNode;
export function RadioList({
  ref,
  label,
  isLabelHidden = false,
  description,
  value,
  onChange,
  isClearable = false,
  orientation = 'vertical',
  isDisabled = false,
  disabledMessage,
  isRequired = false,
  isOptional = false,
  size = 'md',
  status,
  labelTooltip,
  width,
  containerXstyle,
  containerClassName,
  containerStyle,
  controlXstyle,
  controlClassName,
  controlStyle,
  htmlName,
  children,
  onFocus,
  'aria-labelledby': ariaLabelledByProp,
  'aria-describedby': ariaDescribedByProp,
  ...restProps
}: RadioListAnyProps): ReactNode {
  const {rest, container} = useFieldInputStyling('RadioList', restProps, {
    containerXstyle,
    containerClassName,
    containerStyle,
  });
  const autoName = useId();
  const name = htmlName ?? autoName;
  const inputID = useId();
  const labelID = useId();
  const descriptionID = useId();
  const statusMessageID = useId();

  const groupRef = useRef<HTMLDivElement>(null);
  const {ref: modalityRef, readModality} = useInteractionModalityTracking();

  // The radiogroup exposes the *effective* required state so a form-wide
  // `defaultOptionality="required"` is announced even when the group carries no
  // visible indicator. Individual radios keep their native `required` bound to
  // the explicit `isRequired` (via context), so a layout default never switches
  // on browser validation for the group.
  const isEffectivelyRequired = useResolvedRequired({isRequired, isOptional});

  // The reason tooltip listens on the radiogroup. Focus and hover from any
  // radio reach it.
  const showsDisabledMessage = isDisabled && !!disabledMessage;
  const disabledMessageTooltip = useTooltip({
    placement: 'above',
    // The radiogroup container is not naturally focusable; focusin bubbles up
    // from the radios, so always attach focus listeners.
    focusTrigger: 'always',
    isEnabled: showsDisabledMessage,
  });

  const [selectedDisabled] = useState(createSelectedDisabledStore);
  const hasSelectedDisabled = useSyncExternalStore(
    selectedDisabled.subscribe,
    selectedDisabled.hasHolds,
    () => false,
  );

  const contextValue = useMemo<RadioListContextValue>(
    () => ({
      name,
      // The items read a cleared group as none, as they read ''.
      value: value ?? '',
      onChange,
      isDisabled,
      hasDisabledMessage: showsDisabledMessage,
      isRequired,
      size,
      status,
    }),
    [
      name,
      value,
      onChange,
      isDisabled,
      showsDisabledMessage,
      isRequired,
      size,
      status,
    ],
  );
  const formContextValue = useMemo<RadioListFormContextValue>(
    () => ({
      detachesFromForm: isDisabled || hasSelectedDisabled,
      holdSelectedDisabled: selectedDisabled.hold,
    }),
    [isDisabled, hasSelectedDisabled, selectedDisabled],
  );

  /**
   * Make the tab stop deterministic when a radio group has no selected value.
   *
   * Native `<input type="radio">` groups (same `name`) implement roving
   * tabindex for free: when a value is selected, that radio is the single tab
   * stop and receives focus, so no correction is needed there. But the ARIA
   * radio-group pattern (APG) also requires a deterministic tab stop when the
   * group has *no* selection — and browsers disagree here. Chrome, when
   * Shift+Tab moves focus backward into an unselected group, lands on the
   * *last* radio; forward Tab lands on the *first*. To keep the entry point
   * predictable we redirect focus:
   *   - forward entry  → first radio (APG default)
   *   - backward entry → last radio (matches Chrome's backward tab)
   *
   * The redirect only runs when focus arrives from *outside* the group's own
   * radios (guarded via `relatedTarget` containment). Moving between radios
   * inside the group — arrow keys, clicks, programmatic focus of a sibling —
   * is never hijacked. Focus that a mouse, pen or touch press gives a radio
   * also stays. Moving it can scroll the list, and the press then loses its
   * click.
   */
  const handleFocus = useCallback(
    (e: React.FocusEvent<HTMLDivElement>) => {
      // Only correct the no-selection case; a selected value already provides
      // a deterministic native tab stop.
      if (value != null && value !== '') {
        return;
      }

      // The tab stop is a keyboard concern. A pointer press focuses the radio
      // it lands on; the next keydown without Ctrl, Alt or Meta hands entry
      // back to the keyboard.
      if (readModality() === 'pointer') {
        return;
      }

      const group = groupRef.current;
      if (!group) {
        return;
      }

      // Ignore focus moving *within* the group. `relatedTarget` is the element
      // losing focus; if it was inside the group, this is intra-group movement
      // (arrow keys, clicking a sibling) and must not be hijacked. Some browsers
      // report a null `relatedTarget`; fall back to checking whether the group
      // already contained the active element before this focus landed.
      const relatedTarget = e.relatedTarget as Node | null;
      if (relatedTarget) {
        if (group.contains(relatedTarget)) {
          return;
        }
      } else if (
        document.activeElement &&
        document.activeElement !== e.target &&
        group.contains(document.activeElement)
      ) {
        return;
      }

      const radios = Array.from(
        group.querySelectorAll<HTMLInputElement>(
          'input[type="radio"]:not([disabled])',
        ),
      );
      if (radios.length === 0) {
        return;
      }

      const target = e.target as HTMLElement;
      const targetIndex = radios.findIndex(radio => radio === target);
      // Only correct when the focus target is one of our radios (not a
      // nested control such as end-content).
      if (targetIndex === -1) {
        return;
      }

      // Infer tab direction from which end the browser chose. On a backward
      // (Shift+Tab) entry into an unselected group, browsers focus the *last*
      // radio; keep it as the deterministic backward tab stop. Any other entry
      // (forward Tab, or a browser that lands mid-group) is normalized to the
      // *first* radio, the APG default.
      const isBackwardEntry = targetIndex === radios.length - 1;
      const intended = isBackwardEntry ? radios[radios.length - 1] : radios[0];

      if (target !== intended) {
        intended.focus();
      }
    },
    [value, readModality],
  );

  const tabStop = useRadioGroupTabStop(name);
  // Only a clearable group's handler takes null.
  const clear = useMemo(
    () =>
      isClearable
        ? () => (onChange as (value: string | null) => void)(null)
        : null,
    [isClearable, onChange],
  );

  // Chromium remembers which radio of a group with none checked had focus last.
  // A later Tab into the group, in either direction, goes back to that radio.
  // Setting the radios' name again clears that memory. Then the next entry
  // lands where the browser normally puts it, and the entry rule above holds.
  const clearRadioFocusMemory = useCallback(
    (e: React.FocusEvent<HTMLDivElement>) => {
      const next = e.relatedTarget;
      if (
        (value != null && value !== '') ||
        (isElement(next) && e.currentTarget.contains(next))
      ) {
        return;
      }
      const radios = Array.from(
        e.currentTarget.querySelectorAll<HTMLInputElement>(
          'input[type="radio"]',
        ),
      ).filter(radio => radio.name === name);
      if (radios.some(radio => radio.checked)) {
        return;
      }
      for (const radio of radios) {
        radio.name = name;
      }
    },
    [name, value],
  );

  return (
    <Field
      {...container}
      label={label}
      isLabelHidden={isLabelHidden}
      description={description}
      inputID={inputID}
      labelID={labelID}
      isGroupLabel
      descriptionID={description ? descriptionID : undefined}
      isOptional={isOptional}
      isRequired={isRequired}
      isDisabled={isDisabled}
      status={
        status
          ? {
              type: status.type,
              message: status.message,
              messageID: status.message ? statusMessageID : undefined,
            }
          : undefined
      }
      labelTooltip={labelTooltip}
      statusVariant="detached"
      width={width}>
      <div
        {...rest}
        ref={el => {
          groupRef.current = el;
          modalityRef(el);
          if (typeof ref === 'function') {
            ref(el);
          } else if (ref) {
            ref.current = el;
          }
          // Anchor + hover/focus listeners for the disabled-message tooltip.
          // Handlers are gated internally by isEnabled, so attaching
          // unconditionally is safe.
          disabledMessageTooltip.ref(el);
        }}
        role="radiogroup"
        // Screen readers announce the whole group as unavailable. Its dimmed
        // label then labels a disabled control. An enabled list keeps a
        // caller's own value.
        aria-disabled={isDisabled || rest['aria-disabled']}
        // A caller aria-labelledby names the group together with its label.
        aria-labelledby={joinAriaIDs(labelID, ariaLabelledByProp)}
        onFocus={composeEventHandlers(handleFocus, onFocus)}
        onKeyDown={composeEventHandlers(tabStop.onKeyDown, rest.onKeyDown)}
        onBlur={composeEventHandlers(
          tabStop.onBlur,
          clearRadioFocusMemory,
          rest.onBlur,
        )}
        aria-describedby={
          [
            ariaDescribedByProp,
            description ? descriptionID : null,
            status?.message ? statusMessageID : null,
            showsDisabledMessage ? disabledMessageTooltip.describedBy : null,
          ]
            .filter(Boolean)
            .join(' ') || undefined
        }
        aria-invalid={status?.type === 'error' ? true : undefined}
        aria-required={isEffectivelyRequired || undefined}
        {...mergeProps(
          themeProps('radio-list', {
            orientation,
            size,
            disabled: isDisabled ? 'disabled' : null,
          }),
          stylex.props(
            styles.radiogroup,
            orientation === 'vertical' ? styles.vertical : styles.horizontal,
            // Half the gap is each option's touch room toward the next.
            orientation === 'vertical'
              ? touchHitAreaStyles.blockGroupSpacing2
              : touchHitAreaStyles.inlineGroupSpacing5,
            controlXstyle,
          ),
          controlClassName,
          controlStyle,
        )}>
        <RadioListFormContext value={formContextValue}>
          <RadioListContext value={contextValue}>
            <RadioListReasonContext
              value={
                showsDisabledMessage
                  ? disabledMessageTooltip.describedBy
                  : undefined
              }>
              <RadioListClearContext value={clear}>
                {children}
              </RadioListClearContext>
            </RadioListReasonContext>
          </RadioListContext>
        </RadioListFormContext>
      </div>
      {showsDisabledMessage &&
        disabledMessageTooltip.renderTooltip(disabledMessage)}
    </Field>
  );
}

RadioList.displayName = 'RadioList';
