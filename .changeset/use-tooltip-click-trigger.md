---
'@astryxdesign/core': patch
---

[feat] useTooltip: returns `triggerProps` to spread on the trigger (`ref` and `aria-describedby`), and takes `clickTrigger: 'toggle'` for a trigger that is your own button. With it, a click pins the tooltip open and the next click closes it, and `triggerProps` also carries `aria-expanded` and that click; on a trigger that is not a native button, such as a custom icon element, it also gives the button role, one Tab stop, and Enter and Space as a click. A mouse or pen press on a showing preview keeps it open into the pin. While the tooltip is disabled (`isEnabled: false`), `triggerProps` carries only `ref` and `aria-describedby`; under a controlled `isOpen`, the click reports through `onShow` and `onHide` and you set `isOpen`. Hover and focus previews keep their behavior, and `describedBy`, `show()` and `hide()` stay. InfoTip now pins through this option, with no change to what it does: a press holds only a showing preview, and a press with none opens the help at its click.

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
