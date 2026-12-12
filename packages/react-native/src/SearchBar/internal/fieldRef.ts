// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/SearchBar/internal/fieldRef.ts
 * @input An owner's ref for the SearchBar's text field
 * @output `SearchFieldRefContext`: AppHeader provides a ref; the SearchBar inside attaches its TextInput to it, so the
 *   header's collapsed search circle can scroll back and focus the field (library-internal; not a public prop)
 * @position SearchBar ↔ AppHeader (library addition)
 */
import React from 'react';
import type {TextInput} from 'react-native';

/** The field's instance (focus, blur). */
export type SearchFieldInstance = React.ComponentRef<typeof TextInput>;

export const SearchFieldRefContext =
  React.createContext<React.RefObject<SearchFieldInstance | null> | null>(null);
SearchFieldRefContext.displayName = 'AstryxSearchFieldRefContext';
