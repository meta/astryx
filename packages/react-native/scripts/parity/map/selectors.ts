// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web-parity entries: Selector, MultiSelector, ComplexSelector, Typeahead, Tokenizer, PowerSearch, CommandPalette, FileInput, Token.
 * The selector trigger's bordered box is the field box (map/field.ts); these entries cover what each selector adds on
 * top of it (core `triggerContainer` padding, the secondary/ghost variants, the value words), the option panel (rows,
 * headings, empty message), the token pill and the palette/file-input parts. Option rows are B06 Item drawn inside a
 * selector press target (Selector/internal/OptionList.tsx), so row entries read Item's frame leaves.
 */
import type {ParityEntry} from '../compare';

const W = 'Field/inputStyles.stylex.ts#inputWrapperStyles';
const F = 'Field/Field.styles.ts#useFieldStyles';
const ITEM = 'Item/Item.styles.ts#useItemStyles';
const SEL = 'Selector/Selector.tsx#styles';
const S = 'Selector/Selector.styles.ts#useSelectorStyles';
const M = 'MultiSelector/MultiSelector.tsx#styles';
const MS = 'MultiSelector/MultiSelector.styles.ts#useMultiSelectorStyles';
const CX = 'ComplexSelector/ComplexSelector.tsx#styles';
const CXS =
  'ComplexSelector/ComplexSelector.styles.ts#useComplexSelectorStyles';
const BT = 'Typeahead/BaseTypeahead.tsx#styles';
const BTI = 'Typeahead/BaseTypeahead.tsx#itemSizeStyles';
const BTS = 'Typeahead/BaseTypeahead.styles.ts#useBaseTypeaheadStyles';
const TA = 'Typeahead/Typeahead.styles.ts#useTypeaheadStyles';
const TI = 'Typeahead/TypeaheadItem.tsx#styles';
const TK = 'Tokenizer/Tokenizer.tsx#styles';
const TKS = 'Tokenizer/Tokenizer.styles.ts#useTokenizerStyles';
const PS = 'PowerSearch/PowerSearch.styles.ts#usePowerSearchStyles';
/** Core's touch sheets (from the vendored core source; the pinned package has no PowerSearchBottomSheet). */
const TKB = 'upstream:Tokenizer/TokenizerBottomSheet.tsx#styles';
const PSB = 'upstream:PowerSearch/PowerSearchBottomSheet.tsx#styles';
const SS = 'internal/searchSheet.styles.ts#useSearchSheetStyles';
const BSS = 'BottomSheet/BottomSheet.styles.ts#useBottomSheetStyles';
const CP = 'CommandPalette';
const FI = 'FileInput/FileInput.tsx#styles';
const FIS = 'FileInput/FileInput.styles.ts#useFileInputStyles';
const TO = 'Token/Token.tsx';
const TOS = 'Token/Token.styles.ts#useTokenStyles';

const SIZES = ['sm', 'md', 'lg'] as const;
const VARIANTS = ['secondary', 'ghost'] as const;
const STATUSES = ['error', 'warning', 'success'] as const;
const HUES = [
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'cyan',
  'blue',
  'purple',
  'pink',
  'gray',
] as const;
const cap = (word: string) => word[0]!.toUpperCase() + word.slice(1);

/** The panel's rows: the selector press target around a static Item at its balanced frame (SELECTOR_ROW_DENSITY). */
const ROW = [`${S}.row`, `${ITEM}.root`, `${ITEM}.density.balanced`];
/** Core pads the listbox `space.s1` all round; here the panel pads the block and each child carries the inline inset. */
const panelInset = {paddingInline: 'structural'} as const;

// Option-row words: the row owner lays its own label type over Item's label (ItemLabelStyleContext) and its own padding
// over Item's density frame (ItemInlineInsetContext), both in Item/internal/inlineInset.ts.

