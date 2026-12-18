---
'@astryxdesign/core': minor
---

[breaking] `BottomSheetSwitcher` and BottomSheet's `sheetId` prop are removed; write each step as its own `BottomSheet`.
@imdreamrunner

CLN-0034 removes the surface that 0.7.5 deprecated (DEP-0015; `component:BottomSheet` FR10).

Old usage:
`BottomSheetSwitcher` with `activeSheet` and `onActiveSheetChange`, one nested `BottomSheet` per step named by `sheetId`, and the `BottomSheetSwitcherProps` type, from `@astryxdesign/core` or `@astryxdesign/core/BottomSheet`. 0.7.5 deprecated all three.

Replacement:
One standalone `BottomSheet` per step, driven by one state value that names the open step. Closing the open step and opening the next in the same update, from a control inside the open step, replaces it in place with the handoff the switcher ran: the next step rises above the current one, which fades once the next has arrived, under one steady scrim, and closing the flow returns focus to the element that opened it. TypeScript reports `BottomSheetSwitcher` and `BottomSheetSwitcherProps` as missing exports and `sheetId` as an unknown prop, and every `BottomSheet` takes `isOpen` and `onOpenChange`.

Migration:

1. Replace `activeSheet` and `onActiveSheetChange` with one step value.
2. In place of `sheetId`, give each step `isOpen={step === id}` and an `onOpenChange` that clears the step only while it is still that step.
3. Remove the wrapper and move its `hasScrim` onto every step.
4. Keep the step controls as they are (`setStep('confirm')`).

```tsx
// Before
function Setup() {
  const [activeSheet, setActiveSheet] = useState<string | null>(null);
  return (
    <BottomSheetSwitcher
      activeSheet={activeSheet}
      onActiveSheetChange={setActiveSheet}>
      <BottomSheet sheetId="details" label="Details">
        <Button label="Continue" onClick={() => setActiveSheet('confirm')} />
      </BottomSheet>
      <BottomSheet sheetId="confirm" label="Confirm">
        <Button label="Done" onClick={() => setActiveSheet(null)} />
      </BottomSheet>
    </BottomSheetSwitcher>
  );
}

// After
function Setup() {
  const [step, setStep] = useState<string | null>(null);
  const stepProps = (id: string) => ({
    isOpen: step === id,
    onOpenChange: (isOpen: boolean) => {
      if (!isOpen) {
        setStep(current => (current === id ? null : current));
      }
    },
  });
  return (
    <>
      <BottomSheet {...stepProps('details')} label="Details">
        <Button label="Continue" onClick={() => setStep('confirm')} />
      </BottomSheet>
      <BottomSheet {...stepProps('confirm')} label="Confirm">
        <Button label="Done" onClick={() => setStep(null)} />
      </BottomSheet>
    </>
  );
}
```

The switcher's other props map as follows. `onCancel` becomes a guarded `onOpenChange` on each step that ignores `false` while the flow must stay open. A standalone sheet reports Escape, the platform close, a scrim tap and a swipe all as `onOpenChange(false)`, so the guard holds the step against all of them; `purpose` is the only per-path control (`form` keeps Escape and blocks the scrim tap and the swipe; `required` blocks all three). A switcher `aria-label` or `aria-labelledby` becomes each step's `label`. `ref`, `id`, `data-testid`, `className`, `style` and `xstyle` have no dialog-level equivalent: a sheet's `ref` and base props reach its panel, so a test that needs the dialog queries the panel's `closest('dialog')`. A step changed by a control outside the flow's sheets, such as a page control beside a non-modal flow, closes and opens with each sheet's own motion instead of the handoff; to keep the handoff, put that control in the step.

Codemod:
None. The rewrite moves the open step from the switcher into state your code owns, and each step's guarded `onOpenChange` depends on how your code names and changes its steps, so a codemod cannot prove that the rewritten flow behaves the same.
