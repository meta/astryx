// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Web-parity entries: TopNav, SideNav, MobileNav, NavMenu, NavItem, NavIcon, TabList, Breadcrumbs, Pagination, Stepper, AppShell, Toolbar.
 * Core: each component's own stylex (SideNavItem rows draw core's NavItem `navItemStyles`; Toolbar is core Section with
 * the toolbar's block padding; AppShell's section dividers are core Layout's header/panel rules); React Native: the
 * family's `*.styles.ts` tables.
 */
import type {ParityEntry} from '../compare';

/** Core draws NavIcon and Pagination dots round with `borderRadius: '50%'`; React Native rounds the square by half its side. */
const CIRCLE = {borderRadius: '50% of a square part = half its side'};

const SIZES = ['sm', 'md', 'lg'] as const;
const STATUSES = ['accent', 'success', 'warning', 'error'] as const;

// --- TopNav ---------------------------------------------------------------------------------------------------------
const TN = 'TopNav/TopNav.tsx#styles';
const RTN = 'TopNav/TopNav.styles.ts#useTopNavStyles';
const TNH = 'TopNav/TopNavHeading.tsx#styles';
const RTNH = 'TopNav/TopNavHeading.styles.ts#useTopNavHeadingStyles';
const TNI = 'TopNav/TopNavItem.tsx#styles';
const TNM = 'TopNav/TopNavMenu.tsx#styles';
const TNMM = 'TopNav/TopNavMegaMenu.tsx#styles';
const RTNI = 'TopNav/TopNavItem.styles.ts#useTopNavItemStyles';
const RTNMM = 'TopNav/TopNavMegaMenu.styles.ts#useTopNavMegaMenuStyles';
const TNFC = 'TopNav/TopNavMegaMenuFeaturedCard.tsx#styles';
const RTNFC =
  'TopNav/TopNavMegaMenuFeaturedCard.styles.ts#useTopNavMegaMenuFeaturedCardStyles';
const TNMI = 'TopNav/TopNavMegaMenuItem.tsx#styles';
const RTNMI = 'TopNav/TopNavMegaMenuItem.styles.ts#useTopNavMegaMenuItemStyles';

const TOP_NAV: ParityEntry[] = [
  {
    component: 'TopNav',
    part: 'bar',
    variant: 'rest',
    core: [`${TN}.base`, `${TN}.leftSection`],
    rn: [`${RTN}.root`],
    fixed: {
      backgroundColor: '$color.backgroundSurface',
      borderBottomWidth: '$size.borderWidth',
      borderBottomColor: '$color.border',
      paddingInline: '$space.s4',
      gap: '$space.s3',
      height: '$size.elementLg',
    },
  },
  {
    component: 'TopNav',
    part: 'heading + start side (centerContent)',
    variant: 'rest',
    core: [`${TN}.leftSection`],
    rn: [`${RTN}.side.start`],
    fixed: {gap: '$space.s3'},
  },
  {
    component: 'TopNav',
    part: 'start items',
    variant: 'rest',
    core: [`${TN}.startContent`],
    rn: [`${RTN}.items`],
  },
  {
    component: 'TopNav',
    part: 'centre items',
    variant: 'rest',
    core: [`${TN}.centerContent`],
    rn: [`${RTN}.center`],
  },
  {
    component: 'TopNav',
    part: 'end items',
    variant: 'rest',
    core: [`${TN}.endContent`],
    rn: [`${RTN}.end`],
  },
  {
    component: 'TopNav',
    part: 'end side (centerContent)',
    variant: 'rest',
    core: [`${TN}.rightSection`],
    rn: [`${RTN}.side.end`],
  },
  {
    component: 'TopNavHeading',
    part: 'heading block',
    variant: 'pressable',
    core: [`${TNH}.root`, `${TNH}.interactive`],
    rn: [`${RTNH}.block`],
    // The block holds no words itself; the word lines below carry the type and ink.
    skip: ['color', 'font'],
    fixed: {height: '$size.elementMd', paddingInline: '—'},
  },
  {
    component: 'TopNavHeading',
    part: 'heading',
    variant: 'rest',
    core: [`${TNH}.heading`],
    rn: [`${RTNH}.heading`],
    fixed: {
      fontSize: '$font.body.size',
      lineHeight: '$font.body.leading',
      fontWeight: '$font.weight.bold',
    },
  },
  {
    component: 'TopNavHeading',
    part: 'superheading',
    variant: 'rest',
    core: [`${TNH}.superheading`],
    rn: [`${RTNH}.superheading`],
  },
  {
    component: 'TopNavHeading',
    part: 'subheading',
    variant: 'rest',
    core: [`${TNH}.subheading`],
    rn: [`${RTNH}.subheading`],
  },
  {
    component: 'TopNavHeading',
    part: 'menu chevron',
    variant: 'rest',
    core: [`${TNH}.chevron`],
    rn: [`${RTNH}.chevron`, `${RTNH}.chevronInk`],
    // The chevron target has no fill; its radius only shapes the press feedback (core's chevron sits inside the trigger).
    skip: ['borderRadius'],
    fixed: {color: '$color.textSecondary', height: '$size.elementSm'},
  },
  {
    component: 'TopNavItem',
    part: 'item',
    variant: 'rest',
    core: [`${TNI}.base`],
    rn: [`${RTNI}.root`, `${RTNI}.words`],
    fixed: {
      gap: '$space.s1',
      paddingInline: '$space.s2',
      paddingBlock: '—',
      fontWeight: '$font.label.weight',
      height: '$size.elementMd',
    },
  },
  {
    component: 'TopNavItem',
    part: 'item',
    variant: 'selected',
    core: [`${TNI}.base`, `${TNI}.selected`],
    rn: [
      `${RTNI}.root`,
      `${RTNI}.selected`,
      `${RTNI}.words`,
      `${RTNI}.wordsSelected`,
    ],
    fixed: {backgroundColor: '$color.backgroundMuted'},
  },
  {
    component: 'TopNavItem',
    part: 'item',
    variant: 'icon-only',
    core: [`${TNI}.base`, `${TNI}.iconOnly`],
    rn: [`${RTNI}.root`, `${RTNI}.iconOnly`, `${RTNI}.words`],
    fixed: {paddingInline: '—'},
  },
  {
    component: 'TopNavMenu',
    part: 'trigger',
    variant: 'rest',
    core: [`${TNM}.trigger`],
    rn: [`${RTNI}.root`, `${RTNI}.words`],
  },
  {
    component: 'TopNavMenu',
    part: 'trigger',
    variant: 'open',
    core: [`${TNM}.trigger`, `${TNM}.triggerOpen`],
    rn: [
      `${RTNI}.root`,
      `${RTNI}.expanded`,
      `${RTNI}.words`,
      `${RTNI}.wordsExpanded`,
    ],
    fixed: {backgroundColor: '—', color: '$color.textSecondary'},
  },
  {
    component: 'TopNavMegaMenu',
    part: 'trigger',
    variant: 'open',
    core: [`${TNMM}.trigger`, `${TNMM}.triggerOpen`],
    rn: [
      `${RTNI}.root`,
      `${RTNI}.expanded`,
      `${RTNI}.words`,
      `${RTNI}.wordsExpanded`,
    ],
  },
  {
    component: 'TopNavMegaMenu',
    part: 'panel content',
    variant: 'grid (bar width known)',
    core: [`${TNMM}.panelContent`],
    rn: [`${RTNMM}.panel.row`],
    fixed: {gap: '$space.s4', padding: '$space.s2'},
  },
  {
    component: 'TopNavMegaMenu',
    part: 'featured box',
    variant: 'rest',
    core: [`${TNMM}.featured`],
    rn: [`${RTNFC}.root`],
  },
  {
    component: 'TopNavMegaMenuFeaturedCard',
    part: 'body',
    variant: 'rest',
    core: [`${TNFC}.body`],
    rn: [`${RTNFC}.body`],
    fixed: {padding: '$space.s3'},
  },
  {
    component: 'TopNavMegaMenuFeaturedCard',
    part: 'title',
    variant: 'rest',
    core: [`${TNFC}.title`],
    rn: [`${RTNFC}.title`],
  },
  {
    component: 'TopNavMegaMenuFeaturedCard',
    part: 'description',
    variant: 'rest',
    core: [`${TNFC}.description`],
    rn: [`${RTNFC}.description`],
  },
  {
    component: 'TopNavMegaMenuItem',
    part: 'item',
    variant: 'panel',
    core: [`${TNMI}.desktop`],
    rn: [`${RTNMI}.root`],
    fixed: {gap: '$space.s2', padding: '$space.s2', height: '$size.elementMd'},
  },
  {
    component: 'TopNavMegaMenuItem',
    part: 'icon box',
    variant: 'panel',
    core: [`${TNMI}.desktopIcon`],
    rn: [`${RTNMI}.icon`],
    fixed: {backgroundColor: '—', borderRadius: '—', height: '—'},
  },
  {
    component: 'TopNavMegaMenuItem',
    part: 'words',
    variant: 'panel',
    core: [`${TNMI}.desktopContent`],
    rn: [`${RTNMI}.words`],
    fixed: {gap: '—'},
  },
  {
    component: 'TopNavMegaMenuItem',
    part: 'title',
    variant: 'panel',
    core: [`${TNMI}.desktopTitle`],
    rn: [`${RTNMI}.title`],
  },
  {
    component: 'TopNavMegaMenuItem',
    part: 'description',
    variant: 'panel',
    core: [`${TNMI}.desktopDescription`],
    rn: [`${RTNMI}.description`],
    fixed: {fontWeight: '$font.supporting.weight'},
  },
];

