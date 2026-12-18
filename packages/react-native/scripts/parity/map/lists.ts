// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web-parity entries: Item, List, Table, TreeList, Collapsible, OverflowList, Outline. Core: each folder's own stylex
 * (TableSelectionToolbar is a core Toolbar, so a Section); React Native: Item/Item.styles.ts (rows of List and TreeList),
 * List, TreeList, Collapsible, Outline and Table's one table.
 */
import type {ParityEntry} from '../compare';

const ITEM = 'Item/Item.tsx';
const SWIPE = 'Swipe/SwipeActionsLayer.tsx';
const I = 'Item/Item.styles.ts#useItemStyles';
const L = 'List/List.styles.ts#useListStyles';
const LI = 'List/ListItem.styles.ts#useListItemStyles';
const TL = 'TreeList/TreeList.styles.ts#useTreeListStyles';
const TLI = 'TreeList/TreeListItem.tsx';
const C = 'Collapsible/Collapsible.tsx';
const RC = 'Collapsible/Collapsible.styles.ts#useCollapsibleStyles';
const O = 'Outline/Outline.tsx';
const RO = 'Outline/Outline.styles.ts#useOutlineStyles';
const T = 'Table/Table.styles.ts#useTableStyles';
const TS =
  'Table/TableSelectionToolbar.styles.ts#useTableSelectionToolbarStyles';
const DENSITIES = ['compact', 'balanced', 'spacious'] as const;
const SWIPE_VARIANTS = ['neutral', 'accent', 'destructive'] as const;
const capital = (word: string) => word[0]!.toUpperCase() + word.slice(1);
const STRIPE = ':nth-child(even of :not([data-expansion-panel]))';
const HOVER =
  ':hover:where(:not(:disabled,[aria-disabled="true"])) @media (hover: hover)';

const itemRowFixed: Record<
  (typeof DENSITIES)[number],
  Record<string, string> | undefined
> = {
  compact: {gap: '$space.s1_5'},
  balanced: undefined,
  spacious: {gap: '$space.s3'},
};

