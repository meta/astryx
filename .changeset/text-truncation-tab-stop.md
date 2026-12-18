---
'@astryxdesign/core': patch
---

[fix] A Text cut short by `maxLines` is now a tab stop while it is truncated, so keyboard users can open its full-text tooltip (Text FR4). Default before: a truncated Text took no focus. Default now: it renders `tabindex="0"` while truncated with its tooltip on. It takes no stop inside a link, button, menu item, clickable card or other control that takes its focus, when it holds a link or field a keyboard user can reach, while `aria-hidden` or `inert` content hides it when it attaches or measures, or in a Table's default cells, which measure their text only at a hover, tap or focus (see FR4's gap). A control inside a closed shadow root below the Text is not seen, so a Text holding one keeps its stop. A held button under `<fieldset disabled>`, or a held link inside a `display: none` wrapper, still counts as reachable, so a Text holding only one gets no stop; a Text slotted into a link inside a closed shadow root, or holding `<video controls>` or a non-editable `textbox` or `searchbox` role, keeps its stop (see FR4's gap). `tabIndex={-1}` keeps one Text out of the tab order (it stays focusable by click and script); `hasTruncateTooltip={false}` drops the tooltip and the stop.

@cixzhang
