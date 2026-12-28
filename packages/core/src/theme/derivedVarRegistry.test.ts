// Copyright (c) Meta Platforms, Inc. and affiliates.

/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * @file Validates derivedVarRegistry stays in sync with component doc files,
 * AND detects undocumented component CSS custom properties in source files.
 *
 * Three layers of checking:
 * 1. Source scan: finds all component-level CSS vars in .tsx files
 * 2. Doc check: verifies each var is documented in the doc file's vars[]
 * 3. Registry check: verifies themeable vars have derived[] entries that
 *    match the registry
 *
 * Layers 1 and 3 each used to carry a hole that let real vars through:
 *
 * - The source scan skipped every `--_*` name outright, on the theory that a
 *   private var is "internal, not themeable". It is internal, but it is still
 *   documented — `theming.vars[]` takes `private: true` for exactly this
 *   (`--_card-radius`, `--_dropdown-menu-padding`), and the derived-var
 *   pipeline is what theme authors reach it through. Skipping the prefix meant
 *   10 private vars across 12 (component, var) sites were declared in source
 *   and documented nowhere.
 * - Layer 3 narrowed its verdict to vars matching `/radius|padding/`, so any
 *   var whose name did not happen to contain those two words was exempt from
 *   ever needing a derived[] mapping. That is now an explicit allowlist
 *   (VARS_WITHOUT_DERIVED_MAPPING) instead of a name heuristic: a new var must
 *   be given a derived[] entry or be added to the list on purpose.
 */

