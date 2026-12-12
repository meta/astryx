// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/Item/Item.doc.mjs) with this library's additions (./Item.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   as (web element choice)
//   interactiveRef (web element reference)
//   target (HTML link target)
//   rel (HTML link relationship)
//   swipe (type "Swipe" has no portable definition yet)
//   ref (web element reference)
//   xstyle (web styling input)
//   className ("className" already means something else in web)
//   style (unsupported type "React.CSSProperties")
//   data-testid (web test selector; native platforms use the base id)
// diverges from upstream:
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
//   swipeActions (upstream lists it web-only (a native platform's swipe actions work only inside its own list view); this library draws the row's swipe with responder handlers and Animated, so any row can honor it)
//   swipeBehavior (offered with swipeActions (upstream lists both web-only))
//   onLongPress (Core Item has no hold handler; core names it onLongPress in its useLongPress hook)
//   stateLabel (Core Item has no spoken-only state; a row whose state is a glyph (the playing track) needs words for screen readers)
//   density (Core 0.7.17 has compact, balanced and spacious; 'table' adds the iOS cell metrics (inline inset space.s4, a minimum height of MIN_TOUCH_TARGET grown with the text size, uncapped))
//   endValue (UIKit value cell; Home and Settings rows at AX sizes: core Item has no trailing value text; a value beside an accessory (a count before a chevron) moves under the label at accessibility sizes while the accessory stays at the end)
//   tone (Core Item has no tone; iOS draws a destructive row (Button(role: .destructive) in a List: Sign Out, Delete Account) with its label in the error colour)
//   labelWeight (for an unread inbox row: core Item's label is a plain string; the web passes a weighted Text and an inbox bolds an unread row, so the label's weight is a prop (the Text weights))
//   isFullSwipeAllowed (A full swipe always fires the outermost entry; an inbox turns it off (SwiftUI .swipeActions allowsFullSwipe: false) so a long swipe never archives or deletes by accident)
//   description (core's Item doc types the description as a string, while core's own ListItem/Item source takes a node (detail lines and an accent status under them); a node is drawn under the label as given, a string as a text line)
//   backGesture (Core runs in a browser, where no system back gesture competes with a drag; on iOS and Android it says when the back gesture may begin on a drag that starts on the component)
//   labelEndContent (Core Item's label is a node, so the web passes the label and its badge together; here the label is words, so the content after it is its own slot)
// library additions (core does not document them; offered on iOS and Android): onPress, endValue, tone, labelWeight, isFullSwipeAllowed, onLongPress, stateLabel, backGesture, labelEndContent
// type overrides:
//   density (doc type replaced by `'compact' | 'balanced' | 'spacious' | 'table'`, DECISIONS A5)
//   description (doc type replaced by `React.ReactNode`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   ItemSwipeAction (src/Item/itemSwipe)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {ItemSwipeAction} from '../Item/itemSwipe';

