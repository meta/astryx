// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file DateRangeInput.tsx
 * @input Uses React, Field, Calendar (range mode, loaded on the trigger's
 *   intent), the range bottom sheet (loaded the same way under a coarse
 *   pointer), the resolved calendar, VisuallyHidden, usePopover
 * @output Exports DateRangeInput component, DateRangeInputProps
 * @position Core implementation; consumed by index.ts, tested by DateRangeInput.test.tsx
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/DateRangeInput/DateRangeInput.doc.mjs (props table, features, implementation notes)
 * - /packages/core/src/DateRangeInput/DateRangeInput.test.tsx (tests for new/changed behavior)
 * - /packages/core/src/DateRangeInput/index.ts (exports if types change)
 * - /apps/storybook/stories/DateRangeInput.stories.tsx (storybook stories)
 * - /packages/cli/assets/templates/blocks/components/DateRangeInput/ (showcase blocks)
 */

import {
  useId,
  useCallback,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {inputRowSizeStyles} from '../Field/inputStyles.stylex';
import {
  fieldBoxProps,
  fieldEditorProps,
} from '../privateAttributes/focusOwner.stylex';
import {inputDisabledFocusStyles} from '../Field/inputDisabledFocus';
import {
  isExistingISODate,
  plainDateFromISO,
  type PlainDate,
  DATE_FORMAT_SHORT,
  DATE_FORMAT_SHORT_WITH_YEAR,
} from '../utils/plainDate';
import {
  type CalendarSystem,
  calendarMonthOf,
  calendarYearMonthOf,
  formatCalendarDate,
} from '../utils/calendarSystem';
import {useCalendarSystem} from '../i18n/useCalendarSystem';
import {
  colorVars,
  radiusVars,
  typographyVars,
  typeScaleVars,
  borderVars,
} from '../theme/tokens.stylex';
import {
  Field,
  InputClearButton,
  type InputStatus,
  inputWrapperStyles,
  inputStatusBorderStyles,
  inputStatusHoverShadowStyles,
  inputStatusFocusWithinStyles,
} from '../Field';
import {Icon} from '../Icon';
import {Spinner} from '../Spinner';
import {VisuallyHidden} from '../VisuallyHidden';
import type {
  ISODateString,
  DateRange,
  DayOfWeek,
  DayOfWeekName,
} from '../Calendar';
import {useCalendarConstraints} from '../Calendar/hooks';
import {usePopover} from '../Popover';
import {useOutsidePress} from '../Layer/outsidePress';
import {isShadowRoot} from '../utils/nodeType';
import {useCommittedRef} from '../hooks/useCommittedRef';
import {
  DateRangeCalendar,
  isDateRangeCalendarLoaded,
  loadDateRangeCalendar,
} from './DateRangeCalendar';
import {
  DateRangeSheet,
  isDateRangeSheetLoaded,
  loadDateRangeSheet,
} from './DateRangeSheet';
import {DateRangePresetList} from './DateRangePresetList';
import {useMediaQuery} from '../hooks/useMediaQuery';
import {resolvePickerPresentation} from '../utils/inputPresentation';
import {useTooltip} from '../Tooltip';
import {mergeProps} from '../utils';
import {chainEventHandlers} from '../utils/chainEventHandlers';
import {joinAriaIDs} from '../utils/inputAria';
import {
  useFieldInputStyling,
  type FieldInputBaseProps,
} from '../Field/fieldParts';
import type {SizeValue} from '../utils/types';
import {useSize} from '../SizeContext/SizeContext';
import {useInputStatusIcon} from '../hooks/useInputStatusIcon';
import {useBusyAnnouncement} from '../hooks/useBusyAnnouncement';
import {useMergedRefs} from '../hooks/useMergedRefs';
import {useToday} from '../hooks/useToday';
import {useResolvedRequired} from '../hooks/useResolvedRequired';
import {themeProps} from '../utils/themeProps';
import {withFieldBox} from '../Field/fieldBox';
import {focusOutlineStyles} from '../utils/focusOutline.stylex';
import {useLocale} from '../i18n';
import type {Locale} from '../i18n/types';
import type {TranslatorFn} from '../i18n/useTranslator';
import type {FieldStatusPlacement} from '../Field/fieldStatusPlacement';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/DateRangeInput/DateRangeInput.generated';
import {layerViewportInset} from '../Layer/layerViewportInset.stylex';
import {devPropError} from '../utils/devWarning';

// Bundlers replace this value at build time. The declaration lets a product
// without Node's types type-check this file.
declare const process: {readonly env: {readonly NODE_ENV?: string}};

registerEnglishFallback(english);

export type {DateRange} from '../Calendar';

export interface DateRangePreset {
  label: string;
  getRange: () => DateRange;
}

export type DateRangeInputSize = 'sm' | 'md' | 'lg';

/**
 * The surface the trigger opens: `popover` on every pointer, `bottom-sheet`
 * on every pointer, or `adaptive-bottom-sheet`, the popover under a fine
 * primary pointer and the sheet under a coarse one.
 */
export type DateRangeInputPresentation =
  'popover' | 'bottom-sheet' | 'adaptive-bottom-sheet';

// The primary pointer decides the surface, never the width, so a tablet gets
// the sheet and a touchscreen laptop the popover.
const TOUCH_POINTER_QUERY = '(pointer: coarse)';

export type {
  InputStatus as DateRangeInputStatus,
  InputStatusType as DateRangeInputStatusType,
} from '../Field';
import {fieldFrameProps} from '../privateAttributes/fieldFrame.stylex';

const styles = stylex.create({
  trigger: {
    display: 'block',
    flex: 1,
    minWidth: 0,
    borderWidth: 0,
    borderStyle: 'none',
    padding: 0,
    fontFamily: typographyVars['--font-family-body'],
    // The 16px floor is iOS-only: iOS Safari zooms the page when a focused
    // control sits under 16px, and only iOS WebKit implements
    // -webkit-touch-callout to key the coarse-pointer floor to it.
    fontSize: {
      default: typeScaleVars['--text-body-size'],
      '@media (pointer: coarse)': {
        '@supports (-webkit-touch-callout: none)': `max(1rem, ${typeScaleVars['--text-body-size']})`,
      },
    },
    lineHeight: typeScaleVars['--text-body-leading'],
    color: colorVars['--color-text-primary'],
    backgroundColor: 'transparent',
    outline: 'none',
    cursor: {
      default: 'pointer',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
    textAlign: 'start',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  triggerPlaceholder: {
    color: colorVars['--color-text-secondary'],
  },
  triggerDisabled: {
    cursor: 'default',
  },
  iconButton: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 0,
    margin: 0,
    borderWidth: 0,
    borderStyle: 'none',
    backgroundColor: 'transparent',
    cursor: {
      default: 'pointer',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
    borderRadius: radiusVars['--radius-element'],
  },
  iconButtonDisabled: {
    cursor: 'default',
  },
  // The popover content scrolls inside the layer's block cap, so a stacked
  // calendar stays reachable on a short screen.
  popoverScroll: {
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    maxBlockSize: stylex.firstThatWorks(
      `calc(${layerViewportInset.maxBlockSize})`,
      `calc(${layerViewportInset.maxBlockSizeFallback})`,
    ),
  },
  // When the presets and a one-month calendar do not fit side by side, the
  // row wraps and the presets stack above the calendar, in DOM order. The
  // preset group draws a divider on its inline end and its block end. A
  // negative margin moves each divider 1 border width past the group's margin
  // box, and this row clips at its edges. Thus only the divider between the
  // two parts shows: the inline-end one side by side, the block-end one when
  // stacked. The row clips, not the scroller, so the overhang is never
  // scrollable overflow.
  popoverLayout: {
    display: 'flex',
    flexWrap: 'wrap',
    overflow: 'clip',
  },
  calendarPane: {
    // Gives back the border width the preset group's margin takes, so the
    // calendar keeps its side-by-side position.
    marginInlineStart: borderVars['--border-width'],
    // The row wraps on the calendar's one-month width, and the calendar then
    // takes the free space, so its months sit in a row where they fit. The
    // large factor keeps the preset group at its own width beside it.
    flexBasis: 'min-content',
    flexGrow: 1_000_000,
  },
});

const sizeStyles = stylex.create({
  sm: {
    minWidth: 180,
  },
  md: {
    minWidth: 180,
  },
  lg: {
    minWidth: 180,
  },
});

function formatRangeDisplay(
  range: DateRange | null,
  locale: Locale,
  calendar: CalendarSystem,
  today: PlainDate | null,
  t: TranslatorFn,
): string {
  if (!range) {
    return '';
  }
  const start = plainDateFromISO(range.start);
  const end = plainDateFromISO(range.end);
  const yearOf = (pd: PlainDate) =>
    calendarYearMonthOf(calendar, calendarMonthOf(calendar, pd)).year;
  // While today is unknown (server render, hydration) the year shows.
  const sameYear =
    today != null &&
    yearOf(start) === yearOf(end) &&
    yearOf(start) === yearOf(today);

  const fmt = sameYear ? DATE_FORMAT_SHORT : DATE_FORMAT_SHORT_WITH_YEAR;
  return t('@astryx.dateRangeInput.rangeValue', {
    start: formatCalendarDate(calendar, start, fmt, locale),
    end: formatCalendarDate(calendar, end, fmt, locale),
  });
}

export interface DateRangeInputProps extends Omit<
  FieldInputBaseProps<HTMLButtonElement>,
  'onChange' | 'defaultValue'
> {
  /** Ref forwarded to the trigger button */
  ref?: React.Ref<HTMLButtonElement>;

  /**
   * Label text for the input (required for accessibility).
   */
  label: string;

  /**
   * Whether to visually hide the label (still accessible to screen readers).
   * @default false
   */
  isLabelHidden?: boolean;

  /**
   * Description text displayed between the label and input.
   */
  description?: string;

  /**
   * Whether the field is optional. Mutually exclusive with isRequired.
   * @default false
   */
  isOptional?: boolean;

  /**
   * Whether the field is required. Mutually exclusive with isOptional.
   * @default false
   */
  isRequired?: boolean;

  /**
   * Whether the input is disabled.
   * @default false
   */
  isDisabled?: boolean;

  /**
   * Explains why the input is disabled. When set together with
   * `isDisabled`, the input shows a tooltip with this text on hover and
   * keyboard focus, and the trigger is described by it, so the reason is
   * discoverable by keyboard and assistive technology. Activation stays
   * blocked.
   *
   * Use this instead of wrapping a disabled input in `Tooltip`, so the
   * reason is tied to the field.
   *
   * @example
   * ```
   * <DateRangeInput
   *   label="Reporting period"
   *   value={range}
   *   onChange={setRange}
   *   isDisabled
   *   disabledMessage="You need the Editor role to change this"
   * />
   * ```
   */
  disabledMessage?: string;

  /**
   * The selected date range, or null if no range is selected.
   */
  value: DateRange | null;

  /**
   * Callback fired when the date range changes.
   * Called with null when the range is cleared.
   */
  onChange: (value: DateRange | null) => void;

  /**
   * Async action on change. Fires after onChange.
   */
  changeAction?: (value: DateRange | null) => void | Promise<void>;

  /**
   * Whether the input is in a loading state.
   * @default false
   */
  isLoading?: boolean;

  /**
   * Minimum selectable date in ISO format.
   */
  min?: ISODateString;

  /**
   * Maximum selectable date in ISO format.
   */
  max?: ISODateString;

  /**
   * Custom date constraint functions.
   * A date is disabled if ANY function returns false.
   */
  dateConstraints?: ReadonlyArray<(date: Date) => boolean>;

  /**
   * Maximum number of days the selected range may span, counting both
   * endpoints — `maxRangeSpan={7}` allows a 7-day window (start + 6 days).
   * Once a start date is picked, days beyond this distance from it are
   * disabled, so the user can't stretch the range past the cap. Use for
   * rolling windows like "at most a week from the chosen day"; for fixed
   * calendar bounds use `min`/`max`.
   *
   * This constrains selection only — it never rewrites a `value` that is
   * already wider than the cap. Surface such a value with `status` if you
   * need to flag it. A `preset` whose range violates the cap is disabled
   * (shown but not committable) rather than allowed to override it.
   */
  maxRangeSpan?: number;

  /**
   * Minimum number of days the selected range must span, counting both
   * endpoints — `minRangeSpan={2}` forbids a single-day range. Once a start
   * date is picked, days closer than this to it are disabled — except the
   * start itself, which stays selectable. Clicking the start again commits a
   * one-day range when the minimum allows it; otherwise it cancels the
   * in-progress selection so the start can be moved. Defaults to 1 (a
   * same-day start and end is allowed).
   */
  minRangeSpan?: number;

  /**
   * Preset date ranges shown as quick-select options beside the calendar.
   * A preset is disabled when either endpoint violates `min`, `max`, or
   * `dateConstraints`, or when its span violates `minRangeSpan` or
   * `maxRangeSpan`.
   */
  presets?: ReadonlyArray<DateRangePreset>;

  /**
   * Whether to show a clear button when a range is selected.
   * @default true
   */
  hasClear?: boolean;

  /**
   * Placeholder text shown when no range is selected.
   * @default "Select date range"
   */
  placeholder?: string;

  /**
   * The size of the trigger.
   * @default 'md'
   */
  size?: DateRangeInputSize;

  /**
   * Status indicator for the input.
   */
  status?: InputStatus;
  /**
   * How the status message is placed relative to the input.
   * - 'attached': message overlaps directly below the input (bordered treatment)
   * - 'detached': message floats below as a separate element with spacing
   * - 'tooltip': no message box; the status icon becomes a focusable info-tip button that reveals the message on hover, keyboard focus, or tap
   * @default 'attached'
   */
  statusVariant?: FieldStatusPlacement;

  /**
   * Width of the field. Numbers are treated as pixels, strings are used as-is
   * (e.g. `'100%'`). Sizes the whole field (label, control, and status) so they
   * stay aligned, unlike setting width via `containerXstyle` or `controlXstyle`.
   */
  width?: SizeValue;
  /**
   * Tooltip text to display in an info icon at the end of the label.
   */
  labelTooltip?: string;

  /**
   * Number of months to display in the calendar.
   * @default 2
   */
  numberOfMonths?: 1 | 2;

  /**
   * The calendar the trigger text and the popover calendar show, such as
   * `'persian'`, `'hebrew'`, or `'buddhist'`. `value`, `onChange`, `min`,
   * `max`, and presets stay Gregorian ISO dates in every calendar. Calendars
   * other than `gregory`, `iso8601`, `buddhist`, `roc`, and `japanese` need
   * `Temporal`, native or a polyfill the application loads; without it the
   * field shows Gregorian dates.
   *
   * @default the InternationalizationProvider's calendar, else `'gregory'`
   * @example
   * ```
   * <DateRangeInput label="Stay" calendar="persian" value={range} onChange={setRange} />
   * ```
   */
  calendar?: CalendarSystem;

  /**
   * First day of week in the calendar. Accepts a number
   * (0 = Sunday … 6 = Saturday) or a three-letter day name ('sun'–'sat',
   * case-insensitive).
   * @default 0
   */
  weekStartsOn?: DayOfWeek | DayOfWeekName;

  /**
   * The surface that collects the range. `'adaptive-bottom-sheet'` opens a
   * bottom sheet of scrolling months under a coarse primary pointer (a phone
   * or a tablet) and the popover otherwise. `'popover'` keeps the popover on
   * every device; `'bottom-sheet'` shows the sheet on every device.
   * @default 'adaptive-bottom-sheet'
   */
  presentation?: DateRangeInputPresentation;
}

/**
 * A date range picker with a button trigger that opens a popover
 * containing a dual-month calendar and optional preset ranges.
 *
 * Base props (`ref`, `id`, `data-*`, `aria-*`, DOM event handlers) go to the range trigger.
 * A DOM handler runs after the component's own handler for the same event
 * and still receives events the component handled, even ones it called
 * `preventDefault` on, so it cannot cancel built-in behavior.
 *
 * @example
 * ```
 * <DateRangeInput
 *   label="Date range"
 *   value={range}
 *   onChange={setRange}
 *   presets={[
 *     { label: "Last 7 days", getRange: () => ({start: "...", end: "..."}) },
 *   ]}
 * />
 * ```
 */
export function DateRangeInput({
  label,
  isLabelHidden = false,
  description,
  isOptional = false,
  isRequired = false,
  isDisabled = false,
  disabledMessage,
  value: valueProp,
  onChange,
  changeAction,
  isLoading = false,
  min: minProp,
  max: maxProp,
  dateConstraints,
  maxRangeSpan,
  minRangeSpan,
  presets,
  hasClear = true,
  placeholder: placeholderFromProps,
  size: sizeProp,
  status,
  statusVariant = 'attached',
  labelTooltip,
  numberOfMonths = 2,
  weekStartsOn,
  calendar: calendarProp,
  presentation = 'adaptive-bottom-sheet',
  width,
  containerXstyle,
  containerClassName,
  containerStyle,
  controlXstyle,
  controlClassName,
  controlStyle,
  ref,
  ...restProps
}: DateRangeInputProps) {
  if (
    process.env.NODE_ENV !== 'production' &&
    valueProp != null &&
    (typeof valueProp.start !== 'string' || typeof valueProp.end !== 'string')
  ) {
    throw devPropError(
      'DateRangeInput',
      'value',
      "must be null or {start, end} with ISO date strings, for example value={{start: '2026-01-01', end: '2026-01-31'}}. Pass strings, not Date objects.",
    );
  }
  // Caller data never stops the render. A date string that names no real day
  // reads as no range or no bound. A value that is not a string keeps the
  // development error above.
  const value =
    valueProp != null &&
    typeof valueProp.start === 'string' &&
    typeof valueProp.end === 'string' &&
    (!isExistingISODate(valueProp.start) || !isExistingISODate(valueProp.end))
      ? null
      : valueProp;
  const min =
    typeof minProp === 'string' && !isExistingISODate(minProp)
      ? undefined
      : minProp;
  const max =
    typeof maxProp === 'string' && !isExistingISODate(maxProp)
      ? undefined
      : maxProp;
  const {rest, container} = useFieldInputStyling('DateRangeInput', restProps, {
    containerXstyle,
    containerClassName,
    containerStyle,
  });
  const {
    id: idProp,
    'aria-describedby': ariaDescribedByProp,
    'aria-label': ariaLabelProp,
    'aria-labelledby': ariaLabelledByProp,
    onClick: onClickProp,
    ...controlProps
  } = rest;
  const t = useComponentTranslator();
  const locale = useLocale();
  const calendar = useCalendarSystem(calendarProp, 'DateRangeInput');
  const isEffectivelyRequired = useResolvedRequired({isRequired, isOptional});
  const placeholder =
    placeholderFromProps ?? t('@astryx.dateRangeInput.placeholder');
  const size = useSize(sizeProp, 'md');
  const generatedID = useId();
  const id = idProp ?? generatedID;
  const triggerNameID = useId();
  const descriptionID = useId();
  const statusMessageID = useId();
  const requiredID = useId();

  const [, startTransition] = useTransition();
  const [optimisticValue, setOptimisticValue] = useOptimistic(value);
  const isBusy = isLoading || optimisticValue !== value;
  const isEffectivelyDisabled = isDisabled || isBusy;

  // A disabled or busy field never renders native `disabled`: its buttons
  // stay focusable via aria-disabled, and activation is
  // blocked by the isEffectivelyDisabled guard in handleToggle. The
  // disabled-reason tooltip's listeners attach to the trigger container. Only
  // the persistent isDisabled state (not the transient busy state) surfaces a
  // reason.
  const showsDisabledMessage = isDisabled && !!disabledMessage;
  const disabledMessageTooltip = useTooltip({
    placement: 'above',
    // The container div is not naturally focusable; focusin bubbles up from
    // the trigger button, so always attach focus listeners.
    focusTrigger: 'always',
    isEnabled: showsDisabledMessage,
  });

  const {statusIcon, describedBy: statusTooltipDescribedBy} =
    useInputStatusIcon({
      status,
      statusVariant,
    });

  const ariaDescribedBy =
    [
      description ? descriptionID : null,
      statusVariant !== 'tooltip' && status?.message ? statusMessageID : null,
      // The tooltip variant renders no message box; describe the input by the
      // tooltip's content instead so the status is still announced.
      statusTooltipDescribedBy,
      // A button cannot carry aria-required. Mirror the input-family pattern
      // by describing it with localized, visually hidden required text.
      isEffectivelyRequired ? requiredID : null,
      showsDisabledMessage ? disabledMessageTooltip.describedBy : null,
      ariaDescribedByProp,
    ]
      .filter(Boolean)
      .join(' ') || undefined;

  const today = useToday();
  const displayValue = useMemo(
    () => formatRangeDisplay(optimisticValue, locale, calendar, today, t),
    [optimisticValue, locale, calendar, today, t],
  );

  const popover = usePopover({
    dialogLabel: t('@astryx.dateRangeInput.dialogLabel'),
    closeButtonLabel: t('@astryx.dateInput.closeCalendar'),
  });
  const isTouch = useMediaQuery(TOUCH_POINTER_QUERY);
  const isSheetSurface =
    resolvePickerPresentation(presentation, isTouch) === 'sheet';
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  // A pointer change that takes the sheet away closes it.
  if (!isSheetSurface && isSheetOpen) {
    setIsSheetOpen(false);
  }
  const isOpen = popover.isOpen || isSheetOpen;
  const {isDateDisabled} = useCalendarConstraints({
    min,
    max,
    dateConstraints,
  });

  const fireChange = useCallback(
    (newValue: DateRange | null) => {
      if (isEffectivelyDisabled) {
        return;
      }
      onChange(newValue);
      if (changeAction) {
        startTransition(async () => {
          setOptimisticValue(newValue);
          await changeAction(newValue);
        });
      }
    },
    [
      isEffectivelyDisabled,
      onChange,
      changeAction,
      startTransition,
      setOptimisticValue,
    ],
  );

  // An open asked for before Calendar loads opens once it loads, and a
  // failed load drops it. The popover never shows without Calendar.
  // While the open is held, the trigger still reads as closed, so another
  // press is another open intent and keeps the hold. A press outside the
  // field, focus moving to another element, or Escape drops the hold, as
  // Selector's held sheet open does. No popover then appears later, over what
  // the person turned to.
  const isOpenHeldRef = useRef(false);
  const heldPressWatch = useOutsidePress();
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const showPopoverRef = useCommittedRef(popover.show);
  const isDisabledRef = useCommittedRef(isEffectivelyDisabled);
  const showSheet = useCallback(() => setIsSheetOpen(true), []);
  const dropHeldOpen = useCallback(() => {
    isOpenHeldRef.current = false;
    heldPressWatch.stop();
  }, [heldPressWatch]);
  // The sheet waits for its module as the popover waits for Calendar.
  const holdOpenUntilLoaded = useCallback(
    (load: () => Promise<boolean>, show: () => void) => {
      if (isOpenHeldRef.current) {
        return;
      }
      isOpenHeldRef.current = true;
      const field = fieldRef.current;
      if (field != null) {
        const root = field.getRootNode();
        heldPressWatch.start(
          field,
          path => path.includes(field),
          dropHeldOpen,
          {
            root: isShadowRoot(root) ? root : null,
            // The drop closes no layer, so a backdrop press still closes its host.
            isDismissal: false,
          },
        );
      }
      void load().then(isLoaded => {
        if (!isOpenHeldRef.current) {
          return;
        }
        dropHeldOpen();
        // An unmounted or now disabled field opens nothing.
        if (
          isLoaded &&
          !isDisabledRef.current &&
          fieldRef.current?.isConnected === true
        ) {
          show();
        }
      });
    },
    [dropHeldOpen, heldPressWatch, isDisabledRef],
  );
  const handleToggle = useCallback(() => {
    if (isEffectivelyDisabled) {
      return;
    }
    if (isSheetSurface) {
      if (isSheetOpen) {
        setIsSheetOpen(false);
      } else if (isDateRangeSheetLoaded()) {
        setIsSheetOpen(true);
      } else {
        holdOpenUntilLoaded(loadDateRangeSheet, showSheet);
      }
    } else if (popover.isOpen) {
      popover.hide();
    } else if (isDateRangeCalendarLoaded()) {
      popover.show();
    } else {
      holdOpenUntilLoaded(loadDateRangeCalendar, () =>
        showPopoverRef.current(),
      );
    }
  }, [
    holdOpenUntilLoaded,
    isEffectivelyDisabled,
    isSheetOpen,
    isSheetSurface,
    popover,
    showPopoverRef,
    showSheet,
  ]);
  const handleFieldBlur = useCallback(
    (event: React.FocusEvent<HTMLDivElement>) => {
      const next = event.relatedTarget;
      if (
        isOpenHeldRef.current &&
        next instanceof Node &&
        !event.currentTarget.contains(next)
      ) {
        dropHeldOpen();
      }
    },
    [dropHeldOpen],
  );
  const handleFieldKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Escape' && isOpenHeldRef.current) {
        dropHeldOpen();
      }
    },
    [dropHeldOpen],
  );
  // The trigger's intent (a mouse or pen entry, a focus or a press) starts
  // loading the surface it opens, so an open that follows finds it loaded.
  const preloadCalendar = useCallback(() => {
    void (isSheetSurface ? loadDateRangeSheet() : loadDateRangeCalendar());
  }, [isSheetSurface]);
  const preloadCalendarOnPointerEnter = useCallback(
    (event: React.PointerEvent) => {
      if (event.pointerType !== 'touch') {
        preloadCalendar();
      }
    },
    [preloadCalendar],
  );

  const handleRangeSelect = useCallback(
    (range: DateRange) => {
      if (isDisabled) {
        return;
      }
      fireChange(range);
      popover.hide();
    },
    [isDisabled, fireChange, popover],
  );

  const triggerRef = useRef<HTMLButtonElement>(null);
  // The busy Spinner is decorative; this control announces its busy start.
  useBusyAnnouncement(isBusy, t('@astryx.spinner.loading'), triggerRef);
  const triggerButtonRef = useMergedRefs<HTMLButtonElement>(triggerRef, ref);

  const handleClear = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      fireChange(null);
      // A keyboard activation (detail 0) leaves focus on the clear button,
      // which unmounts once the range is null and would drop focus to <body>;
      // hand it to the trigger. A pointer press never focuses the button, so
      // there is no focus to repair.
      if (e.detail === 0) {
        triggerRef.current?.focus();
      }
    },
    [fireChange],
  );

  const triggerAriaLabel = t('@astryx.dateRangeInput.triggerLabel', {
    label,
    value: optimisticValue ? displayValue : placeholder,
  });

  return (
    <Field
      {...container}
      label={label}
      isLabelHidden={isLabelHidden}
      description={description}
      inputID={id}
      descriptionID={description ? descriptionID : undefined}
      isOptional={isOptional}
      isRequired={isRequired}
      isDisabled={isEffectivelyDisabled}
      status={
        status
          ? {
              type: status.type,
              message: status.message,
              messageID: status.message ? statusMessageID : undefined,
            }
          : undefined
      }
      statusVariant={statusVariant}
      labelTooltip={labelTooltip}
      width={width}>
      <div
        {...fieldBoxProps}
        {...fieldFrameProps}
        ref={el => {
          fieldRef.current = el;
          popover.triggerRef(el);
          // Anchor + hover/focus listeners for the disabled-message tooltip.
          // Handlers are gated internally by isEnabled, and anchor names
          // compose, so attaching unconditionally is safe.
          disabledMessageTooltip.ref(el);
        }}
        onPointerEnter={preloadCalendarOnPointerEnter}
        onPointerDown={preloadCalendar}
        onFocus={preloadCalendar}
        onBlur={handleFieldBlur}
        onKeyDown={handleFieldKeyDown}
        {...mergeProps(
          withFieldBox(
            themeProps('date-range-input', {
              size,
              status: status?.type ?? null,
              disabled: isDisabled ? 'disabled' : null,
            }),
          ),
          stylex.props(
            inputWrapperStyles.base,
            inputWrapperStyles.textField,
            sizeStyles[size],
            inputRowSizeStyles[size],
            isEffectivelyDisabled && inputWrapperStyles.disabled,
            isEffectivelyDisabled && inputDisabledFocusStyles.withinRing,
            status && inputStatusBorderStyles[status.type],
            status &&
              !isEffectivelyDisabled &&
              inputStatusHoverShadowStyles[status.type],
            status && inputStatusFocusWithinStyles[status.type],
            controlXstyle,
          ),
          controlClassName,
          controlStyle,
        )}>
        <button
          type="button"
          onClick={handleToggle}
          aria-disabled={isEffectivelyDisabled || undefined}
          aria-label={
            isOpen
              ? t('@astryx.dateInput.toggleCalendarClose')
              : t('@astryx.dateInput.openCalendar')
          }
          tabIndex={-1}
          {...stylex.props(
            focusOutlineStyles.focusVisible,
            styles.iconButton,
            isEffectivelyDisabled && styles.iconButtonDisabled,
          )}>
          <Icon
            icon="calendar"
            size="sm"
            color="secondary"
            {...themeProps('date-range-input-toggle-icon', {
              state: isOpen ? 'expanded' : 'collapsed',
            })}
          />
        </button>
        <button
          {...fieldEditorProps}
          {...controlProps}
          ref={triggerButtonRef}
          id={id}
          type="button"
          // The browser still dispatches a click on an aria-disabled button,
          // so a caller's onClick is skipped too.
          onClick={
            isEffectivelyDisabled
              ? undefined
              : chainEventHandlers(handleToggle, onClickProp)
          }
          aria-disabled={isEffectivelyDisabled ? 'true' : undefined}
          // A caller aria-label replaces the trigger's name; a caller
          // aria-labelledby is read after it (label and selected range).
          aria-label={ariaLabelProp ?? triggerAriaLabel}
          aria-labelledby={
            ariaLabelledByProp != null
              ? joinAriaIDs(triggerNameID, ariaLabelledByProp)
              : undefined
          }
          aria-describedby={ariaDescribedBy}
          aria-invalid={status?.type === 'error' ? 'true' : undefined}
          aria-busy={isBusy || undefined}
          aria-expanded={isOpen}
          aria-haspopup="dialog"
          aria-controls={popover.isOpen ? popover.id : undefined}
          {...stylex.props(
            styles.trigger,
            !displayValue && styles.triggerPlaceholder,
            isEffectivelyDisabled && styles.triggerDisabled,
          )}>
          {displayValue || placeholder}
        </button>
        {hasClear && value !== null && !isEffectivelyDisabled && (
          <InputClearButton
            label={t('@astryx.dateInput.clear', {label})}
            onClick={handleClear}
          />
        )}
        {ariaLabelledByProp != null && (
          <VisuallyHidden id={triggerNameID}>
            {ariaLabelProp ?? triggerAriaLabel}
          </VisuallyHidden>
        )}
        {isBusy && <Spinner size="sm" aria-hidden="true" />}
        {statusIcon}
      </div>
      {isEffectivelyRequired && (
        <VisuallyHidden id={requiredID}>
          {t('@astryx.field.required')}
        </VisuallyHidden>
      )}
      {popover.render(
        <div {...stylex.props(styles.popoverScroll)}>
          <div {...stylex.props(styles.popoverLayout)}>
            {presets && presets.length > 0 && (
              <DateRangePresetList
                layout="sidebar"
                presets={presets}
                value={value}
                isDisabled={isDisabled}
                isDateDisabled={isDateDisabled}
                minRangeSpan={minRangeSpan}
                maxRangeSpan={maxRangeSpan}
                describedBy={
                  showsDisabledMessage
                    ? disabledMessageTooltip.describedBy
                    : undefined
                }
                onSelect={handleRangeSelect}
              />
            )}
            {/* The layer renders its children open or closed, so mount the
              calendar only while it is open. */}
            {popover.isOpen && (
              <DateRangeCalendar
                calendar={calendar}
                mode="range"
                value={optimisticValue}
                onChange={handleRangeSelect}
                min={min}
                max={max}
                dateConstraints={dateConstraints}
                maxRangeSpan={maxRangeSpan}
                minRangeSpan={minRangeSpan}
                numberOfMonths={numberOfMonths}
                weekStartsOn={weekStartsOn}
                xstyle={presets && presets.length > 0 && styles.calendarPane}
              />
            )}
          </div>
        </div>,
        {placement: 'below', alignment: 'start'},
      )}

      {isSheetSurface && (
        <DateRangeSheet
          isOpen={isSheetOpen}
          onOpenChange={setIsSheetOpen}
          label={label}
          value={optimisticValue}
          onRangeComplete={fireChange}
          isCommitBlocked={isEffectivelyDisabled}
          isDisabled={isDisabled}
          calendar={calendar}
          min={min}
          max={max}
          dateConstraints={dateConstraints}
          maxRangeSpan={maxRangeSpan}
          minRangeSpan={minRangeSpan}
          weekStartsOn={weekStartsOn}
          presets={presets}
          presetDescribedBy={
            showsDisabledMessage
              ? disabledMessageTooltip.describedBy
              : undefined
          }
          finalFocusRef={triggerRef}
        />
      )}
      {showsDisabledMessage &&
        disabledMessageTooltip.renderTooltip(disabledMessage)}
    </Field>
  );
}

DateRangeInput.displayName = 'DateRangeInput';