// --- SideNav / NavItem ----------------------------------------------------------------------------------------------
const SN = 'SideNav/SideNav.tsx#styles';
const RSN = 'SideNav/SideNav.styles.ts#useSideNavStyles';
const NI = 'NavItem/navItemStyles.stylex.ts#navItemStyles';
const RSNI = 'SideNav/SideNavItem.styles.ts#useSideNavItemStyles';
const SNH = 'SideNav/SideNavHeading.tsx#styles';
const RSNH = 'SideNav/SideNavHeading.styles.ts#useSideNavHeadingStyles';
const SNS = 'SideNav/SideNavSection.tsx#styles';
const RSNS = 'SideNav/SideNavSection.styles.ts#useSideNavSectionStyles';

const SIDE_NAV: ParityEntry[] = [
  // React Native draws the header and the top content as two sibling zone views (each optional); core puts both in one
  // `stickyTop` box with a `space.s2` gap. React Native draws that gap as the header zone's bottom padding, and the top
  // zone under a header drops its own top padding, so the spacing is core's while the gap sits on another element.
  {
    component: 'SideNav',
    part: 'header zone',
    variant: 'rest',
    core: [`${SN}.stickyTop`],
    rn: [`${RSN}.header`],
    deliberate: {gap: 'structural'},
  },
  {
    component: 'SideNav',
    part: 'top content zone',
    variant: 'no header',
    core: [`${SN}.stickyTop`],
    rn: [`${RSN}.top`],
    deliberate: {gap: 'structural'},
  },
  {
    component: 'SideNav',
    part: 'top content zone',
    variant: 'under a header',
    core: [`${SN}.stickyTop`],
    rn: [`${RSN}.top`, `${RSN}.topAfterHeader`],
    deliberate: {gap: 'structural', paddingTop: 'structural'},
    fixed: {paddingTop: '$space.s2'},
  },
  {
    component: 'SideNav',
    part: 'item list',
    variant: 'between header and footer zones',
    core: [
      `${SN}.scrollable`,
      `${SN}.scrollableWithTop`,
      `${SN}.scrollableWithBottom`,
    ],
    rn: [`${RSN}.list`],
    fixed: {gap: '$space.s0_5'},
  },
  {
    component: 'SideNav',
    part: 'item list',
    variant: 'no header or footer zone',
    core: [
      `${SN}.scrollable`,
      `${SN}.scrollableNoTop`,
      `${SN}.scrollableNoBottom`,
    ],
    rn: [`${RSN}.list`, `${RSN}.listOpenTop`, `${RSN}.listOpenBottom`],
    fixed: {paddingBlock: '$space.s1', gap: '$space.s0_5'},
  },
  // The footer and the footer icon row are likewise two sibling zone views where core has one `stickyBottom` box with a
  // `space.s2` gap: the footer zone's bottom padding draws the gap and the icon row under it drops its top padding.
  {
    component: 'SideNav',
    part: 'footer zone',
    variant: 'rest',
    core: [`${SN}.stickyBottom`],
    rn: [`${RSN}.footer`],
    deliberate: {gap: 'structural'},
    fixed: {
      borderTopWidth: '$size.borderWidth',
      borderColor: '$color.border',
      paddingTop: '$space.s2',
    },
  },
  {
    component: 'SideNav',
    part: 'footer icon row',
    variant: 'rest',
    core: [`${SN}.stickyBottom`, `${SN}.footerRow`],
    rn: [`${RSN}.footerIcons`],
    fixed: {paddingTop: '$space.s2'},
  },
  {
    component: 'SideNav',
    part: 'footer icon row',
    variant: 'under a footer',
    core: [`${SN}.stickyBottom`, `${SN}.footerRow`],
    rn: [`${RSN}.footerIcons`, `${RSN}.footerIconsAfterFooter`],
    deliberate: {paddingTop: 'structural'},
    fixed: {paddingTop: '$space.s2'},
  },
  ...SIZES.map((size): ParityEntry => ({
    component: 'SideNavItem (core NavItem)',
    part: 'row',
    variant: `rest, size=${size}`,
    core: [`${NI}.item`, `${NI}.${size}`],
    rn: [
      `${RSNI}.row`,
      `${RSNI}.height.${size}`,
      `${RSNI}.label.${size}`,
      `${RSNI}.ink.rest`,
    ],
    fixed: {
      color: '$color.textSecondary',
      ...(size === 'sm'
        ? {
            fontSize: '$font.supporting.size',
            lineHeight: '$font.supporting.leading',
            fontWeight: '$font.supporting.weight',
            paddingInline: '$space.s2',
          }
        : {
            fontSize: '$font.body.size',
            lineHeight: '$font.body.leading',
            fontWeight: '$font.body.weight',
          }),
    },
  })),
  {
    component: 'SideNavItem (core NavItem)',
    part: 'row',
    variant: 'selected',
    core: [`${NI}.item`, `${NI}.md`, `${NI}.selected`],
    rn: [
      `${RSNI}.row`,
      `${RSNI}.height.md`,
      `${RSNI}.selected`,
      `${RSNI}.label.md`,
      `${RSNI}.ink.selected`,
    ],
    fixed: {
      backgroundColor: '$color.backgroundMuted',
      fontWeight: '$font.body.weight',
    },
  },
  {
    component: 'SideNavItem (core NavItem)',
    part: 'row',
    variant: 'disabled',
    core: [`${NI}.item`, `${NI}.md`, `${NI}.disabled`],
    rn: [
      `${RSNI}.row`,
      `${RSNI}.height.md`,
      `${RSNI}.label.md`,
      `${RSNI}.ink.disabled`,
    ],
    only: ['color', 'backgroundColor', 'opacity'],
  },
  {
    component: 'SideNavItem',
    part: 'actions',
    variant: 'rest',
    core: ['SideNav/SideNavItem.tsx#styles.actions'],
    rn: [`${RSNI}.slot`],
  },
  {
    component: 'SideNavHeading',
    part: 'heading block',
    variant: 'pressable',
    core: [`${SNH}.root`, `${SNH}.interactive`],
    rn: [`${RSNH}.root`],
    skip: ['font'],
    fixed: {height: '$size.elementLg', paddingInline: '$space.s1'},
  },
  {
    component: 'SideNavHeading',
    part: 'heading',
    variant: 'rest',
    core: [`${SNH}.heading`],
    rn: [`${RSNH}.heading`],
    fixed: {
      fontSize: '$font.label.size',
      lineHeight: '$font.label.leading',
      fontWeight: '$font.label.weight',
    },
  },
  {
    component: 'SideNavHeading',
    part: 'superheading / subheading',
    variant: 'rest',
    core: [`${SNH}.subheading`],
    rn: [`${RSNH}.minor`],
  },
  {
    component: 'SideNavSection',
    part: 'group',
    variant: 'rest',
    core: [`${SNS}.root`, `${SNS}.items`],
    rn: [`${RSNS}.root`],
    fixed: {paddingTop: '$space.s2', paddingBottom: '—'},
  },
  {
    component: 'SideNavSection',
    part: 'header',
    variant: 'rest',
    core: [`${SNS}.header`],
    rn: [`${RSNS}.header`],
    fixed: {paddingTop: '—'},
  },
  {
    component: 'SideNavSection',
    part: 'title',
    variant: 'rest',
    core: [`${SNS}.title`],
    rn: [`${RSNS}.title`],
    fixed: {fontWeight: '$font.label.weight'},
  },
  {
    component: 'SideNavSection',
    part: 'subtitle',
    variant: 'rest',
    core: [`${SNS}.subtitle`],
    rn: [`${RSNS}.subtitle`],
  },
];

