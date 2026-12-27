// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Drift the React Native library owes core: differences between the installed core and the library's styles that are
 * not decisions, recorded so the audit stays green while the library catches up. Each rule names its brief; a row it
 * covers is reported `pending`, never `deliberate`, and the report lists every owed row. A rule must match at least one
 * row (report.ts refuses a stale rule), and a row core and React Native agree on is never pending. Each rule pins both
 * sides' current values, so a React Native change to another wrong value turns the row into a mismatch.
 */

/** The owed work that adopts core 0.7.25's component styles. */
export const CORE_0725_BRIEF = 'core 0.7.25 component styles';

export interface PendingRule {
  /** Short id, printed on each row it covers. */
  readonly id: string;
  /** What core changed, in one line. */
  readonly what: string;
  /** The brief that owes the change. */
  readonly brief: string;
  /** The rows it covers: a label (`component · part · variant`) and property test plus the two compared values. */
  readonly matches: (row: {
    readonly label: string;
    readonly property: string;
    readonly core: string;
    readonly rn: string;
  }) => boolean;
}

const SIDE_COLOR = /^border(Top|Bottom|Start|End)Color$/;
/** core `max({token}, <line box>)`: the control grows with its text; the token is React Native's fixed height. */
const LINE_BOX_HEIGHT =
  /^max\(\{(\$[^}]+)\}, (1lh|min\(1lh, 1\.5em\)|calc\(\{\$font\.body\.size\} \* \{\$font\.body\.leading\} \+ 2 \* \{\$size\.borderWidth\}\))\)$/;
const OVERLAY_SURFACES =
  /^(Tokenizer · suggestion menu surface|Dialog · surface|Drawer · panel|BottomSheet · panel|Popover · surface|HoverCard · card|DropdownMenu \(MoreMenu(, ContextMenu)?\) · menu surface|MobileNav · drawer panel)/;

/** ProgressBar fill: core 0.7.25's colour → the colour React Native draws today. */
const PROGRESS_FILLS: Readonly<Record<string, string>> = {
  '$color.textSuccess': '$color.success',
  '$color.textWarning': '$color.warning',
  '$color.textError': '$color.error',
  '$color.textSecondary': '$color.textDisabled',
};
/** ProgressBar mark inside the fill, by variant: the colour React Native draws today (core 0.7.25: backgroundSurface). */
const PROGRESS_MARKS: Readonly<Record<string, string>> = {
  'variant=success': '$color.onSuccess',
  'variant=warning': '$color.onWarning',
  'variant=error': '$color.onError',
  'variant=neutral': '$color.textPrimary',
  disabled: '$color.textSecondary',
};

export const PENDING_DRIFT: readonly PendingRule[] = [
  {
    id: 'borderControl',
    what: 'Control borders (field box, input group, selector triggers, unchecked checkbox and radio, file input, chat composer) moved from `borderEmphasized` to the new `borderControl` token.',
    brief: CORE_0725_BRIEF,
    matches: row =>
      SIDE_COLOR.test(row.property) &&
      row.core === '$color.borderControl' &&
      row.rn === '$color.borderEmphasized',
  },
  {
    id: 'lineBoxHeight',
    what: 'Control heights became `max(<size token>, <line box>)`, so a control grows with its text; React Native draws the token.',
    brief: CORE_0725_BRIEF,
    matches: row =>
      row.property === 'height' &&
      LINE_BOX_HEIGHT.exec(row.core)?.[1] === row.rn,
  },
  {
    id: 'progressBarColours',
    what: 'ProgressBar status and neutral fills take the text colours (`textSuccess`, `textWarning`, `textError`, `textSecondary`), and a mark inside the fill takes `backgroundSurface`.',
    brief: CORE_0725_BRIEF,
    matches: row =>
      (row.label.startsWith('ProgressBar · fill ·') &&
        PROGRESS_FILLS[row.core] === row.rn) ||
      (row.label.startsWith('ProgressBar · mark inside the fill ·') &&
        row.core === '$color.backgroundSurface' &&
        PROGRESS_MARKS[row.label.split(' · ')[2]!] === row.rn),
  },
  {
    id: 'tooltipInverted',
    what: 'The Tooltip surface is `backgroundInverted`.',
    brief: CORE_0725_BRIEF,
    matches: row =>
      row.label.startsWith('Tooltip · surface ·') &&
      row.property === 'backgroundColor' &&
      row.core === '$color.backgroundInverted' &&
      row.rn === '$color.textPrimary',
  },
  {
    id: 'surfaceInk',
    what: 'Overlay surfaces (dialog, drawer, sheet, popover, hover card, menus, the Tokenizer suggestion menu) set their ink to `textPrimary`.',
    brief: CORE_0725_BRIEF,
    matches: row =>
      OVERLAY_SURFACES.test(row.label) &&
      row.property === 'color' &&
      row.core === '$color.textPrimary' &&
      row.rn === '—',
  },
  {
    id: 'presetSelectedInk',
    what: 'A selected DateRangeInput preset is inked `textAccent`.',
    brief: CORE_0725_BRIEF,
    matches: row =>
      row.label.startsWith('DateRangeInput · preset button · selected') &&
      row.property === 'color' &&
      row.core === '$color.textAccent' &&
      row.rn === '$color.accent',
  },
  {
    id: 'calendarDayPadding',
    what: 'A Calendar day cell has 2 px padding.',
    brief: CORE_0725_BRIEF,
    matches: row =>
      row.label.startsWith('Calendar · day cell ·') &&
      /^padding(Top|Bottom|Start|End)$/.test(row.property) &&
      row.core === '2' &&
      row.rn === '—',
  },
  {
    id: 'listRowGap',
    what: 'A List with dividers puts `space.s0_5` between rows.',
    brief: CORE_0725_BRIEF,
    matches: row =>
      row.label.startsWith('List · row gap') &&
      row.property === 'columnGap' &&
      row.core === '$space.s0_5' &&
      row.rn === '—',
  },
  {
    id: 'tableFooterRule',
    what: 'A Table footer draws a rule above it (rows dividers).',
    brief: CORE_0725_BRIEF,
    matches: row =>
      row.label.startsWith('Table (TableFooter) · rule above the footer') &&
      row.property === 'borderBottomWidth' &&
      row.core === '$size.borderWidth' &&
      row.rn === '—',
  },
  {
    id: 'listboxPaddingHeight',
    what: 'The option panel’s listbox padding part sets `height: 0`.',
    brief: CORE_0725_BRIEF,
    matches: row =>
      / · listbox padding · /.test(row.label) &&
      row.property === 'height' &&
      row.core === '0' &&
      row.rn === '—',
  },
  {
    id: 'segmentedSmLeading',
    what: 'A small SegmentedControlItem label takes the supporting leading.',
    brief: CORE_0725_BRIEF,
    matches: row =>
      row.label.startsWith('SegmentedControlItem · label · size=sm') &&
      row.property === 'lineHeight' &&
      row.core === '$font.supporting.leading' &&
      row.rn === '$font.label.leading',
  },
  {
    id: 'buttonGroupOuterCorners',
    what: 'A horizontal ButtonGroup’s last member no longer sets its outer corner radii.',
    brief: CORE_0725_BRIEF,
    matches: row =>
      row.label.startsWith('ButtonGroup · outer corners (last member)') &&
      /^border(TopEnd|BottomEnd)Radius$/.test(row.property) &&
      row.core === '—' &&
      row.rn === '$radius.element',
  },
];