function selectorTrigger(
  component: string,
  container: string,
  sizeRef: (size: string) => string,
  variantRef: (variant: string) => string,
): ParityEntry[] {
  return [
    ...SIZES.map((size): ParityEntry => ({
      component,
      part: 'trigger box (selector padding over the field box)',
      variant: `variant=input, size=${size}`,
      core: [`${W}.base`, container, sizeRef(size)],
      rn: [`${F}.box`, `${F}.boxSize.${size}`, `${S}.variant.input`],
      // Block padding and height are the field box's (map/field.ts, touchHeight); the words are the value text's entry.
      skip: ['paddingBlock', 'height', 'font', 'color'],
      fixed: {paddingInline: '$space.s2'},
    })),
    ...VARIANTS.map((variant): ParityEntry => ({
      component,
      part: 'trigger box (selector padding over the field box)',
      variant: `variant=${variant}, size=md`,
      core: [`${W}.base`, container, sizeRef('md'), variantRef(variant)],
      rn: [`${F}.box`, `${F}.boxSize.md`, `${S}.variant.${variant}`],
      skip: ['paddingBlock', 'height', 'font', 'color'],
      fixed: {
        paddingInline: '$space.s2',
        borderWidth: '$size.borderWidth',
        borderColor: 'transparent',
      },
    })),
    ...VARIANTS.map((variant): ParityEntry => ({
      component,
      part: 'trigger box (selector padding over the field box)',
      variant: `variant=${variant}, disabled`,
      core: [
        `${W}.base`,
        container,
        sizeRef('md'),
        variantRef(variant),
        `${W}.disabled`,
      ],
      rn: [
        `${F}.box`,
        `${F}.boxSize.md`,
        `${S}.variant.${variant}`,
        `${F}.boxDisabled`,
        `${S}.variantDisabled.${variant}`,
      ],
      only: [
        'backgroundColor',
        'borderColor',
        'borderWidth',
        'opacity',
        'boxShadow',
      ],
      deliberate:
        variant === 'secondary'
          ? {backgroundColor: 'noOpacityDisabled', opacity: 'noOpacityDisabled'}
          : {opacity: 'noOpacityDisabled'},
      fixed: {borderWidth: '$size.borderWidth'},
    })),
    {
      component,
      part: 'value words',
      variant: 'variant=input, rest',
      core: [container, sizeRef('md')],
      rn: [`${S}.valueText`],
      // Core sets only the size (the weight stays normal), so the role's implied weight is not compared here.
      only: ['fontSize', 'color'],
      fixed: {fontSize: '$font.body.size'},
    },
    ...VARIANTS.map((variant): ParityEntry => ({
      component,
      part: 'value words',
      variant: `variant=${variant}, rest`,
      core: [container, sizeRef('md'), variantRef(variant)],
      rn: [`${S}.valueText`, `${S}.variantText.${variant}`],
      only: ['fontSize', 'fontWeight', 'color'],
      fixed: {fontSize: '$font.body.size', fontWeight: '$font.body.weight'},
    })),
    {
      component,
      part: 'value words',
      variant: 'placeholder',
      core: [
        container,
        `${container.replace(/\.[^.]+$/, '')}.${component === 'ComplexSelector' ? 'placeholder' : 'triggerPlaceholder'}`,
      ],
      rn: [`${S}.valueText`, `${S}.placeholderText`],
      only: ['color'],
    },
    {
      component,
      part: 'value words',
      variant: 'disabled',
      core: [container, `${W}.disabled`],
      rn: [`${S}.valueText`, `${S}.disabledText`],
      only: ['color', 'opacity'],
      deliberate: {color: 'noOpacityDisabled', opacity: 'noOpacityDisabled'},
    },
  ];
}

const SELECTOR_ENTRIES: ParityEntry[] = [
  ...selectorTrigger(
    'Selector',
    `${SEL}.triggerContainer`,
    size => `Selector/Selector.tsx#sizeStyles.${size}`,
    variant => `${SEL}.trigger${cap(variant)}`,
  ),
  {
    component: 'Selector',
    part: 'trigger parts (start icon, value, spinner)',
    variant: 'rest',
    core: [`${SEL}.trigger`],
    rn: [`${S}.trigger`],
    only: ['gap'],
    fixed: {gap: '$space.s1_5'},
  },
  {
    component:
      'Selector (option panel: Selector, MultiSelector, Typeahead, PowerSearch)',
    part: 'listbox padding',
    variant: 'rest',
    core: [`${SEL}.dropdown`],
    rn: [`${S}.panel`],
    deliberate: panelInset,
  },
  {
    component:
      'Selector (option panel: Selector, MultiSelector, Typeahead, PowerSearch)',
    part: 'section heading',
    variant: 'rest',
    core: [`${SEL}.sectionHeading`],
    rn: [`${S}.heading`],
    fixed: {paddingTop: '$space.s2', paddingInline: '$space.s3'},
  },
  {
    component:
      'Selector (option panel: Selector, MultiSelector, Typeahead, PowerSearch)',
    part: 'empty message',
    variant: 'rest',
    core: [`${SEL}.emptyState`],
    rn: [`${S}.empty`],
    // Core sets only the size (normal weight), so the role's implied leading/weight is not compared.
    only: ['fontSize', 'color', 'padding'],
    fixed: {fontSize: '$font.body.size', paddingBlock: '$space.s2'},
  },
  ...SIZES.map((size): ParityEntry => ({
    component: 'Selector',
    part: 'option row',
    variant: `rest, size=${size}`,
    core: [`${SEL}.item`, `Selector/Selector.tsx#itemSizeStyles.${size}`],
    rn: ROW,
    skip: ['font', 'color'],
    deliberate:
      size === 'lg'
        ? {height: 'touchHeight'}
        : {paddingBlock: 'touchHeight', height: 'touchHeight'},
    ...(size === 'sm'
      ? {fixed: {gap: '$space.s1_5'}}
      : size === 'lg'
        ? {fixed: {padding: '$space.s3', gap: '$space.s3'}}
        : null),
  })),
  {
    component: 'Selector',
    part: 'option row words',
    variant: 'rest',
    core: [`${SEL}.item`],
    rn: [`${ITEM}.label`, `${S}.optionLabel`],
    // Core sets only the size (normal weight), so the role's implied weight is not compared.
    only: ['fontSize', 'lineHeight', 'color'],
    fixed: {fontSize: '$font.body.size', lineHeight: '$font.body.leading'},
  },
  {
    component: 'Selector',
    part: 'option row words',
    variant: 'selected (single choice)',
    core: [`${SEL}.item`, `${SEL}.itemSelected`],
    rn: [`${ITEM}.label`, `${S}.optionLabelMedium`],
    only: ['font', 'color'],
    fixed: {
      fontSize: '$font.body.size',
      lineHeight: '$font.body.leading',
      fontWeight: '$font.body.weight',
    },
  },
  {
    component: 'Selector',
    part: 'option row',
    variant: 'selected (single choice)',
    core: [`${SEL}.item`, `${SEL}.itemSelected`],
    rn: ROW,
    only: ['backgroundColor'],
    fixed: {backgroundColor: '$color.accentMuted'},
  },
  {
    component: 'Selector',
    part: 'option row',
    variant: 'highlighted (keyboard or hover)',
    core: [`${SEL}.item`, `${SEL}.itemHighlighted`],
    rn: ROW,
    only: ['backgroundColor'],
    deliberate: {backgroundColor: 'noHover'},
  },
  {
    component: 'Selector',
    part: 'option row words',
    variant: 'disabled',
    core: [`${SEL}.item`, `${SEL}.itemDisabled`],
    rn: [`${ITEM}.label`, `${ITEM}.disabledWords`],
    only: ['color', 'opacity'],
    deliberate: {color: 'noOpacityDisabled', opacity: 'noOpacityDisabled'},
  },
];