// --- MobileNav ------------------------------------------------------------------------------------------------------
const MN = 'MobileNav/MobileNav.tsx#styles';
const DR = 'Drawer/Drawer.styles.ts#useDrawerStyles';
const DH = 'Drawer/DrawerHeader.styles.ts#useDrawerHeaderStyles';

const MOBILE_NAV: ParityEntry[] = [
  {
    component: 'MobileNav',
    part: 'drawer panel (B09 Drawer)',
    variant: 'side=start',
    core: [`${MN}.drawer`, `${MN}.drawerStart`],
    rn: [`${DR}.panel.box`, `${DR}.panel.start`],
    deliberate: {boxShadow: 'sheetChrome'},
  },
  {
    component: 'MobileNav',
    part: 'drawer panel (B09 Drawer)',
    variant: 'side=end',
    core: [`${MN}.drawer`, `${MN}.drawerEnd`],
    rn: [`${DR}.panel.box`, `${DR}.panel.end`],
    deliberate: {boxShadow: 'sheetChrome'},
  },
  {
    component: 'MobileNav',
    part: 'header (B09 DrawerHeader)',
    variant: 'rest',
    core: [`${MN}.header`],
    rn: [`${DH}.row.base`, `${DH}.row.divider`],
    // The header is the shared drawer header inside the drawer body's padding (space.s4), with its own height.
    // Its rule is the shared sheet header's (Dialog/DialogHeader.styles: core Dialog's 1 px), not MobileNav's border width.
    deliberate: {
      paddingBottom: 'sheetChrome',
      paddingInline: 'sheetChrome',
      height: 'sheetChrome',
      gap: 'sheetChrome',
      borderBottomWidth: 'sheetChrome',
    },
  },
  {
    component: 'MobileNav',
    part: 'navigation rows',
    variant: 'rest',
    core: [`${MN}.content`, `${TN}.drawerItems`],
    rn: ['MobileNav/MobileNav.styles.ts#useMobileNavStyles.content'],
    // Inline and bottom insets come from the drawer body's padding (B09 Drawer, space.s4).
    deliberate: {paddingInline: 'sheetChrome', paddingBottom: 'sheetChrome'},
    fixed: {gap: '$space.s1'},
  },
];