/** Item core contract: shared by iOS and Android. */
export interface ItemCoreProps extends AstryxSharedBaseProps {
  /** Primary text identifying this item. Accepts string (auto-truncated) or ReactNode (for rich content). */
  label: string;
  /** Marker rendered before startContent as a direct flex child. Use for list bullets/counters that need custom baseline alignment. */
  marker?: React.ReactNode;
  /** Content rendered before the label/description area, such as an icon, avatar, or checkbox. */
  startContent?: React.ReactNode;
  /** Secondary text: subtitle, description, or supporting info. */
  description?: React.ReactNode;
  /** Content rendered after the label/description area, such as badges, metadata, timestamps, or action buttons. */
  endContent?: React.ReactNode;
  /** Vertical alignment of start/end content slots. 'center' centers each slot on the whole text block; 'start' lines up slot tops with the text's top; 'first-line' centers each slot on the label's first line, so a small mark stays level with the first line of a wrapped label. A slot taller than that line moves the text down. The `item` theme target reflects the value as `align`. */
  align?: 'center' | 'start' | 'first-line';
  /** Spacing density. "compact" uses 4px block padding, "balanced" uses 8px, and "spacious" uses 12px block and inline padding. */
  density?: 'compact' | 'balanced' | 'spacious' | 'table';
  /** Max lines before label truncates with ellipsis. */
  labelLines?: number;
  /** Max lines before description truncates with ellipsis. */
  descriptionLines?: number;
  /** How the label and description sit together. stacked puts the description on its own line below the label; inline keeps both on one line, description ellipsizing first, so the row fits a fixed-height host. */
  layout?: 'stacked' | 'inline';
  /** Click handler. Makes the item clickable with button semantics. */
  onClick?: () => void;
  /** Link URL. Makes the item a link via an invisible anchor element. A row whose root is already a link component (see `as`) carries the address on that root instead, and no invisible anchor is rendered. */
  href?: string;
  /** Highlighted state (hover/keyboard focus appearance). */
  isHighlighted?: boolean;
  /** Selected state. */
  isSelected?: boolean;
  /** Disabled state. Interactive rows stay keyboard-reachable but cannot activate. */
  isDisabled?: boolean;
  /** Deprecated (DEP-0017): pass swipe={createSwipe({leading, trailing})} instead. Each entry is `{id?, label, icon?, onActivate, isDisabled?, variant?: 'neutral' | 'accent' | 'destructive', hasRemoval?}`. Still works, with the swipe's current behavior, loading the swipe the first time a row has it, and is ignored when swipe is set; astryx upgrade rewrites static uses. */
  swipeActions?: {
    leading?: ReadonlyArray<ItemSwipeAction>;
    trailing?: ReadonlyArray<ItemSwipeAction>;
  };
  /** Deprecated (DEP-0017): pass swipeBehavior in createSwipe's options instead. Still works beside swipeActions, with the swipe's current behavior, and is ignored when swipe is set; astryx upgrade rewrites static uses. */
  swipeBehavior?: 'reveal' | 'commit';
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** A trailing value (UIKit's value cell: About › 17.2, a count before a chevron): secondary words before endContent. At accessibility text sizes it moves under the label as a start-aligned line, so the label keeps the row's width and wraps between words, while endContent (a chevron) stays at the end. A pressable row reads it after the description. */
  endValue?: string;
  /** The row's tone: 'destructive' draws the label and the leading slot's ink (marker, start content) in the error colour, stepped to 4.5:1 on the surface, page and pressed fill where the token falls short, as iOS's destructive row in a list (Sign Out, Delete Account); trailing content (a value, a chevron) stays as drawn. Disabled still wins. Default 'default'. */
  tone?: 'default' | 'destructive';
  /** The label's weight (Text's weights): 'semibold' for an unread message. Default: the theme's body weight. */
  labelWeight?: 'normal' | 'medium' | 'semibold' | 'bold';
  /** Whether a long swipe (or a fling) fires the outermost entry. False: the row only uncovers its entries and rests open, and an entry fires on a tap (SwiftUI isFullSwipeAllowed: false). Default true. */
  isFullSwipeAllowed?: boolean;
  /** Called when the row is held for the long-press duration (LONG_PRESS_MS, 500 ms). The hold consumes the touch: the release does not also run onClick, and a touch that moves past the slop first runs neither. Screen readers reach it as the standard long-press action. Offer the same action somewhere in the main UI too. A row with only onLongPress is one element too. */
  onLongPress?: () => void;
  /** Spoken-only state read after the row's name, never drawn (for example "Now playing" beside a playing-bars glyph): the element's accessibility value on a pressable row, otherwise hidden words after the text. */
  stateLabel?: string;
  /** When the back gesture may begin on a drag that starts on a row with swipe actions. Unset: the row keeps the drag toward a side with entries (the content-wide back swipe yields, as in Mail). 'always' or 'atLeadingEdge' give a drag toward the back direction to the back gesture (the other side still swipes open); 'never' keeps the back direction even without entries on that side. An open row closes first under every value: a drag toward the back direction closes it, and only a closed row gives that direction away. The leading entries stay reachable through the row's accessibility actions. The native swipe row (an iOS opt-in) honours it from its revision 2; on an older binary a row that sets it is drawn. Under every value the leading screen-edge strip still goes back on iOS. */
  backGesture?: 'always' | 'atLeadingEdge' | 'never';
  /** Content drawn right after the label, before the description (an inline Beta badge after a feature's name, as an iOS sheet row's title accessory). It follows the label on its line and moves to the next line when the label fills it, at every text size, so the label is never cut for it; the slot gap separates them. A pressable row reads its words right after the label. */
  labelEndContent?: React.ReactNode;
}

export const ITEM_CONTRACT: ContractData = {
  name: 'Item',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    marker: {kind: 'content', required: false},
    startContent: {kind: 'content', required: false},
    description: {kind: 'content', required: false},
    endContent: {kind: 'content', required: false},
    align: {
      kind: 'enum',
      required: false,
      values: ['center', 'start', 'first-line'],
      default: 'center',
    },
    density: {
      kind: 'enum',
      required: false,
      values: ['compact', 'balanced', 'spacious', 'table'],
      default: 'balanced',
    },
    labelLines: {kind: 'number', required: false},
    descriptionLines: {kind: 'number', required: false},
    layout: {
      kind: 'enum',
      required: false,
      values: ['stacked', 'inline'],
      default: 'stacked',
    },
    onClick: {kind: 'fn', required: false},
    href: {kind: 'string', required: false},
    isHighlighted: {kind: 'boolean', required: false, default: false},
    isSelected: {kind: 'boolean', required: false, default: false},
    isDisabled: {kind: 'boolean', required: false, default: false},
    swipeActions: {kind: 'record', required: false},
    swipeBehavior: {
      kind: 'enum',
      required: false,
      values: ['reveal', 'commit'],
      default: 'reveal',
    },
    onPress: {kind: 'fn', required: false},
    endValue: {kind: 'string', required: false},
    tone: {kind: 'enum', required: false, values: ['default', 'destructive']},
    labelWeight: {
      kind: 'enum',
      required: false,
      values: ['normal', 'medium', 'semibold', 'bold'],
    },
    isFullSwipeAllowed: {kind: 'boolean', required: false},
    onLongPress: {kind: 'fn', required: false},
    stateLabel: {kind: 'string', required: false},
    backGesture: {
      kind: 'enum',
      required: false,
      values: ['always', 'atLeadingEdge', 'never'],
    },
    labelEndContent: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: [
    'as',
    'interactiveRef',
    'target',
    'rel',
    'swipe',
    'ref',
    'xstyle',
    'className',
    'style',
    'data-testid',
  ],
  divergesFromUpstream: [
    'onPress',
    'swipeActions',
    'swipeBehavior',
    'onLongPress',
    'stateLabel',
    'density',
    'endValue',
    'tone',
    'labelWeight',
    'isFullSwipeAllowed',
    'description',
    'backGesture',
    'labelEndContent',
  ],
  typeOverrides: ['density', 'description'],
};
