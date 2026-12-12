// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Icon/Icon.doc.mjs) with this library's additions (./Icon.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   variant (type "IconVariant" has no portable definition yet)
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (web styling input)
//   ref (web element reference)
// diverges from upstream:
//   weight (vector icons: core's Icon has no weight; the glyphs are vectors, so the stroke is a parameter)
//   scalesWithText (fixed-size controls: core's Icon sizes follow the root font size; a glyph in a control that keeps its size at every text size (a floating map control) must keep its size too)
// library additions (core does not document them; offered on iOS and Android): weight, scalesWithText
// type overrides: none
// checkContract warnings: none
// forwarded handle: none
// Base props attach to the root.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';

/** Icon core contract: shared by iOS and Android. */
export interface IconCoreProps extends AstryxSharedBaseProps {
  /** Semantic icon name or SVG component. Valid semantic names: close, chevronDown, chevronLeft, chevronRight, chevronsLeft, chevronsRight, check, success, error, warning, info, calendar, clock, externalLink, menu, moreHorizontal, search, upload, arrowUp, arrowDown, arrowsUpDown, funnel, eyeSlash, viewColumns, copy, checkDouble, wrench, stop, microphone. A namespaced key such as `richtext:bold` names a glyph that one component or library registers, and a theme can replace it by key; a namespaced key that nothing registers renders nothing. For any icon not in this list, pass an SVG component directly (e.g. import from lucide-react or @heroicons/react). Note: this prop is called `icon`, not `name`. */
  icon: IconName;
  /** Color variant mapped to Astryx icon color tokens. Semantic values (primary through warning) follow the role, and inherit uses the surrounding text color. On the web, Icon also accepts the palette values blue, red, green, gray, cyan, teal, yellow, orange, pink, and purple, which pick a non-semantic hue. Native values: `primary` is the web's `"primary"`, `secondary` is the web's `"secondary"`, `tertiary` is the web's `"tertiary"`, `disabled` is the web's `"disabled"`, `accent` is the web's `"accent"`, `info` is the web's `"info"`, `success` is the web's `"success"`, `error` is the web's `"error"`, `warning` is the web's `"warning"`, `inherit` is the web's `"inherit"`. */
  color?:
    | 'primary'
    | 'secondary'
    | 'tertiary'
    | 'disabled'
    | 'accent'
    | 'info'
    | 'success'
    | 'error'
    | 'warning'
    | 'inherit';
  /** Icon size. xsm, sm, md, and lg are 12, 16, 20, and 24px at a 16px root and scale with the root font size; a theme sets a size's glyph dimension with width and height, in px or rem, on components.icon['size:sm'] (and the other sizes). An explicit value wins. When omitted, Icon uses the nearest default supplied by an owning Astryx component for its icon slot, then falls back to md when no contextual default exists. */
  size?: 'xsm' | 'sm' | 'md' | 'lg';
  /** Accessible name for a MEANINGFUL, standalone icon (a status glyph or icon-only indicator with no adjacent text). Setting it exposes the icon to screen readers as role="img" with this text as the accessible name (aria-label) and removes the default aria-hidden. Omit it (default) for decorative icons and the icon stays hidden from assistive tech (aria-hidden="true"). This is the accessible-name / alt-text prop for icons: one prop instead of manually setting aria-label + role + aria-hidden. An empty string is treated as decorative. Do not set it when an interactive parent (Button, IconButton, link) already names the control. */
  label?: string;
  /** How heavy the glyph's strokes draw: 'regular' is Lucide's stroke (2 in the 24-unit glyph box), 'medium' 2.5, 'bold' 3; strokes scale with the icon's size. Omitted: the theme's native.iconWeight, else regular. Filled glyphs and app-registered images ignore it. */
  weight?: 'regular' | 'medium' | 'bold';
  /** Whether the glyph grows with the text size (default true). False: the glyph keeps its nominal size (xsm, sm, md, lg = 12, 16, 20, 24) at every text size. Use it only when the glyph sits in a fixed-size control that itself does not grow, like Apple Maps' floating map controls; otherwise let icons scale. The control holding the fixed glyph should keep or offer the Large Content Viewer (iOS accessibilityShowsLargeContentViewer + accessibilityLargeContentTitle, which the library's largeContentProps sets on its own fixed controls such as the floating AppHeader's buttons; wrapping the Icon in LargeContentGlyph makes its glyph the viewer's image), so a long press at accessibility text sizes shows the glyph and its label enlarged, as Apple Maps' fixed controls do. Inside an owner's fixed icon frame (a tab bar) the frame decides either way. */
  scalesWithText?: boolean;
}

export const ICON_CONTRACT: ContractData = {
  name: 'Icon',
  baseTarget: 'root',
  core: {
    icon: {kind: 'icon', required: true},
    color: {
      kind: 'enum',
      required: false,
      values: [
        'primary',
        'secondary',
        'tertiary',
        'disabled',
        'accent',
        'info',
        'success',
        'error',
        'warning',
        'inherit',
      ],
      default: 'inherit',
    },
    size: {kind: 'enum', required: false, values: ['xsm', 'sm', 'md', 'lg']},
    label: {kind: 'string', required: false},
    weight: {
      kind: 'enum',
      required: false,
      values: ['regular', 'medium', 'bold'],
    },
    scalesWithText: {kind: 'boolean', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {
    color: {
      primary: 'primary',
      secondary: 'secondary',
      tertiary: 'tertiary',
      disabled: 'disabled',
      accent: 'accent',
      info: 'info',
      success: 'success',
      error: 'error',
      warning: 'warning',
      inherit: 'inherit',
    },
  },
  webOnly: ['variant', 'xstyle', 'className', 'style', 'ref'],
  divergesFromUpstream: ['weight', 'scalesWithText'],
  typeOverrides: [],
};