// --- NavMenu, NavIcon -----------------------------------------------------------------------------------------------
const NAV_MENU: ParityEntry[] = [
  {
    component: 'NavHeadingMenu',
    part: 'list',
    variant: 'rest',
    core: ['NavMenu/NavHeadingMenu.tsx#styles.root'],
    rn: ['NavMenu/NavHeadingMenu.styles.ts#useNavHeadingMenuStyles.root'],
  },
];

const NAV_ICON: ParityEntry[] = [
  {
    component: 'NavIcon',
    part: 'circle',
    variant: 'rest',
    core: ['NavIcon/NavIcon.tsx#styles.base'],
    rn: [
      'NavIcon/NavIcon.styles.ts#useNavIconStyles.root',
      'NavIcon/NavIcon.styles.ts#useNavIconStyles.ink',
    ],
    equivalent: CIRCLE,
    fixed: {height: '$size.elementSm', borderRadius: '$radius.full'},
  },
];

// --- TabList --------------------------------------------------------------------------------------------------------
const TAB = 'TabList/Tab.tsx#styles';
const RTAB = 'TabList/Tab.styles.ts#useTabStyles';
const TL = 'TabList/TabList.tsx#styles';
const RTL = 'TabList/TabList.styles.ts#useTabListStyles';
const TM = 'TabList/TabMenu.tsx#styles';

const TAB_LIST: ParityEntry[] = [
  ...SIZES.map((size): ParityEntry => ({
    component: 'Tab',
    part: 'tab',
    variant: `rest, size=${size}`,
    core: [`${TAB}.base`, `TabList/Tab.tsx#sizeStyles.${size}`],
    rn: [
      `${RTAB}.root`,
      `${RTAB}.height.${size}`,
      `${RTAB}.label.${size}`,
      `${RTAB}.ink.rest`,
    ],
    fixed: {
      gap: '$space.s1_5',
      ...(size === 'sm'
        ? {
            fontSize: '$font.supporting.size',
            lineHeight: '$font.supporting.leading',
            fontWeight: '$font.supporting.weight',
          }
        : {fontWeight: '$font.label.weight'}),
    },
  })),
  {
    component: 'Tab',
    part: 'tab',
    variant: 'selected',
    core: [`${TAB}.base`, 'TabList/Tab.tsx#sizeStyles.md', `${TAB}.selected`],
    rn: [
      `${RTAB}.root`,
      `${RTAB}.height.md`,
      `${RTAB}.label.md`,
      `${RTAB}.labelSelected`,
      `${RTAB}.ink.selected`,
    ],
    fixed: {fontWeight: '$font.label.weight'},
  },
  {
    component: 'TabMenu',
    part: 'trigger (drawn by Tab tables)',
    variant: 'rest',
    core: [`${TM}.trigger`, 'TabList/TabMenu.tsx#sizeStyles.md'],
    rn: [
      `${RTAB}.root`,
      `${RTAB}.height.md`,
      `${RTAB}.label.md`,
      `${RTAB}.ink.rest`,
    ],
  },
  {
    component: 'TabMenu',
    part: 'trigger (drawn by Tab tables)',
    variant: 'selected',
    core: [
      `${TM}.trigger`,
      'TabList/TabMenu.tsx#sizeStyles.md',
      `${TM}.triggerSelected`,
    ],
    rn: [
      `${RTAB}.root`,
      `${RTAB}.height.md`,
      `${RTAB}.label.md`,
      `${RTAB}.labelSelected`,
      `${RTAB}.ink.selected`,
    ],
  },
  {
    component: 'TabList',
    part: 'strip',
    variant: 'rest',
    core: [`${TL}.nav`],
    rn: [`${RTL}.row`],
    fixed: {gap: '—'},
  },
  {
    component: 'TabList',
    part: 'strip',
    variant: 'hasDivider',
    core: [`${TL}.divider`],
    rn: [`${RTL}.root`, `${RTL}.divider`],
    // Core pads the strip above its rule and drops the indicator through that padding onto the rule; React Native draws
    // the indicator on the strip's bottom edge, which is the rule, so the tabs sit directly on it.
    deliberate: {paddingBottom: 'structural'},
    fixed: {
      borderTopColor: '$color.border',
      borderStartColor: '$color.border',
      borderEndColor: '$color.border',
    },
  },
  {
    component: 'TabList',
    part: 'selected indicator',
    variant: 'selected',
    core: [`${TAB}.indicator`, `${TAB}.indicatorSelected`],
    rn: [`${RTL}.indicator`],
    fixed: {height: 'computed:2400', borderRadius: '$size.borderWidth'},
  },
];

