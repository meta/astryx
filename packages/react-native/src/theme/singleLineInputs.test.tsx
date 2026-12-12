// Copyright (c) Meta Platforms, Inc. and affiliates.

// Every one-line library TextInput styled from a type token drops the token's line height on iOS (theme/typography
// singleLineInputText): React Native applies a TextInput's lineHeight as the UITextField's paragraph line height and
// never centres it, so the typed line would sit low and drop on the first keystroke. Jest runs as iOS.
import React from 'react';
import {renderWithTheme} from '../../test/render';
import {usePowerSearchStyles} from '../PowerSearch/PowerSearch.styles';
import {useSearchBarStyles} from '../SearchBar/SearchBar.styles';
import {useSearchFieldStyles} from '../SearchField/SearchField.styles';
import {useSelectorStyles} from '../Selector/Selector.styles';
import {useBaseTypeaheadStyles} from '../Typeahead/BaseTypeahead.styles';

describe('one-line inputs on iOS carry no line height', () => {
  it("SearchField, SearchBar, PowerSearch, the Selector's filter and Typeahead: the body face and size, no lineHeight", () => {
    const seen: Record<string, {lineHeight?: unknown; fontSize?: unknown}> = {};
    function Probe(): null {
      seen.searchField = useSearchFieldStyles().input;
      seen.searchBar = useSearchBarStyles().input;
      seen.powerSearch = usePowerSearchStyles().input;
      seen.selectorFilter = useSelectorStyles().searchInput;
      seen.typeahead = useBaseTypeaheadStyles().input;
      return null;
    }
    renderWithTheme(<Probe />);
    for (const [name, style] of Object.entries(seen)) {
      expect([name, style.lineHeight]).toEqual([name, undefined]);
      expect([name, typeof style.fontSize]).toEqual([name, 'number']);
    }
  });
});