import {describe, it, expect} from 'vitest';
import {
  CONTAINER_RADIUS_CORNER_VARS,
  CONTAINER_RADIUS_VAR,
  derivedVarRegistry,
  getDerivedVars,
  inlineSideVars,
} from './derivedVarRegistry';
import {readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';

const SRC_DIR = join(__dirname, '..');

type ComponentDocModule = {
  docs?: {
    theming?: {
      targets?: {className: string}[];
      vars?: {name: string}[];
      derived?: DerivedDocEntry[];
    };
  };
};

type DerivedDocEntry = {
  property: string;
  vars?: string[];
  expand?: string;
  under?: string;
};

// ---------------------------------------------------------------------------
// Source scanning: find CSS custom property declarations in component files
// ---------------------------------------------------------------------------

/**
 * Structural/runtime vars that are NOT component-specific theming vars.
 * These are set by JS at runtime or cascade through layout — they don't
 * belong in derived[] because they aren't things theme authors write.
 */
const STRUCTURAL_VARS = new Set([
  '--container-padding',
  '--container-padding-inline',
  '--container-padding-inline-start',
  '--container-padding-inline-end',
  '--edge-inset-start',
  '--edge-inset-end',
  '--container-padding-block-start',
  '--container-padding-block-end',
  '--container-max-height',
  '--layout-padding-inner-x',
  '--layout-padding-inner-y',
  '--layout-padding-outer-x',
  '--layout-padding-outer-y',
  '--layout-padding-own-outer-x',
  '--layout-padding-own-outer-y',
  '--layout-content-width',
  '--appshell-header-height',
  '--dialog-dir-x',
  '--dialog-dir-y',
  '--indicator-color',
  '--indicator-width',
  '--table-resize-height',
  '--table-resize-offset',
  // sticky-columns plugin: opaque backdrop (overridable) + the row overlay it
  // replays on pinned cells. Structural/runtime, not themeable design tokens.
  '--table-sticky-background',
  // The width a cell's row divider draws (0 on the last row), which a pinned
  // cell's or a detail panel's own divider reads (Table/rowDivider.ts).
  // Private runtime plumbing, never authored by a theme.
  '--_table-row-divider-width',
  // The width a cell's column divider draws (0 on the last column), which a
  // pinned cell's own divider reads (sticky-columns plugin). Private runtime
  // plumbing, never authored by a theme.
  '--_table-column-divider-width',
  // A header cell's inline inset, the room its content may grow into before
  // its label truncates, and the last column's container edge inset that the
  // room reads (Table/TableHeaderCell.tsx, Table/table.stylex.ts). Private
  // runtime plumbing, never authored by a theme.
  '--_table-header-inline',
  '--_table-header-end-room',
  '--_table-edge-inline-end',
  // A container's press paint while a press on a nested control is held,
  // and what it paints at rest instead (hooks/useClickableContainer.ts).
  // Private runtime plumbing, never authored by a theme.
  '--_nested-press-paint',
  '--_nested-press-rest',
  // A gliding row's divider, carried on the row for the glide
  // (Table/glidingDivider.ts). Private runtime plumbing.
  '--_table-row-glide-width',
  '--_table-row-glide-style',
  '--_table-row-glide-color',
  '--_table-row-glide-offset',
  // The focus paint a field draws, which the compiler puts over a `field-box`
  // rule (Field/inputStyles.stylex.ts). Private runtime plumbing, never
  // authored by a theme.
  '--_field-focus-border',
  '--_field-focus-ring',
  // The word-break a wrap cell takes for its table's layout (Table/BaseTable.tsx,
  // Table/table.stylex.ts). Private runtime plumbing, never authored by a theme.
  '--_table-cell-word-break',
  // The white-space a header cell takes for its table's layout under wrap
  // (Table/BaseTable.tsx, Table/table.stylex.ts). Private runtime plumbing,
  // never authored by a theme.
  '--_table-header-white-space',
  '--separator-display',
  '--astryx-section-padding',
  // Private counterpart of the public token above: one ancestor Section's
  // padding, propagated down the tree. Structural, never authored by a theme.
  '--_section-padding-propagated',
  // Layout's middle row tells LayoutContent that a divider-less header or
  // footer sits beside it (Layout/layoutEdges.stylex.ts). Structural, never
  // authored by a theme.
  '--_layout-flush-block-start',
  '--_layout-flush-block-end',
  // ProgressBar's filled share of the track, written inline from `value` on
  // every render and read by the fill's transform. Runtime state, never
  // authored by a theme.
  '--_progress-bar-fill',
  // The reduced-motion pulse's duration, curve and floor, written inline from
  // the progress table on the indeterminate fill. Runtime state, never
  // authored by a theme.
  '--_progress-bar-pulse',
  '--_progress-bar-pulse-curve',
  '--_progress-bar-pulse-floor',
  // The room a layer has above the software keyboard. The layer runtime
  // writes it on each open layer from the keyboard's measured height
  // (Layer/useLayerKeyboardClearance.ts). Runtime geometry, never authored by
  // a theme.
  '--_layer-keyboard-max-block-size',
  // Written beside it: `auto` while the keyboard caps the layer, so the
  // surface scrolls from that commit. Runtime state, never authored by a theme.
  '--_layer-keyboard-overflow',
  // Also beside it: how far above the viewport's bottom a layer ends while the
  // keyboard is up. Runtime geometry, never authored by a theme.
  '--_layer-keyboard-inset-block-end',
  // A sheet's scrim opacity and fade time. The sheet writes both on its
  // dialog for the backdrop, and its panel resets them so the content does
  // not inherit them. Runtime state, never authored by a theme.
  '--_sheet-scrim-opacity',
  '--_sheet-scrim-duration',
  '--_sheet-scrim-easing',
]);

/**
 * Extract component-specific CSS custom property names from a source file.
 * Matches patterns like '--_card-radius': or '--_chat-composer-padding':
 * Excludes structural/runtime vars and standard token vars (--color-*,
 * --spacing-*, etc.).
 *
 * Private (`--_*`) vars are INCLUDED. They are internal in the sense that a
 * theme author does not set them directly, but they are still part of the
 * documented theming surface (`theming.vars[]` with `private: true`) and are
 * how derived[] entries connect a standard CSS property to a component.
 */
function extractComponentVars(filePath: string): string[] {
  const content = readFileSync(filePath, 'utf-8');
  const varPattern = /['"](--(\w[\w-]*))['"]\s*:/g;
  const vars = new Set<string>();
  let match;

  while ((match = varPattern.exec(content)) !== null) {
    const varName = match[1];
    // Skip token vars (--color-*, --spacing-*, --radius-*, etc.)
    if (
      /^--(color|spacing|radius|shadow|duration|ease|transition|font|text|size)-/.test(
        varName,
      )
    ) {
      continue;
    }
    // Skip structural vars
    if (STRUCTURAL_VARS.has(varName)) {
      continue;
    }
    // Skip vars that start with structural prefixes
    if (/^--(container-|layout-|edge-|component-)/.test(varName)) {
      continue;
    }
    vars.add(varName);
  }
  return [...vars];
}

// ---------------------------------------------------------------------------
// Discovery: scan all component directories
// ---------------------------------------------------------------------------

interface ComponentInfo {
  dir: string;
  sourceVars: string[];
  docVars: string[];
  docDerived: DerivedDocEntry[];
  docTargetKeys: string[];
}

function discoverComponents(): ComponentInfo[] {
  const results: ComponentInfo[] = [];
  const dirs = readdirSync(SRC_DIR, {withFileTypes: true})
    .filter(d => d.isDirectory())
    .map(d => d.name);

  for (const dir of dirs) {
    const dirPath = join(SRC_DIR, dir);
    const dirEntries = readdirSync(dirPath);
    // Find source files with component vars (.tsx and .ts, excluding tests/docs)
    const sourceFiles = dirEntries
      .filter(
        f =>
          (f.endsWith('.tsx') || f.endsWith('.ts')) &&
          !f.includes('.test.') &&
          !f.endsWith('.doc.mjs') &&
          !f.endsWith('.d.ts'),
      )
      .map(f => join(dirPath, f));

    const allVars = new Set<string>();
    for (const f of sourceFiles) {
      for (const v of extractComponentVars(f)) {
        allVars.add(v);
      }
    }

    // Only check component directories (those with a doc file named after the
    // directory). Match against the on-disk listing rather than existsSync so
    // the comparison is case-exact everywhere — on case-insensitive
    // filesystems (macOS, Windows) existsSync('theme/theme.doc.mjs') matches
    // theme/Theme.doc.mjs and pulls in a directory that CI never checks.
    if (!dirEntries.includes(`${dir}.doc.mjs`)) {
      continue;
    }
    const docPath = join(dirPath, `${dir}.doc.mjs`);

    let docVars: string[] = [];
    let docDerived: DerivedDocEntry[] = [];
    let docTargetKeys: string[] = [];
    try {
      const mod = require(docPath) as ComponentDocModule;
      docVars = (mod.docs?.theming?.vars || []).map(v => v.name);
      docDerived = mod.docs?.theming?.derived || [];
      docTargetKeys = (mod.docs?.theming?.targets || []).map(t =>
        t.className.replace(/^astryx-/, ''),
      );
    } catch {
      /* skip */
    }

    // A directory earns a check by declaring a var OR by documenting a
    // derived[] entry. Bailing on the var count alone (as this did) hid every
    // component that is themeable purely through an expansion strategy —
    // `{property: 'padding', expand: 'container'}` names no var, so such a
    // component declares nothing and its registry↔doc consistency check
    // silently never ran.
    if (allVars.size === 0 && docDerived.length === 0) {
      continue;
    }

    results.push({
      dir,
      sourceVars: [...allVars],
      docVars,
      docDerived,
      docTargetKeys,
    });
  }
  return results;
}

// ---------------------------------------------------------------------------
// Known mapping: doc dir → registry key
// ---------------------------------------------------------------------------

// A component whose doc's derived entries span two targets (a switch's
// field and thumb) maps to each, in the doc's order.
const DIR_TO_REGISTRY_KEY: Record<string, string | string[]> = {
  Avatar: 'avatar',
  Banner: 'banner',
  BottomSheet: 'bottom-sheet',
  Button: 'button',
  Card: 'card',
  Chat: 'chat-composer',
  CheckboxInput: 'checkbox-input',
  ContextMenu: 'context-menu',
  Dialog: 'dialog',
  Divider: 'divider',
  Drawer: 'drawer',
  DropdownMenu: 'dropdown-menu',
  Field: ['field', 'field-box'],
  HoverCard: 'hover-card',
  Icon: 'icon',
  Item: 'item',
  NumberInput: 'number-input',
  Popover: 'popover',
  ProgressBar: 'progress-bar-mark',
  Section: 'section',
  SegmentedControl: 'segmented-control',
  Switch: ['switch-field', 'switch-thumb'],
  TabList: ['tab', 'tab-menu'],
  Table: 'table-row',
  TextArea: 'text-area',
};

/**
 * Vars that are intentionally set by one component for use by another
 * (cross-component vars). These are documented in the *consuming* component's
 * doc, not the *setting* component's doc.
 *
 * e.g. Carousel and Thumbnail set --_button-radius for their child Buttons,
 * but --_button-radius is documented in Button's doc.
 */
/**
 * Private system variables a component sets that are never a theming surface:
 * no component documents them, and a theme never writes them. Each is named
 * by the record that requires it.
 */
const PRIVATE_SYSTEM_VARS = new Set([
  // architecture:layer-runtime Viewport inset: each top-inset reader (the
  // layer, the toast viewport, the full-screen Dialog and AppShell's header
  // and sidenav-only top bar) sets it to 1 under the unfolded-Duo query and
  // clears the top inset scaled by it. No theme writes it.
  '--_is-unfolded-duo',
  // InputClearButton's 24 px fine-pointer target (WCAG 2.2 SC 2.5.8): the
  // button holds the media condition and the hole's direction, which its
  // `::after` reads. They are not a theme surface.
  '--_input-clear-target',
  '--_input-clear-target-hole',
  // Text and Heading FR3: a container that wraps with `overflow-wrap:
  // anywhere` passes it to the Text inside it; Text reads it with a
  // `break-word` fallback. scripts/text-overflow-wrap-anywhere.test.mjs
  // keeps every such container setting it.
  '--_astryx-text-overflow-wrap',
  // Button FR19: an open popover sets it on the control that holds its
  // separate anchor, and the control reads it as the factor a press scales
  // it by. Popover/PopoverAnchor.test.tsx keeps every such control reading it.
  '--_astryx-press-scale',
  // List FR5 and the container-padding record's corner geometry: a bleeding
  // List passes its first and last rows the container corner they take.
  '--_list-corner-start-start',
  '--_list-corner-start-end',
  '--_list-corner-end-start',
  '--_list-corner-end-end',
  // Table FR19 and the container-padding record's block-edge geometry: a
  // windowed Table includes the parent padding that it bleeds across.
  '--_table-bleed-block-start',
  '--_table-bleed-block-end',
  // The container-padding record's corner geometry: a rounded Card or Dialog
  // hands the radius of each of its corners to the shared corner publication
  // beside container().
  '--_container-corner-start-start',
  '--_container-corner-start-end',
  '--_container-corner-end-start',
  '--_container-corner-end-end',
  // The container's radius: a rounded host sets the whole radius, and the
  // theme pipeline writes each corner of a themed host radius
  // (Layout/containerCorners.stylex.ts reads them).
  CONTAINER_RADIUS_VAR,
  ...CONTAINER_RADIUS_CORNER_VARS,
  // The container-padding record's block-edge bleed: a padding publisher
  // gives its block padding only to a direct first or last Table.
  '--_container-bleed-block-start',
  '--_container-bleed-block-end',
  // Badge FR5 and Button FR2: a primary or destructive Button passes its fill
  // pair to a neutral Badge in its content, which paints the pair inverted.
  '--_button-fill',
  '--_button-on-fill',
  // spec:AST-025 FR22: an adopter of the shared scroll-edge fade sets the
  // clear band at the edge and the fade length on its viewport.
  '--_scroll-fade-inset',
  '--_scroll-fade-length',
  // A TabList names the host inset its edge tabs move into for each edge treatment, and
  // how far its strip reaches into it.
  '--_tab-host-inset-start',
  '--_tab-host-inset-end',
  '--_tab-reach-start',
  '--_tab-reach-end',
  // The inset of the stops, which TabList's edge math reads. A theme's
  // `paddingInline` or logical longhand in the base block of `tab` sets it
  // (inlineSideVars).
  '--_tab-list-inset-start',
  '--_tab-list-inset-end',
]);

const CROSS_COMPONENT_VARS: Record<string, string[]> = {
  Carousel: ['--_button-radius'],
  Thumbnail: ['--_button-radius'],
  Chat: ['--_button-radius'],
  // AvatarGroupOverflow sets the overlap for the Avatars it lays out; Avatar
  // owns and documents it (and sets it itself when it is the group root).
  AvatarGroup: ['--_avatar-group-overlap'],
  // BreadcrumbItem tunes the DropdownMenu it opens.
  Breadcrumbs: ['--_dropdown-menu-radius', '--_dropdown-menu-padding'],
  // SelectableCard draws its selection ring through the Card shadow slot.
  SelectableCard: ['--_card-ring'],
  // Toolbar offsets the TabList indicator it hosts.
  Toolbar: ['--_tab-indicator-bottom'],
  // The destructive item variant recolors the Item it renders; Item owns,
  // documents and reads both slots.
  DropdownMenu: ['--_item-label-color', '--_item-description-color'],
  // List's edge="flush" zeroes the inline inset of the Item each ListItem
  // renders, and a reorderable row that stays put sets the room after its
  // marker; Item owns, documents and reads both.
  List: ['--_item-inset-inline', '--_item-marker-room'],
  // ListInput zeroes the inline inset that core List's reorder handle reaches
  // into, because a record has none; Item owns, documents and reads it.
  ListInput: ['--_item-inset-inline'],
  // A layer content root stops an outer Stepper's connector gap; Stepper owns,
  // documents and reads it.
  // A layer's content boundary stops these structural values (AST-038 FR7).
  Layer: ['--step-connector-gap', '--_hit-row-block'],
};

/**
 * Documented vars that intentionally have NO derived[] entry — a theme author
 * cannot reach them by writing a standard CSS property, only by targeting the
 * component's own theming surface.
 *
 * This replaces a `/radius|padding/` name test that exempted every var whose
 * name did not contain those words. Each entry is a deliberate classification,
 * so a NEW var has to be argued into the list rather than slipping past on its
 * name. The list should shrink over time, not grow.
 */
const VARS_WITHOUT_DERIVED_MAPPING = new Set([
  // The scroll bounds of each TransferList panel's body. The panel target is
  // the panel, not the body that scrolls inside it, so no property a theme
  // sets on a target maps onto them. A theme sets them through
  // transferListVars.
  '--transfer-list-panel-min-block-size',
  '--transfer-list-panel-max-block-size',
  // No standard CSS property maps onto these — they are component behaviors.
  '--button-focus-offset',
  '--button-icon-only-aspect',
  '--_avatar-group-overlap',
  '--_field-status-overlap',
  '--_tab-indicator-bottom',
  '--_codeblock-gutter-width',
  // The page's direction, read with :dir(rtl) on the block root so the
  // gutter mirrors; a theme has no direction to set.
  '--_codeblock-direction',
  // Hit-area outset on a ::after overlay, and whether that overlay is
  // generated at all — `inset` and `content` on a pseudo-element are not
  // properties a theme author sets on the component.
  '--_power-search-sheet-hit-inset',
  '--_power-search-sheet-hit-content',
  // A reorderable list's values for its rows' handle room: whether the
  // handles take a place, their targets' reach, and a bleeding list's start
  // padding. They are reorder layout, not properties a theme author sets.
  '--_reorder-shown',
  '--_reorder-reach',
  '--_reorder-bleed-start',
  // The room a row keeps after its list marker for its neighbours' reorder
  // handles: a reorderable List row that stays put sets it, and Item pads the
  // content after the marker by it.
  '--_item-marker-room',
  // The border width a host draws where its touch band reaches past, such as
  // a divided ListItem's divider (0 on the last row). The band grows from
  // past it. It is the band's geometry, not a property a theme author sets. A
  // theme changes the divider through `--border-width`, which this follows.
  '--_hit-border-block-end',
  // The interaction overlay's colour on the ::after layer of the cards:
  // written by the component's own hover and mouse `:active` arms, never a
  // value a theme author sets; the overlay colours themselves are the shared
  // interaction tokens.
  '--_press-overlay',
  // Whether a SelectableCard's one-line labelField trims the lower half of its
  // extra height (0 or 1). The card sets it from whether content follows the
  // field; it is a switch, not a property a theme author sets.
  '--_label-field-trim-end',
  // The touch press's paint at its current strength, declared once by the
  // shared overlay styles on the element the controller writes to and read
  // by whatever paints it. A theme sets `--color-overlay-pressed`, not this.
  '--_press-paint',
  '--_press-paint-image',
  // A checkbox row's press image, which an indicator that paints its own
  // press inherits. The row writes it from the press paint above.
  '--_indicator-press-image',
  // Transparent while the controller paints a checkbox row's press, so that
  // indicator skips its `:active` fill. The row's own press arms write it. A
  // theme author never sets it.
  '--_indicator-active-press',
  // A CheckboxList row's own press paint, handed to its checkbox's box:
  // written by the row's own press arms, never a value a theme author sets.
  '--_checkbox-row-press-paint',
  // Placement and swipe lifecycle values are private Toast behavior. A theme
  // author controls the surface transform/opacity as a whole, not these values.
  '--_toast-slide-y',
  '--_toast-swipe-y',
  '--_toast-swipe-exit-y',
  '--_toast-swipe-opacity',
  '--_toast-swipe-scale',
  // Set by each ChatMessage article from its own content and read as its
  // avatar's top margin, so the avatar lines up with a name row. Content
  // state, not a value a theme author sets.
  '--_chat-avatar-offset',
  // Indentation and row-spacing metrics: --tree-list-indent is the authorable
  // step, --_tree-indent the per-row distance TreeListItem computes from it.
  // --tree-list-row-gap is applied as half a padding-block on each row wrapper,
  // not as gap on the list, so no standard property on the tree-list target
  // maps onto it; a theme sets the var directly.
  '--tree-list-indent',
  '--_tree-indent',
  '--tree-list-row-gap',
  // Published by each treeitem while it has keyboard focus and read as its
  // row's z-index, so the focused row paints above the guide lines. Focus
  // state, not a value a theme author sets.
  '--_tree-focus-z',
  // Clipped on the ONE side each on-track connector segment faces the
  // indicator from — trailing above the node, leading below it, mirrored
  // again per axis. No standard property maps onto this purpose-based seam:
  // one clip must cover the segment and its pseudo-element fill together.
  '--step-connector-gap',
  // Composed into a single box-shadow list on the card, so neither maps 1:1
  // onto boxShadow — setting one through a derived entry would clobber the
  // other.
  '--_card-elevation',
  '--_card-ring',
  // The colour inside that composed ring, for a variant only a theme knows.
  // It is one component of one shadow in the list, so no standard property
  // maps onto it either — a theme sets it beside the fill it has to contrast.
  '--selectable-card-ring-color',
  // The spinner's ring is drawn as an SVG circle, so none of its five vars is
  // a CSS property of the element carrying the theme target: `width` and
  // `borderWidth` would name a box the ring is not, a `color` mapping would
  // take the label's text color with it, and the arc fraction is a pure
  // dash-length multiplier with no standard property to attach to. They are
  // public vars a theme sets directly under a size- or shade-variant key.
  '--spinner-diameter',
  '--spinner-stroke-width',
  '--spinner-color',
  '--spinner-track-color',
  '--spinner-arc-fraction',
  // Set by a PARENT component (e.g. the destructive dropdown/context menu
  // item) to recolor the two text lines it renders. A single standard `color`
  // property cannot map onto both lines, and the root color is not what they
  // control — a theme reaches them by setting the vars directly.
  '--_item-label-color',
  '--_item-description-color',
  // Set by an open row expansion on its row, read by that row's cells: 0, so
  // the panel below carries the divider. A theme's `borderBottomWidth` on
  // the row must not write it, or an open row would draw a divider again.
  '--_table-open-row-divider-width',
]);

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('component CSS vars are documented and themeable', () => {
  const components = discoverComponents();

  for (const {dir, sourceVars, docVars, docDerived} of components) {
    const crossVars = new Set(CROSS_COMPONENT_VARS[dir] || []);
    it(`${dir}: all source vars are in doc file`, () => {
      const undocumented = sourceVars.filter(
        v =>
          !docVars.includes(v) &&
          !crossVars.has(v) &&
          !PRIVATE_SYSTEM_VARS.has(v),
      );
      expect(
        undocumented,
        `${dir} has undocumented CSS vars in source: ${undocumented.join(', ')}. ` +
          `Add them to ${dir}.doc.mjs theming.vars[] and add a derived[] ` +
          `entry mapping the standard CSS property to the internal var.`,
      ).toEqual([]);
    });

    it(`${dir}: documented vars have derived entries for theming`, () => {
      // Every var that maps to a standard CSS property should have a
      // derived entry so theme authors can write standard CSS.
      const derivedVarNames = new Set(docDerived.flatMap(d => d.vars || []));
      const derivedExpands = docDerived
        .filter(d => d.expand)
        .map(d => d.expand);
      const hasContainerExpand = derivedExpands.includes('container');

      const missingDerived = docVars.filter(varName => {
        // Cross-component vars are handled by the owning component
        if (crossVars.has(varName)) {
          return false;
        }
        // Check if this var is covered by a derived entry
        if (derivedVarNames.has(varName)) {
          return false;
        }
        // Container expansion covers padding-related vars
        if (hasContainerExpand && varName.includes('padding')) {
          return false;
        }
        return true;
      });

      // Everything that is not explicitly classified as unmappable must have
      // a derived[] entry. (This was a `/radius|padding/` name test, which
      // exempted any var whose name lacked those words.)
      const themeableVars = missingDerived.filter(
        v => !VARS_WITHOUT_DERIVED_MAPPING.has(v),
      );

      expect(
        themeableVars,
        `${dir} has vars that should be themeable via derived[]: ${themeableVars.join(', ')}. ` +
          `Add derived[] entries in ${dir}.doc.mjs mapping standard CSS ` +
          `properties (borderRadius, padding) to these internal vars — or, if ` +
          `no standard property maps onto them, add them to ` +
          `VARS_WITHOUT_DERIVED_MAPPING with the reason.`,
      ).toEqual([]);
    });
  }
});

describe('derivedVarRegistry ↔ doc file consistency', () => {
  const components = discoverComponents();

  for (const {dir, docDerived, docTargetKeys} of components) {
    const mapped = DIR_TO_REGISTRY_KEY[dir];
    if (!mapped || docDerived.length === 0) {
      continue;
    }
    const keys = [mapped].flat();
    const key = keys.join(', ');

    it(`${dir} (${key}): registry matches doc derived`, () => {
      for (const k of keys) {
        expect(derivedVarRegistry[k]).toBeDefined();
      }
      expect(keys.flatMap(k => derivedVarRegistry[k] ?? [])).toEqual(
        docDerived,
      );
    });

    // generateThemeRules looks the registry up by the theme's components key,
    // so a key that is not one of the doc's targets never expands.
    it(`${dir} (${key}): registry key is a documented theming target`, () => {
      for (const k of keys) {
        expect(docTargetKeys).toContain(k);
      }
    });
  }

  // Catch new doc files with derived that have no registry key mapping
  it('every doc with theming.derived has a registry mapping', () => {
    const missing: string[] = [];
    for (const {dir, docDerived} of components) {
      if (docDerived.length === 0) {
        continue;
      }
      const mapped = DIR_TO_REGISTRY_KEY[dir];
      if (!mapped) {
        missing.push(
          `${dir}: has theming.derived but no DIR_TO_REGISTRY_KEY mapping. ` +
            `Add the mapping and a derivedVarRegistry entry.`,
        );
      } else {
        for (const key of [mapped].flat()) {
          if (!derivedVarRegistry[key]) {
            missing.push(
              `${dir} (${key}): has theming.derived but no derivedVarRegistry entry.`,
            );
          }
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('registry has no orphan entries', () => {
    const validKeys = new Set(Object.values(DIR_TO_REGISTRY_KEY).flat());
    const orphans = Object.keys(derivedVarRegistry).filter(
      k => !validKeys.has(k),
    );
    expect(orphans).toEqual([]);
  });
});

describe('getDerivedVars', () => {
  it('returns matching entries for card borderRadius', () => {
    const result = getDerivedVars('card', 'borderRadius');
    expect(result).toHaveLength(1);
    expect(result[0].vars).toEqual(['--_card-radius']);
  });

  it('returns empty for unknown component', () => {
    expect(getDerivedVars('unknown', 'borderRadius')).toEqual([]);
  });

  it('does not resolve removed target aliases', () => {
    expect(getDerivedVars('hovercard', 'borderRadius')).toEqual([]);
    expect(getDerivedVars('textarea', 'paddingInline')).toEqual([]);
    expect(getDerivedVars('progressbar-mark', 'width')).toEqual([]);
  });

  it('returns empty for unregistered property', () => {
    expect(getDerivedVars('card', 'color')).toEqual([]);
  });

  it('marks text-area paddingInline as replacing the source property', () => {
    const result = getDerivedVars('text-area', 'paddingInline');
    expect(result).toHaveLength(1);
    expect(result[0].vars).toEqual(['--_textarea-inline-padding']);
    expect(result[0].replaces).toBe(true);
  });

  it('marks icon width and height as replacing the source property', () => {
    // spec:AST-087 FR10: the glyph reads these vars for its dimension, so a
    // raw width/height beside them would only compete with its size styles.
    for (const [property, varName] of [
      ['width', '--_icon-width'],
      ['height', '--_icon-height'],
    ]) {
      const result = getDerivedVars('icon', property);
      expect(result).toHaveLength(1);
      expect(result[0].vars).toEqual([varName]);
      expect(result[0].replaces).toBe(true);
    }
  });

  it('marks progress-bar-mark width and height as replacing the source property', () => {
    for (const [property, varName] of [
      ['width', '--_progressbar-mark-width'],
      ['height', '--_progressbar-mark-height'],
    ]) {
      const result = getDerivedVars('progress-bar-mark', property);
      expect(result).toHaveLength(1);
      expect(result[0].vars).toEqual([varName]);
      expect(result[0].replaces).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// Read check: a registered var nothing reads is a dead theming knob
// ---------------------------------------------------------------------------

/**
 * Every source file under packages/core/src, concatenated once.
 *
 * `--_popover-radius` shipped documented and registered while `usePopover`
 * hardcoded its radius, so `popover: {borderRadius}` set a var no element ever
 * read. Sync between source, docs and registry cannot catch that: the three
 * agreed with each other, and none of them required a reader.
 */
function readAllSource(dir: string): string {
  let out = '';
  for (const entry of readdirSync(dir, {withFileTypes: true})) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      out += readAllSource(path);
    } else if (
      (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) &&
      !entry.name.includes('.test.') &&
      !entry.name.endsWith('.d.ts')
    ) {
      out += readFileSync(path, 'utf-8');
    }
  }
  return out;
}

describe('registered derived vars are read by component styles', () => {
  const source = readAllSource(SRC_DIR);

  for (const [component, {root}] of Object.entries(inlineSideVars)) {
    for (const varName of root?.vars ?? []) {
      it(`${component}: inline side ${varName} is read via var()`, () => {
        expect(
          source.includes(`var(${varName})`) ||
            source.includes(`var(${varName},`),
          `${varName} takes a side of \`${component}\`'s padding, but no ` +
            `component reads it.`,
        ).toBe(true);
      });
    }
  }

  for (const [component, entries] of Object.entries(derivedVarRegistry)) {
    for (const varName of entries.flatMap(e => e.vars ?? [])) {
      it(`${component}: ${varName} is read via var()`, () => {
        expect(
          source.includes(`var(${varName})`) ||
            source.includes(`var(${varName},`),
          `${varName} is registered as the derived var for a CSS property on ` +
            `\`${component}\`, but no component reads it. A theme setting that ` +
            `property would write a var nothing consumes. Read it in the ` +
            `element's StyleX styles, or drop the derived entry.`,
        ).toBe(true);
      });
    }
  }
});
