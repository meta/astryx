---
'@astryxdesign/core': patch
---

[fix] A horizontal Slider in a container that sizes to its content (a flex row that sizes its items to their content, an inline box, a Popover) now gives its track a preferred width: the default width of a text field's box in your theme (from the theme's shared input padding; a theme that pads text fields through its own text-input rule is not matched), instead of shrinking to the width of its label with a track too short to use. A wider label still widens it, and a narrower container still shrinks it. It adds no minimum width: a container with its own size keeps that size, and the Slider fills it, as in block layout; in a narrow row the Slider shares the row's shrink with the items beside it, and a row that wraps its items wraps them sooner and grows taller, as with a text field. Where a row's items cannot shrink (`flex: none`, or inline items that cannot wrap), the row grows with the Slider, as it does with a text field, and can overflow. Pass `width` to keep the old size.

@cixzhang
