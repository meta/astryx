---
'@astryxdesign/core': patch
---

[feat] `PowerSearch`: in the sheet presentation, Add filter's content search lists the value-only matches of operators that set `isValueOnlyMatchAllowed` (`component:PowerSearch` FR30), after its other suggestions, at most three per field, with a "More {field} matching '{text}'" row after a field's rows when it has more. The list follows incremental search results, as the typeahead's does: the rows that need no source show at once, and a search-source field's rows join below them when its source answers, after the same 150 ms hold, with one call per distinct source. While a query waits on a source, the search shows its loading indicator and no empty state, and the result count is announced once, when the query settles. A "More" row opens the value step, carrying the typed text where the editor takes one (a text field's value, a search source's query, or the query a list value's Tokenizer sheet opens with); an `enum` or `enum_list` value lists in full. A people field's "More" row, where the first opted-in operator takes an `entity_list` value with a `searchSource`, opens that operator's Tokenizer sheet directly above Add filter, already searching the text; its Save adds the filter and shows Filters, and an empty Save or a dismissal returns to Add filter with the text kept.

@imdreamrunner
