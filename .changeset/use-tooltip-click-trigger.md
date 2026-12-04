---
'@astryxdesign/core': patch
---

[feat] useTooltip: returns `triggerProps` to spread on the trigger (`ref` and `aria-describedby`), and takes `clickTrigger: 'toggle'` for a trigger that is your own button. With it, a click pins the tooltip open and the next click closes it, and `triggerProps` also carries `aria-expanded` and that click. A mouse or pen press on a showing preview keeps it open into the pin. Hover and focus previews keep their behavior, and `describedBy`, `show()` and `hide()` stay.

```tsx
import {Button} from '@astryxdesign/core/Button';
import {useTooltip} from '@astryxdesign/core/Tooltip';

function BillingHelp() {
  const tooltip = useTooltip({clickTrigger: 'toggle'});
  return (
    <>
      <Button
        label="About billing"
        variant="secondary"
        {...tooltip.triggerProps}>
        ?
      </Button>
      {tooltip.renderTooltip('Billed monthly, on the first day')}
    </>
  );
}
```

@cixzhang
