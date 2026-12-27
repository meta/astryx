// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Tokenizer/TokenizerSearchSource.ts
 * @input The shared search types (src/internal/searchSource) and the contract's portable item
 * @output `TokenizerSearchSource` and `TokenizerSearchContext`: the shared SearchSource shape over Tokenizer's items
 * @position Imported by the generated Tokenizer contract (`typeImports` takes a named type, so the generic is named
 *   here) and exported so an app can type its source. Items are the contract's portable `{id, label}` record (core's
 *   generic T is not offered); a source written for Typeahead (`SearchableItem`) also fits.
 */
import type {SearchContext, SearchSource} from '../internal/searchSource';
import type {TokenizerItem} from './Tokenizer.contract';

/** Handed to `search`: show the matches a source already has before its final answer arrives. */
export type TokenizerSearchContext = SearchContext<TokenizerItem>;

export type TokenizerSearchSource = SearchSource<TokenizerItem>;
