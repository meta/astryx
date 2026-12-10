// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web-parity entries: Card, ClickableCard, Section, Dialog, AlertDialog, Drawer, BottomSheet, Popover, HoverCard, Layer, Overlay, Lightbox, ContextMenu, DropdownMenu, MoreMenu, InfoTip.
 *
 * Not compared by the tooling, checked by hand and pinned by component tests instead:
 * - Card padding: core subtracts the border width from the container padding (`calc(var(--container-padding-*) -
 *   --border-width)`, a dynamic spacing step); React Native does the same in Card/internal/surface.tsx (Card.test.tsx).
 */
import type {DeliberateKey, ParityEntry} from '../compare';

const CARD = 'Card/Card.tsx';
const RCARD = 'Card/Card.styles.ts#useCardStyles';
const CC = 'ClickableCard/ClickableCard.tsx#styles';
const RCC = 'ClickableCard/ClickableCard.styles.ts#useClickableCardStyles';
const SEC = 'Section/Section.tsx';
const RSEC = 'Section/Section.styles.ts#useSectionStyles';
const DLG = 'Dialog/Dialog.tsx#styles';
const RDLG = 'Dialog/Dialog.styles.ts#useDialogStyles';
const DRW = 'Drawer/Drawer.tsx#styles';
const RDRW = 'Drawer/Drawer.styles.ts#useDrawerStyles';
const SHEET = 'BottomSheet/BottomSheetPanel.tsx#styles';
const RSHEET = 'BottomSheet/BottomSheet.styles.ts#useBottomSheetStyles';
const POP = 'Popover/usePopover.tsx#styles.surface';
const RPOP = 'Popover/Popover.styles.ts#usePopoverStyles';
const HC = 'HoverCard/useHoverCard.tsx#styles';
const RHC = 'HoverCard/HoverCard.styles.ts#useHoverCardSurfaceStyles';
const ITEM = 'Item/Item.tsx';
const DMI = 'DropdownMenu/DropdownMenuItem.tsx';
const SUB = 'DropdownMenu/DropdownMenuSubMenu.tsx';
const RROW =
  'DropdownMenu/DropdownMenuItem.styles.ts#useDropdownMenuItemStyles';
const RDM = 'DropdownMenu/DropdownMenu.styles.ts#useDropdownMenuStyles';
const RSUB =
  'DropdownMenu/DropdownMenuSubMenu.styles.ts#useDropdownMenuSubMenuStyles';
const NAVI = 'NavMenu/NavHeadingMenuItem.tsx';
const TEXT = 'Text/text.stylex.ts';
const MENU_VARS = 'DropdownMenu/DropdownMenu.tsx#styles.dropdown';
const CONCENTRIC =
  'Core rounds a row concentrically inside the menu, max(0, radius.container − space.s1); React Native computes the same from those tokens.';
const OVS = 'Overlay/OverlayScrim.tsx#styles';
const ROV = 'Overlay/Overlay.styles.ts#useOverlayStyles';
const LB = 'Lightbox/Lightbox.tsx#styles';
const RLB = 'Lightbox/Lightbox.styles.ts#useLightboxStyles';

const NAMED_VARIANTS = [
  'muted',
  'blue',
  'cyan',
  'gray',
  'green',
  'orange',
  'pink',
  'purple',
  'red',
  'teal',
  'yellow',
] as const;
const MENU_SIZES = ['sm', 'md', 'lg'] as const;
const SIDES = ['Top', 'Bottom', 'Start', 'End'] as const;
const DIVIDER_KEY = {
  Top: 'top',
  Bottom: 'bottom',
  Start: 'start',
  End: 'end',
} as const;
/** A border React Native drew where core draws none (Card's non-default variants, Dialog, Popover, HoverCard). */
const borderFixed = {
  borderWidth: '$size.borderWidth',
  borderColor: '$color.border',
};

/** Menu rows (item, sub-menu trigger, checkbox and radio rows share one table) before this audit. */
const rowFixed: Readonly<
  Record<(typeof MENU_SIZES)[number], Record<string, string>>