// --- Breadcrumbs ----------------------------------------------------------------------------------------------------
const BI = 'Breadcrumbs/BreadcrumbItem.tsx#itemStyles';
const RBI = 'Breadcrumbs/BreadcrumbItem.styles.ts#useBreadcrumbItemStyles';
const RBC = 'Breadcrumbs/Breadcrumbs.styles.ts#useBreadcrumbsStyles';
const BC_VARIANTS = [
  {
    name: 'default',
    size: 'defaultSize',
    link: 'defaultLink',
    current: 'defaultCurrent',
  },
  {
    name: 'supporting',
    size: 'supportingSize',
    link: 'supportingLink',
    current: 'supportingCurrent',
  },
] as const;

const BREADCRUMBS: ParityEntry[] = [
  {
    component: 'Breadcrumbs',
    part: 'trail',
    variant: 'rest',
    core: ['Breadcrumbs/Breadcrumbs.tsx#listStyles.root'],
    rn: [`${RBC}.root`],
    fixed: {gap: '—'},
  },
  {
    component: 'BreadcrumbItem',
    part: 'step (separator · crumb)',
    variant: 'rest',
    core: [`${BI}.root`],
    rn: [`${RBI}.step`],
    only: ['gap', 'padding'],
    fixed: {gap: '—'},
  },
  {
    component: 'Breadcrumbs',
    part: 'overflow step (separator · menu)',
    variant: 'rest',
    core: [`${BI}.root`],
    rn: [`${RBC}.overflow`],
    only: ['gap', 'padding'],
    fixed: {gap: '—'},
  },
  ...BC_VARIANTS.flatMap((v): ParityEntry[] => [
    {
      component: 'Breadcrumbs',
      part: 'separator',
      variant: `variant=${v.name}`,
      core: [`${BI}.${v.size}`, `${BI}.separator`],
      rn: [`${RBC}.separatorBox`, `${RBC}.separator.${v.name}`],
      fixed: {paddingInline: '$space.s1_5', paddingBlock: '—'},
    },
    {
      component: 'BreadcrumbItem',
      part: 'link crumb',
      variant: `variant=${v.name}`,
      core: [`${BI}.${v.size}`, `${BI}.link`, `${BI}.${v.link}`],
      rn: [`${RBI}.crumb`, `${RBI}.words.${v.name}`, `${RBI}.ink.link`],
      fixed: {borderRadius: '$radius.inner', paddingBlock: '—'},
    },
    {
      component: 'BreadcrumbItem',
      part: 'current crumb',
      variant: `variant=${v.name}`,
      core: [
        `${BI}.${v.size}`,
        `${BI}.contentWrapper`,
        `${BI}.current`,
        `${BI}.${v.current}`,
      ],
      rn: [
        `${RBI}.crumb`,
        `${RBI}.words.${v.name}`,
        v.name === 'default'
          ? `${RBI}.ink.current`
          : `${RBI}.ink.currentSupporting`,
      ],
      // The crumb box keeps the link crumbs' block padding so a trail's height does not depend on which step is current
      // (core's separators carry the same padding, so the row height matches whenever a separator is shown).
      only: ['color', 'font', 'backgroundColor', 'gap'],
      fixed: {
        fontWeight:
          v.name === 'default'
            ? '$font.body.weight'
            : '$font.supporting.weight',
      },
    },
  ]),
];

// --- Pagination -----------------------------------------------------------------------------------------------------
const PG = 'Pagination/Pagination.tsx#styles';
const RPG = 'Pagination/Pagination.styles.ts#usePaginationStyles';
const BTN = 'Button/Button.tsx';
const PG_SIZES = ['sm', 'md'] as const;

