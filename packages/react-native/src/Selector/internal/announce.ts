// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Selector/internal/announce.ts
 * @input Whether a panel is open, its query, how many options match, and the empty words
 * @output usePanelAnnouncement: core's polite live-region messages for option panels, through useAnnounceOnChange (src/internal/a11y)
 * @position Called by the B13 component that stays mounted while its panel opens and closes (Selector, MultiSelector,
 *   the typeahead fields), so the empty message is announced when a panel opens with nothing to show (core) although the
 *   panel itself mounts then. While a query is typed: the match count, or the empty-search words.
 */
import {useAnnounceOnChange} from '../../internal/a11y';
import {formatCountMessage, type Strings} from '../../i18n/strings';

export interface PanelAnnouncement {
  readonly isOpen: boolean;
  readonly query: string;
  readonly matchCount: number;
  readonly hasOptions: boolean;
  readonly emptyWords?: string | undefined;
  readonly emptySearchWords?: string | undefined;
  readonly isLoading?: boolean;
}

export function panelMessage(
  strings: Strings,
  state: PanelAnnouncement,
): string | undefined {
  if (!state.isOpen || state.isLoading === true) {
    return undefined;
  }
  if (state.query.trim() !== '') {
    return state.matchCount > 0
      ? formatCountMessage(
          strings,
          strings.resultCount,
          state.matchCount,
          strings.resultCountOne,
        )
      : state.emptySearchWords || undefined;
  }
  return state.hasOptions ? undefined : state.emptyWords || undefined;
}

export function usePanelAnnouncement(
  strings: Strings,
  state: PanelAnnouncement,
): void {
  useAnnounceOnChange(panelMessage(strings, state));
}
