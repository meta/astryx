---
'@astryxdesign/core': patch
---

[fix] Selector and MultiSelector ignore an auto-repeated Enter or Space keydown that would open the list or activate the highlighted option, as the menus do. Holding the key that opens Selector's list no longer picks the highlighted option, closes the list and opens it again. On MultiSelector a held key no longer toggles the highlighted option on and off, or fires an option action again. The `onKeyDown` handler that `useCombobox` and `useMultiCombobox` return follows the same rule; `getFieldProps` is unchanged.

@dante01yoon
