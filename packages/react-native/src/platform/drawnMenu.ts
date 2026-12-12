// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Drawn menu appearance (the Apple HIG is binding).
 * The library's drawn (JS) menu imitates the platform's own menu where the system menu cannot be used (no system menu
 * host, React content in the menu, Android): iOS's UIMenu on iOS, Material 3's menu on Android; on the web (react-native-web)
 * it keeps core's look. Content colours (primary, secondary, destructive, disabled ink) always stay core's tokens; the
 * container, type sizes, row metrics and motion follow the platform — the deliberate `systemMenu` divergence in
 * docs/parity/web-parity.md.
 *
 * The numbers are the platforms' own, not theme tokens, so they live here with the other platform constants
 * (MIN_TOUCH_TARGET). Sources and status:
 * - iOS (UIMenu): type sizes are the iOS Dynamic Type sizes at the default content size — body 17 pt (row title),
 *   subheadline 15 pt (row subtitle), footnote 13 pt (section title) — with their default line heights 22/20/18 pt
 *   (Apple, HIG › Typography, "iOS, iPadOS Dynamic Type sizes"). The geometry is measured from the system UIMenu on an
 *   iOS 27.1 simulator (iPhone 17, 3× captures of this library's native menus), not published values: a
 *   250 pt panel with a 30 pt corner and 10 pt top and bottom insets; 42 pt rows (the hit floor is still 44 pt, by
 *   hitSlop); titles at 28 pt from the panel edge, 44 pt when the row has a leading checkmark (centred at 27 pt), 64 pt
 *   when it has a leading icon (centred at 40 pt); section separators inset 24 pt with 10 pt above and below; a held row's highlight is a platter inset 10 pt from the
 *   panel's sides with concentric ~20 pt corners (not a full-width band). Since
 *   iOS 26 the system draws icons leading, not trailing. The appear scale is a judgement, not a measurement.
 * - Android (Material 3 menu, the Compose `MenuTokens` baseline): container corner extra-small 4 dp, elevation
 *   level 2 (a low shadow), 8 dp vertical container padding, 48 dp items, 12 dp horizontal item padding, 12 dp icon gap,
 *   label-large type 14/20 sp at medium weight, 112–280 dp wide.
 */
import {Platform} from 'react-native';

export type DrawnMenuLook = 'ios' | 'android' | 'web';

/** The menu look for the platform the bundle runs on (Platform.OS read per call, so tests can switch it). */
export function drawnMenuLook(): DrawnMenuLook {
  return Platform.OS === 'ios'
    ? 'ios'
    : Platform.OS === 'android'
      ? 'android'
      : 'web';
}

/** iOS UIMenu (see the file comment for which numbers are published and which are measured approximations). */
export const UIMENU_METRICS = {
  type: {
    title: {size: 17, lineHeight: 22},
    subtitle: {size: 15, lineHeight: 20},
    sectionTitle: {size: 13, lineHeight: 18},
  },
  rowMinHeight: 42,
  rowPaddingBlock: 10,
  /** Title inset from the panel's leading edge on a row with no leading column; the trailing inset. */
  rowPaddingStart: 28,
  rowPaddingEnd: 20,
  /** A row with a leading checkmark column starts nearer the edge: the checkmark is centred at 27 pt. */
  markRowPaddingStart: 16,
  markColumn: 22,
  /** Checkmark to title (the column gap is shortened to this after the checkmark). */
  markGap: 6,
  iconColumn: 24,
  /** Icon to title, and between other row slots. */
  columnGap: 12,
  containerRadius: 30,
  containerPaddingBlock: 10,
  /**
   * The highlight platter (pressed, hovered, keyboard-focused or open row) is inset this far from the panel's sides and
   * takes the concentric corner, containerRadius − highlightInset = 20 pt (measured: a held UIMenu row's highlight
   * starts 10 pt in from the panel's leading and trailing edges with ~20 pt corners, iOS 27.1 simulator).
   */
  highlightInset: 10,
  minWidth: 250,
  separatorInset: 24,
  /** The panel grows from this scale at its anchor corner. */
  appearScale: 0.6,
} as const;

/** Material 3 menu (Compose MenuTokens baseline; see the file comment). */
export const MATERIAL_MENU_METRICS = {
  type: {
    label: {size: 14, lineHeight: 20},
    supporting: {size: 12, lineHeight: 16},
  },
  rowMinHeight: 48,
  rowPaddingInline: 12,
  iconGap: 12,
  containerRadius: 4,
  containerPaddingBlock: 8,
  minWidth: 112,
  maxWidth: 280,
  dividerMarginBlock: 8,
  /** The panel grows from this scale at its anchor edge (Compose DropdownMenu's enter transition). */
  appearScale: 0.8,
} as const;