const MULTI_ENTRIES: ParityEntry[] = [
  ...selectorTrigger(
    'MultiSelector',
    `${M}.triggerContainer`,
    size => `Field/inputStyles.stylex.ts#selectorTriggerRowStyles.${size}`,
    variant => `${M}.trigger${cap(variant)}`,
  ),
  {
    component: 'MultiSelector',
    part: 'value words',
    variant: 'leading',
    core: [`${M}.triggerContainer`],
    rn: [`${S}.valueText`],
    only: ['lineHeight'],
    fixed: {lineHeight: '$font.body.leading'},
  },
  {
    component: 'MultiSelector',
    part: 'badges row',
    variant: 'rest',
    core: [`${M}.triggerBadges`],
    rn: [`${S}.valueRow`],
    only: ['gap'],
  },
  {
    component: 'MultiSelector',
    part: '"+N" overflow words',
    variant: 'rest',
    core: [`${M}.triggerOverflow`],
    rn: [`${MS}.more`],
    only: ['font', 'color'],
    fixed: {
      fontSize: '$font.supporting.size',
      lineHeight: '$font.supporting.leading',
      fontWeight: '$font.supporting.weight',
    },
  },
  {
    component: 'MultiSelector',
    part: 'listbox padding',
    variant: 'rest',
    core: [`${M}.dropdown`],
    rn: [`${S}.panel`],
    deliberate: panelInset,
  },
  {
    component: 'MultiSelector',
    part: 'section heading',
    variant: 'rest',
    core: [`${M}.sectionHeading`],
    rn: [`${S}.heading`],
    fixed: {paddingTop: '$space.s2', paddingInline: '$space.s3'},
  },
  {
    component: 'MultiSelector',
    part: 'empty message',
    variant: 'rest',
    core: [`${M}.emptyState`],
    rn: [`${S}.empty`],
    only: ['fontSize', 'color', 'padding'],
    fixed: {fontSize: '$font.body.size', paddingBlock: '$space.s2'},
  },
  ...SIZES.map((size): ParityEntry => ({
    component: 'MultiSelector',
    part: 'option row',
    variant: `rest, size=${size}`,
    core: [
      `${M}.item`,
      `MultiSelector/MultiSelector.tsx#itemSizeStyles.${size}`,
    ],
    rn: size === 'sm' ? [...ROW, `${S}.multiRowSm`] : ROW,
    skip: ['font', 'color'],
    deliberate:
      size === 'lg'
        ? {height: 'touchHeight'}
        : {paddingBlock: 'touchHeight', height: 'touchHeight'},
    ...(size === 'sm'
      ? {fixed: {gap: '$space.s1_5', paddingInline: '$space.s2'}}
      : size === 'lg'
        ? {fixed: {padding: '$space.s3', gap: '$space.s3'}}
        : null),
  })),
  {
    component: 'MultiSelector',
    part: 'select-all row',
    variant: 'size=md',
    core: [
      `${M}.selectAllWrapper`,
      'MultiSelector/MultiSelector.tsx#selectAllSizeStyles.md',
    ],
    rn: ROW,
    only: ['paddingInline', 'paddingBlock', 'gap'],
    deliberate: {paddingBlock: 'touchHeight'},
  },
  {
    component: 'MultiSelector',
    part: 'option row words',
    variant: 'rest',
    core: [`${M}.item`],
    rn: [`${ITEM}.label`, `${S}.optionLabelMedium`],
    only: ['font', 'color'],
    fixed: {
      fontSize: '$font.body.size',
      lineHeight: '$font.body.leading',
      fontWeight: '$font.body.weight',
    },
  },
  {
    component: 'MultiSelector',
    part: 'option row words',
    variant: 'disabled',
    core: [`${M}.item`, `${M}.itemDisabled`],
    rn: [`${ITEM}.label`, `${ITEM}.disabledWords`],
    only: ['color', 'opacity'],
    deliberate: {opacity: 'noOpacityDisabled'},
  },
];

