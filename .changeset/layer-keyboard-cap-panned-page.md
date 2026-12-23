---
'@astryxdesign/core': patch
---

[fix] On a phone with the software keyboard up and the page panned (the browser scrolls the visible area to keep the focused field in view), a menu, list or popover that would run under the keyboard now ends 10 px above it and scrolls, as it does in a page that has not panned. Before, the cap measured the keyboard's top as if the page had not panned: a tall list opened below that line ran under the keyboard, and one above it was cut short by the pan's distance. Selector's default list is not covered yet: in a panned page it still ends short of the keyboard.

@cixzhang
