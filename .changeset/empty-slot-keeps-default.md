---
'@astryxdesign/core': patch
---

[fix] The slots named here now keep their default when their value is `false`, `true` or `''`, as they already did for `null` or an omitted slot. Other slots, such as CommandPalette's `input` and ChatComposer's `input` and `sendButton`, are unchanged. Before, `{isEditing && <Icon />}` and similar conditional children hid the default: `Button` and `ToggleButton` showed no visible label (the label stayed only as the accessible name), `SideNavCollapseButton` lost its chevron, `MoreMenu` its "more" icon, `ResizeHandle` its grip, and `CommandPaletteFooter` (and `CommandPalette`'s `footer`) its key hints.

@cixzhang
