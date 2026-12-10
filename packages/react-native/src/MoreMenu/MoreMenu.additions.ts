// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for MoreMenu (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'MoreMenu',
  /** The icon-only trigger: `id`/`isHidden` land on it; the surface derives `<id>-menu`. */
  baseTarget: 'trigger',
  webOnly: {
    isMenuOpen: 'new in core 0.7.17; not offered here yet',
  },
  /** Core's `icon` is free-form content; here it is a shared icon name (FR17). */
  slots: {icon: 'icon'},
  /** Core's `ButtonVariant` / `ButtonSize` are Button's closed unions (B03 contract). */
  typeOverrides: {
    variant: "'primary' | 'secondary' | 'ghost' | 'destructive'",
    size: "'sm' | 'md' | 'lg'",
  },
  /** Same type as DropdownMenu `items` (core says so); declared once, in DropdownMenu's contract. */
  typeImports: {DropdownMenuOption: 'DropdownMenu/DropdownMenu.contract'},
  divergesFromUpstream: {
    presentation:
      "Core's presentation names drawn surfaces only; 'auto' (the library's default) uses the system menu (UIMenu through the platform package's host) when it can carry every row and draws the popover otherwise, 'native' asks for the system menu and warns in development with the reason when it draws; 'popover', 'bottom-sheet' and 'adaptive' always draw",
    surface:
      'As IconButton `surface`: the trigger as the platform’s glass circle when the menu floats over content (a feed’s top bar)',
    title:
      'A visible title above the menu’s rows, as UIMenu’s `title` and SwiftUI Menu’s section header give',
  },
  libraryProps: {
    title: {
      type: {kind: 'string'},
      optional: true,
      doc: "The menu's title: a short line above its rows saying what the menu is about (who made the item and when, a byline). On iOS it is the system menu's title (UIMenu `title`: small secondary words above the rows); on Android and in the drawn menu, a header line in the supporting type above the rows. Read as a heading. With a plain-text `header` too, the title is the menu's title and the header a line under it (the menu then draws, since the system menu has one title); a `header` alone that is plain text is the system menu's title as before.",
    },
    surface: {
      type: {kind: 'enum', values: ['default', 'glass']},
      optional: true,
      doc: "What the trigger sits on, as IconButton `surface`: 'default' (the variant's fill) or 'glass' (a 44 pt circle on the platform's glass material, for a menu button floating over content).",
    },
  },
  libraryValues: {presentation: ['auto', 'native']},
  libraryDefaults: {presentation: 'auto'},
};
