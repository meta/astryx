---
'@astryxdesign/core': minor
---

[breaking] A click inside an open layer in a SelectableCard no longer reaches the card's `onClick`; move a handler that needs it into the layer content.
@imdreamrunner

CLN-0026 (`component:SelectableCard` FR2, DEC-3) removes the one exception to `architecture:layer-runtime` INV17: a click inside a layer stops at the layer root.

Old usage:
An `onClick` on a `SelectableCard` that also runs for a click inside an open layer in the card, such as a Tooltip, HoverCard or Popover surface. In 0.7.x, this logs `card` when you click the tooltip text:

```tsx
<SelectableCard
  label="Plan"
  isSelected={isSelected}
  onChange={setIsSelected}
  onClick={() => console.log('card')}>
  <Tooltip content="Billed monthly" isOpen>
    <span tabIndex={0}>Pricing</span>
  </Tooltip>
</SelectableCard>
```

Replacement:
The click stops at the layer root, as a click inside every other layer does. The card's `onClick` does not run for it, and the card does not toggle, as before. The handlers inside the layer still run. A click on the card surface, on its input, or inside a popover that you write without a Core layer still reaches `onClick`.

Migration:
If your `onClick` needs a click inside a layer, put a handler on the layer content:

```tsx
<Tooltip
  content={<span onClick={() => console.log('tooltip')}>Billed monthly</span>}
  isOpen>
  <span tabIndex={0}>Pricing</span>
</Tooltip>
```

If your `onClick` read only clicks on the card, change nothing.

Codemod:
None. Whether a handler needs the clicks inside a layer, and which layer content takes it, is your decision. A codemod cannot find the layer that a click starts in or prove that a moved handler behaves the same.
