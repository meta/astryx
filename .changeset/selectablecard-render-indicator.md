---
'@astryxdesign/core': patch
'@astryxdesign/cli': patch
---

[feat] SelectableCard draws an indicator at its start: the theme's radio in a single-choice card group, its checkbox otherwise, hidden from assistive technology (the card's input keeps the role, name and state). `renderIndicator` draws another one. Its first argument is `state` and `isDisabled`, the props Core's `RadioIndicator` and `CheckboxIndicator` take, so `renderIndicator={props => <RadioIndicator {...props} />}` works as is; its second is `inputType` and `defaultIndicator`. The new `SelectableCardIndicatorState`, rendered inside it, adds the card's `isHovered`, `isFocused` and `index`, such as for a number badge that becomes the radio on hover; a page that does not import it pays nothing for that tracking. The CLI adds two template blocks, `SelectableCardRadioIndicator` and `SelectableCardCheckboxIndicator`, that pass `renderIndicator`'s first argument to Core's `RadioIndicator` and `CheckboxIndicator`.

Old look: a card showed its selection only through its ring. New look: every card also draws the theme's radio or checkbox at its start, before its content. To keep the old look, pass `renderIndicator={() => null}`.

@cixzhang
