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
import {useCallback} from 'react';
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
import {useThemeDefinition} from '../theme/useTheme';
import {focusOutlineStyles} from '../utils/focusOutline.stylex';
import {mergeProps} from '../utils/mergeProps';
import {observeResize} from '../utils/sharedResizeObserver';
import {themeProps} from '../utils/themeProps';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/DateRangeInput/DateRangePresetList.generated';
import type {DateRangePreset} from './DateRangeInput';

registerEnglishFallback(english);

const styles = stylex.create({
  presetGroup: {
    fontWeight: fontWeightVars['--font-weight-normal'],
  },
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
    flexBasis: 'var(--_date-range-presets-basis, auto)',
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
    display: 'block',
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
    '--_date-range-preset-hover-color': {
      default: 'initial',
      '@media (hover: hover)': colorVars['--color-text-primary'],
    },
    '--_date-range-preset-hover-weight': {
      default: 'initial',
      '@media (hover: hover)': fontWeightVars['--font-weight-semibold'],
    },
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
    minInlineSize: 'var(--_date-range-preset-chip-size, auto)',
    whiteSpace: 'nowrap',
    paddingBlock: spacingVars['--spacing-1'],
    paddingInline: spacingVars['--spacing-3'],
    borderWidth: borderVars['--border-width'],
    borderStyle: 'solid',
    borderColor: colorVars['--color-border'],
  },
});

function reservePresetWidths(group: HTMLDivElement, layout: 'sidebar' | 'row') {
  const view = group.ownerDocument.defaultView;
  if (!view) {
    return;
  }
  const groupStyle = view.getComputedStyle(group);
  const weight = groupStyle.fontWeight;
  const regularWeight = groupStyle.getPropertyValue('--font-weight-normal');
  if (!(Number(weight) > Number(regularWeight || '400'))) {
    return;
  }

  const buttons = Array.from(group.querySelectorAll('button'));
  const firstButton = buttons[0];
  if (!firstButton) {
    return;
  }
  const chipSize = '--_date-range-preset-chip-size';
  const sidebarBasis = '--_date-range-presets-basis';
  const inlineInsets = (style: CSSStyleDeclaration) =>
    Number.parseFloat(style.paddingInlineStart) +
    Number.parseFloat(style.paddingInlineEnd) +
    Number.parseFloat(style.borderInlineStartWidth) +
    Number.parseFloat(style.borderInlineEndWidth);
  let measuredMetrics: string | undefined;
  const measure = (fontsChanged = false) => {
    const buttonStyle = view.getComputedStyle(firstButton);
    const sidebarInsets = layout === 'sidebar' ? inlineInsets(groupStyle) : 0;
    // An ordinary resize, including one caused by this reservation, does not
    // change the labels' intrinsic widths. Hover weight is not a sizing input.
    const metrics = [
      groupStyle.fontWeight,
      groupStyle.getPropertyValue('--font-weight-normal'),
      buttonStyle.fontFamily,
      buttonStyle.fontSize,
      buttonStyle.fontStretch,
      buttonStyle.fontKerning,
      buttonStyle.fontFeatureSettings,
      buttonStyle.fontVariationSettings,
      buttonStyle.fontOpticalSizing,
      buttonStyle.letterSpacing,
      buttonStyle.wordSpacing,
      buttonStyle.direction,
      inlineInsets(buttonStyle),
      sidebarInsets,
    ].join('|');
    if (!fontsChanged && measuredMetrics === metrics) {
      return;
    }
    const original = buttons.map(button => button.style.cssText);
    // Measure the one rendered label at both weights, before the browser paints.
    // A proportional face can have different advances at each weight.
    const widthsAt = (fontWeight: string) => {
      for (const button of buttons) {
        button.style.inlineSize = 'max-content';
        button.style.minInlineSize = '0px';
        button.style.fontWeight = fontWeight;
      }
      return buttons.map(button =>
        Number.parseFloat(view.getComputedStyle(button).inlineSize),
      );
    };
    const regular = widthsAt('var(--font-weight-normal)');
    const emphasis = widthsAt(groupStyle.fontWeight);
    const widths = regular.map((width, index) =>
      Math.ceil(Math.max(width, emphasis[index])),
    );
    buttons.forEach((button, index) => {
      button.style.cssText = original[index];
    });
    if (!widths.every(Number.isFinite)) {
      return;
    }
    measuredMetrics = metrics;

    if (layout === 'row') {
      buttons.forEach((button, index) => {
        button.style.setProperty(chipSize, `${widths[index]}px`);
      });
    } else {
      group.style.setProperty(
        sidebarBasis,
        `${Math.max(...widths) + sidebarInsets}px`,
      );
    }
  };
  const unobserve = observeResize(group, () => measure());
  const fonts = group.ownerDocument.fonts;
  const onFontsChange = ({fontfaces}: FontFaceSetLoadEvent) => {
    const normalizeFamily = (family: string) =>
      family
        .trim()
        .replace(/^['"]|['"]$/g, '')
        .toLowerCase();
    const families = view
      .getComputedStyle(firstButton)
      .fontFamily.split(',')
      .map(normalizeFamily);
    if (
      fontfaces.some(face => families.includes(normalizeFamily(face.family)))
    ) {
      measure(true);
    }
  };
  fonts?.addEventListener('loadingdone', onFontsChange);
  fonts?.addEventListener('loadingerror', onFontsChange);
  return () => {
    unobserve();
    fonts?.removeEventListener('loadingdone', onFontsChange);
    fonts?.removeEventListener('loadingerror', onFontsChange);
    group.style.removeProperty(sidebarBasis);
    for (const button of buttons) {
      button.style.removeProperty(chipSize);
    }
  };
}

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
  const theme = useThemeDefinition();
  const labelsKey = JSON.stringify(presets.map(preset => preset.label));
  const presetGroupRef = useCallback(
    (node: HTMLDivElement | null) =>
      node ? reservePresetWidths(node, layout) : undefined,
    [layout, labelsKey, theme],
  );
  return (
    <div
      ref={presetGroupRef}
      role="group"
      aria-label={t('@astryx.dateRangeInput.presetDateRanges')}
      {...mergeProps(
        themeProps('date-range-input-presets'),
        stylex.props(
          styles.presetGroup,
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
            {preset.label}
          </button>
        );
      })}
    </div>
  );
}
