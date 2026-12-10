# Neutral contrast review evidence

Retained before/after Chromium captures for [the input and selected-row color fix](https://github.com/meta/astryx/pull/14683). This is an evidence-only branch, not implementation code; do not merge it.

## Input-border comparison

The before/after pairs at 1280px and 390px show the labeled resting-edge correction in both modes. The all-input captures cover the cooperating input types, disabled and error treatments, nested themes, local painter overrides, and boxed search fallback. Their selection samples precede the selected-row correction; use the separate selection comparison below for the final selected-row colors.

Exact compiled colors were verified as #d4d4d4 light and #525252 dark for eligible labeled field shells, with the ordinary fallback retained at #848484 and #777777. Qualification of the rendered identifying cue is separate from the structural label application gate.

## Selection comparison

The selection-color pairs use the same current components and font, with the pre-fix fill (#d4d4d4 / #474747) versus restored fill (#f1f1f1 / #262626). The samples include a checked task row, generic list and tree rows, selected and highlighted commands, and unchanged navigation. Exact RGB checks passed for five selected rows in each of four before/after light/dark cases. Text weight stayed 400; no border was added; item/tree insets stayed 8px and command insets 12px. The checked task marker stayed rendered and list selection interaction passed.

These images demonstrate the color-only behavior, not universal accessibility conformance. A chosen independent state cue must qualify. The restored fill alone is insufficient on an unmarked presentation; the spec leaves cue choice to the interface author without prescribing weight or a marker.

The captures use the compiled implementation that precedes later specification-only amendments. Those amendments do not change the rendered colors, typography, geometry, or interaction.

## Captures

- [selection-color-before-light.png](selection-color-before-light.png)
- [selection-color-after-light.png](selection-color-after-light.png)
- [selection-color-before-dark.png](selection-color-before-dark.png)
- [selection-color-after-dark.png](selection-color-after-dark.png)
- [before-light-1280.png](before-light-1280.png)
- [after-light-1280.png](after-light-1280.png)
- [before-light-390.png](before-light-390.png)
- [after-light-390.png](after-light-390.png)
- [before-dark-1280.png](before-dark-1280.png)
- [after-dark-1280.png](after-dark-1280.png)
- [before-dark-390.png](before-dark-390.png)
- [after-dark-390.png](after-dark-390.png)
- [all-before-light.png](all-before-light.png)
- [all-after-light.png](all-after-light.png)
- [all-before-dark.png](all-before-dark.png)
- [all-after-dark.png](all-after-dark.png)
