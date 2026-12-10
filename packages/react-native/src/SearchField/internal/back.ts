// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Android Back for a SearchField (internal). While the field is edited on Android it draws Back (the chevron) in place
 * of the magnifier, so the hardware Back press does what that chevron does: the first press hides the keyboard (the
 * back registry's keyboard rule), the next ends the search as the chevron does (clears, blurs, `onCancel`), and only the
 * one after goes back. A wrapper that owns the field's search (the stack header's search row, which also ends a search
 * left with a query and gates on its route's focus) provides `true` here, so the field registers no consumer of its own.
 */
import React from 'react';

export const SearchFieldBackOwnedContext = React.createContext(false);
SearchFieldBackOwnedContext.displayName = 'AstryxSearchFieldBackOwnedContext';