export const LISTS_ENTRIES: readonly ParityEntry[] = [
  // ── Item (and every ListItem row) ────────────────────────────────────────────────────────────────────────────────
  ...DENSITIES.map((density): ParityEntry => ({
    component: 'Item (ListItem rows)',
    part: 'row',
    variant: `rest, density=${density}`,
    core: [`${ITEM}#styles.root`, `${ITEM}#densityStyles.${density}`],
    rn: [`${I}.root`, `${I}.density.${density}`],
    ...(itemRowFixed[density] ? {fixed: itemRowFixed[density]} : null),
  })),
  {
    component: 'Item (ListItem rows)',
    part: 'row',
    variant: 'highlighted',
    core: [`${ITEM}#styles.root`, `${ITEM}#styles.highlighted`],
    rn: [`${I}.root`, `${I}.highlighted`],
    only: ['backgroundColor'],
  },
  {
    component: 'Item (ListItem rows)',
    part: 'row',
    variant: 'selected',
    core: [`${ITEM}#styles.root`, `${ITEM}#styles.selected`],
    rn: [`${I}.root`, `${I}.selected`],
    only: ['backgroundColor'],
  },
  {
    component: 'Item (ListItem rows)',
    part: 'label',
    variant: 'rest',
    core: [`${ITEM}#styles.label`],
    rn: [`${I}.label`],
    only: ['font', 'color'],
  },
  {
    component: 'Item (ListItem rows)',
    part: 'description',
    variant: 'rest',
    core: [`${ITEM}#styles.description`],
    rn: [`${I}.description`],
    only: ['font', 'color'],
  },
  {
    component: 'Item (ListItem rows)',
    part: 'label',
    variant: 'disabled',
    core: [`${ITEM}#styles.label`, `${ITEM}#styles.disabledContent`],
    rn: [`${I}.label`, `${I}.disabledWords`],
    only: ['color', 'opacity'],
    deliberate: {color: 'noOpacityDisabled', opacity: 'noOpacityDisabled'},
  },
  {
    component: 'Item (ListItem rows)',
    part: 'inline label and description',
    variant: 'rest',
    core: [`${ITEM}#styles.inlineContent`],
    rn: [`${I}.inline`],
    only: ['gap'],
    fixed: {gap: '$space.s2'},
  },
  ...SWIPE_VARIANTS.map((variant): ParityEntry => ({
    component: 'Item (ListItem rows)',
    part: 'swipe action',
    variant: `variant=${variant}`,
    core: [
      `${SWIPE}#styles.swipeEntry`,
      `${SWIPE}#swipeVariantStyles.${variant}`,
    ],
    rn: [
      `${I}.swipe.entry`,
      `${I}.swipe.fill.${variant}`,
      `${I}.swipe.entryLabel`,
      `${I}.swipe.ink.${variant}`,
    ],
    skip: ['borderColor'],
    ...(variant === 'destructive'
      ? {deliberate: {backgroundColor: 'textContrast' as const}}
      : null),
  })),
  {
    component: 'Item (ListItem rows)',
    part: 'swipe action',
    variant: 'disabled',
    core: [
      `${SWIPE}#styles.swipeEntry`,
      `${SWIPE}#swipeVariantStyles.accent`,
      `${SWIPE}#styles.swipeEntryDisabled`,
    ],
    rn: [
      `${I}.swipe.entry`,
      `${I}.swipe.disabledFill`,
      `${I}.swipe.entryLabel`,
      `${I}.swipe.disabledInk`,
    ],
    // Core dims a disabled entry with `filter: opacity(0.5)` (not compared); React Native draws disabled colours.
    only: ['backgroundColor', 'color', 'opacity'],
    deliberate: {
      backgroundColor: 'noOpacityDisabled',
      color: 'noOpacityDisabled',
    },
  },
  ...SWIPE_VARIANTS.map((variant): ParityEntry => ({
    component: 'Item (ListItem rows)',
    part: 'swipe panel (wears its outermost action)',
    variant: `outermost variant=${variant}`,
    core: [
      `${SWIPE}#styles.swipeOuterEntry`,
      `${SWIPE}#swipeVariantStyles.${variant}`,
    ],
    rn: [`${I}.swipe.panel`, `${I}.swipe.fill.${variant}`],
    only: ['backgroundColor'],
    ...(variant === 'destructive'
      ? {deliberate: {backgroundColor: 'textContrast' as const}}
      : null),
  })),
  {
    component: 'Item (ListItem rows)',
    part: 'swipe actions backdrop',
    variant: 'rest',
    core: [`${SWIPE}#styles.swipeTrack`],
    rn: [`${I}.swipe.entriesRow`],
    only: ['backgroundColor'],
    fixed: {backgroundColor: '—'},
  },

  // ── List / ListItem ──────────────────────────────────────────────────────────────────────────────────────────────
  {
    component: 'List',
    part: 'header',
    variant: 'rest',
    core: ['List/List.tsx#styles.header'],
    rn: [`${L}.header`],
    only: ['marginBottom'],
    fixed: {marginBottom: '$space.s1'},
  },
  {
    component: 'List',
    part: 'row gap (React Native: each row after the first carries it as a top margin)',
    variant: 'no dividers',
    core: ['List/List.tsx#styles.list'],
    rn: [`${LI}.frame`, `${LI}.rowGap`],
    only: ['gap'],
    deliberate: {gap: 'structural'},
  },
  {
    component: 'List',
    part: 'row gap (React Native: each row after the first carries it as a top margin)',
    variant: 'hasDividers',
    core: ['List/List.tsx#styles.list', 'List/List.tsx#styles.withDividers'],
    rn: [`${LI}.frame`],
    only: ['gap'],
  },
  {
    component: 'List',
    part: 'divider (core: a bottom border on each row but the last; React Native: a hairline view above each row but the first)',
    variant: 'hasDividers',
    core: ['List/ListItem.tsx#styles.withDivider'],
    rn: [`${L}.divider`],
    only: [
      'borderBottomWidth',
      'borderBottomColor',
      'backgroundColor',
      'height',
    ],
    // The hairline is `size.borderWidth` tall in `color.border` (what core's border draws), as a fill.
    deliberate: {
      borderBottomWidth: 'structural',
      borderBottomColor: 'structural',
      backgroundColor: 'structural',
      height: 'structural',
    },
  },
  {
    component: 'List',
    part: 'row',
    variant: 'edge=bleed / hasDividers (square rows)',
    core: [`${ITEM}#styles.root`, 'List/ListItem.tsx#styles.edgeBleed'],
    rn: [`${I}.root`, `${I}.square`],
    only: ['borderRadius'],
  },

  // ── TreeList ─────────────────────────────────────────────────────────────────────────────────────────────────────
  ...DENSITIES.map((density): ParityEntry => ({
    component: 'TreeList',
    part: 'row (an Item)',
    variant: `rest, density=${density}`,
    core: [
      `${TLI}#styles.contentWrapper`,
      `${TLI}#densityStyles.${density}`,
      `${TLI}#styles.label`,
    ],
    // TreeList lays its own `rowInset` (core contentWrapper's `space.s2`) over Item's density padding.
    rn: [
      `${I}.root`,
      `${I}.density.${density}`,
      `${TL}.rowInset.${density}`,
      `${I}.label`,
    ],
    ...(density === 'spacious'
      ? {fixed: {...itemRowFixed.spacious, paddingInline: '$space.s3'}}
      : itemRowFixed[density]
        ? {fixed: itemRowFixed[density]}
        : null),
  })),
  ...DENSITIES.map((density): ParityEntry => ({
    component: 'TreeList',
    part: 'description',
    variant: `density=${density}`,
    core: [
      `${TLI}#descriptionSizeStyles.${density}`,
      `${TLI}#styles.description`,
    ],
    rn: [`${I}.description`],
    only: ['font', 'color'],
  })),
  {
    component: 'TreeList',
    part: 'row (an Item)',
    variant: 'selected',
    core: [`${TLI}#styles.contentWrapper`, `${TLI}#styles.selected`],
    rn: [`${I}.root`, `${I}.selected`],
    only: ['backgroundColor'],
  },
  {
    component: 'TreeList',
    part: 'label',
    variant: 'disabled',
    core: [`${TLI}#styles.label`, `${TLI}#styles.disabled`],
    rn: [`${I}.label`, `${I}.disabledWords`],
    only: ['color', 'opacity'],
    deliberate: {color: 'noOpacityDisabled', opacity: 'noOpacityDisabled'},
  },
  {
    component: 'TreeList',
    part: 'chevron box',
    variant: 'rest',
    core: [`${TLI}#styles.chevronContainer`],
    rn: [`${TL}.chevron`],
    // Glyph size and ink are the Icon's (`sm`, `secondary` = iconSecondary); core sets them as font-size/colour here.
    skip: ['font', 'color'],
    fixed: {height: '16', borderRadius: '—'},
  },
  {
    component: 'TreeList',
    part: 'line guide',
    variant: 'variant=lineGuides',
    core: ['TreeList/TreeListBranches.tsx#styles.verticalLine'],
    rn: [`${TL}.guide`],
    fixed: {backgroundColor: '$color.border', borderRadius: '—'},
  },
  {
    component: 'TreeList',
    part: 'header',
    variant: 'rest',
    core: ['TreeList/TreeList.tsx#styles.header'],
    rn: [`${TL}.header`],
    only: ['marginBottom'],
    fixed: {marginBottom: '$space.s1'},
  },
  {
    component: 'TreeList',
    part: 'row gap (core: half above and below each row; React Native: the whole gap above each row but the first)',
    variant: 'rest',
    core: [`${TLI}#styles.rowWrapper`],
    rn: [`${TL}.row`, `${TL}.rowGap`],
    only: ['paddingBlock'],
    deliberate: {paddingBlock: 'structural'},
  },

  // ── Collapsible / CollapsibleGroup ───────────────────────────────────────────────────────────────────────────────
  {
    component: 'Collapsible',
    part: 'trigger',
    variant: 'rest (no density)',
    core: [`${C}#styles.trigger`, `${C}#styles.triggerLabel`],
    rn: [`${RC}.trigger`, `${RC}.triggerContent`, `${RC}.words`],
    fixed: {
      gap: '$space.s2',
      borderRadius: '$radius.element',
      fontSize: '$font.body.size',
      lineHeight: '$font.body.leading',
      fontWeight: '$font.weight.medium',
    },
  },
  ...DENSITIES.map((density): ParityEntry => ({
    component: 'Collapsible',
    part: 'trigger',
    variant: `density=${density} (in a CollapsibleGroup)`,
    core: [
      `${C}#styles.trigger`,
      `${C}#densityStyles.trigger${capital(density)}`,
    ],
    rn: [`${RC}.trigger`, `${RC}.triggerDensity.${density}`],
    only: ['paddingBlock'],
  })),
  {
    component: 'Collapsible',
    part: 'trigger',
    variant: 'disabled',
    core: [`${C}#styles.trigger`, `${C}#styles.triggerDisabled`],
    rn: [`${RC}.trigger`, `${RC}.words`, `${RC}.wordsDisabled`],
    only: ['color', 'opacity'],
    deliberate: {color: 'noOpacityDisabled', opacity: 'noOpacityDisabled'},
  },
  {
    component: 'Collapsible',
    part: 'content',
    variant: 'open (no density)',
    core: [`${C}#styles.content`],
    rn: [`${RC}.content`],
    // Core sets body text on the region for inherited text; React Native content is the app's own views.
    only: ['paddingBlock'],
    fixed: {paddingTop: '—'},
  },
  ...DENSITIES.map((density): ParityEntry => ({
    component: 'Collapsible',
    part: 'content',
    variant: `open, density=${density} (in a CollapsibleGroup)`,
    core: [
      `${C}#styles.content`,
      `${C}#densityStyles.content${capital(density)}`,
    ],
    rn: [`${RC}.content`, `${RC}.contentDensity.${density}`],
    only: ['paddingBlock'],
    fixed: {paddingTop: '—'},
  })),
  {
    component: 'CollapsibleGroup',
    part: 'item divider',
    variant: 'divided (every item but the first)',
    core: [`${C}#styles.root`, `${C}#styles.divided`],
    rn: [`${RC}.root`, `${RC}.divider`],
    only: ['borderTopWidth', 'borderTopColor'],
  },

  // ── Outline ──────────────────────────────────────────────────────────────────────────────────────────────────────
  ...(['default', 'compact'] as const).map((density): ParityEntry => ({
    component: 'Outline',
    part: 'entry',
    variant: `rest, density=${density}, shallowest level`,
    core: [
      `${O}#styles.link`,
      `${O}#densityStyles.${density}`,
      `${O}#indentStyles.level1`,
    ],
    rn: [
      `${RO}.item`,
      `${RO}.density.${density}`,
      `${RO}.depth.0`,
      `${RO}.words`,
    ],
    fixed: {
      borderRadius: '$radius.inner',
      fontSize: '$font.supporting.size',
      lineHeight: '$font.supporting.leading',
      fontWeight: '$font.supporting.weight',
      ...(density === 'default' ? {paddingBlock: '$space.s1_5'} : null),
    },
  })),
  ...([1, 2, 3] as const).map((depth): ParityEntry => ({
    component: 'Outline',
    part: 'entry',
    variant: `indent, ${depth} level${depth > 1 ? 's' : ''} below the shallowest`,
    core: [`${O}#styles.link`, `${O}#indentStyles.level${depth + 1}`],
    rn: [`${RO}.item`, `${RO}.depth.${depth}`],
    only: ['paddingStart'],
    fixed: {paddingStart: `computed:space.s3 × ${depth + 1}`},
  })),
  {
    component: 'Outline',
    part: 'entry',
    variant: 'active',
    core: [`${O}#styles.link`, `${O}#styles.activeLink`],
    rn: [`${RO}.words`, `${RO}.activeWords`],
    only: ['color', 'fontWeight'],
    fixed: {fontWeight: '$font.weight.medium'},
  },
  {
    component: 'Outline',
    part: 'track',
    variant: 'rest',
    core: [`${O}#styles.dividerLine`],
    rn: [`${RO}.track`],
  },
  {
    component: 'Outline',
    part: 'active indicator',
    variant: 'rest',
    core: [`${O}#styles.indicator`],
    rn: [`${RO}.indicator`],
    // Core sizes it to the active entry with an anchor; React Native measures the entry and animates its height.
    skip: ['height'],
    fixed: {backgroundColor: '$color.accent'},
  },
  {
    component: 'Outline',
    part: 'entry list',
    variant: 'rest',
    core: [`${O}#styles.list`],
    rn: [`${RO}.list`],
    only: ['gap'],
    fixed: {gap: '—'},
  },
  {
    component: 'Outline',
    part: 'track to entries gap (React Native: the list’s start padding past the rule, as the track sits inside the list)',
    variant: 'rest',
    core: [`${O}#styles.root`],
    rn: [`${RO}.root`],
    only: ['gap'],
    deliberate: {gap: 'structural'},
  },

  // ── Table ────────────────────────────────────────────────────────────────────────────────────────────────────────
  ...DENSITIES.map((density): ParityEntry => ({
    component: 'Table (TableCell)',
    part: 'body cell',
    variant: `density=${density}`,
    core: [
      'Table/Table.tsx#tableStyles.base',
      `Table/TableCell.tsx#densityStyles.${density}`,
    ],
    rn: [`${T}.padding.${density}`, `${T}.words.${density}`],
    ...(density === 'compact'
      ? {
          fixed: {
            fontSize: '$font.supporting.size',
            lineHeight: '$font.supporting.leading',
            fontWeight: '$font.supporting.weight',
          },
        }
      : null),
  })),
  ...DENSITIES.map((density): ParityEntry => ({
    component: 'Table (TableHeaderCell)',
    part: 'header cell',
    variant: `density=${density}`,
    core: [
      'Table/Table.tsx#tableStyles.base',
      `Table/TableHeaderCell.tsx#densityStyles.${density}`,
      'Table/TableHeaderCell.tsx#headerStyles.cell',
    ],
    rn: [`${T}.padding.${density}`, `${T}.headerWords.${density}`],
    fixed:
      density === 'compact'
        ? {
            fontSize: '$font.supporting.size',
            lineHeight: '$font.supporting.leading',
          }
        : {fontSize: '$font.body.size', lineHeight: '$font.body.leading'},
  })),
  {
    component: 'Table (TableHeader)',
    part: 'header divider (core: per header cell; React Native: on the header row)',
    variant: 'rest',
    core: ['Table/TableHeaderCell.tsx#headerDividerStyles.cell'],
    rn: [`${T}.rowDivider`],
    only: ['borderBottomWidth', 'borderBottomColor'],
  },
  {
    component: 'Table (TableHeader)',
    part: 'header section',
    variant: 'rest',
    core: ['Table/Table.tsx#tableStyles.base'],
    rn: [`${T}.section`, `${T}.headerSection`],
    only: ['backgroundColor'],
  },
  {
    component: 'Table (TableRow)',
    part: 'row divider (core: per cell; React Native: on the row)',
    variant: 'dividers=rows',
    core: ['Table/TableCell.tsx#dividerRowStyles.cell'],
    rn: [`${T}.rowDivider`],
    only: ['borderBottomWidth', 'borderBottomColor'],
  },
  {
    component: 'Table (TableFooter)',
    part: 'rule above the footer (core: none; the last body row drops its divider)',
    variant: 'dividers=rows',
    core: [
      {
        ref: 'Table/TableCell.tsx#dividerRowStyles.cell',
        state: "[stylex.when.ancestor(':last-child', tableRowMarker)]",
      },
    ],
    rn: [`${T}.section`, `${T}.footerDivider`],
    only: ['borderTopWidth', 'borderTopColor', 'borderBottomWidth'],
  },
  {
    component: 'Table (TableCell)',
    part: 'column divider',
    variant: 'dividers=columns',
    core: ['Table/TableCell.tsx#dividerColumnStyles.cell'],
    rn: [`${T}.columnDivider`],
    only: ['borderEndWidth', 'borderEndColor'],
  },
  {
    component: 'Table (TableHeaderCell)',
    part: 'column divider',
    variant: 'dividers=columns',
    core: ['Table/TableHeaderCell.tsx#dividerColumnStyles.cell'],
    rn: [`${T}.columnDivider`],
    only: ['borderEndWidth', 'borderEndColor'],
  },
  {
    component: 'Table (TableRow)',
    part: 'row',
    variant: 'striped, even row',
    core: ['Table/TableRow.tsx#stripedRowStyles.row'],
    state: STRIPE,
    rn: [`${T}.row`, `${T}.striped`],
    only: ['backgroundColor'],
  },
  {
    component: 'Table (TableRow)',
    part: 'row',
    variant: 'hover (pointer)',
    core: ['Table/TableRow.tsx#hoverRowStyles.row'],
    state: HOVER,
    rn: [`${T}.row`, `${T}.hovered`],
    only: ['backgroundColor'],
  },
  ...(['section', 'muted', 'transparent'] as const).flatMap(variant =>
    (['sm', 'md', 'lg'] as const).map((size): ParityEntry => ({
      component: 'TableSelectionToolbar (a core Toolbar in a Section)',
      part: 'surface',
      variant: `variant=${variant}, size=${size}`,
      // Toolbar passes `paddingBlock={2}` to Section; Section's theme-default inline padding ends at `space.s4`
      // (Layout/container.stylex.ts `sectionInline`), read here through the padding table's step 4.
      core: [
        `Section/Section.tsx#variantStyles.${variant}`,
        'Layout/padding.stylex.ts#paddingBlockStyles.2',
        'Layout/padding.stylex.ts#paddingInlineStyles.4',
      ],
      rn: [`${TS}.root`, `${TS}.variant.${variant}`, `${TS}.size.${size}`],
      // Toolbar's member gap is a dynamic style (`gap={1}` → `space.s1`); React Native now draws `space.s1`.
      skip: ['gap'],
      fixed: {
        borderRadius: '$radius.container',
        ...(size === 'sm'
          ? {paddingBlock: '$space.s1', paddingInline: '$space.s2'}
          : size === 'md'
            ? {paddingBlock: '$space.s1_5', paddingInline: '$space.s3'}
            : null),
      },
    })),
  ),
];

/** Core folders of this family with no entry, and why (layout-only, or drawn by another entry). */
export const LISTS_UNAUDITED: Readonly<Record<string, string>> = {
  OverflowList:
    'Layout-only: the only visual decision is the `gap` spacing step (core `gapStyles`), which React Native applies from the same prop through Stack’s spaceValue in OverflowList.tsx, not a style leaf; no colour, border, radius, padding or type.',
};
