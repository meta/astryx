// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/accessibility/chart-motion-and-display-modes`:
 * motion and flashing, forced colors and high-contrast modes, and zoom,
 * reflow, and text settings for charts.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-motion-and-display-modes',
  title: 'Motion and display modes',
  placement: {
    parent: 'namespace:accessibility',
    slot: 'guides',
    order: 80,
  },
  category: 'guide',
  description:
    'Motion and flashing, forced colors and high-contrast modes, and zoom, reflow, and text settings.',
  keywords: [
    'reduced motion',
    'prefers-reduced-motion',
    'flashing',
    'live updates',
    'forced colors',
    'high contrast',
    'reflow',
    'text resize',
    'text spacing',
    'orientation',
  ],
  sections: [
    {
      title: 'Motion and display modes',
      content: [
        {
          type: 'prose',
          text: "A chart should respect the person's motion, color, zoom, and text settings.",
        },
      ],
      id: 'motion-and-display-modes',
    },
    {
      title: 'Motion',
      content: [
        {type: 'heading', level: 3, text: 'Required'},
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Updating: for information that updates automatically, such as a live chart on a dashboard, let people pause, stop, or hide it, or control how often it updates, unless the updating is essential.',
            'Moving, blinking, or scrolling: for content that moves, blinks, or scrolls automatically for more than five seconds, such as a continuously sliding streaming window, let people pause, stop, or hide it, unless the motion is essential.',
            "Don't let anything flash more than three times in any one second, unless the flashes are below the general and red flash thresholds. Unlike the rules above, this applies to every flash, including flashes people trigger themselves.",
          ],
        },
        {type: 'heading', level: 3, text: 'Recommended'},
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Avoid flashing altogether.',
            'Follow the reduced-motion setting: skip entrance animations, change data instantly or with a short fade, and move a streaming window in steps instead of a continuous slide.',
            'Never carry meaning in motion alone; say what changed in text.',
          ],
        },
      ],
      id: 'motion-and-flashing',
    },
    {
      title: 'Forced colors and high-contrast modes',
      content: [
        {
          type: 'prose',
          text: 'In a forced-colors mode, the system replaces page colors with a small set of its own and suppresses CSS box and text shadows, so series that differ only by color can look the same, and a focus indicator made only of a CSS box shadow disappears.',
        },
        {type: 'heading', level: 3, text: 'Recommended'},
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Keep series distinguishable without color where the chart type has a cue. Keep the cue each chart type uses in **Non-color cues** (see "Non-color cues" in {@link generic:chart-defaults}), and add patterns, such as stripes, only where a forced-colors mode removes the fills. Legend highlight changes opacity, which a forced-colors mode keeps, so hovering or focusing a legend item still singles out its series. Without a highlight, the lines of a multi-line chart can look the same in a forced-colors mode; the tooltip and the data table still give each series\' values.',
            'Keep values readable: the labels, legend, and data table still carry every value when the colors change.',
            'Keep focus and selection visible in forced-colors mode.',
          ],
        },
      ],
      id: 'forced-colors-and-high-contrast-modes',
    },
    {
      title: 'Zoom, reflow, and text settings',
      content: [
        {type: 'heading', level: 3, text: 'Required'},
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Let content reflow without loss of information or function and without two-dimensional scrolling: at a width of 320 CSS pixels for content that scrolls vertically (1280 pixels at 400% zoom), and at a height of 256 CSS pixels for content that scrolls horizontally. Only parts that need a two-dimensional layout to be used or understood, such as some plots and data tables as a whole, may scroll both ways; the title, summary, legend, controls, and individual table cells must reflow.',
            'Let text be resized up to 200% without loss of content or function: category labels wrap, date labels thin out, and other labels move instead of overlapping or being clipped.',
            'Lose no content or function when people set line height to 1.5 times the font size, paragraph spacing to 2 times, letter spacing to 0.12 times, and word spacing to 0.16 times. Fixed-size label boxes clip the text.',
            "Don't lock the chart to portrait or landscape, unless a specific orientation is essential.",
          ],
        },
      ],
      id: 'zoom-reflow-and-text-settings',
    },
  ],
};
