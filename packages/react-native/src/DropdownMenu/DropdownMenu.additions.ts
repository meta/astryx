// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for DropdownMenu (rn-library.md section 4; A §1.2). No upstream native additions exist; authored here.
import type {RNAdditions} from '../contract/additions';
import {
  ACCESSIBILITY_HINT_DOC,
  ACCESSIBILITY_LABEL_DOC,
} from '../internal/accessibleNameOverride';
import {
  ON_PRESS_PROP,
  ON_PRESS_REASON,
  ON_PRESS_SAME_MEANING,
} from '../internal/pressProps';

export const additions: RNAdditions = {
  name: 'DropdownMenu',
  /** The trigger control: `id`/`isHidden` land on it; the surface derives `<id>-menu`. */
  baseTarget: 'trigger',
  slots: {header: 'content', footer: 'content', children: 'content'},
  sameMeaning: {
    children: "the menu's compound rows, as on the web",
    onClick: 'a press of the trigger, as in Compose',
    onPress: ON_PRESS_SAME_MEANING,
  },
  /** Core's render function returned web UI; here it returns React Native content. */
  typeOverrides: {renderTrigger: 'DropdownMenuTriggerRenderer'},
  typeImports: {DropdownMenuTriggerRenderer: 'DropdownMenu/triggerRenderer'},
  divergesFromUpstream: {
    onPress: ON_PRESS_REASON,
    isDisabled:
      'A renderTrigger menu needs a way to be disabled without a `button`; it also disables the built-in Button',
    renderTrigger:
      "offered here (for a menu on an avatar, a chip or a row): the function returns React Native content and receives {onClick, aria-haspopup, aria-expanded, isDisabled}, the web's names, so the web's spread works. The control names the menu's trigger (its own label) and stays inside the system menu host when the menu goes native",
    presentation:
      "Core's presentation names drawn surfaces only; 'auto' (the library's default) uses the system menu (UIMenu through the platform package's host) when it can carry every row and draws the popover otherwise, 'native' asks for the system menu and warns in development with the reason when it draws; 'popover', 'bottom-sheet' and 'adaptive' always draw",
    triggerLook:
      'The trigger drawn as a screen title that opens the menu (UIKit’s navigation-bar title menu, SwiftUI’s toolbarTitleMenu) instead of a button',
    title:
      'A visible title above the menu’s rows, as UIMenu’s `title` and SwiftUI Menu’s section header give',
  },
  libraryProps: {
    onPress: ON_PRESS_PROP,
    title: {
      type: {kind: 'string'},
      optional: true,
      doc: "The menu's title: a short line above its rows saying what the menu is about (who made the item and when, a byline). On iOS it is the system menu's title (UIMenu `title`: small secondary words above the rows); on Android and in the drawn menu, a header line in the supporting type above the rows. Read as a heading. With a plain-text `header` too, the title is the menu's title and the header a line under it (the menu then draws, since the system menu has one title); a `header` alone that is plain text is the system menu's title.",
    },
    isDisabled: {
      type: {kind: 'boolean'},
      optional: true,
      doc: 'Disables the trigger: the built-in Button (as `button.isDisabled`) or a renderTrigger control (its onClick does nothing and it receives isDisabled).',
    },
    triggerLook: {
      type: {kind: 'enum', values: ['button', 'title', 'large-title']},
      optional: true,
      doc: 'How the trigger is drawn: `button` (core’s Button look), `title` (the navigation bar’s title type with a small chevron, no fill: a title that opens a menu of places or modes) or `large-title` (a large title at the top of a page). `button.label` is the title’s words. A title look is the screen’s heading for screen readers (the header role, so the headings rotor finds it) and keeps the expanded state and the activate action; React Native gives an element one role, so it is not also announced as a button.',
    },
  },
  types: {
    /** Button's portable props the trigger takes (core: Button props except onClick). */
    DropdownMenuButtonProps: {
      label: {type: {kind: 'string'}},
      variant: {
        type: {
          kind: 'enum',
          values: ['primary', 'secondary', 'ghost', 'destructive'],
        },
        optional: true,
      },
      size: {type: {kind: 'enum', values: ['sm', 'md', 'lg']}, optional: true},
      icon: {type: {kind: 'icon'}, optional: true},
      isDisabled: {type: {kind: 'boolean'}, optional: true},
      isLoading: {type: {kind: 'boolean'}, optional: true},
      tooltip: {type: {kind: 'string'}, optional: true},
      isIconOnly: {
        type: {kind: 'boolean'},
        optional: true,
        doc: 'Core Button `isIconOnly`, which core’s `button` takes (Button props except onClick): the trigger draws as an icon-only square (needs `icon`) and `label` stays its accessibility name. A header action spelled out at large text sizes can collapse to its icon this way (QA-A-6). Divergence: with no `tooltip` the label becomes the long-press tooltip (core leaves the tooltip to the caller).',
      },
      accessibilityLabel: {
        type: {kind: 'string'},
        optional: true,
        doc: ACCESSIBILITY_LABEL_DOC,
      },
      accessibilityHint: {
        type: {kind: 'string'},
        optional: true,
        doc: ACCESSIBILITY_HINT_DOC,
      },
      surface: {
        type: {kind: 'enum', values: ['default', 'glass']},
        optional: true,
        doc: "With `isIconOnly`: what the icon-only trigger sits on, as IconButton `surface` — 'glass' draws it as a 44 pt circle on the platform's glass material (a menu button floating over content or media, a camera's flash).",
      },
    },
    /** Core's three entry kinds (action, divider, section) flattened into one record keyed by `type`; web-only link fields (target, rel) left out. */
    DropdownMenuOption: {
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
      href: {type: {kind: 'string'}, optional: true},
      description: {type: {kind: 'string'}, optional: true},
      endContent: {type: {kind: 'content'}, optional: true},
      hasCloseOnSelect: {type: {kind: 'boolean'}, optional: true},
      id: {type: {kind: 'string'}, optional: true},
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
        type: {kind: 'array', of: {kind: 'named', name: 'DropdownMenuOption'}},
        optional: true,
        doc: 'Rows of a section, or the nested rows of an action row (a sub-menu).',
      },
    },
  },
  libraryValues: {presentation: ['auto', 'native']},
  libraryDefaults: {presentation: 'auto'},
  docOverrides: {
    renderTrigger:
      'Draws the control the menu hangs off (an IconButton, a chip, an avatar, a list row) instead of the built-in Button. It receives the web\'s {onClick, aria-haspopup, aria-expanded} plus isDisabled, so the web\'s spread works unchanged: `renderTrigger={props => <IconButton icon="moreHorizontal" label="More" {...props} />}`. IconButton and Button say the menu\'s state (expanded or collapsed) and, for aria-haspopup \'menu\', the hint "Menu"; aria-haspopup is \'dialog\', with no hint, for a menu that opens as a dialog: a bottom sheet, or a drawn menu whose header or footer renders something. isDisabled is DropdownMenu\'s own (a library prop): through the spread the control draws disabled, and onClick does nothing meanwhile. A React Native Pressable takes aria-expanded itself but says nothing while closed on iOS, and has no popup attribute. Avatar, Token and list rows take no expanded state, so as a trigger they do not say whether the menu is open. Inside an AppHeader, a menu whose trigger is an IconButton, a Button or a `button` with an icon becomes the header\'s bar menu: renderTrigger is called only to read that control, its output is not drawn, and the bar menu sets the expanded state but gives no "Menu" hint and no iOS "collapsed" value. aria-controls is web-only. The control\'s own label names the trigger. Mutually exclusive with `button`.',
  },
};