> = {
  sm: {paddingBlock: '$space.s0_5', gap: '$space.s1_5'},
  md: {paddingBlock: '$space.s1'},
  lg: {paddingBlock: '$space.s1_5', paddingInline: '$space.s3'},
};

const menuSurface = (
  component: string,
  core: string[],
  fixed: Record<string, string>,
): ParityEntry => ({
  component,
  part: 'menu surface (anchored)',
  variant: 'rest',
  core,
  rn: [`${RPOP}.surface.box`, `${RDM}.surfacePadding`, `${RDM}.rows`],
  fixed,
});

/** The drawn menu's platform looks (DropdownMenu/internal/drawnMenu.styles.ts): container and metrics follow the platform. */
const DRAWN = 'DropdownMenu/internal/drawnMenu.styles.ts';
const drawnMenuEntries = (
  look: 'iOS (UIMenu)' | 'Android (Material 3)',
  hook: string,
  d: Partial<
    Record<
      'surface' | 'row' | 'label' | 'description' | 'heading' | 'divider',
      Readonly<Record<string, DeliberateKey>>
    >
  >,
): ParityEntry[] => {
  const rn = (leaf: string) => `${DRAWN}#${hook}.${leaf}`;
  const variant = `drawn look=${look}`;
  return [
    {
      component: 'DropdownMenu (MoreMenu, ContextMenu)',
      part: 'menu surface (anchored)',
      variant,
      core: [POP, 'DropdownMenu/DropdownMenu.tsx#styles.dropdown'],
      rn: [rn('surface'), rn('rows')],
      deliberate: d.surface ?? {},
    },
    {
      component: 'DropdownMenuItem (ContextMenuItem, MoreMenu rows)',
      part: 'row',
      variant,
      core: [
        MENU_VARS,
        `${ITEM}#styles.root`,
        `${ITEM}#densityStyles.balanced`,
        `${DMI}#menuItemStyles.root`,
        `${DMI}#itemSizeStyles.md`,
      ],
      rn: [rn('row')],
      skip: ['font', 'color'],
      deliberate: d.row ?? {},
    },
    {
      component: 'DropdownMenuItem (ContextMenuItem, MoreMenu rows)',
      part: 'label',
      variant,
      core: [`${ITEM}#styles.label`, `${DMI}#menuItemStyles.root`],
      rn: [rn('label')],
      only: ['font', 'color'],
      deliberate: d.label ?? {},
    },
    {
      component: 'DropdownMenuItem (ContextMenuItem, MoreMenu rows)',
      part: 'description',
      variant,
      core: [`${ITEM}#styles.description`],
      rn: [rn('subtitle')],
      only: ['font', 'color'],
      deliberate: d.description ?? {},
    },
    {
      component: 'DropdownMenuItem (ContextMenuItem, MoreMenu rows)',
      part: 'label',
      variant: `${variant}, variant=destructive`,
      core: [`${DMI}#menuItemStyles.root`, `${DMI}#menuItemStyles.destructive`],
      rn: [rn('label'), rn('destructiveWords')],
      only: ['color'],
      deliberate: {color: 'textContrast'},
    },
    {
      component: 'DropdownMenuItem (ContextMenuItem, MoreMenu rows)',
      part: 'label',
      variant: `${variant}, disabled`,
      core: [`${DMI}#menuItemStyles.root`, `${DMI}#menuItemStyles.disabled`],
      rn: [rn('label'), rn('disabledWords')],
      only: ['color', 'opacity'],
      deliberate: {color: 'noOpacityDisabled', opacity: 'noOpacityDisabled'},
    },
    {
      component: 'DropdownMenuGroup',
      part: 'heading',
      variant,
      core: ['DropdownMenu/DropdownMenuGroup.tsx#styles.heading'],
      rn: [rn('sectionTitle')],
      deliberate: d.heading ?? {},
    },
    {
      component: 'DropdownMenuDivider',
      part: 'rule',
      variant,
      core: [
        'Divider/Divider.tsx#lineStyles.horizontalLine',
        'Divider/Divider.tsx#lineStyles.subtle',
        'DropdownMenu/DropdownMenuDivider.tsx#styles.divider',
      ],
      rn: [rn('divider')],
      deliberate: d.divider ?? {},
    },
  ];
};

