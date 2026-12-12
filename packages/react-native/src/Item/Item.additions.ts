// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Item (rn-library.md section 4). The upstream object, packages/native/src/components/Item.ts
// (Copyright (c) Meta Platforms, Inc. and affiliates, MIT; see upstream/LICENSE), is copied unchanged. Its
// contract is the `.contract.ts` beside it. `swipeActions`/`swipeBehavior` diverge from that object: upstream lists
// them web-only (a native platform's swipe actions live in its own list view), and this library draws the gesture
// itself with React Native's responder system, so a row honors them wherever it sits (partial-gap batch 1).
// `density` gains a fourth value, `table`, ahead of core 0.7.17 (a library addition: core's density stops at
// compact/balanced/spacious and has no minimum height): the iOS cell metrics a grouped or plain table row needs.
import type {RNAdditions} from '../contract/additions';
import {
  ON_PRESS_PROP,
  ON_PRESS_REASON,
  ON_PRESS_SAME_MEANING,
} from '../internal/pressProps';

export const additions: RNAdditions = {
  name: 'Item',
  doc: {file: 'Item/Item', component: 'Item'},
  baseTarget: 'root',
  slots: {
    label: 'text',
    description: 'content',
    marker: 'content',
    startContent: 'content',
    endContent: 'content',
    labelEndContent: 'content',
  },
  callbacks: ['onClick'],
  sameMeaning: {
    onClick: 'a press, as in Compose',
    onLongPress:
      "a hold, as React Native's Pressable onLongPress (no event argument), past the shared press controller",
    onPress: ON_PRESS_SAME_MEANING,
  },
  webOnly: {
    target: 'HTML link target',
    rel: 'HTML link relationship',
    'data-testid': 'web test selector; native platforms use the base id',
  },
  divergesFromUpstream: {
    onPress: ON_PRESS_REASON,
    swipeActions:
      "upstream lists it web-only (a native platform's swipe actions work only inside its own list view); this library draws the row's swipe with responder handlers and Animated, so any row can honor it",
    swipeBehavior: 'offered with swipeActions (upstream lists both web-only)',
    onLongPress:
      'Core Item has no hold handler; core names it onLongPress in its useLongPress hook',
    stateLabel:
      'Core Item has no spoken-only state; a row whose state is a glyph (the playing track) needs words for screen readers',
    density:
      "Core 0.7.17 has compact, balanced and spacious; 'table' adds the iOS cell metrics (inline inset space.s4, a minimum height of MIN_TOUCH_TARGET grown with the text size, uncapped)",
    endValue:
      'UIKit value cell; Home and Settings rows at AX sizes: core Item has no trailing value text; a value beside an accessory (a count before a chevron) moves under the label at accessibility sizes while the accessory stays at the end',
    tone: 'Core Item has no tone; iOS draws a destructive row (Button(role: .destructive) in a List: Sign Out, Delete Account) with its label in the error colour',
    labelWeight:
      "for an unread inbox row: core Item's label is a plain string; the web passes a weighted Text and an inbox bolds an unread row, so the label's weight is a prop (the Text weights)",
    isFullSwipeAllowed:
      'A full swipe always fires the outermost entry; an inbox turns it off (SwiftUI .swipeActions allowsFullSwipe: false) so a long swipe never archives or deletes by accident',
    description:
      "core's Item doc types the description as a string, while core's own ListItem/Item source takes a node (detail lines and an accent status under them); a node is drawn under the label as given, a string as a text line",
    backGesture:
      'Core runs in a browser, where no system back gesture competes with a drag; on iOS and Android it says when the back gesture may begin on a drag that starts on the component',
    labelEndContent:
      "Core Item's label is a node, so the web passes the label and its badge together; here the label is words, so the content after it is its own slot",
  },
  libraryProps: {
    onPress: ON_PRESS_PROP,
    endValue: {
      type: {kind: 'string'},
      optional: true,
      doc: "A trailing value (UIKit's value cell: About › 17.2, a count before a chevron): secondary words before endContent. At accessibility text sizes it moves under the label as a start-aligned line, so the label keeps the row's width and wraps between words, while endContent (a chevron) stays at the end. A pressable row reads it after the description.",
    },
    tone: {
      type: {kind: 'enum', values: ['default', 'destructive']},
      optional: true,
      doc: "The row's tone: 'destructive' draws the label and the leading slot's ink (marker, start content) in the error colour, stepped to 4.5:1 on the surface, page and pressed fill where the token falls short, as iOS's destructive row in a list (Sign Out, Delete Account); trailing content (a value, a chevron) stays as drawn. Disabled still wins. Default 'default'.",
    },
    labelWeight: {
      type: {kind: 'enum', values: ['normal', 'medium', 'semibold', 'bold']},
      optional: true,
      doc: "The label's weight (Text's weights): 'semibold' for an unread message. Default: the theme's body weight.",
    },
    isFullSwipeAllowed: {
      type: {kind: 'boolean'},
      optional: true,
      doc: 'Whether a long swipe (or a fling) fires the outermost entry. False: the row only uncovers its entries and rests open, and an entry fires on a tap (SwiftUI isFullSwipeAllowed: false). Default true.',
    },
    onLongPress: {
      type: {kind: 'fn', args: []},
      optional: true,
      doc: 'Called when the row is held for the long-press duration (LONG_PRESS_MS, 500 ms). The hold consumes the touch: the release does not also run onClick, and a touch that moves past the slop first runs neither. Screen readers reach it as the standard long-press action. Offer the same action somewhere in the main UI too. A row with only onLongPress is one element too.',
    },
    stateLabel: {
      type: {kind: 'string'},
      optional: true,
      doc: 'Spoken-only state read after the row\'s name, never drawn (for example "Now playing" beside a playing-bars glyph): the element\'s accessibility value on a pressable row, otherwise hidden words after the text.',
    },
    backGesture: {
      type: {kind: 'enum', values: ['always', 'atLeadingEdge', 'never']},
      optional: true,
      doc: "When the back gesture may begin on a drag that starts on a row with swipe actions. Unset: the row keeps the drag toward a side with entries (the content-wide back swipe yields, as in Mail). 'always' or 'atLeadingEdge' give a drag toward the back direction to the back gesture (the other side still swipes open); 'never' keeps the back direction even without entries on that side. An open row closes first under every value: a drag toward the back direction closes it, and only a closed row gives that direction away. The leading entries stay reachable through the row's accessibility actions. The native swipe row (an iOS opt-in) honours it from its revision 2; on an older binary a row that sets it is drawn. Under every value the leading screen-edge strip still goes back on iOS.",
    },
    labelEndContent: {
      type: {kind: 'content'},
      optional: true,
      doc: "Content drawn right after the label, before the description (an inline Beta badge after a feature's name, as an iOS sheet row's title accessory). It follows the label on its line and moves to the next line when the label fills it, at every text size, so the label is never cut for it; the slot gap separates them. A pressable row reads its words right after the label.",
    },
  },
  /** core's density union plus the library's `table` (see divergesFromUpstream). */
  typeOverrides: {
    density: "'compact' | 'balanced' | 'spacious' | 'table'",
    description: 'React.ReactNode',
  },
  /** core's ItemSwipeAction record (a content icon and a callback), declared in library code (Item/itemSwipe.ts). */
  typeImports: {ItemSwipeAction: 'Item/itemSwipe'},
};
