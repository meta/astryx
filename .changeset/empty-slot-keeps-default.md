---
'@astryxdesign/core': patch
---

[fix] A slot that stands in for a default now keeps that default when its value is `false`, `true` or `''`, as it already did for `null` or an omitted slot. Before, `{isEditing && <Icon />}` and similar conditional children hid the default: `Button` and `ToggleButton` showed no visible label (the label stayed only as the accessible name), `SideNavCollapseButton` lost its chevron, `MoreMenu` its "more" icon, `ChatSendButton` its stop icon, `ResizeHandle` its grip, `CommandPaletteFooter` (and `CommandPalette`'s `footer`) its key hints, and `TopNav`'s `startContent` and `Layout`'s `content` dropped the `children` they fall back to.

@cixzhang
