// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Derived variable registry — maps CSS properties to internal vars.
 *
 * Used by generateThemeRules to expand standard CSS properties (borderRadius,
 * padding) into internal CSS custom properties that components read.
 *
 * This is a compiled registry — the source of truth lives in each component's
 * doc file (theming.derived). The consistency test in derivedVarRegistry.test.ts
 * verifies this file stays in sync with the docs.
 *
 * When adding a new component with derived vars:
 * 1. Add the `derived` field to the component's doc.mjs file
 * 2. Add the corresponding entry here
 * 3. The consistency test will catch any drift
 *
 * @position Core theme infrastructure — read by generateThemeRules at runtime
 */

export interface DerivedVarEntry {
  /** The standard CSS property name (camelCase) that theme authors write. */
  property: string;
  /** Internal CSS custom property names to set. Omit when using `expand`. */
  vars?: string[];
  /** Named expansion strategy. 'container' expands padding to container tokens. */
  expand?: 'container';
  /**
   * Emit only the internal `vars`, dropping the source property from the rule.
   * Use when the class-carrying element must NOT receive the standard property
   * itself — the value is consumed by a child through the var instead. Without
   * this, the property is emitted alongside the var (correct when the same
   * element both reads the var and applies the property, e.g. Chat/DropdownMenu).
   */
  replaces?: boolean;
  /**
   * A `borderRadius` entry of a rounded container host (Card, Dialog). The
   * theme pipeline also writes each corner of the radius to the container's
   * corner variables (`CONTAINER_RADIUS_CORNER_VARS`). A radius of different
   * corners then reaches the host's full-bleed child, corner by corner.
   */
  corners?: boolean;
  /**
   * Write the property as `var(<under>, <value>)`. The component sets this
   * variable while it draws paint a theme value must not cover, such as a
   * field's focus ring, and leaves it `initial` otherwise. A rule for a focus
   * pseudo-class is written as authored.
   */
  under?: string;
}

/** The physical corners of a radius, top-left first and clockwise. */
export const PHYSICAL_RADIUS_CORNERS = [
  'top-left',
  'top-right',
  'bottom-right',
  'bottom-left',
] as const;

/** The logical corners of a radius, as `border-start-start-radius` names them. */
export const LOGICAL_RADIUS_CORNERS = [
  'start-start',
  'start-end',
  'end-start',
  'end-end',
] as const;

/**
 * The container's radius variable. A rounded container host sets it to its
 * own radius. The theme pipeline writes each corner of a host's radius to
 * `<CONTAINER_RADIUS_VAR>-<corner>`.
 */
export const CONTAINER_RADIUS_VAR = '--_container-radius';

/** The container's corner radius variables, physical corners first. */
export const CONTAINER_RADIUS_CORNER_VARS = [
  ...PHYSICAL_RADIUS_CORNERS,
  ...LOGICAL_RADIUS_CORNERS,
].map(corner => `${CONTAINER_RADIUS_VAR}-${corner}`);

/**
 * The inline-side variables of a component whose parts read each inline side
 * of their padding on its own. `vars` names the start and end variables.
 * `root` names the root target whose edge math reads the parts' padding, and
 * its start and end variables.
 */
export interface InlineSideVars {
  vars: readonly [start: string, end: string];
  root?: {target: string; vars: readonly [start: string, end: string]};
}

/**
 * The theme compiler writes each inline side of a target's padding to that
 * target's side variables, never the value as written, so a two-value
 * padding never reaches a length calculation. One `paddingInline` value sets
 * both sides, two values set each, and `paddingInlineStart` or
 * `paddingInlineEnd` sets its own side. A `padding` shorthand sets both
 * sides when its left and right are the same. A padding on the base block,
 * or in one of its color-mode blocks, with no prop, state or pseudo-class,
 * also reaches the `root` target, so TabList's edge math follows the
 * theme's tab padding. The `paddingInline` entries
 * below name the same variables, as the docs do.
 */
export const inlineSideVars: Record<string, InlineSideVars> = {
  tab: {
    vars: ['--_tab-inset-inline-start', '--_tab-inset-inline-end'],
    root: {
      target: 'tab-list',
      vars: ['--_tab-list-inset-start', '--_tab-list-inset-end'],
    },
  },
  'tab-menu': {
    vars: ['--_tab-inset-inline-start', '--_tab-inset-inline-end'],
  },
};

