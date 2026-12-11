// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TokenGroup — a named set of selectable tokens, single or multiple selection, wrapping or in one scrolling row.
 * @input children (Token elements with `value`), label, type, value, onChange, size, isDisabled, layout, backGesture;
 *   id/isHidden
 * @output the tokens with `space.s2` gaps, wrapping or in a horizontal scroller; with value/onChange the members are
 *   filter tokens (checkboxes, or radios when single) whose presses change the selected values
 * @position filter bars under a search field, prompt suggestions above a composer, category rows on a map sheet
 * RN/system control: React Native horizontal `ScrollView` for the scrolling row; a wrapping View otherwise.
 */
import React from 'react';
import {useInspectable} from '../platform/inspect/InspectProvider';
import type {AstryxSharedBaseProps, RNBaseProps} from '../contract/base';
import {TokenGroupView} from './internal/tokenGroup';

export interface TokenGroupCoreProps extends AstryxSharedBaseProps {
  /** Token children; give each a `value` when the group selects. */
  children: React.ReactNode;
  /** Accessible label for the group. */
  label: string;
  /** When the back gesture may begin on a drag that starts on a scrolling row (`layout="scroll"`). 'atLeadingEdge' (the default): only once it shows its first token; until then the drag scrolls. 'always': a drag toward the back direction goes back from any position; the other way still scrolls. 'never': the row keeps every horizontal drag. Under every value the leading screen-edge strip still goes back on iOS. */
  backGesture?: 'always' | 'atLeadingEdge' | 'never';
  /** Deprecated: use backGesture (true = 'always'; removed in 0.8.0). A scrolling row owns a horizontal drag it can still scroll; at its leading edge the drag already goes back. True gave every horizontal drag on it to the back gestures. Default false. */
  isBackSwipeAllowed?: boolean;
  /** Selection mode: one token at a time, or many. */
  type?: 'single' | 'multiple';
  /** The selected tokens' values (single: zero or one). With onChange, members are filter tokens. */
  value?: ReadonlyArray<string>;
  /** Called with the new selected values. */
  onChange?: (value: ReadonlyArray<string>) => void;
  /** Default size for chips in the group; a token's own size wins. */
  size?: 'sm' | 'md' | 'lg';
  /** Whether every token in the group is disabled. */
  isDisabled?: boolean;
  /** Wrap onto more lines, or one horizontally scrolling row. */
  layout?: 'wrap' | 'scroll';
}

export type TokenGroupProps = TokenGroupCoreProps & RNBaseProps;

export function TokenGroup(props: TokenGroupProps): React.JSX.Element {
  const {...base} = props;
  useInspectable('TokenGroup', base, undefined, base.size);
  return <TokenGroupView inspectName="TokenGroup" {...base} />;
}
