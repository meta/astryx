---
'@astryxdesign/core': patch
---

[feat] Promote `ListInput` to Core, imported from `@astryxdesign/core/ListInput` or the package root, with its types `ListInputProps`, `ListInputChange`, `ListInputColumn`, `ListInputRenderContext`, and `ListInputValueContext`. ListInput edits a short, ordered collection of simple records: each record renders each column's `renderInput` control, Add appends a record from `createItem`, Remove deletes one, and `onChange` reports each change with an `add`, `update`, or `remove` descriptor. An add or a removal is announced once the controlled value applies it, and moves focus then unless focus has moved since. Pass an `animatedLayout` handle from `useAnimatedLayout` to animate adds and removals on the same shared layout motion as `List`; without one the list changes at once. Lab's `ListInput` animated without a handle, so a Lab caller that wants the motion passes one. Pass `reorderable={createReorderable({onReorder})}` to give each record a reorder handle; a move goes to `onReorder`, never to `onChange`. As the input fields that follow the shared input-field styling rule do, it takes no root `xstyle`, `className`, or `style`: `containerXstyle`, `containerClassName`, and `containerStyle` style the Field box, and `controlXstyle`, `controlClassName`, and `controlStyle` style the `role="group"` element that holds the records.

@ernestt
