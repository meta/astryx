// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for Slider (rn-library.md section 4; authored by A §1.2: upstream has no components/Slider.ts).
// Core's `value: number | [number, number]` mixes kinds, so upstream would move it (and the callbacks) to web-only and
// leave no value at all. The type overrides keep the single-thumb form (DECISIONS A5); range mode stays web-only.
import type {RNAdditions} from '../contract/additions';

export const additions: RNAdditions = {
  name: 'Slider',
  baseTarget: 'control',
  typeOverrides: {
    value: 'number',
    onChange: '(value: number) => void',
    onChangeEnd: '(value: number) => void',
  },
  webOnly: {
    minStepsBetweenThumbs:
      'range mode only; the RN contract offers the single-thumb form (value typeOverride)',
  },
  divergesFromUpstream: {
    accessibilityStep:
      'MediaScrubber: core has no screen-reader step; on the web a range input moves by `step`, and a playback position read one second per swipe is unusable, so the caller names a coarser step for VoiceOver and TalkBack adjustments',
    valueText:
      "Core formats the value with formatValue, a callback that returns words, which the portable contract lists web-only; the caller passes the current value's words instead",
    backGesture:
      'Core runs in a browser, where no system back gesture competes with a drag; on iOS and Android it says when the back gesture may begin on a drag that starts on the component',
    isBackSwipeAllowed:
      "Core runs in a browser, where no system back swipe competes with a drag; on iOS and Android the component's touch frame owns its horizontal drags, and this gives them back to the back gestures",
  },
  libraryProps: {
    accessibilityStep: {
      type: {kind: 'number'},
      optional: true,
      doc: 'How far one screen-reader adjustment (VoiceOver swipe up or down, TalkBack volume keys) moves the value, when it should be coarser than `step`: a playback position moves by its skip interval, not one second. The result still snaps to `step`. Omitted: `step`.',
    },
    valueText: {
      type: {kind: 'string'},
      optional: true,
      doc: 'The words for the current value, shown by valueDisplay and read by screen readers in place of the number, such as a time for a playback position. Update it with value. Omitted: the number.',
    },
    backGesture: {
      type: {kind: 'enum', values: ['always', 'atLeadingEdge', 'never']},
      optional: true,
      doc: "When the back gesture may begin on a drag that starts on the slider. Unset: a horizontal slider keeps its horizontal drags, also at the screen edge. 'always' or 'atLeadingEdge' give a drag toward the back direction to the back gesture (the other way still moves the thumb); 'never' keeps both directions. The slider keeps the screen edge unset and under 'never' (a thumb at the edge stays draggable); 'always' and 'atLeadingEdge' hand it over with the back direction. A vertical slider is unaffected.",
    },
    isBackSwipeAllowed: {
      type: {kind: 'boolean'},
      optional: true,
      doc: "Deprecated: use backGesture (true = 'always'; removed in 0.2.0). A horizontal slider owns its horizontal drags, also at the screen edge: iOS's back swipes and Android's back gesture leave them alone. True gives them back: the back gestures win (a vertical slider is unaffected). Default false.",
    },
  },
};
