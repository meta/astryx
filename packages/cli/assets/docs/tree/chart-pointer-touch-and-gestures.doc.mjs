// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/accessibility/chart-pointer-touch-and-gestures`:
 * tooltips and details on hover, pointer and touch targets, gestures,
 * dragging, and pointer cancellation in charts.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-pointer-touch-and-gestures',
  title: 'Pointer, touch, and gestures',
  placement: {
    parent: 'namespace:accessibility',
    slot: 'guides',
    order: 60,
  },
  category: 'guide',
  description:
    'Content on hover and focus, pointer and touch target sizes, gestures, dragging, and pointer cancellation.',
  keywords: [
    'hover',
    'tooltip',
    'touch',
    'target size',
    'hit area',
    'pinch to zoom',
    'dragging',
    'brushing',
    'pointer cancellation',
  ],
  sections: [
    {
      title: 'Pointer, touch, and gestures',
      content: [
        {
          type: 'prose',
          text: 'Hover, tap, keyboard, and the data view should all lead to the same information.',
        },
        {type: 'heading', level: 3, text: 'Required'},
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Make everything a tooltip shows available without a pointer, through the keyboard or the text alternative.',
            'Content that appears on hover or focus, including custom crosshair tooltips and details panels, should be hoverable, dismissible, and persistent.',
          ],
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            "Dismissible: people can dismiss it without moving the pointer or focus, unless it reports an input error or doesn't cover or replace other content.",
            "Hoverable: when hover shows it, people can move the pointer onto the same details without them disappearing or changing. With a crosshair tooltip, the trip across the plot counts too: place the tooltip so reaching it doesn't cross other hover targets, or keep showing the same position while the pointer moves toward it. A click to pin it doesn't replace this.",
            'Persistent: it stays until the pointer or focus leaves, the person dismisses it, or its information is no longer valid.',
          ],
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Make pointer targets at least 24 by 24 CSS pixels, unless an exception applies.',
          ],
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            "Spacing: a circle 24 CSS pixels in diameter, centered on the bounding box of each undersized target, doesn't intersect another target or another undersized target's circle.",
            'Equivalent: a different control on the same page that meets this criterion does the same thing.',
            'Inline: the target is in a sentence, or the line height of the text around it limits its size.',
            "User agent control: the browser sets the target's size, and you don't change it.",
            "Essential: the target's presentation is essential to the information, or legally required. Dense marks, where a mark's size and position are the data, may qualify; judge each case.",
          ],
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            "Give every multipoint or path-based gesture, such as pinch to zoom or a swipe, a single-pointer alternative without a path, such as zoom buttons, unless the gesture is essential. This applies to gestures your content interprets, not to the browser's or assistive technology's own.",
            "Give every dragging action, such as brushing a range or panning, a single-pointer alternative without dragging, unless dragging is essential or the behavior is the user agent's own and not modified by you.",
            "For single-pointer actions, don't run any part of the function on the down-event; or complete it on the up-event with a way to abort or undo; or reverse it on the up-event; or show the down-event is essential.",
          ],
        },
        {type: 'heading', level: 3, text: 'Recommended'},
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Run click actions on release, so people can cancel by moving away.',
            'Use Esc to dismiss hover and focus details.',
            'Enlarge hit areas invisibly, without changing the size, position, or values of the marks. Where marks are dense or overlap, offer a shared target for each position, such as the whole column, a list of the points at that position, or a data-view control, instead of making people hit one tiny point.',
            'Make touch targets 44 by 44 CSS pixels where the layout allows; larger targets help everyone with less precise pointing.',
            "Don't block page scrolling or browser zoom on the chart, and give people on touch screens a tap path to the same details. Scrubbing is optional: offer a tap or a control that reaches the same information, and don't require a precise drag.",
          ],
        },
      ],
      id: 'pointer-touch-and-gestures',
    },
  ],
};
