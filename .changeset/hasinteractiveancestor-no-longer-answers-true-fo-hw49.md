---
'@astryxdesign/core': minor
---

[breaking] `hasInteractiveAncestor` no longer answers true for a press inside an open Tooltip or HoverCard surface.
@imdreamrunner

CLN-0028 (`component:Tooltip`; `architecture:layer-runtime` INV17).

Old usage:
`hasInteractiveAncestor(target, container)` answered true when `target` was inside an open Tooltip or HoverCard surface that a trigger inside `container` opened, and its documentation said so.

Replacement:
None is needed for a React bubble-phase handler such as `onClick` or `onPointerDown`: the layer root stops a press inside any layer, a Tooltip or HoverCard surface included, before such a handler around the layer runs, so it never sees that press. `hasInteractiveAncestor` still answers true for a press inside an interactive element or on a form control's label. A native listener or a capture-phase handler (`onClickCapture`, `onPointerDownCapture`) still receives the press, and now gets false for a target inside the surface.

Migration:
Move a handler that must ignore a press inside its Tooltip or HoverCard to React's bubble phase. Where it must stay a native or capture-phase listener, check whether the target is inside the content you pass to `Tooltip` or `HoverCard`, for example through a ref on that content.

Codemod:
None. The change is a runtime answer of the helper: no prop, import or other source form marks a caller that depends on it, so a codemod cannot find one.