const COMPLEX_ENTRIES: ParityEntry[] = [
  ...selectorTrigger(
    'ComplexSelector',
    `${CX}.triggerContainer`,
    size => `${CX}.${size}`,
    variant => `${CX}.trigger${cap(variant)}`,
  ),
  {
    component: 'ComplexSelector',
    part: 'panel content',
    variant: 'rest',
    core: [`${CX}.content`],
    rn: [`${CXS}.content`],
  },
];

const TYPEAHEAD_ENTRIES: ParityEntry[] = [
  ...[
    ['BaseTypeahead', BTS],
    ['Typeahead', TA],
  ].flatMap(([component, table]): ParityEntry[] => [
    {
      component: component!,
      part: 'input words',
      variant: 'rest',
      core: [`${BT}.input`],
      rn: [`${table}.input`],
      only: ['font', 'color', 'backgroundColor'],
      // Both inputs take no lineHeight on iOS single-line inputs (audit D1; BaseTypeahead through
      // theme/typography singleLineInputText): UITextField would set the typed line low.
      deliberate: {lineHeight: 'nativeText' as const},
    },
    {
      component: component!,
      part: 'input words',
      variant: 'placeholder',
      core: [{ref: `${BT}.input`, pseudo: '::placeholder'}],
      rn: [`${table}.placeholder`],
      only: ['color'],
    },
    {
      component: component!,
      part: 'input words',
      variant: 'disabled',
      core: [`${BT}.input`, `${BT}.inputDisabled`],
      rn: [`${table}.input`, `${table}.inputDisabled`],
      only: ['color'],
      deliberate: {color: 'noOpacityDisabled'},
    },
  ]),
  {
    component: 'Typeahead',
    part: 'results listbox padding',
    variant: 'rest',
    core: [`${BT}.dropdown`],
    rn: [`${S}.panel`],
    deliberate: panelInset,
  },
  {
    component: 'Typeahead',
    part: 'group heading',
    variant: 'rest',
    core: [`${BT}.groupHeading`],
    rn: [`${S}.heading`, `${S}.typeaheadHeading`],
    fixed: {paddingInline: '$space.s3'},
  },
  {
    component: 'Typeahead',
    part: 'empty message',
    variant: 'rest',
    core: [`${BT}.emptyState`],
    rn: [`${S}.empty`, `${S}.typeaheadEmpty`],
    only: ['fontSize', 'color', 'padding'],
    fixed: {fontSize: '$font.body.size', paddingBlock: '$space.s2'},
  },
  ...SIZES.map((size): ParityEntry => ({
    component: 'Typeahead',
    part: 'result row',
    variant: `rest, size=${size}`,
    core: [`${BT}.item`, `${BTI}.${size}`, `${TI}.container`],
    rn: ROW,
    skip: ['font', 'color'],
    deliberate:
      size === 'lg'
        ? {height: 'touchHeight'}
        : {paddingBlock: 'touchHeight', height: 'touchHeight'},
    ...(size === 'sm'
      ? {fixed: {gap: '$space.s1_5'}}
      : size === 'lg'
        ? {fixed: {padding: '$space.s3', gap: '$space.s3'}}
        : null),
  })),
  {
    component: 'TypeaheadItem',
    part: 'label',
    variant:
      'rest (selected too: TypeaheadItem keeps its label at the normal weight)',
    core: [`${TI}.label`],
    rn: [`${ITEM}.label`, `${S}.optionLabel`],
    only: ['font', 'color'],
    fixed: {fontSize: '$font.body.size', lineHeight: '$font.body.leading'},
  },
  {
    component: 'TypeaheadItem',
    part: 'description',
    variant: 'rest',
    core: [`${TI}.description`],
    rn: [`${ITEM}.description`],
    only: ['font', 'color'],
  },
  {
    component: 'TypeaheadItem',
    part: 'label',
    variant: 'disabled',
    core: [`${TI}.label`, `${TI}.disabled`],
    rn: [`${ITEM}.label`, `${ITEM}.disabledWords`],
    only: ['color', 'opacity'],
    deliberate: {color: 'noOpacityDisabled', opacity: 'noOpacityDisabled'},
  },
];

