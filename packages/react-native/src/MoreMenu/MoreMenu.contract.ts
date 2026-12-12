// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/MoreMenu/MoreMenu.doc.mjs) with this library's additions (./MoreMenu.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   isMenuOpen (new in core 0.7.17; not offered here yet)
//   xstyle (web styling input)
// diverges from upstream:
//   presentation (Core's presentation names drawn surfaces only; 'auto' (the library's default) uses the system menu (UIMenu through the platform package's host) when it can carry every row and draws the popover otherwise, 'native' asks for the system menu and warns in development with the reason when it draws; 'popover', 'bottom-sheet' and 'adaptive' always draw)
//   surface (As IconButton `surface`: the trigger as the platform’s glass circle when the menu floats over content (a feed’s top bar))
//   title (A visible title above the menu’s rows, as UIMenu’s `title` and SwiftUI Menu’s section header give)
// library values added after core’s:
//   presentation (auto, native)
// library additions (core does not document them; offered on iOS and Android): title, surface
// type overrides:
//   variant (doc type replaced by `'primary' | 'secondary' | 'ghost' | 'destructive'`, DECISIONS A5)
//   size (doc type replaced by `'sm' | 'md' | 'lg'`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   DropdownMenuOption (src/DropdownMenu/DropdownMenu.contract)
// forwarded handle: none
// Base props attach to the trigger.
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {IconName} from '../icons/registry';
import type {DropdownMenuOption} from '../DropdownMenu/DropdownMenu.contract';

/** MoreMenu core contract: shared by iOS and Android. */
export interface MoreMenuCoreProps extends AstryxSharedBaseProps {
  /** Menu items: data array of actions, dividers, and sections. Same type as DropdownMenu items prop. */
  items: ReadonlyArray<DropdownMenuOption>;
  /** Accessible label for the trigger button (aria-label) and tooltip text. */
  label?: string;
  /** Visual style variant of the trigger button. */
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
  /** Size of the trigger button. Without it, the trigger takes the surrounding size (from a SizeProvider, ButtonGroup, or Toolbar), else md. */
  size?: 'sm' | 'md' | 'lg';
  /** Override the default three-dot icon. Accepts any ReactNode. */
  icon?: IconName;
  /** Whether the menu trigger is disabled. */
  isDisabled?: boolean;
  /** Position of the menu relative to the trigger. Logical: start/end resolve against the menu's own inherited direction (RTL mirrors). */
  placement?: 'above' | 'below' | 'start' | 'end';
  /** Alignment along the placement axis. Use 'end' to align the menu with the trigger's trailing edge, which is usually what an overflow menu wants. */
  alignment?: 'start' | 'center' | 'end';
  /** Presentation policy forwarded to DropdownMenu. `adaptive` keeps the anchored popover on pointer-based layouts and uses a BottomSheet on a compact touch screen: a coarse primary pointer, and a viewport narrower than the theme `md` breakpoint (768px by default) or shorter than 500px. Omitted, the menu is the anchored popover, and under a finger or a pen, on every device, its trigger opens as it is pressed (inside a scroll view, after the 150 ms content-touch delay), and the opening finger picks after moving 10 px. Pass 'popover' to keep the pointer behavior on every device, a 500 ms hold included. */
  presentation?: 'popover' | 'bottom-sheet' | 'adaptive' | 'auto' | 'native';
  /** Callback fired when the menu opens or closes. */
  onOpenChange?: (isOpen: boolean) => void;
  /** The menu's title: a short line above its rows saying what the menu is about (who made the item and when, a byline). On iOS it is the system menu's title (UIMenu `title`: small secondary words above the rows); on Android and in the drawn menu, a header line in the supporting type above the rows. Read as a heading. With a plain-text `header` too, the title is the menu's title and the header a line under it (the menu then draws, since the system menu has one title); a `header` alone that is plain text is the system menu's title. */
  title?: string;
  /** What the trigger sits on, as IconButton `surface`: 'default' (the variant's fill) or 'glass' (a 44 pt circle on the platform's glass material, for a menu button floating over content). */
  surface?: 'default' | 'glass';
}

export const MORE_MENU_CONTRACT: ContractData = {
  name: 'MoreMenu',
  baseTarget: 'trigger',
  core: {
    items: {kind: 'array', required: true},
    label: {kind: 'string', required: false, default: 'More options'},
    variant: {
      kind: 'enum',
      required: false,
      values: ['primary', 'secondary', 'ghost', 'destructive'],
      default: 'ghost',
    },
    size: {
      kind: 'enum',
      required: false,
      values: ['sm', 'md', 'lg'],
      default: 'md',
    },
    icon: {kind: 'icon', required: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    placement: {
      kind: 'enum',
      required: false,
      values: ['above', 'below', 'start', 'end'],
      default: 'below',
    },
    alignment: {
      kind: 'enum',
      required: false,
      values: ['start', 'center', 'end'],
      default: 'start',
    },
    presentation: {
      kind: 'enum',
      required: false,
      values: ['popover', 'bottom-sheet', 'adaptive', 'auto', 'native'],
      default: 'auto',
    },
    onOpenChange: {kind: 'fn', required: false},
    title: {kind: 'string', required: false},
    surface: {kind: 'enum', required: false, values: ['default', 'glass']},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['isMenuOpen', 'xstyle'],
  divergesFromUpstream: ['presentation', 'surface', 'title'],
  typeOverrides: ['variant', 'size'],
};
