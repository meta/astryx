// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file RadioListItem.tsx
 * @input Uses React use, useCallback, useId, useRef, RadioListContext, RadioListFormContext, Item
 * @output Exports RadioListItem component, RadioListItemProps
 * @position Core implementation; consumed by index.ts, tested by RadioList.test.tsx
 *
 * Composes Item for the shared start content + label + description + end content layout.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/RadioList/RadioList.doc.mjs
 * - /packages/core/src/RadioList/RadioList.test.tsx
 * - /packages/core/src/RadioList/index.ts
 * - /apps/storybook/stories/RadioList.stories.tsx
 * - /packages/cli/assets/templates/blocks/components/RadioList/ (showcase blocks)
 */

import React, {
  use,
  useCallback,
  useId,
  useRef,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {StyleXStyles} from '@stylexjs/stylex';
import type {BaseProps} from '../BaseProps';
import {RadioListContext, RadioListFormContext} from './RadioList';
import {RadioListClearContext} from './RadioListClearContext';
import {RadioListReasonContext} from './RadioListReasonContext';
import {joinAriaIDs} from '../utils/inputAria';
import {isRenderable} from '../utils/isRenderable';
import {isImeKeyEvent} from '../utils/ime';
import {handleClearableRadioSpace} from '../utils/clearableRadioSpace';
import {mergeProps} from '../utils/mergeProps';
import {rtlStyles} from '../utils/rtlStyles';
import {indicatorScope} from '../Indicator/indicator.markers.stylex';
import {useIndicatorFocusRing} from '../hooks/useIndicatorFocusRing';
import {usePressFeedback} from '../hooks/usePressFeedback';
import {useMergedRefs} from '../hooks/useMergedRefs';
import {useTouchHitArea} from '../utils/touchHitArea';
import {pressBoxProps} from '../privateAttributes/pressBox.stylex';
import {registerBoxHold} from '../utils/boxHold';
import {touchHitAreaStyles} from '../internal/touchHitArea.stylex';
import {useIndicator} from '../Indicator/useIndicator';
import {Item, type ItemAlign} from '../Item/Item';
import {themeProps} from '../utils/themeProps';
import {
  indicatorPressPaintStyles,
  rowPressLayerStyles,
  rowPressPaintStyles,
} from '../privateAttributes/press.stylex';

// Registered here, not in the press controller, so a page with no box carries
// none of its code.
registerBoxHold();

// The paint of a press the controller does not paint, declared on the row
// (`rowPressPaintStyles.radioRow`) and inherited by the layer over the circle.
// Internal: not a theme hook.
const ROW_PRESS = '--_radio-row-press';

const styles = stylex.create({
  // The slot is as big as the indicator it holds. So a circle a theme sizes,
  // or a replacement indicator, sets the row's spacing, and the pressed layer
  // fits it. The hidden input keeps the full size for its hit area
  // (wrapperSizeStyles), centered on the circle.
  radioWrapper: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    isolation: 'isolate',
  },
  // The row remains the large press target. Nested controls keep their own
  // action and do not make the radio look pressed. The row declares the paint
  // of a press the controller does not paint (`rowPressPaintStyles.radioRow`),
  // and this layer reads it. This owner-drawn layer also survives a theme
  // replacing the indicator component.
  // The press controller writes its press attribute on the row for every
  // pointer: a finger, a mouse and a pen. Its image layer
  // (`indicatorPressPaintStyles.image`) reads it off the same scope marker as
  // the hover tint. The controller paints the innermost pressable.
  // A press on a control nested in the row is that control's. The row's
  // container rule (cancelNestedPress) ends the row's paint at once.
  // `:active` paints only a press the controller does not paint, and under a
  // coarse pointer it is dropped.
  indicatorPressOverlay: {
    '::after': {
      content: '""',
      position: 'absolute',
      inset: 0,
      // The radio's circle, as the indicator draws it.
      borderRadius: '50%',
      pointerEvents: 'none',
      backgroundColor: `var(${ROW_PRESS}, transparent)`,
    },
  },
  input: {
    position: 'absolute',
    top: '50%',
    margin: 0,
    padding: 0,
    opacity: 0,
    cursor: {
      default: 'pointer',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
    zIndex: 1,
  },
  inputCoarse: {
    '@media (pointer: coarse)': {
      minInlineSize: 24,
      minBlockSize: 24,
    },
  },
  inputDisabled: {
    cursor: 'default',
  },
  // Holds only the indicator, so the focus ring has one unambiguous target.
  indicatorSlot: {
    display: 'contents',
  },
});

const wrapperSizeStyles = stylex.create({
  sm: {
    width: 20,
    height: 20,
  },
  md: {
    width: 24,
    height: 24,
  },
});

const rowStyles = stylex.create({
  // The row's default appearance is a bare surface: no density padding, no
  // radius, and no full-row background — only the indicator tints on hover
  // (via `indicatorScope`). Item paints padding/radius/hover as an interactive
  // row, so this neutralizes them at the component level. A theme's
  // `radio-list-item` overrides still win: they land in `@layer astryx-theme`,
  // above the component's base StyleX layer, so themes opt back into row
  // padding/radius/hover/selected styling. `minWidth: 0` preserves label
  // truncation now that the Item is the row's flex child.
  root: {
    paddingBlock: 0,
    paddingInline: 0,
    borderRadius: 0,
    minWidth: 0,
    // Suppress Item's interactive hover/press background so the resting and
    // hovered row look identical by default (a theme can restyle either).
    backgroundColor: 'transparent',
  },
});

export interface RadioListItemProps extends BaseProps<HTMLDivElement> {
  ref?: React.Ref<HTMLDivElement>;
  /**
   * Vertical alignment of the start and end content against the label,
   * forwarded to Item. Use `first-line` to keep the radio level with the
   * first line of a wrapped label.
   * @default 'center'
   */
  align?: ItemAlign;
  /**
   * Primary label for the radio item.
   *
   * Accepts a plain string or a ReactNode for rich content. Links and buttons
   * in the label keep their own behavior; only non-interactive row clicks
   * delegate to the radio. The radio points at the rendered label for its
   * accessible name, so a rich label still names it from its own text. Pass
   * `aria-label` when that text is absent. When visible text is present, the
   * override must retain every visible word so speech-input users can say what
   * they see.
   */
  label: ReactNode;
  /**
   * Plain-text accessible name for the radio, applied to the control rather
   * than the row. It replaces the name the label would otherwise supply. Use
   * it when a rich label has no visible text; otherwise the value must retain
   * every visible word.
   *
   * @example
   * ```
   * <RadioListItem
   *   label={<span>Pro plan <Badge label="Recommended" /></span>}
   *   aria-label="Pro plan Recommended option"
   *   value="pro"
   * />
   * ```
   */
  'aria-label'?: string;
  /**
   * Value of this radio item.
   */
  value: string;
  /**
   * Secondary content displayed below the label. Accepts a plain string or a
   * ReactNode. Links and buttons anywhere in the row keep their own click
   * behaviour — the row only delegates clicks from its non-interactive
   * surface to the radio.
   */
  description?: ReactNode;
  /**
   * Whether this individual radio item is disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Content to render after the radio circle, before the label.
   */
  startContent?: ReactNode;
  /**
   * Content to render after the label.
   */
  endContent?: ReactNode;
}

/**
 * An individual radio item within a RadioList.
 *
 * @example
 * ```
 * <RadioListItem label="Email" value="email" />
 * <RadioListItem
 *   label="SMS"
 *   value="sms"
 *   description="Standard messaging rates apply"
 * />
 * ```
 */
export function RadioListItem({
  ref,
  label,
  'aria-label': ariaLabel,
  value,
  description,
  isDisabled: isItemDisabled = false,
  startContent,
  endContent,
  align,
  xstyle,
  className,
  style,
  onClick,
  ...rest
}: RadioListItemProps) {
  // Item marks itself as a pressable surface (the row delegates to the radio,
  // so it is interactive); naming the row here as well keeps the overlay's
  // pressed arm, which reads the row's scope marker, verifiably reachable by
  // the touch press controller (pressableCoverage.test.ts).
  const pressable = usePressFeedback();
  const context = use(RadioListContext);
  const disabledReasonID = use(RadioListReasonContext);
  if (!context) {
    throw new Error('RadioListItem must be used within a RadioList');
  }

  const id = useId();
  const labelID = useId();
  const descriptionID = useId();
  // A disabled radio, of a disabled group or on its own, stays focusable
  // through aria-disabled, so it keeps its place in the tab order.
  const isDisabled = context.isDisabled || isItemDisabled;
  const isChecked = context.value === value;
  const isSelectedDisabled = isItemDisabled && isChecked;
  const formContext = use(RadioListFormContext);
  const holdSelectedDisabled = formContext?.holdSelectedDisabled;
  // A checked, disabled option takes the whole group out of the form while it
  // shows, so its value is not submitted.
  const holdRef = useCallback(
    (node: HTMLInputElement | null) =>
      node != null && isSelectedDisabled ? holdSelectedDisabled?.() : undefined,
    [isSelectedDisabled, holdSelectedDisabled],
  );
  // A native radio stays checked when it is activated again. In a clearable
  // group, a click, a tap, or Space on the checked radio clears the group.
  const clear = use(RadioListClearContext);
  const clearsWhenChecked = clear != null && isChecked && !isDisabled;
  // One predicate for both the rendered element and the aria-describedby that
  // points at it. A ReactNode description can be `false` or `''`, which render
  // nothing — a `!= null` check would leave the link dangling.
  const hasDescription = isRenderable(description);
  const size = context.size;
  // The radio visual is an indicator: a theme can restyle it through the
  // `radio-indicator` / `radio-indicator-dot` targets or replace the component
  // outright.
  const RadioControl = useIndicator('radio');
  // See CheckboxInput: the ring goes on the indicator's own element, because
  // the native input is visually hidden and only the indicator knows its shape.
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const {focusProps} = useIndicatorFocusRing(indicatorRef);

  // The radio is the row's single keyboard control and action. The row is an
  // enlarged click/tap target that delegates surface clicks — the description
  // and the empty hover area, not just the control and its label — to the
  // input via Item's `interactiveRef` (useClickableContainer). This matches
  // CheckboxListItem so the whole row is clickable, and keeps one tab stop per
  // option (WCAG 4.1.2). The radio carries its accessible name via `aria-label`
  // since the visible label is now a plain (non-`<label>`) text node — a real
  // `<label htmlFor>` would double-fire under delegation.
  const radioRef = useRef<HTMLInputElement>(null);
  const mergedRadioRef = useMergedRefs(radioRef, holdRef);

  // Under a coarse pointer an option's row grows toward 44 px through an
  // invisible band, and the row keeps its size. A tap on the band lands on
  // the row, which hands it to the radio. The band's insets stay live while
  // the row takes taps, and clear when it stops.
  const watchRowHitArea = useTouchHitArea(!isDisabled);
  const mergedRowRef = useMergedRefs(ref, watchRowHitArea);

  const radioCircle = (
    <div
      // iOS answers a long hold on the circle with a text selection and no
      // click. The press controller holds the row's selection for a press on
      // the marked circle, and picks the option if no click comes.
      {...(isDisabled ? undefined : pressBoxProps)}
      {...stylex.props(
        styles.radioWrapper,
        !isDisabled && styles.indicatorPressOverlay,
        !isDisabled && indicatorPressPaintStyles.image,
      )}
      {...focusProps}>
      <input
        ref={mergedRadioRef}
        id={id}
        type="radio"
        name={context.name}
        value={value}
        checked={isChecked}
        aria-disabled={isDisabled ? 'true' : undefined}
        // A focusable-disabled radio is not natively disabled. Detaching
        // every radio together keeps a disabled value out of submission and
        // keeps one native group (they share a name and a form owner).
        // The checked, disabled radio leaves the form during render, so the
        // server HTML never submits it; its siblings follow after hydration.
        form={
          isSelectedDisabled ||
          (formContext?.detachesFromForm ?? context.isDisabled)
            ? ''
            : undefined
        }
        // A disabled radio does not make the group required, so a required
        // group whose options are all disabled does not block its form.
        required={context.isRequired && !isDisabled}
        // Chromium reports an unanswered native-required radio invalid before
        // any interaction; the invalid state follows the group's status
        // instead.
        aria-invalid={
          context.isRequired ? context.status?.type === 'error' : undefined
        }
        onChange={() => {
          if (isDisabled) {
            return;
          }
          context.onChange(value);
        }}
        // A consumer onClick rides on the radio input itself, so it fires for
        // both direct control clicks and row-surface clicks the row delegates
        // to the input — the same routing CheckboxListItem uses. A disabled
        // radio that stays focusable (`aria-disabled`, not native `disabled`)
        // is not silenced by the browser, so drop the handler here, as
        // CheckboxInput does.
        onClick={
          isDisabled
            ? undefined
            : clearsWhenChecked
              ? (event: MouseEvent<HTMLInputElement>) => {
                  onClick?.(event);
                  // A click on a checked radio fires no change, so the clear
                  // reads the click, after the caller's onClick.
                  clear?.();
                }
              : onClick
        }
        // Space on the checked radio clears; Enter never clears.
        onKeyDown={
          clear != null && !isDisabled
            ? (event: KeyboardEvent<HTMLInputElement>) => {
                if (event.key !== ' ' || isImeKeyEvent(event.nativeEvent)) {
                  return;
                }
                handleClearableRadioSpace(event, clearsWhenChecked);
              }
            : undefined
        }
        // The radio names itself from the visible label element, which works
        // for a rich label as well as a plain string. `aria-label` replaces
        // that name rather than adding to it, so the two are mutually
        // exclusive — aria-labelledby would otherwise win over it.
        aria-label={ariaLabel}
        aria-labelledby={ariaLabel == null ? labelID : undefined}
        // The item's own description, then the group's disabled reason
        // (RadioList's disabledMessage), which describes each radio (FR5).
        aria-describedby={joinAriaIDs(
          hasDescription ? descriptionID : undefined,
          disabledReasonID,
        )}
        {...stylex.props(
          styles.input,
          rtlStyles.centerInline('-50%'),
          styles.inputCoarse,
          wrapperSizeStyles[size],
          isDisabled && styles.inputDisabled,
        )}
      />
      <span ref={indicatorRef} {...stylex.props(styles.indicatorSlot)}>
        <RadioControl
          state={isChecked ? 'checked' : 'unchecked'}
          size={size}
          isDisabled={isDisabled}
        />
      </span>
    </div>
  );

  const mediaContent = isRenderable(startContent) ? (
    <>
      {radioCircle}
      {startContent}
    </>
  ) : (
    radioCircle
  );

  return (
    <Item
      ref={mergedRowRef}
      {...(isDisabled ? undefined : pressable)}
      startContent={mediaContent}
      // Delegate row-surface clicks (label text, description, and the empty
      // hover area) to the radio input. The input stays the option's sole
      // focusable control, so the row adds no second tab stop.
      interactiveRef={radioRef}
      isDisabled={isDisabled}
      label={<span id={labelID}>{label}</span>}
      description={
        hasDescription ? (
          <span id={descriptionID}>{description}</span>
        ) : undefined
      }
      endContent={endContent}
      align={align}
      xstyle={
        [
          // Hover reaches the radio visual through this ancestor marker rather
          // than props, so hovering the row tints the control. The marker rides
          // the painting row element (Item), the same element that carries the
          // theme target, so a theme's hover styling stays in step with the tint.
          !isDisabled && indicatorScope,
          // The row keeps no press paint of its own: the circle paints, and
          // reads the strength whose release the row keeps.
          rowPressLayerStyles.cellWithoutLayer,
          // Restore the bare default look: zero Item's padding/radius and its
          // interactive hover/press background. Applied after Item's own base
          // styles so it wins within the base layer; a `radio-list-item` theme
          // still overrides it from the higher `astryx-theme` layer.
          rowStyles.root,
          !isDisabled && rowPressPaintStyles.radioRow,
          !isDisabled && touchHitAreaStyles.layer,
          xstyle,
        ] as StyleXStyles
      }
      {...mergeProps(
        // One target for every row, carrying its size and runtime state so a
        // theme can express "selected option at large" or restyle disabled
        // rows without reaching for structural selectors. It lands on the
        // element Item paints — the row surface — so a theme styling
        // `radio-list-item`'s background/padding/borderRadius (and its
        // `:hover`) actually takes effect from the `astryx-theme` layer, even
        // though the component zeroes those by default. Converges with how
        // ListItem lands `list-item` on the same element as `astryx-item`.
        themeProps('radio-list-item', {
          size,
          selected: isChecked ? 'selected' : null,
          disabled: isDisabled ? 'disabled' : null,
        }),
        {className, style},
      )}
      {...rest}
    />
  );
}

RadioListItem.displayName = 'RadioListItem';