const TOKENIZER_ENTRIES: ParityEntry[] = [
  {
    component: 'Tokenizer',
    part: 'token flow',
    variant: 'with tokens',
    core: [`${TK}.wrapper`],
    rn: [`${TKS}.flow`],
    // Core's wrapped-row gap is `calc(space.s1 - 1px)` (wrapperWithTokens), a computed value; the token gap is s1.
    only: ['columnGap'],
  },
  {
    component: 'Tokenizer',
    part: '"+N" overflow words',
    variant: 'rest',
    core: [`${TK}.overflowText`],
    rn: [`${TKS}.more`],
    only: ['font', 'color', 'paddingInline'],
    fixed: {paddingInline: '—'},
  },
  {
    component: 'Tokenizer',
    part: 'suggestion menu surface',
    variant: 'rest',
    core: ['Popover/usePopover.tsx#styles.surface', `${BT}.dropdown`],
    rn: [`${TKS}.menu`],
    fixed: {
      backgroundColor: '$color.backgroundCard',
      boxShadow: '$shadow.med',
      borderWidth: '$size.borderWidth',
    },
  },
  {
    component: 'Tokenizer',
    part: 'suggestion menu empty words',
    variant: 'rest',
    core: [`${BT}.emptyState`],
    rn: [`${TKS}.empty`],
    only: ['font', 'color', 'padding'],
    fixed: {padding: '$space.s2'},
  },
  ...SIZES.map((size): ParityEntry => ({
    component: 'Tokenizer',
    part: 'suggestion row',
    variant: `size=${size}`,
    core: [`${BT}.item`, `${BTI}.${size}`],
    rn: [
      `${ITEM}.root`,
      `${ITEM}.density.${size === 'sm' ? 'compact' : 'balanced'}`,
      ...(size === 'md' ? [`${TKS}.menuRowMd`] : []),
    ],
    ...(size === 'md' ? {fixed: {paddingBlock: '$space.s2'}} : null),
    // Label-only rows: Item's slot gap separates nothing here.
    skip: ['font', 'color', 'gap'],
  })),
];

/** Tokenizer's touch sheet (core main TokenizerBottomSheet): search row, rows, create row, busy row, footer. */
const TOKENIZER_SHEET_ENTRIES: ParityEntry[] = [
  {
    component: 'Tokenizer',
    part: 'sheet search row',
    variant: 'rest',
    core: [`${TKB}.searchRow`],
    rn: [`${SS}.searchRow`],
    only: ['padding'],
  },
  {
    component: 'Tokenizer',
    part: 'sheet search field (the shared input box at lg)',
    variant: 'rest',
    core: [`${W}.base`, `${TKB}.searchField`],
    rn: [`${F}.box`, `${F}.boxSize.lg`],
    only: [
      'backgroundColor',
      'borderWidth',
      'borderColor',
      'borderRadius',
      'height',
    ],
  },
  {
    component: 'Tokenizer',
    part: 'sheet checkbox row',
    variant: 'rest',
    core: [`${TKB}.row`],
    rn: [`${SS}.row`],
    only: ['height', 'padding', 'gap', 'borderRadius', 'backgroundColor'],
  },
  {
    component: 'Tokenizer',
    part: 'sheet create row',
    variant: 'rest',
    core: [`${TKB}.createRow`],
    rn: [`${SS}.createRow`],
    only: ['height', 'padding', 'gap'],
  },
  {
    component: 'Tokenizer',
    part: 'sheet busy row',
    variant: 'pending',
    core: [`${TKB}.pending`],
    rn: [`${SS}.pending`],
    only: ['height', 'padding'],
  },
  {
    component: 'Tokenizer',
    part: 'sheet footer (pinned)',
    variant: 'rest',
    core: [`${TKB}.footer`],
    rn: [`${BSS}.body.footer`],
    only: ['gap', 'paddingTop'],
  },
];

/** PowerSearch's touch sheet (core main PowerSearchBottomSheet): footer, choice rows, muted sections, the row value. */
const POWER_SEARCH_SHEET_ENTRIES: ParityEntry[] = [
  {
    component: 'PowerSearch',
    part: 'sheet footer (pinned)',
    variant: 'rest',
    core: [`${PSB}.footer`, `${PSB}.fixedFooter`],
    rn: [`${BSS}.body.footer`],
    only: ['gap', 'padding', 'backgroundColor'],
    skip: ['paddingBottom'],
    deliberate: {backgroundColor: 'pinnedSlot'},
  },
  {
    component: 'PowerSearch',
    part: 'sheet choice row (operator, enum value)',
    variant: 'rest',
    core: [`${PSB}.choiceRow`],
    rn: [`${SS}.choiceRow`],
    only: ['height', 'gap', 'paddingTop', 'paddingBottom', 'borderRadius'],
  },
  {
    component: 'PowerSearch',
    part: 'value step section (two sections)',
    variant: 'rest',
    core: [`${PSB}.controlSection`],
    rn: [`${SS}.controlSection`],
    only: ['padding', 'borderRadius', 'backgroundColor'],
  },
  {
    component: 'PowerSearch',
    part: 'Filters row value words',
    variant: 'rest',
    core: [`${PSB}.rowValue`],
    rn: [`${SS}.rowValue`],
    only: ['fontWeight'],
  },
];

