// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Every web-parity entry, by family (one file per family so parallel work merges by file), and the core component
 * folders that are deliberately not audited by token, with the reason.
 */
import type {ParityEntry} from '../compare';
import {FIELD_ENTRIES} from './field';
import {BUTTONS_ENTRIES, BUTTONS_UNAUDITED} from './buttons';
import {SELECTION_ENTRIES, SELECTION_UNAUDITED} from './selection';
import {SELECTORS_ENTRIES, SELECTORS_UNAUDITED} from './selectors';
import {DATES_ENTRIES, DATES_UNAUDITED} from './dates';
import {FEEDBACK_ENTRIES, FEEDBACK_UNAUDITED} from './feedback';
import {SURFACES_ENTRIES, SURFACES_UNAUDITED} from './surfaces';
import {NAVIGATION_ENTRIES, NAVIGATION_UNAUDITED} from './navigation';
import {CONTENT_ENTRIES, CONTENT_UNAUDITED} from './content';
import {LISTS_ENTRIES, LISTS_UNAUDITED} from './lists';
import {LAYOUT_ENTRIES, LAYOUT_UNAUDITED} from './layout';
import {CORE_0725_BRIEF} from '../pending';

export const PARITY_ENTRIES: readonly ParityEntry[] = [
  ...FIELD_ENTRIES,
  ...BUTTONS_ENTRIES,
  ...SELECTION_ENTRIES,
  ...SELECTORS_ENTRIES,
  ...DATES_ENTRIES,
  ...FEEDBACK_ENTRIES,
  ...SURFACES_ENTRIES,
  ...NAVIGATION_ENTRIES,
  ...CONTENT_ENTRIES,
  ...LISTS_ENTRIES,
  ...LAYOUT_ENTRIES,
];

/** Core folder → why it has no entry (no resting visual of its own, or drawn by another entry's part). */
export const UNAUDITED: Readonly<Record<string, string>> = {
  ...BUTTONS_UNAUDITED,
  ...SELECTION_UNAUDITED,
  ...SELECTORS_UNAUDITED,
  ...DATES_UNAUDITED,
  ...FEEDBACK_UNAUDITED,
  ...SURFACES_UNAUDITED,
  ...NAVIGATION_UNAUDITED,
  ...CONTENT_UNAUDITED,
  ...LISTS_UNAUDITED,
  ...LAYOUT_UNAUDITED,
  // Components core added after 0.7.7 that the library has no counterpart for yet: owed, not decided.
  ...Object.fromEntries(
    ['CommentPin', 'ListInput', 'SelectableCardGroup', 'TransferList'].map(
      folder => [
        folder,
        `pending: new in core 0.7.25 with no React Native counterpart yet (${CORE_0725_BRIEF})`,
      ],
    ),
  ),
};