const PAGINATION: ParityEntry[] = [
  {
    component: 'Pagination',
    part: 'root',
    variant: 'rest',
    core: [`${PG}.root`],
    rn: [`${RPG}.root`],
    fixed: {gap: '$space.s3'},
  },
  {
    component: 'Pagination',
    part: 'controls',
    variant: 'rest',
    core: [`${PG}.controls`],
    rn: [`${RPG}.controls`],
  },
  ...PG_SIZES.map((size): ParityEntry => ({
    component: 'Pagination',
    part: 'page button (core ghost Button)',
    variant: `rest, size=${size}`,
    core: [
      `${BTN}#styles.base`,
      `${BTN}#sizeStyles.${size}`,
      `${BTN}#variants.ghost`,
    ],
    rn: [`${RPG}.button`, `${RPG}.buttonSize.${size}`, `${RPG}.pageWords`],
    // Core's radius is `var(--_button-radius, radius.element)` (a group squares it); a page button is never grouped.
    skip: ['borderRadius', 'gap'],
    deliberate: {paddingBlock: 'touchHeight'},
    fixed: {
      paddingInline: '$space.s1',
      fontWeight:
        size === 'sm' ? '$font.supporting.weight' : '$font.label.weight',
      ...(size === 'sm'
        ? {
            fontSize: '$font.supporting.size',
            lineHeight: '$font.supporting.leading',
          }
        : {}),
    },
  })),
  {
    component: 'Pagination',
    part: 'page button (core ghost Button)',
    variant: 'current page',
    core: [
      `${BTN}#styles.base`,
      `${BTN}#sizeStyles.md`,
      `${BTN}#variants.ghost`,
      `${PG}.activePage`,
    ],
    rn: [
      `${RPG}.button`,
      `${RPG}.buttonSize.md`,
      `${RPG}.current`,
      `${RPG}.pageWords`,
      `${RPG}.currentWords`,
    ],
    skip: ['borderRadius', 'gap'],
    deliberate: {paddingBlock: 'touchHeight'},
    fixed: {backgroundColor: '$color.accent', color: '$color.onAccent'},
  },
  {
    component: 'Pagination',
    part: 'page button (core ghost Button)',
    variant: 'disabled',
    core: [
      `${BTN}#styles.base`,
      `${BTN}#sizeStyles.md`,
      `${BTN}#variants.ghost`,
      `${BTN}#styles.disabled`,
    ],
    rn: [
      `${RPG}.button`,
      `${RPG}.buttonSize.md`,
      `${RPG}.pageWords`,
      `${RPG}.disabledWords`,
    ],
    only: ['backgroundColor', 'color', 'opacity'],
    deliberate: {color: 'noOpacityDisabled', opacity: 'noOpacityDisabled'},
  },
  ...PG_SIZES.map((size): ParityEntry => ({
    component: 'Pagination',
    part: 'ellipsis',
    variant: `size=${size}`,
    core:
      size === 'sm'
        ? [`${PG}.ellipsis`, `${PG}.ellipsisSm`]
        : [`${PG}.ellipsis`],
    rn: [
      `${RPG}.words.${size}`,
      `${RPG}.ellipsis`,
      `${RPG}.ellipsisSize.${size}`,
    ],
    // The glyph is a Text in the controls row, centred by the row the element-height page buttons size; React Native
    // Text cannot centre its line vertically inside an explicit height on iOS.
    deliberate: {height: 'structural'},
    fixed: {paddingInline: '$space.s1'},
  })),
  {
    component: 'Pagination',
    part: 'count / compact readout',
    variant: 'rest',
    core: [
      'Text/text.stylex.ts#sizeByTypeStyles.body',
      'Text/text.stylex.ts#sizeStyles.sm',
      'Text/text.stylex.ts#defaultWeightByTypeStyles.body',
      'Text/text.stylex.ts#colorStyles.secondary',
    ],
    rn: [`${RPG}.info`],
    fixed: {
      fontSize: '$font.label.size',
      lineHeight: '$font.label.leading',
      fontWeight: '$font.label.weight',
    },
  },
  ...PG_SIZES.map((size): ParityEntry => ({
    component: 'Pagination',
    part: 'dot',
    variant: `rest, size=${size}`,
    core: size === 'sm' ? [`${PG}.dot`, `${PG}.dotSm`] : [`${PG}.dot`],
    rn: [`${RPG}.dotTarget`, `${RPG}.dot`, `${RPG}.dotSize.${size}`],
    equivalent: CIRCLE,
    fixed: {
      backgroundColor: '$color.border',
      padding: '$space.s1',
      borderRadius: '$radius.full',
      ...(size === 'sm' ? {height: '$space.s2'} : {}),
    },
  })),
  {
    component: 'Pagination',
    part: 'dot',
    variant: 'current',
    core: [`${PG}.dot`, `${PG}.dotActive`],
    rn: [
      `${RPG}.dotTarget`,
      `${RPG}.dot`,
      `${RPG}.dotSize.md`,
      `${RPG}.dotCurrent`,
    ],
    equivalent: CIRCLE,
  },
  {
    component: 'Pagination',
    part: 'dot',
    variant: 'disabled',
    core: [`${PG}.dot`, `${PG}.dotDisabled`],
    rn: [
      `${RPG}.dotTarget`,
      `${RPG}.dot`,
      `${RPG}.dotSize.md`,
      `${RPG}.dotDisabled`,
    ],
    equivalent: CIRCLE,
    deliberate: {
      backgroundColor: 'noOpacityDisabled',
      opacity: 'noOpacityDisabled',
    },
  },
  {
    component: 'Pagination',
    part: 'dots row',
    variant: 'rest',
    core: [`${PG}.dotsContainer`],
    rn: [`${RPG}.dots`],
  },
  {
    component: 'Pagination',
    part: 'input group',
    variant: 'rest',
    core: [`${PG}.inputGroup`],
    rn: [`${RPG}.inputRow`],
    fixed: {gap: '$space.s2'},
  },
  ...PG_SIZES.map((size): ParityEntry => ({
    component: 'Pagination',
    part: 'input noun / total',
    variant: `size=${size}`,
    core:
      size === 'sm'
        ? [`${PG}.inputLabel`, `${PG}.inputLabelSm`]
        : [`${PG}.inputLabel`],
    rn: [`${RPG}.words.${size}`, `${RPG}.readout`],
  })),
];

// --- Stepper --------------------------------------------------------------------------------------------------------
const ST = 'Stepper/Step.tsx#styles';
const RST = 'Stepper/Step.styles.ts#useStepStyles';
const SR = 'Stepper/Stepper.tsx#styles';
const RSR = 'Stepper/Stepper.styles.ts#useStepperStyles';
const DENSITIES = [
  ['compact', 'densityCompact'],
  ['balanced', 'densityBalanced'],
  ['spacious', 'densitySpacious'],
] as const;