const POWER_SEARCH_ENTRIES: ParityEntry[] = [
  {
    component: 'PowerSearch',
    part: 'query input words',
    variant: 'rest',
    core: [`${BT}.input`],
    rn: [`${PS}.input`],
    only: ['font', 'color', 'backgroundColor'],
    // iOS single-line inputs take no lineHeight (theme/typography singleLineInputText): UITextField would set the line low.
    deliberate: {lineHeight: 'nativeText'},
  },
  {
    component: 'PowerSearch',
    part: 'query input words',
    variant: 'placeholder',
    core: [{ref: `${BT}.input`, pseudo: '::placeholder'}],
    rn: [`${PS}.placeholder`],
    only: ['color'],
  },
  {
    component: 'PowerSearch',
    part: 'query input words',
    variant: 'disabled',
    core: [`${BT}.input`, `${BT}.inputDisabled`],
    rn: [`${PS}.input`, `${PS}.inputDisabled`],
    only: ['color'],
    deliberate: {color: 'noOpacityDisabled'},
  },
  {
    component: 'PowerSearch',
    part: 'result count',
    variant: 'rest',
    core: ['PowerSearch/PowerSearch.tsx#resultCountStyles.text'],
    rn: [`${PS}.count`],
    only: ['font', 'color'],
  },
  {
    component: 'PowerSearchToken',
    part: 'filter value words',
    variant: 'rest',
    core: ['PowerSearch/PowerSearchToken.tsx#tokenValueStyles.value'],
    rn: [
      'PowerSearch/PowerSearchToken.styles.ts#usePowerSearchTokenStyles.value',
    ],
    only: ['fontWeight'],
  },
  {
    component: 'PowerSearchFilterEditor',
    part: 'editor content',
    variant: 'rest',
    core: ['PowerSearch/PowerSearchEditPopover.tsx#styles.content'],
    rn: [
      'PowerSearch/PowerSearchFilterEditor.styles.ts#usePowerSearchFilterEditorStyles.root',
    ],
    only: ['padding'],
    fixed: {padding: '$space.s3'},
  },
];

