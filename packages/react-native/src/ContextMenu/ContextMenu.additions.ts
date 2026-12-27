// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ContextMenu (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'ContextMenu',
  /** The trigger area around the children: `id`/`isHidden` land on it; the surface derives `<id>-menu`. */
  baseTarget: 'trigger',
  slots: {children: 'content', menuContent: 'content'},
  sameMeaning: {children: 'the trigger area, as on the web'},
  webOnly: {
    triggerAs:
      'web element choice (a block div or an inline span); a React Native view never flows inside a line of text',
  },
  divergesFromUpstream: {
    presentation:
      "Core's presentation names drawn surfaces only; 'auto' (the library's default) uses the system menu (UIMenu through the platform package's host) when it can carry every row and draws the popover otherwise, 'native' asks for the system menu and warns in development with the reason when it draws; 'popover', 'bottom-sheet' and 'adaptive' always draw",
  },
  types: {
    /** Core's three entry kinds (action, divider, section) flattened into one record keyed by `type`. */
    ContextMenuOption: {
      type: {
        type: {kind: 'enum', values: ['divider', 'section']},
        optional: true,
        doc: 'Omitted for an action row; "divider" or "section" for the other two entry kinds.',
      },
      label: {
        type: {kind: 'string'},
        optional: true,
        doc: 'Words of an action row (required for one).',
      },
      onClick: {type: {kind: 'fn', args: []}, optional: true},
      onPress: {
        type: {kind: 'fn', args: []},
        optional: true,
        doc: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
      },
      icon: {type: {kind: 'icon'}, optional: true},
      isDisabled: {type: {kind: 'boolean'}, optional: true},
      variant: {
        type: {kind: 'enum', values: ['default', 'destructive']},
        optional: true,
      },
      title: {
        type: {kind: 'string'},
        optional: true,
        doc: 'Heading of a section entry.',
      },
      layout: {
        type: {kind: 'enum', values: ['list', 'row']},
        optional: true,
        doc: 'A section entry’s layout: `row` draws its items side by side as icon-only actions (DropdownMenuGroup `layout`).',
      },
      glyph: {
        type: {kind: 'string'},
        optional: true,
        doc: 'An emoji or short text drawn in an action row’s icon place (DropdownMenuItem `glyph`).',
      },
      isChecked: {
        type: {kind: 'boolean'},
        optional: true,
        doc: 'A checked row (true) or an unchecked checkable row (false): drawn with a checkmark column, read as selected or not, and carried to the system menu as an on/off state. Choosing it calls onClick. Leave it undefined for an ordinary action.',
      },
      selection: {
        type: {kind: 'enum', values: ['single', 'multiple']},
        optional: true,
        doc: "A section entry's selection: 'single' makes its rows a radio group (one checked row; system menus draw it as a single-selection group), 'multiple' a set of independent checkable rows. Rows say which is checked with isChecked; choosing the checked row again closes the menu without calling onClick. Its spoken name is the title, else the menu's name.",
      },
      items: {
        type: {kind: 'array', of: {kind: 'named', name: 'ContextMenuOption'}},
        optional: true,
        doc: 'Rows of a section, or the nested rows of an action row (a sub-menu).',
      },
    },
  },
  platforms: {
    ios: {
      preview: {
        type: {kind: 'content'},
        optional: true,
        doc: "The card the iOS system context menu lifts above its rows while it is open (UIKit's custom preview; the platform package's system menu, revision 2, `systemMenu.preview`), drawn in the theme's light or dark mode. Shown only when the system menu presents and only in the app's own runtime (a namespaced runtime gets none); the drawn menu (Android, a menu the system cannot carry) has no preview. Width at most the window's less 32 pt, height at most 0.6 of it. Without it the system lifts the touched area itself.",
      },
    },
  },
  libraryValues: {presentation: ['auto', 'native']},
  libraryDefaults: {presentation: 'auto'},
};