const STEPPER: ParityEntry[] = [
  {
    component: 'Stepper',
    part: 'step list',
    variant: 'horizontal',
    core: [`${SR}.horizontal`],
    rn: [`${RSR}.list`, `${RSR}.horizontal`],
    fixed: {gap: '$space.s2'},
  },
  {
    component: 'Stepper',
    part: 'step list',
    variant: 'vertical',
    core: [`${SR}.vertical`],
    rn: [`${RSR}.list`, `${RSR}.vertical`],
    fixed: {gap: '0'},
  },
  {
    component: 'Stepper',
    part: 'step list',
    variant: 'horizontal, on-track',
    core: [`${SR}.horizontal`, `${SR}.horizontalOnTrack`],
    rn: [`${RSR}.list`, `${RSR}.horizontal`, `${RSR}.onTrack`],
    fixed: {gap: '$space.s2'},
  },
  {
    component: 'Stepper',
    part: 'step list',
    variant: 'vertical, on-track',
    core: [`${SR}.vertical`, `${SR}.verticalOnTrack`],
    rn: [`${RSR}.list`, `${RSR}.vertical`, `${RSR}.onTrack`],
  },
  {
    component: 'Stepper',
    part: 'collapsed summary row',
    variant: 'rest',
    core: [`${SR}.summary`],
    rn: [`${RSR}.summary`],
    only: ['gap'],
  },
  {
    component: 'Step',
    part: 'bar',
    variant: 'horizontal, not reached',
    core: [`${ST}.horizontalBar`, `${ST}.connectorTrack`],
    rn: [`${RST}.track`],
    fixed: {backgroundColor: '$color.track', height: '4'},
  },
  {
    component: 'Step',
    part: 'bar',
    variant: 'vertical, not reached',
    core: [`${ST}.verticalBar`, `${ST}.connectorTrack`],
    rn: [`${RST}.trackVertical`],
    fixed: {backgroundColor: '$color.track'},
  },
  {
    component: 'Step',
    part: 'bar',
    variant: 'reached',
    core: [{ref: `${ST}.connectorTrack`, pseudo: '::before'}],
    rn: [`${RST}.reached.progress`],
    only: ['backgroundColor'],
  },
  {
    component: 'Step',
    part: 'vertical step',
    variant: 'rest',
    core: [`${ST}.verticalRoot`],
    rn: [`${RST}.rootVertical`],
    fixed: {gap: '$space.s3'},
  },
  {
    component: 'Step',
    part: 'vertical step',
    variant: 'on-track',
    core: [`${ST}.otRowWrap`],
    rn: [`${RST}.rootVertical`, `${RST}.rootVerticalOnTrack`],
    fixed: {gap: '$space.s3'},
  },
  {
    component: 'Step',
    part: 'indicator · label row',
    variant: 'rest',
    core: [`${ST}.iconLabelRow`],
    rn: [`${RST}.header`],
    only: ['gap'],
  },
  ...DENSITIES.map(([density, core]): ParityEntry => ({
    component: 'Step',
    part: 'step',
    variant: `density=${density}`,
    core: [`${ST}.${core}`],
    rn: [`${RST}.density.${density}`],
  })),
  {
    component: 'Step',
    part: 'number badge',
    variant: 'not started',
    core: [`${ST}.numberBadge`, `${ST}.numberNotStarted`],
    rn: [`${RST}.indicator`],
    // The digits are their own Text (`indicatorWords`, next entry).
    skip: ['color', 'font', 'fontSize'],
    fixed: {
      height: '$space.s6',
      borderWidth: '$size.borderWidth',
      borderColor: '$color.border',
      backgroundColor: '—',
    },
  },
  {
    component: 'Step',
    part: 'number badge digits',
    variant: 'not started',
    core: [`${ST}.numberBadge`, `${ST}.numberNotStarted`],
    rn: [`${RST}.indicatorWords`],
    only: ['color', 'fontSize', 'fontWeight'],
    fixed: {fontSize: '$font.supporting.size'},
  },
  {
    component: 'Step',
    part: 'number badge',
    variant: 'completed / active',
    core: [`${ST}.numberBadge`, `${ST}.numberCompleted`],
    rn: [`${RST}.indicator`, `${RST}.indicatorFilled.progress`],
    skip: ['color', 'font', 'fontSize'],
    fixed: {borderColor: '$color.accent'},
  },
  {
    component: 'Step',
    part: 'number badge digits',
    variant: 'completed / active',
    core: [`${ST}.numberBadge`, `${ST}.numberInProgress`],
    rn: [`${RST}.indicatorWords`, `${RST}.onFilled.progress`],
    only: ['color', 'fontSize', 'fontWeight'],
    fixed: {color: '$color.onAccent'},
  },
  ...STATUSES.flatMap((status): ParityEntry[] => {
    const cap = status[0]!.toUpperCase() + status.slice(1);
    return [
      {
        component: 'Step',
        part: 'number badge',
        variant: `status=${status}, reached`,
        core: [`${ST}.numberBadge`, `${ST}.number${cap}`],
        rn: [`${RST}.indicator`, `${RST}.indicatorFilled.${status}`],
        only: ['backgroundColor', 'borderColor', 'borderWidth'],
      },
      {
        component: 'Step',
        part: 'number badge digits',
        variant: `status=${status}, reached`,
        core: [`${ST}.number${cap}`],
        rn: [`${RST}.onFilled.${status}`],
        only: ['color'],
      },
    ];
  }),
  {
    component: 'Step',
    part: 'number badge',
    variant: 'disabled',
    core: [`${ST}.numberBadge`, `${ST}.numberDisabled`],
    rn: [`${RST}.indicator`, `${RST}.indicatorDisabled`],
    only: ['backgroundColor', 'borderColor', 'borderWidth', 'opacity'],
    deliberate: {opacity: 'noOpacityDisabled'},
    fixed: {borderColor: '$color.iconDisabled'},
  },
  {
    component: 'Step',
    part: 'label',
    variant: 'rest (completed)',
    core: [`${ST}.label`],
    rn: [`${RST}.label`],
    fixed: {fontWeight: '$font.weight.medium'},
  },
  {
    component: 'Step',
    part: 'label',
    variant: 'active',
    core: [`${ST}.label`, `${ST}.labelInProgress`],
    rn: [`${RST}.label`, `${RST}.labelActive`],
  },
  {
    component: 'Step',
    part: 'label',
    variant: 'not started',
    core: [`${ST}.label`, `${ST}.labelNotStarted`],
    rn: [`${RST}.label`, `${RST}.labelMuted`],
  },
  {
    component: 'Step',
    part: 'label',
    variant: 'disabled',
    core: [`${ST}.label`, `${ST}.labelDisabled`],
    rn: [`${RST}.label`, `${RST}.disabledWords`],
  },
  {
    component: 'Step',
    part: 'description',
    variant: 'rest',
    core: [`${ST}.description`],
    rn: [`${RST}.description`],
    fixed: {lineHeight: '$font.supporting.leading'},
  },
  {
    component: 'Step',
    part: 'optional marker',
    variant: 'rest',
    core: [`${ST}.optionalText`],
    rn: [`${RST}.optional`],
    fixed: {
      fontSize: '$font.supporting.size',
      lineHeight: '$font.supporting.leading',
      fontWeight: '$font.supporting.weight',
    },
  },
  {
    component: 'Step',
    part: 'content',
    variant: 'rest',
    core: [`${ST}.stepContent`],
    rn: [`${RST}.children`],
  },
];

// --- AppShell -------------------------------------------------------------------------------------------------------
const AS = 'AppShell/AppShell.tsx#styles';
const RAS = 'AppShell/AppShell.styles.ts#useAppShellStyles';