const CPI = `${CP}/CommandPaletteItem.tsx#styles`;
const CPI_ROW = [
  `${ITEM}.root`,
  `${ITEM}.density.balanced`,
  `${CP}/CommandPaletteItem.styles.ts#useCommandPaletteItemStyles.root`,
];
const COMMAND_PALETTE_ENTRIES: ParityEntry[] = [
  {
    component: 'CommandPaletteInput',
    part: 'query row',
    variant: 'rest',
    core: [`${CP}/CommandPaletteInput.tsx#styles.wrapper`],
    rn: [`${CP}/CommandPalette.styles.ts#useCommandPaletteStyles.inputRow`],
    only: ['padding'],
    // Core's `space.s4` inline is split: `space.s2` on the row, `space.s2` on the bare field box inside it (next entry).
    deliberate: {paddingInline: 'structural'},
  },
  {
    component: 'CommandPaletteInput',
    part: 'query field (bare: the field box in its grouped look)',
    variant: 'rest',
    core: [`${CP}/CommandPaletteInput.tsx#styles.input`],
    rn: [`${F}.box`, `${F}.boxSize.md`, `${F}.boxGrouped`],
    only: [
      'backgroundColor',
      'borderWidth',
      'borderRadius',
      'boxShadow',
      'padding',
      'height',
    ],
    // The field box keeps its element minHeight and its inline padding (the rest of core's wrapper padding).
    deliberate: {paddingInline: 'structural', height: 'touchHeight'},
    fixed: {
      backgroundColor: '$color.backgroundSurface',
      borderWidth: '$size.borderWidth',
      borderRadius: '$radius.element',
    },
  },
  {
    component: 'CommandPaletteInput',
    part: 'query words',
    variant: 'rest',
    core: [`${CP}/CommandPaletteInput.tsx#styles.input`],
    rn: [
      `${CP}/CommandPaletteInput.styles.ts#useCommandPaletteInputStyles.input`,
    ],
    only: ['font', 'color', 'backgroundColor'],
    deliberate: {lineHeight: 'nativeText'},
  },
  {
    component: 'CommandPaletteInput',
    part: 'query words',
    variant: 'placeholder',
    core: [
      {
        ref: `${CP}/CommandPaletteInput.tsx#styles.input`,
        pseudo: '::placeholder',
      },
    ],
    rn: [
      `${CP}/CommandPaletteInput.styles.ts#useCommandPaletteInputStyles.placeholder`,
    ],
    only: ['color'],
  },
  {
    component: 'CommandPaletteInput',
    part: 'search glyph',
    variant: 'rest',
    core: [`${CP}/CommandPaletteInput.tsx#styles.icon`],
    rn: [
      `${CP}/CommandPaletteInput.styles.ts#useCommandPaletteInputStyles.adornment`,
    ],
    only: ['color'],
  },
  {
    component: 'CommandPaletteList',
    part: 'list',
    variant: 'rest',
    core: [`${CP}/CommandPaletteList.tsx#styles.list`],
    rn: [
      `${CP}/CommandPaletteList.styles.ts#useCommandPaletteListStyles.content`,
    ],
    fixed: {padding: '$space.s2'},
  },
  {
    component: 'CommandPaletteGroup',
    part: 'group',
    variant: 'rest',
    core: [`${CP}/CommandPaletteGroup.tsx#styles.group`],
    rn: [
      `${CP}/CommandPaletteGroup.styles.ts#useCommandPaletteGroupStyles.root`,
    ],
    fixed: {paddingTop: '—', gap: '—'},
  },
  {
    component: 'CommandPaletteGroup',
    part: 'heading',
    variant: 'rest',
    core: [`${CP}/CommandPaletteGroup.tsx#styles.heading`],
    rn: [
      `${CP}/CommandPaletteGroup.styles.ts#useCommandPaletteGroupStyles.heading`,
    ],
    fixed: {fontWeight: '$font.weight.semibold', paddingTop: '$space.s2'},
  },
  {
    component: 'CommandPaletteItem',
    part: 'row',
    variant: 'rest',
    core: [CPI + '.item'],
    rn: CPI_ROW,
    skip: ['font', 'color'],
    deliberate: {height: 'touchHeight'},
    fixed: {borderRadius: '$radius.element', paddingInline: '$space.s2'},
  },
  {
    component: 'CommandPaletteItem',
    part: 'row',
    variant: 'highlighted',
    core: [CPI + '.item', CPI + '.itemHighlighted'],
    rn: [...CPI_ROW, `${ITEM}.highlighted`],
    only: ['backgroundColor'],
  },
  {
    component: 'CommandPaletteItem',
    part: 'row',
    variant: 'selected',
    core: [CPI + '.item', CPI + '.itemSelected'],
    rn: [...CPI_ROW, `${ITEM}.selected`],
    only: ['backgroundColor'],
  },
  {
    component: 'CommandPaletteItem',
    part: 'row words',
    variant: 'rest',
    core: [CPI + '.item'],
    rn: [
      `${ITEM}.label`,
      `${CP}/CommandPaletteItem.styles.ts#useCommandPaletteItemStyles.words`,
    ],
    // Core sets only the size (normal weight), so the role's implied weight is not compared.
    only: ['fontSize', 'lineHeight', 'color'],
    fixed: {fontSize: '$font.body.size', lineHeight: '$font.body.leading'},
  },
  {
    component: 'CommandPaletteItem',
    part: 'row words',
    variant: 'disabled',
    core: [CPI + '.item', CPI + '.itemDisabled'],
    rn: [`${ITEM}.label`, `${ITEM}.disabledWords`],
    only: ['color', 'opacity'],
    deliberate: {color: 'noOpacityDisabled', opacity: 'noOpacityDisabled'},
  },
  {
    component: 'CommandPaletteEmpty',
    part: 'message',
    variant: 'rest',
    core: [`${CP}/CommandPaletteEmpty.tsx#styles.empty`],
    rn: [
      `${CP}/CommandPaletteEmpty.styles.ts#useCommandPaletteEmptyStyles.root`,
      `${CP}/CommandPaletteEmpty.styles.ts#useCommandPaletteEmptyStyles.words`,
    ],
    fixed: {paddingBlock: '$space.s6'},
  },
  {
    component: 'CommandPaletteFooter',
    part: 'footer',
    variant: 'rest',
    core: [`${CP}/CommandPaletteFooter.tsx#styles.footer`],
    rn: [
      `${CP}/CommandPaletteFooter.styles.ts#useCommandPaletteFooterStyles.root`,
    ],
    only: ['padding', 'borderWidth', 'borderColor', 'backgroundColor'],
    // Core draws the line above the footer as LayoutFooter's divider (CommandPalette.tsx `hasDivider`).
    deliberate: {borderTopWidth: 'structural', borderTopColor: 'structural'},
    fixed: {paddingInline: '$space.s3'},
  },
  {
    component: 'CommandPaletteFooter',
    part: 'footer words',
    variant: 'rest',
    core: [`${CP}/CommandPaletteFooter.tsx#styles.footer`],
    rn: [
      `${CP}/CommandPaletteFooter.styles.ts#useCommandPaletteFooterStyles.words`,
    ],
    only: ['font', 'color'],
  },
  {
    component: 'CommandPaletteFooter',
    part: 'hints row',
    variant: 'rest',
    core: [`${CP}/CommandPaletteFooter.tsx#styles.footer`],
    rn: [
      `${CP}/CommandPaletteFooter.styles.ts#useCommandPaletteFooterStyles.hints`,
    ],
    only: ['gap'],
    fixed: {columnGap: '$space.s3', rowGap: '$space.s1'},
  },
  {
    component: 'CommandPaletteFooter',
    part: 'hint (keys and words)',
    variant: 'rest',
    core: [`${CP}/CommandPaletteFooter.tsx#styles.hint`],
    rn: [
      `${CP}/CommandPaletteFooter.styles.ts#useCommandPaletteFooterStyles.hint`,
    ],
    only: ['gap'],
  },
];

