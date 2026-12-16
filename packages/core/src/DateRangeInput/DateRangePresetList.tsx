// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file DateRangePresetList.tsx
 * @input A DateRangeInput's presets, its value, and its date and span bounds
 * @output Exports DateRangePresetList, the labeled group of preset buttons:
 *   a sidebar in the popover and one line of chips in the bottom sheet
 * @position Internal to DateRangeInput; rendered by DateRangeInput.tsx and
 *   DateRangeSheetFrame.tsx
 */

import * as stylex from '@stylexjs/stylex';
import type {DateRange} from '../utils/dateTypes';
import {
  type PlainDate,
  plainDateDiffDays,
  plainDateFromISO,
} from '../utils/plainDate';
import {
  borderVars,
  colorVars,
  fontWeightVars,
  radiusVars,
  spacingVars,
  typeScaleVars,
  typographyVars,
} from '../theme/tokens.stylex';
import {focusOutlineStyles} from '../utils/focusOutline.stylex';
import {mergeProps} from '../utils/mergeProps';
import {themeProps} from '../utils/themeProps';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/DateRangeInput/DateRangePresetList.generated';
import type {DateRangePreset} from './DateRangeInput';

registerEnglishFallback(english);

const styles = stylex.create({
  presetSidebar: {
    display: 'flex',
    flexDirection: 'column',
    gap: spacingVars['--spacing-1'],
    padding: spacingVars['--spacing-3'],
    borderInlineEndWidth: borderVars['--border-width'],
    borderInlineEndStyle: 'solid',
    borderInlineEndColor: colorVars['--color-border-emphasized'],
    borderBlockEndWidth: borderVars['--border-width'],
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: colorVars['--color-border-emphasized'],
    marginInlineEnd: `calc(-1 * ${borderVars['--border-width']})`,
    marginBlockEnd: `calc(-1 * ${borderVars['--border-width']})`,
    // Alone on its line, the group fills the line, so its inline-end divider
    // reaches the clipped edge.
    flexGrow: 1,
    minWidth: 140,
  },
  // In the sheet the presets sit on one line under the title. The sheet's
  // scroller around the row scrolls it sideways.
  presetRow: {
    display: 'flex',
    flexShrink: 0,
    flexWrap: 'nowrap',
    gap: spacingVars['--spacing-2'],
    paddingBlockEnd: spacingVars['--spacing-3'],
  },
  presetButton: {
    display: 'grid',
    width: '100%',
    padding: `${spacingVars['--spacing-1']} ${spacingVars['--spacing-2']}`,
    margin: 0,
    borderWidth: 0,
    borderStyle: 'none',
    borderRadius: radiusVars['--radius-element'],
    backgroundColor: {
      default: 'transparent',
      ':hover:where(:not(:disabled,[aria-disabled="true"]))': {
        '@media (hover: hover)': colorVars['--color-overlay-hover'],
      },
    },
    fontFamily: typographyVars['--font-family-body'],
    fontSize: typeScaleVars['--text-label-size'],
    lineHeight: typeScaleVars['--text-label-leading'],
    color: colorVars['--color-text-primary'],
    cursor: {
      default: 'pointer',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
    textAlign: 'start',
  },
  presetLabel: {
    gridArea: '1 / 1',
  },
  // Reserve the semibold label's width before hover or selection. Both labels
  // occupy the same cell so only the visible text paints.
  presetLabelSizer: {
    gridArea: '1 / 1',
    visibility: 'hidden',
    fontWeight: fontWeightVars['--font-weight-semibold'],
    userSelect: 'none',
  },
  presetButtonActive: {
    backgroundColor: colorVars['--color-accent-muted'],
    color: colorVars['--color-text-accent'],
  },
  presetButtonDisabled: {
    color: colorVars['--color-text-disabled'],
    cursor: 'default',
    backgroundColor: 'transparent',
  },
  presetButtonInRow: {
    flexShrink: 0,
    width: 'auto',
    whiteSpace: 'nowrap',
    paddingBlock: spacingVars['--spacing-1'],
    paddingInline: spacingVars['--spacing-3'],
    borderWidth: borderVars['--border-width'],
    borderStyle: 'solid',
    borderColor: colorVars['--color-border'],
  },
});

export function isRangeEqual(
  a: DateRange | null,
  b: DateRange | null,
): boolean {
  if (a === b) {
    return true;
  }
  if (!a || !b) {
    return false;
  }
  return a.start === b.start && a.end === b.end;
}

// A preset that would land outside the span bounds is disabled rather than
// allowed to override them: the cap is authoritative, so an out-of-window
// preset stays visible (discoverable) but non-committable, mirroring how the
// calendar disables out-of-window days. Spans count both endpoints.
function isRangeWithinSpan(
  range: DateRange,
  maxRangeSpan: number | undefined,
  minRangeSpan: number | undefined,
): boolean {
  if (maxRangeSpan == null && minRangeSpan == null) {
    return true;
  }
  const span =
    Math.abs(
      plainDateDiffDays(
        plainDateFromISO(range.start),
        plainDateFromISO(range.end),
      ),
    ) + 1;
  if (maxRangeSpan != null && span > maxRangeSpan) {
    return false;
  }
  if (minRangeSpan != null && span < minRangeSpan) {
    return false;
  }
  return true;
}

export interface DateRangePresetListProps {
  layout: 'sidebar' | 'row';
  presets: ReadonlyArray<DateRangePreset>;
  /** The committed range, which an applied preset matches. */
  value: DateRange | null;
  /** The field is disabled: every preset is. */
  isDisabled: boolean;
  isDateDisabled: (date: PlainDate) => boolean;
  minRangeSpan?: number;
  maxRangeSpan?: number;
  /** Describes each preset, such as the field's disabled reason. */
  describedBy?: string;
  onSelect: (range: DateRange) => void;
}

/** The labeled group of preset buttons. */
export function DateRangePresetList({
  layout,
  presets,
  value,
  isDisabled,
  isDateDisabled,
  minRangeSpan,
  maxRangeSpan,
  describedBy,
  onSelect,
}: DateRangePresetListProps) {
  const t = useComponentTranslator();
  return (
    <div
      role="group"
      aria-label={t('@astryx.dateRangeInput.presetDateRanges')}
      {...mergeProps(
        themeProps('date-range-input-presets'),
        stylex.props(
          layout === 'sidebar' ? styles.presetSidebar : styles.presetRow,
        ),
      )}>
      {presets.map(preset => {
        const presetRange = preset.getRange();
        const isActive = isRangeEqual(value, presetRange);
        const isPresetDisabled =
          isDisabled ||
          !isRangeWithinSpan(presetRange, maxRangeSpan, minRangeSpan) ||
          isDateDisabled(plainDateFromISO(presetRange.start)) ||
          isDateDisabled(plainDateFromISO(presetRange.end));
        return (
          <button
            key={preset.label}
            type="button"
            // Presets are independent buttons that Tab reaches one by one,
            // not a listbox. The applied preset takes aria-current, not
            // aria-selected.
            aria-current={isActive ? 'true' : undefined}
            // A disabled preset stays focusable, so its state is announced.
            aria-disabled={isPresetDisabled || undefined}
            aria-describedby={describedBy}
            onClick={() => {
              if (!isPresetDisabled) {
                onSelect(presetRange);
              }
            }}
            {...mergeProps(
              themeProps('date-range-input-preset', {
                selected: isActive ? 'selected' : null,
                disabled: isPresetDisabled ? 'disabled' : null,
              }),
              stylex.props(
                focusOutlineStyles.focusVisible,
                styles.presetButton,
                layout === 'row' && styles.presetButtonInRow,
                isActive && styles.presetButtonActive,
                isPresetDisabled && styles.presetButtonDisabled,
              ),
            )}>
            <span aria-hidden="true" {...stylex.props(styles.presetLabelSizer)}>
              {preset.label}
            </span>
            <span {...stylex.props(styles.presetLabel)}>{preset.label}</span>
          </button>
        );
      })}
    </div>
  );
}
