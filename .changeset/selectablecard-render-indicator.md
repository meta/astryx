---
'@astryxdesign/core': patch
---

[feat] SelectableCard draws an indicator at its start: the theme's radio in a single-choice card group, its checkbox otherwise, hidden from assistive technology (the card's input keeps the role, name and state). `renderIndicator` draws another one from `SelectableCardRenderIndicatorProps` (`state`, `inputType`, `isHovered`, `isFocused`, `isDisabled`, `index`, `defaultIndicator`), such as a number badge that becomes the radio on hover.

Old look: a card showed its selection only through its ring. New look: every card also draws the theme's radio or checkbox at its start, before its content. To keep the old look, pass `renderIndicator={() => null}`.

@cixzhang
