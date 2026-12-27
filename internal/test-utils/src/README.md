# /internal/test-utils/src

Source code for shared testing utilities.

<!-- SYNC: When files in this directory change, update this document. -->

| File                   | Role  | Purpose                                                                                                                                                                                                                                                                                                      |
| ---------------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `index.ts`             | Entry | Re-exports testing utilities from @testing-library/react                                                                                                                                                                                                                                                     |
| `jsdomRefusedRules.ts` | Setup | The marker of the rule the test setup keeps out of jsdom's stylesheet, shared by `setup.ts` and `stylexInject.ts`                                                                                                                                                                                            |
| `setup.ts`             | Setup | Vitest setup file; extends matchers with jest-dom, adds jsdom polyfills (the Popover API stand-in tracks which popovers are shown), keeps the group last-member rule (`:nth-last-child(1 of …)`) out of jsdom's stylesheet, and waits for each file's pending `import()` calls before its environment closes |
| `stylexInject.ts`      | Setup | The StyleX runtime injection vitest.config.mts names: StyleX's own, plus each rule its 0.19.2 dev runtime drops because it keys the rule by an at-rule's prelude alone; rules reach jsdom without StyleX's `:not(#\#)` specificity padding, which jsdom's order-only cascade ignores                         |