export const SURFACES_ENTRIES: readonly ParityEntry[] = [
  // Card
  {
    component: 'Card',
    part: 'frame',
    variant: 'variant=default',
    core: [
      `${CARD}#styles.card`,
      `${CARD}#variantStyles.default`,
      `${CARD}#styles.withBorder`,
    ],
    rn: [`${RCARD}.frame`, `${RCARD}.variant.default`, `${RCARD}.shadow.none`],
    // padding: core's border-inset calc over the dynamic container padding (header note); boxShadow: the elevation entries.
    skip: ['padding', 'boxShadow'],
  },
  {
    component: 'Card',
    part: 'frame',
    variant: 'variant=transparent',
    core: [`${CARD}#styles.card`, `${CARD}#variantStyles.transparent`],
    rn: [
      `${RCARD}.frame`,
      `${RCARD}.variant.transparent`,
      `${RCARD}.shadow.none`,
    ],
    skip: ['boxShadow'],
    fixed: borderFixed,
  },
  ...NAMED_VARIANTS.map((variant): ParityEntry => ({
    component: 'Card',
    part: 'frame',
    variant: `variant=${variant}`,
    core: [`${CARD}#styles.card`, `${CARD}#variantStyles.${variant}`],
    rn: [
      `${RCARD}.frame`,
      `${RCARD}.variant.${variant}`,
      `${RCARD}.shadow.none`,
    ],
    skip: ['boxShadow'],
    fixed: borderFixed,
  })),
  ...(['none', 'low', 'med', 'high'] as const).map(
    (elevation): ParityEntry => ({
      component: 'Card',
      part: 'frame',
      variant: `elevation=${elevation}`,
      // elevationStyles sets `--_card-elevation`, which `styles.card`'s shadow list reads.
      core: [`${CARD}#styles.card`, `${CARD}#elevationStyles.${elevation}`],
      rn: [`${RCARD}.frame`, `${RCARD}.shadow.${elevation}`],
      only: ['boxShadow'],
    }),
  ),
  // ClickableCard (draws Card's surface)
  {
    component: 'ClickableCard',
    part: 'frame',
    variant: 'variant=default',
    core: [
      `${CARD}#styles.card`,
      `${CARD}#variantStyles.default`,
      `${CARD}#styles.withBorder`,
      `${CC}.interactive`,
      `${CC}.bordered`,
    ],
    rn: [`${RCC}.frame`, `${RCC}.variant.default`, `${RCC}.shadow.none`],
    skip: ['padding', 'boxShadow'],
  },
  ...(['muted', 'blue'] as const).map((variant): ParityEntry => ({
    component: 'ClickableCard',
    part: 'frame',
    variant: `variant=${variant} (borderless, as every non-default variant)`,
    core: [
      `${CARD}#styles.card`,
      `${CARD}#variantStyles.${variant}`,
      `${CC}.interactive`,
      `${CC}.borderless`,
    ],
    rn: [`${RCC}.frame`, `${RCC}.variant.${variant}`, `${RCC}.shadow.none`],
    skip: ['boxShadow'],
    fixed: borderFixed,
  })),
  {
    component: 'ClickableCard',
    part: 'frame',
    variant: 'disabled, variant=default',
    core: [
      `${CARD}#styles.card`,
      `${CARD}#variantStyles.default`,
      `${CARD}#styles.withBorder`,
      `${CC}.bordered`,
      `${CC}.disabled`,
    ],
    rn: [`${RCC}.frame`, `${RCC}.variant.default`, `${RCC}.disabledFrame`],
    only: ['backgroundColor', 'borderColor', 'borderWidth', 'opacity'],
    deliberate: {opacity: 'noOpacityDisabled'},
  },
  {
    component: 'ClickableCard',
    part: 'content ink',
    variant: 'disabled',
    core: [`${CC}.interactive`, `${CC}.disabled`],
    rn: [`${RCC}.disabledInk`],
    only: ['color', 'opacity'],
    deliberate: {color: 'noOpacityDisabled', opacity: 'noOpacityDisabled'},
  },
  // Section
  ...(['section', 'muted', 'transparent'] as const).map(
    (variant): ParityEntry => ({
      component: 'Section',
      part: 'background',
      variant: `variant=${variant}`,
      core: [`${SEC}#variantStyles.${variant}`],
      rn: [`${RSEC}.variant.${variant}`],
    }),
  ),
  ...SIDES.map((side): ParityEntry => ({
    component: 'Section',
    part: 'divider',
    variant: `edge=${DIVIDER_KEY[side]}`,
    core: [`${SEC}#dividerStyles.${DIVIDER_KEY[side]}`],
    rn: [`${RSEC}.divider.${DIVIDER_KEY[side]}`],
    only: [`border${side}Width`, `border${side}Color`],
    fixed: {[`border${side}Width`]: '$size.borderWidth'},
  })),
  // Dialog
  {
    component: 'Dialog',
    part: 'surface',
    variant: 'standard (modal)',
    core: [`${DLG}.dialog`, `${DLG}.open`],
    rn: [`${RDLG}.surface.standard`],
    fixed: borderFixed,
  },
  {
    component: 'Dialog',
    part: 'surface',
    variant: 'inline',
    core: [`${DLG}.inlineWrapper`],
    rn: [`${RDLG}.surface.inline`],
    fixed: {...borderFixed, boxShadow: '—'},
  },
  {
    component: 'Dialog',
    part: 'surface',
    variant: 'fullscreen',
    core: [`${DLG}.dialog`, `${DLG}.open`, `${DLG}.fullscreen`],
    rn: [`${RDLG}.surface.fullscreen`],
    // A window-filling surface has no edge to cast a shadow from on either platform; its height is the window (flex 1).
    skip: ['boxShadow', 'height'],
  },
  {
    component: 'Dialog',
    part: 'scrim',
    variant: 'modal',
    core: [{ref: `${DLG}.backdrop`, pseudo: '::backdrop'}],
    rn: [`${RDLG}.modal.scrimPaint`],
  },
  // DialogHeader / DrawerHeader (one table; core gives both the same styles)
  ...(
    [
      [
        'Dialog',
        'Dialog/DialogHeader.tsx#styles',
        'Dialog/DialogHeader.styles.ts#useDialogHeaderStyles',
      ],
      [
        'Drawer',
        'Drawer/DrawerHeader.tsx#styles',
        'Drawer/DrawerHeader.styles.ts#useDrawerHeaderStyles',
      ],
    ] as const
  ).flatMap(([name, core, rn]): ParityEntry[] => [
    {
      component: `${name}Header`,
      part: 'row',
      variant: 'rest',
      core: [`${core}.container`],
      rn: [`${rn}.row.base`],
      only: ['gap'],
    },
    {
      component: `${name}Header`,
      part: 'title block',
      variant: 'rest',
      core: [`${core}.titleWrapper`],
      rn: [`${rn}.slot.title`],
      only: ['gap'],
      fixed: {gap: '$space.s0_5'},
    },
    {
      component: `${name}Header`,
      part: 'start slot',
      variant: 'rest',
      core: [`${core}.actions`],
      rn: [`${rn}.slot.start`],
      only: ['gap'],
      fixed: {gap: '—'},
    },
    {
      component: `${name}Header`,
      part: 'end slot',
      variant: 'rest',
      core: [`${core}.actions`],
      rn: [`${rn}.slot.end`],
      only: ['gap'],
    },
    {
      component: `${name}Header`,
      part: 'divider (core LayoutHeader hasDivider)',
      variant: 'hasDivider',
      core: ['Layout/LayoutHeader.tsx#styles.divider'],
      rn: [`${rn}.row.divider`],
      only: ['borderBottomWidth', 'borderBottomColor'],
      fixed: {borderBottomWidth: '$size.borderWidth'},
    },
  ]),
  // Drawer
  ...(['end', 'start'] as const).map((edge): ParityEntry => ({
    component: 'Drawer',
    part: 'panel',
    variant: `side=${edge}`,
    core: [`${DRW}.dialog`, `${DRW}.${edge}`],
    rn: [`${RDRW}.panel.box`, `${RDRW}.panel.${edge}`],
    // Full window height on both (core 100dvh, React Native top/bottom 0).
    skip: ['height'],
    fixed:
      edge === 'end'
        ? {
            borderTopColor: '$color.border',
            borderBottomColor: '$color.border',
            borderEndColor: '$color.border',
          }
        : {
            borderTopColor: '$color.border',
            borderBottomColor: '$color.border',
            borderStartColor: '$color.border',
          },
  })),
  {
    component: 'Drawer',
    part: 'scrim',
    variant: 'open',
    core: [
      {ref: `${DRW}.scrim`, pseudo: '::backdrop'},
      {ref: `${DRW}.scrimOpen`, pseudo: '::backdrop'},
    ],
    rn: [`${RDRW}.scrim.paint`],
  },
  // BottomSheet
  {
    component: 'BottomSheet',
    part: 'panel',
    variant: 'rest',
    core: [`${SHEET}.sheet`],
    rn: [`${RSHEET}.panel.box`],
    // Core pads the panel's end by the safe area plus 48px of overscroll room; React Native adds the app-fed bottom inset under the content.
    deliberate: {
      paddingBottom: 'sheetChrome',
      borderTopWidth: 'systemSheet',
      borderStartWidth: 'systemSheet',
      borderEndWidth: 'systemSheet',
      borderTopColor: 'systemSheet',
      borderStartColor: 'systemSheet',
      borderEndColor: 'systemSheet',
      borderTopStartRadius: 'systemSheet',
      borderTopEndRadius: 'systemSheet',
    },
    // height: core's `minHeight: 0` is a flex reset, not a drawn height.
    skip: ['height'],
  },
  {
    component: 'BottomSheet',
    part: 'handle strip',
    variant: 'rest',
    core: [`${SHEET}.handleBar`],
    rn: [`${RSHEET}.handle.strip`],
    only: ['height'],
  },
  {
    component: 'BottomSheet',
    part: 'handle bar',
    variant: 'rest',
    core: [{ref: `${SHEET}.handleBar`, pseudo: '::before'}],
    rn: [`${RSHEET}.handle.bar`],
    only: ['width', 'height', 'borderRadius', 'backgroundColor'],
    deliberate: {width: 'systemSheet'},
  },
  {
    component: 'BottomSheet',
    part: 'scrim',
    variant: 'open',
    core: [
      {ref: 'BottomSheet/BottomSheet.tsx#styles.scrim', pseudo: '::backdrop'},
    ],
    rn: [`${RSHEET}.scrim.paint`],
    only: ['backgroundColor'],
  },
  // Popover (also the menus' and the selector picker's floating surface)
  {
    component: 'Popover',
    part: 'surface',
    variant: 'anchored',
    core: [POP],
    rn: [`${RPOP}.surface.box`],
    fixed: {...borderFixed, boxShadow: '$shadow.med'},
  },
  {
    component: 'Popover',
    part: 'surface',
    variant: 'in place (screen reader)',
    core: [POP],
    rn: [`${RPOP}.surface.inFlow`],
    fixed: {...borderFixed, boxShadow: '—'},
  },
  // HoverCard
  {
    component: 'HoverCard',
    part: 'card',
    variant: 'anchored',
    core: [`${HC}.container`, `${HC}.content`],
    rn: [`${RPOP}.surface.box`, `${RHC}.surface.box`, `${RHC}.content`],
    fixed: {...borderFixed, backgroundColor: '$color.backgroundPopover'},
  },
  {
    component: 'HoverCard',
    part: 'card',
    variant: 'in place (screen reader)',
    core: [`${HC}.container`, `${HC}.content`],
    rn: [`${RPOP}.surface.inFlow`, `${RHC}.surface.inFlow`, `${RHC}.content`],
    fixed: {
      ...borderFixed,
      backgroundColor: '$color.backgroundPopover',
      boxShadow: '—',
    },
  },
  // Menus: DropdownMenu, ContextMenu, MoreMenu (MoreMenu draws DropdownMenu; it has no stylex of its own)
  menuSurface(
    'DropdownMenu (MoreMenu)',
    [POP, 'DropdownMenu/DropdownMenu.tsx#styles.dropdown'],
    {...borderFixed, boxShadow: '$shadow.med', gap: '—'},
  ),
  menuSurface('ContextMenu', ['ContextMenu/ContextMenu.tsx#styles.menu'], {
    ...borderFixed,
    boxShadow: '$shadow.med',
    gap: '—',
  }),
  menuSurface('DropdownMenuSubMenu', [`${SUB}#flyoutStyles.menu`], {
    ...borderFixed,
    boxShadow: '$shadow.med',
    gap: '—',
  }),
  ...MENU_SIZES.map((size): ParityEntry => ({
    component: 'DropdownMenuItem (ContextMenuItem, MoreMenu rows)',
    part: 'row',
    variant: `size=${size}`,
    // DropdownMenu's `dropdown` sets `--_dropdown-menu-radius`/`-padding`, which the row's concentric radius reads.
    core: [
      MENU_VARS,
      `${ITEM}#styles.root`,
      `${ITEM}#densityStyles.balanced`,
      `${DMI}#menuItemStyles.root`,
      `${DMI}#itemSizeStyles.${size}`,
    ],
    rn: [`${RROW}.root`, `${RROW}.density.${size}`],
    // font/color: drawn by the label and description parts.
    skip: ['font', 'color'],
    equivalent: {borderRadius: CONCENTRIC},
    deliberate: {height: 'touchHeight'},
    fixed: rowFixed[size],
  })),
  ...MENU_SIZES.map((size): ParityEntry => ({
    component: 'DropdownMenuSubMenu',
    part: 'trigger row',
    variant: `size=${size}`,
    core: [
      MENU_VARS,
      `${ITEM}#styles.root`,
      `${ITEM}#densityStyles.balanced`,
      `${SUB}#triggerStyles.root`,
      `${SUB}#triggerSizeStyles.${size}`,
    ],
    rn: [`${RSUB}.root`, `${RSUB}.density.${size}`],
    skip: ['font', 'color'],
    equivalent: {borderRadius: CONCENTRIC},
    deliberate: {height: 'touchHeight'},
    fixed: rowFixed[size],
  })),
  {
    component: 'DropdownMenuSubMenu',
    part: 'trigger row',
    variant: 'open (its rows shown)',
    core: [`${SUB}#triggerStyles.root`, `${SUB}#triggerStyles.open`],
    rn: [`${RSUB}.root`, `${RSUB}.density.md`, `${RSUB}.open`],
    only: ['backgroundColor'],
    fixed: {backgroundColor: '—'},
  },
  ...(['Checkbox', 'Radio'] as const).flatMap(kind =>
    MENU_SIZES.map((size): ParityEntry => ({
      component: `DropdownMenu${kind}Item`,
      part: 'row',
      variant: `size=${size}`,
      core: [
        MENU_VARS,
        `${ITEM}#styles.root`,
        `${ITEM}#densityStyles.balanced`,
        `DropdownMenu/DropdownMenu${kind}Item.tsx#styles.root`,
      ],
      rn: [
        `DropdownMenu/DropdownMenu${kind}Item.styles.ts#useDropdownMenu${kind}ItemStyles.root`,
        `DropdownMenu/DropdownMenu${kind}Item.styles.ts#useDropdownMenu${kind}ItemStyles.density.${size}`,
        `DropdownMenu/DropdownMenu${kind}Item.styles.ts#useDropdownMenu${kind}ItemStyles.checkRow`,
      ],
      skip: ['font', 'color'],
      equivalent: {borderRadius: CONCENTRIC},
      deliberate: {height: 'touchHeight'},
      fixed: rowFixed[size],
    })),
  ),
  {
    component: 'DropdownMenuItem (ContextMenuItem, MoreMenu rows)',
    part: 'row',
    variant: 'touch (bottom-sheet action list)',
    core: [`${ITEM}#styles.root`, `${ITEM}#densityStyles.spacious`],
    rn: [`${RROW}.root`, `${RROW}.density.touch`],
    deliberate: {height: 'touchHeight'},
    fixed: {gap: '$space.s3'},
  },
  {
    component: 'DropdownMenuItem (ContextMenuItem, MoreMenu rows)',
    part: 'label',
    variant: 'rest',
    core: [`${ITEM}#styles.label`],
    rn: [`${RROW}.label`],
    only: ['font'],
  },
  {
    component: 'DropdownMenuItem (ContextMenuItem, MoreMenu rows)',
    part: 'label',
    variant: 'rest ink',
    core: [`${DMI}#menuItemStyles.root`],
    rn: [`${RROW}.label`],
    only: ['color'],
  },
  {
    component: 'DropdownMenuItem (ContextMenuItem, MoreMenu rows)',
    part: 'description',
    variant: 'rest',
    core: [`${ITEM}#styles.description`],
    rn: [`${RROW}.description`],
    only: ['font'],
  },
  {
    component: 'DropdownMenuItem (ContextMenuItem, MoreMenu rows)',
    part: 'label',
    variant: 'variant=destructive',
    core: [`${DMI}#menuItemStyles.root`, `${DMI}#menuItemStyles.destructive`],
    rn: [`${RROW}.label`, `${RROW}.destructiveWords`],
    only: ['color'],
    deliberate: {color: 'textContrast'},
  },
  {
    component: 'DropdownMenuItem (ContextMenuItem, MoreMenu rows)',
    part: 'label',
    variant: 'disabled',
    core: [`${DMI}#menuItemStyles.root`, `${DMI}#menuItemStyles.disabled`],
    rn: [`${RROW}.label`, `${RROW}.disabledWords`],
    only: ['color', 'opacity'],
    deliberate: {color: 'noOpacityDisabled', opacity: 'noOpacityDisabled'},
  },
  // NavHeadingMenuItem: a MenuRow with the nav look (core NavMenu/NavHeadingMenuItem.tsx).
  ...MENU_SIZES.map((size): ParityEntry => ({
    component: 'NavHeadingMenuItem',
    part: 'row',
    variant: `size=${size}`,
    core: [`${NAVI}#styles.root`, `${NAVI}#sizeStyles.${size}`],
    rn: [`${RROW}.root`, `${RROW}.density.${size}`, `${RROW}.nav.${size}`],
    // font/color: the root's label size and ink are overridden by the words' own Text (label and description parts).
    skip: ['font', 'color'],
    deliberate: {height: 'touchHeight'},
    // Before: the shared menu-row padding (sm s0_5/s2 with an s1_5 gap, md s1/s2, lg s1_5/s3).
    fixed: {
      sm: {paddingBlock: '$space.s0_5', gap: '$space.s1_5'},
      md: {paddingBlock: '$space.s1'},
      lg: {paddingBlock: '$space.s1_5'},
    }[size],
  })),
  {
    component: 'NavHeadingMenuItem',
    part: 'label',
    variant: 'rest',
    core: [
      `${TEXT}#sizeByTypeStyles.body`,
      `${TEXT}#defaultWeightByTypeStyles.body`,
      `${TEXT}#colorStyles.primary`,
    ],
    rn: [`${RROW}.label`],
    only: ['font', 'color'],
  },
  {
    component: 'NavHeadingMenuItem',
    part: 'description',
    variant: 'rest',
    core: [
      `${TEXT}#sizeByTypeStyles.supporting`,
      `${TEXT}#defaultWeightByTypeStyles.supporting`,
      `${TEXT}#colorStyles.secondary`,
    ],
    rn: [`${RROW}.description`],
    only: ['font', 'color'],
  },
  {
    component: 'NavHeadingMenuItem',
    part: 'label',
    variant: 'disabled',
    core: [`${NAVI}#styles.root`, `${NAVI}#styles.disabled`],
    rn: [`${RROW}.label`, `${RROW}.disabledWords`],
    only: ['color', 'opacity'],
    deliberate: {color: 'noOpacityDisabled', opacity: 'noOpacityDisabled'},
  },
  {
    component: 'DropdownMenuGroup',
    part: 'heading',
    variant: 'rest',
    core: ['DropdownMenu/DropdownMenuGroup.tsx#styles.heading'],
    rn: [
      'DropdownMenu/DropdownMenuGroup.styles.ts#useDropdownMenuGroupStyles.title',
    ],
    fixed: {fontWeight: '$font.weight.semibold', paddingTop: '$space.s2'},
  },
  {
    component: 'DropdownMenuRadioGroup',
    part: 'group',
    variant: 'rest',
    core: ['DropdownMenu/DropdownMenuRadioGroup.tsx#styles.group'],
    rn: [
      'DropdownMenu/DropdownMenuRadioGroup.styles.ts#useDropdownMenuRadioGroupStyles.root',
    ],
    fixed: {gap: '—'},
  },
  {
    component: 'DropdownMenuDivider',
    part: 'rule',
    variant: 'rest',
    core: [
      'Divider/Divider.tsx#lineStyles.horizontalLine',
      'Divider/Divider.tsx#lineStyles.subtle',
      'DropdownMenu/DropdownMenuDivider.tsx#styles.divider',
    ],
    rn: [
      'DropdownMenu/DropdownMenuDivider.styles.ts#useDropdownMenuDividerStyles.rule',
    ],
  },
  ...drawnMenuEntries('iOS (UIMenu)', 'useDrawnMenuIOSStyles', {
    surface: {
      boxShadow: 'systemMenu',
      gap: 'systemMenu',
      padding: 'systemMenu',
      borderRadius: 'systemMenu',
    },
    row: {
      height: 'systemMenu',
      gap: 'systemMenu',
      padding: 'systemMenu',
      borderRadius: 'systemMenu',
    },
    label: {font: 'systemMenu'},
    description: {font: 'systemMenu'},
    heading: {
      font: 'systemMenu',
      paddingTop: 'systemMenu',
      paddingInline: 'systemMenu',
    },
  }),
  ...drawnMenuEntries('Android (Material 3)', 'useDrawnMenuAndroidStyles', {
    surface: {
      gap: 'systemMenu',
      padding: 'systemMenu',
      borderRadius: 'systemMenu',
    },
    row: {
      height: 'systemMenu',
      gap: 'systemMenu',
      padding: 'systemMenu',
      borderRadius: 'systemMenu',
    },
    label: {font: 'systemMenu'},
    description: {font: 'systemMenu'},
    heading: {font: 'systemMenu', padding: 'systemMenu'},
  }),
  // Overlay
  {
    component: 'Overlay',
    part: 'scrim',
    variant: 'scrim=dark',
    core: [`${OVS}.base`, `${OVS}.scrimDark`, `${OVS}.visible`],
    rn: [`${ROV}.scrim.base`, `${ROV}.scrim.dark`],
  },
  {
    component: 'Overlay',
    part: 'scrim',
    variant: 'scrim=light',
    core: [`${OVS}.base`, `${OVS}.scrimLight`, `${OVS}.visible`],
    rn: [`${ROV}.scrim.base`, `${ROV}.scrim.light`],
    deliberate: {backgroundColor: 'colorMix'},
  },
  // Lightbox
  {
    component: 'Lightbox',
    part: 'backdrop',
    variant: 'open',
    core: [{ref: `${LB}.dialog`, pseudo: '::backdrop'}],
    rn: [`${RLB}.root.box`],
    only: ['backgroundColor', 'backdropFilter'],
    deliberate: {backdropFilter: 'noBlur', backgroundColor: 'opaqueViewer'},
  },
  {
    component: 'Lightbox',
    part: 'caption',
    variant: 'rest',
    core: [`${LB}.caption`],
    rn: [`${RLB}.caption.box`],
    only: ['padding'],
    fixed: {
      paddingInline: '$space.s4',
      paddingTop: '$space.s3',
      paddingBottom: '$space.s3',
    },
  },
];

/** Core folders of this family with no entry, and why (layout-only, or drawn by another entry). */
export const SURFACES_UNAUDITED: Readonly<Record<string, string>> = {
  AlertDialog:
    'Layout-only: core styles only size the action buttons (`stackedAction` width 100%); the surface is Dialog’s (Dialog entries) and the actions are Buttons (buttons family).',
  Layer:
    'Positioning and resets only: `useLayer` zeroes margins, padding and border and keeps a transparent background; `layerTextReset` restores body type, which React Native Text draws by default. The visible surfaces are the Popover, HoverCard, Dialog and menu entries.',
  InfoTip:
    'No React Native component: InfoTip is not implemented in the exploration library, so there is nothing to compare.',
};