const APP_SHELL: ParityEntry[] = [
  {
    component: 'AppShell',
    part: 'nav area',
    variant: 'variant=wash',
    core: [`${AS}.variantWash`, `${AS}.navAreaWash`],
    rn: [`${RAS}.nav.wash`],
  },
  {
    component: 'AppShell',
    part: 'nav area',
    variant: 'variant=surface',
    core: [`${AS}.variantSurface`, `${AS}.navAreaSurface`],
    rn: [`${RAS}.nav.surface`],
  },
  {
    component: 'AppShell',
    part: 'nav area',
    variant: 'variant=section',
    core: [`${AS}.variantSection`],
    rn: [`${RAS}.nav.section`],
  },
  {
    component: 'AppShell',
    part: 'nav area',
    variant: 'variant=elevated',
    core: [`${AS}.variantElevated`, `${AS}.navAreaWash`],
    rn: [`${RAS}.nav.elevated`],
  },
  {
    component: 'AppShell',
    part: 'content area',
    variant: 'variant=wash',
    core: [`${AS}.variantWash`, `${AS}.contentBgWash`],
    rn: [`${RAS}.content.wash`],
  },
  {
    component: 'AppShell',
    part: 'content area',
    variant: 'variant=surface',
    core: [`${AS}.variantSurface`, `${AS}.contentBgSurface`],
    rn: [`${RAS}.content.surface`],
  },
  {
    component: 'AppShell',
    part: 'content area',
    variant: 'variant=section',
    core: [`${AS}.variantSection`],
    rn: [`${RAS}.content.section`],
  },
  {
    component: 'AppShell',
    part: 'content area',
    variant: 'variant=elevated (top nav and inline side nav, wide window)',
    core: [
      `${AS}.variantElevated`,
      `${AS}.contentBgTransparent`,
      `${AS}.elevatedBackdrop`,
    ],
    rn: [`${RAS}.content.elevated`, `${RAS}.elevatedCorner`],
    fixed: {
      borderTopEndRadius: '$radius.page',
      borderBottomStartRadius: '$radius.page',
      borderBottomEndRadius: '$radius.page',
      boxShadow: '$shadow.low',
    },
  },
  {
    component: 'AppShell',
    part: 'content area',
    variant: 'variant=elevated (otherwise)',
    core: [`${AS}.variantElevated`, `${AS}.contentBgSurface`],
    rn: [`${RAS}.content.elevated`],
    fixed: {borderTopStartRadius: '$radius.page'},
  },
  {
    component: 'AppShell',
    part: 'header divider',
    variant: 'variant=section',
    core: ['Layout/LayoutHeader.tsx#styles.divider'],
    rn: [`${RAS}.headerDivider`],
    fixed: {
      borderBottomWidth: '$size.borderWidth',
      borderTopColor: '$color.border',
      borderStartColor: '$color.border',
      borderEndColor: '$color.border',
    },
  },
  {
    component: 'AppShell',
    part: 'side nav divider',
    variant: 'variant=section',
    core: ['Layout/LayoutPanel.tsx#styles.dividerEnd'],
    rn: [`${RAS}.sideDivider`],
    fixed: {
      borderEndWidth: '$size.borderWidth',
      borderTopColor: '$color.border',
      borderBottomColor: '$color.border',
      borderStartColor: '$color.border',
    },
  },
];

// --- Toolbar --------------------------------------------------------------------------------------------------------
const SEC = 'Section/Section.tsx';
const RTB = 'Toolbar/Toolbar.styles.ts#useToolbarStyles';
const EDGE = {
  top: 'Top',
  bottom: 'Bottom',
  start: 'Start',
  end: 'End',
} as const;

const TOOLBAR: ParityEntry[] = [
  {
    component: 'Toolbar (core Section)',
    part: 'bar',
    variant: 'rest, variant=transparent',
    core: [
      `${SEC}#variantStyles.transparent`,
      'Layout/paddingStyles.stylex.ts#paddingStyles.4',
      'Layout/padding.stylex.ts#paddingBlockStyles.2',
      'Toolbar/Toolbar.tsx#styles.baseFlex',
    ],
    rn: [`${RTB}.root`, `${RTB}.size.md`, `${RTB}.variant.transparent`],
    // Core sizes the bar with its members plus the block padding; React Native draws that sum as a floor (the members'
    // element height for the size, grown with the text size, plus the padding) so an empty slot keeps the bar's height.
    skip: ['height'],
    fixed: {
      paddingInline: '$space.s2',
      paddingBlock: '$space.s1',
      gap: '$space.s2',
    },
  },
  {
    component: 'Toolbar (core Section)',
    part: 'bar',
    variant: 'variant=section',
    core: [`${SEC}#variantStyles.section`],
    rn: [`${RTB}.variant.section`],
  },
  {
    component: 'Toolbar (core Section)',
    part: 'bar',
    variant: 'variant=muted',
    core: [`${SEC}#variantStyles.muted`],
    rn: [`${RTB}.variant.muted`],
  },
  ...(['top', 'bottom', 'start', 'end'] as const).map((edge): ParityEntry => ({
    component: 'Toolbar (core Section)',
    part: 'divider',
    variant: `dividers=[${edge}]`,
    core: [`${SEC}#dividerStyles.${edge}`],
    rn: [`${RTB}.divider.${edge}`],
    fixed: {
      [`border${EDGE[edge]}Width`]: '$size.borderWidth',
      ...Object.fromEntries(
        (['Top', 'Bottom', 'Start', 'End'] as const)
          .filter(side => side !== EDGE[edge])
          .map(side => [`border${side}Color`, '$color.border']),
      ),
    },
  })),
];

export const NAVIGATION_ENTRIES: readonly ParityEntry[] = [
  ...TOP_NAV,
  ...SIDE_NAV,
  ...MOBILE_NAV,
  ...NAV_MENU,
  ...NAV_ICON,
  ...TAB_LIST,
  ...BREADCRUMBS,
  ...PAGINATION,
  ...STEPPER,
  ...APP_SHELL,
  ...TOOLBAR,
];

/** Core folders of this family with no entry, and why (layout-only, or drawn by another entry). */
export const NAVIGATION_UNAUDITED: Readonly<Record<string, string>> = {};