/**
 * Component → derived var mappings.
 *
 * Keys are lowercase component names (matching defineTheme component keys).
 * Values are ordered arrays — earlier entries emit first when multiple
 * entries share the same property.
 */
export const derivedVarRegistry: Record<string, DerivedVarEntry[]> = {
  avatar: [{property: 'borderRadius', vars: ['--_avatar-radius']}],
  banner: [{property: 'borderRadius', vars: ['--_banner-radius']}],
  'bottom-sheet': [{property: 'padding', expand: 'container'}],
  button: [{property: 'borderRadius', vars: ['--_button-radius']}],
  card: [
    {property: 'borderRadius', vars: ['--_card-radius'], corners: true},
    {property: 'padding', expand: 'container'},
  ],
  'chat-composer': [
    {property: 'borderRadius', vars: ['--_chat-composer-radius']},
    {property: 'padding', vars: ['--_chat-composer-padding']},
  ],
  'checkbox-input': [
    {property: 'gap', vars: ['--_checkbox-input-gap'], replaces: true},
  ],
  dialog: [
    {property: 'borderRadius', vars: ['--_dialog-radius'], corners: true},
    {property: 'padding', expand: 'container'},
  ],
  divider: [
    'backgroundColor',
    'background-color',
    'background',
    'backgroundImage',
    'background-image',
    'boxShadow',
    'box-shadow',
  ].map(property => ({
    property,
    vars: ['--_divider-root-paint'],
  })),
  drawer: [{property: 'padding', expand: 'container'}],
  'context-menu': [
    {property: 'borderRadius', vars: ['--_dropdown-menu-radius']},
    {property: 'padding', vars: ['--_dropdown-menu-padding']},
  ],
  'dropdown-menu': [
    {property: 'borderRadius', vars: ['--_dropdown-menu-radius']},
    {property: 'padding', vars: ['--_dropdown-menu-padding']},
  ],
  field: [{property: 'borderRadius', vars: ['--_field-radius']}],
  'field-box': [
    {property: 'borderColor', under: '--_field-focus-border'},
    {property: 'boxShadow', under: '--_field-focus-ring'},
  ],
  'hover-card': [{property: 'borderRadius', vars: ['--_hovercard-radius']}],
  icon: [
    {property: 'width', vars: ['--_icon-width'], replaces: true},
    {property: 'height', vars: ['--_icon-height'], replaces: true},
  ],
  item: [{property: 'paddingInline', vars: ['--_item-inset-inline']}],
  'number-input': [
    {property: 'padding', expand: 'container'},
    {property: 'borderRadius', vars: ['--_field-radius']},
  ],
  popover: [{property: 'borderRadius', vars: ['--_popover-radius']}],
  'progress-bar-mark': [
    {property: 'width', vars: ['--_progressbar-mark-width'], replaces: true},
    {property: 'height', vars: ['--_progressbar-mark-height'], replaces: true},
  ],
  section: [{property: 'padding', expand: 'container'}],
  'segmented-control': [
    {property: 'borderRadius', vars: ['--_segmented-control-radius']},
    {property: 'padding', vars: ['--_segmented-control-padding']},
  ],
  'switch-field': [
    {property: 'gap', vars: ['--_switch-field-gap'], replaces: true},
  ],
  'switch-thumb': [
    {property: 'width', vars: ['--_switch-thumb-width'], replaces: true},
    {property: 'height', vars: ['--_switch-thumb-height'], replaces: true},
  ],
  // A tab's inline padding, its selected line and the correction an edge tab
  // makes under TabList's `edge` read the inset of each side. The compiler
  // writes each side on its own (`inlineSideVars`).
  tab: [
    {
      property: 'paddingInline',
      vars: ['--_tab-inset-inline-start', '--_tab-inset-inline-end'],
    },
  ],
  'tab-menu': [
    {
      property: 'paddingInline',
      vars: ['--_tab-inset-inline-start', '--_tab-inset-inline-end'],
    },
  ],
  // A pinned column replays its row's fill from --table-row-overlay: a
  // theme's row background reaches it through the same variable.
  'table-row': [{property: 'backgroundColor', vars: ['--table-row-overlay']}],
  'text-area': [
    {
      property: 'paddingInline',
      vars: ['--_textarea-inline-padding'],
      replaces: true,
    },
  ],
};

export function getDerivedVars(
  component: string,
  property: string,
): DerivedVarEntry[] {
  const entries = derivedVarRegistry[component];
  if (!entries) {
    return [];
  }
  return entries.filter(e => e.property === property);
}
