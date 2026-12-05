---
'@astryxdesign/core': patch
---

[feat] Timestamp: an accepted `href` makes a timestamp a link, such as a comment's permalink, and the link keeps the hover card. The link takes the `<time>`'s tab stop and is the card's trigger, so the card opens on hover and on keyboard focus, and a tap on touch follows the link. It renders through the shared link component (`as`, else the `LinkProvider` component, else `<a>`) with `target` and `rel`, adds `noopener noreferrer` to a `_blank` link as Link does, keeps the timestamp's color, and underlines on hover on hover-capable pointers. Event props, `onClick` included, stay on the `<time>`. A destination that the shared navigation rule rejects renders no link. Before, a Timestamp with its hover card on (relative output or `tooltipEntries`, unless `hasTooltip={false}`) added a tab stop inside a caller's link.

@nynexman4464
