// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/SegmentedControl/internal/wrapWarning.ts
 * @input A segment's label, the text scale, and its Text's layout event
 * @output breaksInsideAWord: whether a label's lines broke inside a word; warnWhenWrapped: development's one warning per label that wraps at the default text size (labels never cut:
 *   a wrap there reads better shorter or in `layout="hug"`); resetSegmentWrapWarnings for tests
 * @position SegmentedControlItem's label (development only)
 */
import type {TextLayoutEvent} from 'react-native';

const warnedLabels = new Set<string>();

/** Development only: warns once per label when it wraps onto more lines at the default text size (`textScale` ≤ 1). */
export function warnWhenWrapped(
  label: string,
  textScale: number,
): (event: TextLayoutEvent) => void {
  return event => {
    if (
      event.nativeEvent.lines.length <= 1 ||
      textScale > 1 ||
      warnedLabels.has(label)
    ) {
      return;
    }
    warnedLabels.add(label);
    console.warn(
      `SegmentedControl: the segment "${label}" does not fit on one line, so it wraps (labels are never cut). Use a shorter label, or layout="hug".`,
    );
  };
}

// Moved to src/internal/wordBreak (Button's label uses it too); re-exported for this control's callers.
export {breaksInsideAWord} from '../../internal/wordBreak';

/**
 * A label's unbreakable parts, as the platform breaks lines: split at spaces and after a hyphen or slash (the mark stays
 * with its part); the whole label in a script without spaces between words.
 */
export function wordParts(label: string): string[] {
  return label
    .split(/\s+/)
    .flatMap(word => word.split(/(?<=[-/])/))
    .filter(part => part !== '');
}

/** Test seam: forget which labels were warned about. */
export function resetSegmentWrapWarnings(): void {
  warnedLabels.clear();
}