const FILE_INPUT_ENTRIES: ParityEntry[] = [
  {
    component: 'FileInput',
    part: 'trigger box',
    variant: 'mode=input',
    core: [`${FI}.compact`],
    rn: [`${F}.box`, `${F}.boxSize.md`],
    deliberate: {paddingBlock: 'touchHeight'},
  },
  {
    component: 'FileInput',
    part: 'trigger box',
    variant: 'mode=dropzone',
    core: [`${FI}.dropzone`],
    rn: [`${F}.box`, `${F}.boxSize.md`, `${FIS}.dropzone`],
    // The field box's element minHeight is inert here: the dropzone's block padding already makes it taller.
    skip: ['height'],
    fixed: {paddingInline: '$space.s2'},
  },
  ...(['compact', 'dropzone'] as const).map((mode): ParityEntry => ({
    component: 'FileInput',
    part: 'trigger box',
    variant: `mode=${mode === 'compact' ? 'input' : 'dropzone'}, disabled`,
    core: [`${FI}.${mode}`, `${FI}.${mode}Disabled`],
    rn: [
      `${F}.box`,
      `${F}.boxSize.md`,
      ...(mode === 'dropzone' ? [`${FIS}.dropzone`] : []),
      `${F}.boxDisabled`,
    ],
    only: ['backgroundColor', 'borderColor', 'borderWidth', 'opacity'],
    deliberate: {
      backgroundColor: 'noOpacityDisabled',
      opacity: 'noOpacityDisabled',
    },
  })),
  ...STATUSES.map((status): ParityEntry => ({
    component: 'FileInput',
    part: 'trigger box',
    variant: `status=${status}`,
    core: [
      `${FI}.compact`,
      `FileInput/FileInput.tsx#statusBorderStyles.${status}`,
    ],
    rn: [`${F}.box`, `${F}.boxStatus.${status}`],
    only: ['borderColor'],
  })),
  {
    component: 'FileInput',
    part: 'trigger words',
    variant: 'placeholder',
    core: [`${FI}.placeholderText`],
    rn: [`${FIS}.placeholder`],
    only: ['font', 'color'],
  },
  {
    component: 'FileInput',
    part: 'trigger words',
    variant: 'file chosen',
    core: [`${FI}.fileNameText`],
    rn: [`${FIS}.placeholder`, `${FIS}.chosen`],
    only: ['font', 'color'],
  },
  {
    component: 'FileInput',
    part: 'trigger words',
    variant: 'disabled',
    core: [`${FI}.placeholderText`, `${FI}.compactDisabled`],
    rn: [`${FIS}.placeholder`, `${FIS}.disabledWords`],
    only: ['color', 'opacity'],
    deliberate: {color: 'noOpacityDisabled', opacity: 'noOpacityDisabled'},
  },
];

const TOKEN_ENTRIES: ParityEntry[] = [
  ...SIZES.map((size): ParityEntry => ({
    component: 'Token',
    part: 'pill',
    variant: `color=default, size=${size}`,
    core: [
      `${TO}#styles.base`,
      `${TO}#sizeStyles.${size}`,
      `${TO}#colorStyles.default`,
    ],
    rn: [`${TOS}.root`, `${TOS}.size.${size}`, `${TOS}.fill.default`],
    skip: ['font', 'color'],
    equivalent: {
      height: `a.scaled(size.element${cap(size)} − TOKEN_HEIGHT_INSET (8, core literal)) = core calc(element${cap(size)} − 8px)`,
    },
    fixed: {
      backgroundColor: '$color.backgroundMuted',
      gap: '—',
      ...(size === 'sm'
        ? {paddingInline: '$space.s1'}
        : size === 'md'
          ? {paddingInline: '$space.s1_5'}
          : null),
    },
  })),
  ...SIZES.map((size): ParityEntry => ({
    component: 'Token',
    part: 'label',
    variant: `color=default, size=${size}`,
    core: [
      `${TO}#styles.base`,
      `${TO}#sizeStyles.${size}`,
      `${TO}#colorStyles.default`,
    ],
    rn: [`${TOS}.label.${size}`, `${TOS}.words.default`],
    only: ['font', 'color'],
    fixed:
      size === 'lg'
        ? {
            fontSize: '$font.label.size',
            lineHeight: '$font.label.leading',
            fontWeight: '$font.label.weight',
          }
        : {fontWeight: '$font.supporting.weight'},
  })),
  ...HUES.map((hue): ParityEntry => ({
    component: 'Token',
    part: 'pill and label',
    variant: `color=${hue}`,
    core: [`${TO}#colorStyles.${hue}`],
    rn: [`${TOS}.fill.${hue}`, `${TOS}.words.${hue}`],
    only: ['backgroundColor', 'color'],
  })),
  {
    component: 'Token',
    part: 'pill and label',
    variant: 'disabled',
    core: [`${TO}#colorStyles.default`, `${TO}#styles.disabled`],
    rn: [`${TOS}.disabledFill`, `${TOS}.disabledWords`],
    only: ['backgroundColor', 'color', 'opacity'],
    deliberate: {
      backgroundColor: 'noOpacityDisabled',
      color: 'noOpacityDisabled',
      opacity: 'noOpacityDisabled',
    },
  },
  {
    component: 'Token',
    part: 'remove button',
    variant: 'rest',
    core: [`${TO}#styles.removeButton`],
    rn: [`${TOS}.remove`],
    only: ['borderRadius', 'padding', 'backgroundColor'],
  },
];

export const SELECTORS_ENTRIES: readonly ParityEntry[] = [
  ...SELECTOR_ENTRIES,
  ...MULTI_ENTRIES,
  ...COMPLEX_ENTRIES,
  ...TYPEAHEAD_ENTRIES,
  ...TOKENIZER_ENTRIES,
  ...TOKENIZER_SHEET_ENTRIES,
  ...POWER_SEARCH_ENTRIES,
  ...POWER_SEARCH_SHEET_ENTRIES,
  ...COMMAND_PALETTE_ENTRIES,
  ...FILE_INPUT_ENTRIES,
  ...TOKEN_ENTRIES,
];

/** Core folders of this family with no entry, and why (layout-only, or drawn by another entry). */
export const SELECTORS_UNAUDITED: Readonly<Record<string, string>> = {};
