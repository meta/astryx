// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/chart-types/chart-defaults`: the default
 * frame, cues, labels, legend, and data view for each chart type, so charts
 * built from the same request look the same in every renderer.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-defaults',
  title: 'Defaults by chart type',
  placement: {
    parent: 'namespace:chart-types',
    slot: 'guides',
    order: 40,
  },
  category: 'guide',
  description:
    'The default frame, orientation, non-color cue, dots, value labels, legend, separators, corner radius, and data view for line, bar, area, combined, heatmap, and candlestick charts.',
  keywords: [
    'chart defaults',
    'chart frame',
    'non-color cue',
    'value labels',
    'bar orientation',
    'horizontal bar chart',
    'legend position',
    'stacked bar separator',
    'Other series',
    'text on data colors',
  ],
  sections: [
    {
      id: 'chart-defaults',
      title: 'Defaults by chart type',
      content: [
        {
          type: 'prose',
          text: 'Several guides allow more than one way to show a part of a chart. Use the defaults on this page, so charts built from the same request look the same in Astryx Charts, Recharts, D3, and Vega-Lite. Change a default only when the data or the task needs it.',
        },
        {
          type: 'table',
          headers: ['Chart type', 'Orientation', 'Non-color cue', 'Legend'],
          rows: [
            [
              'Line',
              'Time or the ordered x on the x-axis',
              'The legend in series order, with legend highlight',
              'Bottom start',
            ],
            [
              'Bar',
              "Vertical. Horizontal only when the category labels can't fit comfortably below the bars",
              'None needed: one series has one color',
              'None for one series',
            ],
            [
              'Stacked bar',
              'As for bars',
              'The legend in stack order, with legend highlight, and a 1px separator between segments',
              'Bottom start, in stack order',
            ],
            [
              'Grouped bar',
              'As for bars',
              "The legend in series order, with legend highlight, the same series order in every group, and each group named under its bars. Name the groups in the subtitle only when the renderer can't label them",
              'Bottom start, in group order',
            ],
            [
              'Grouped and stacked bar',
              'As for bars',
              "Each segment in one color in every group, the cue for stacked bars, and each group named under its bars. Name the groups in the subtitle only when the renderer can't label them",
              'Bottom start, in stack order',
            ],
            [
              'Area',
              'Time on the x-axis',
              'None needed: one series has one color',
              'None for one series',
            ],
            [
              'Stacked area',
              'Time on the x-axis',
              'The legend in stack order, with legend highlight, and a top edge on each band in its series color',
              'Bottom start, in stack order',
            ],
            [
              'Bars and a line',
              'Time or categories on the x-axis',
              'The legend, with a square key for the bars and a line key for the line, and legend highlight',
              'Bottom start',
            ],
            [
              'Heatmap',
              'Rows and columns in a meaningful order',
              'Values in the tooltip and the table',
              'Bottom start: a color scale with both ends and the unit labeled',
            ],
            [
              'Candlestick',
              'Trading days on the x-axis',
              'A visible Up or Down mark on each filled candle, such as ▲ above a rising candle and ▼ below a falling one. The tooltip and the table also name the direction',
              'Bottom start: Up and Down',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'Marks and labels for each chart type:',
        },
        {
          type: 'table',
          headers: [
            'Chart type',
            'Dots',
            'Value labels',
            'Separators',
            'Corner radius',
          ],
          rows: [
            [
              'Line',
              'Off. A dot on hover, and at a reading with no neighbor',
              'None',
              'None',
              'None',
            ],
            [
              'Bar',
              'None',
              'Off. Add them when readers need exact numbers without interacting, such as in a static report',
              'None',
              'End away from the baseline, with `--radius-inner`',
            ],
            [
              'Stacked bar',
              'None',
              'Off. When added, one total at the end of each stack',
              '1px, in the surface color',
              'Outer end of each stack only',
            ],
            [
              'Grouped bar',
              'None',
              'Off, as for bars',
              'None',
              'End away from the baseline, on each bar',
            ],
            [
              'Grouped and stacked bar',
              'None',
              'Off. When added, one total at the end of each stack',
              '1px, in the surface color',
              'Outer end of each stack only',
            ],
            ['Area', 'Off. A dot on hover', 'None', 'None', 'None'],
            [
              'Stacked area',
              'Off. A dot on hover',
              'None',
              'The top edge of each band',
              'None',
            ],
            [
              'Bars and a line',
              'Off. A dot on hover',
              'Off, as for bars',
              'None',
              'End away from the baseline, on each bar',
            ],
            [
              'Heatmap',
              'None',
              'None. Print values only when they fit every cell',
              'None',
              'None',
            ],
            ['Candlestick', 'None', 'None', 'None', 'None'],
          ],
        },
        {
          type: 'prose',
          text: 'Every chart type gets the same frame, described in "Chart frame" in this guide, and a "Show data" control, described in "Show data" in this guide.',
        },
        {
          type: 'prose',
          text: 'These guides own the rules the table depends on:',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            '**How many series** (see "How many series" in {@link generic:choose-a-chart}): at most 8 named series, and the rest in "Other".',
            '**Area charts** (see "Area charts" in {@link generic:common-chart-types}): when an area fits better than a line.',
            '**One plot or two** (see "Combining marks" in {@link generic:common-chart-types}): bars and a line share a plot only when they share a unit, and never get a second y-axis.',
            '**Legend layout** (see "Legend layout" under "Layout & responsiveness" in {@link generic:layout-and-interactions-about}): where the legend goes.',
          ],
        },
      ],
    },
    {
      id: 'chart-frame',
      title: 'Chart frame',
      content: [
        {
          type: 'prose',
          text: 'Put each chart in the same frame. Keep the parts in this order, from top to bottom, so readers find them in the same place on every chart.',
        },
        {
          type: 'table',
          headers: ['Part', 'Required or optional', 'What it holds'],
          rows: [
            [
              'Title',
              'Required',
              'What the chart is about. It is also the accessible name, worded as "Name and describe the chart" in {@link generic:chart-anatomy} says.',
            ],
            [
              'Subtitle',
              'Required',
              'The unit and the period, such as "Orders per week · Jun 1–Aug 3". Add how to read the chart when it needs it.',
            ],
            [
              'Plot',
              'Required',
              'The axes, gridlines, marks, and annotations.',
            ],
            [
              'Legend',
              'Required for more than one series or for a color scale',
              'One item per series, below the plot at the start. A grouped and stacked chart lists each segment once instead. See "Legend" in this guide.',
            ],
            [
              'Source or note',
              'Optional. Required when values are missing or estimated',
              'Where the data comes from, and what a gap or an estimate means, such as "No data for Jun 15: tracking outage".',
            ],
            [
              '"Show data"',
              'Required, unless a table of the same values is visible next to the chart',
              'A control that shows the table of exact values. See "Show data" in this guide.',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'To keep each one focused, the short examples in these guides leave out parts of the frame: most leave out the source and "Show data", and a few leave out the subtitle. The heatmap examples and the "Zero vs. missing" and "Inspect orders" examples in Layout & interactions show \"Show data\".',
        },
        {
          type: 'prose',
          text: 'Use the spacing in "Chart surface" under "Chart styling" in {@link generic:chart-color-guidance}: `--spacing-1` between the title and subtitle, and `--spacing-4` before the plot and between the plot and the legend.',
        },
        {
          type: 'prose',
          text: 'In a compact card, such as one 360 px wide and 260 px tall, keep the plot readable first. Give the plot a fixed height of at least 140 px and let the card grow, instead of shrinking the plot to make room for the legend and "Show data". Keep the legend labels short, so the legend fits on one line. When the card can\'t grow, put a "Show data" button at the end of the title row, and open the table in a dialog. Keep the tooltip whole: flip it to stay inside the card, or render it outside the card\'s clipping box, such as in a portal.',
        },
      ],
    },
    {
      id: 'non-color-cues',
      title: 'Non-color cues',
      content: [
        {
          type: 'prose',
          text: 'Give each series a cue besides its color, as **Color and contrast** (see {@link generic:chart-color-and-contrast}) asks. Use the cue for the chart type:',
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Lines, bars, stacks, stacked areas, and scatter charts with several series: the legend, in the same series order as the plot, the tooltip, and the table, with legend highlight.',
            'Stacks: also segments in legend order, with a 1px separator between them. In a stacked area, give each band a top edge in its series color.',
            "Grouped and stacked bars: each segment in one color in every group, listed once in the legend, each group named under its bars, as category labels, plus the cue for stacks. Name the groups in the subtitle only when the renderer can't label them.",
            'Candlesticks: a visible Up or Down mark on each candle, such as ▲ above a rising candle and ▼ below a falling one. Candles stay filled. The tooltip and the table also name the direction.',
          ],
        },
        {
          type: 'prose',
          text: 'Use dashes only for targets, forecasts, and reference lines, never to tell data series apart. Use patterns, such as stripes or hatching, only for print or a forced-colors mode.',
        },
        {
          type: 'prose',
          text: "Legend highlight: when a legend item is hovered or has keyboard focus, its series stays at full strength and the other series dim. Dim the other series' marks to 40% opacity. Leave every legend item as it is, key and label, so its text keeps its contrast. The highlight lasts only while hover or focus does. Hover wins over focus, so when one input leaves, the other still shows; with neither, every series returns to full strength. Make the legend one Tab stop whose arrow keys move between its items, with the visible focus ring. Change opacity only, so nothing moves. Change instantly, or with a transition of 150 ms or less that reduced motion turns off.",
        },
        {
          type: 'prose',
          text: "Don't draw series names in the plot: no names beside bars, at the ends of lines, on stacked segments or bands, or next to points. Keep the labels on reference lines, trend lines, targets, and other annotations: they aren't in the legend. Print and screenshots have no highlight and no tooltip, so color alone separates their lines. When readers need to tell the series apart there, include a visible table or a text alternative.",
        },
        {
          type: 'prose',
          text: "Astryx Charts doesn't highlight a series from its legend, draw group labels under the bars, or draw direction marks yet. In Astryx Charts, name the groups in the subtitle, and for direction marks show a visible table of the values next to the chart.",
        },
      ],
    },
    {
      id: 'orientation',
      title: 'Orientation',
      content: [
        {
          type: 'prose',
          text: 'Use vertical bars by default. This applies to simple, grouped, stacked and grouped stacked bar charts, regardless of the charting library.',
        },
        {
          type: 'prose',
          text: 'Keep time on the horizontal axis. Keep each date or time label on one horizontal line: never wrap or rotate it. When the labels become crowded, show fewer of them, and keep every mark.',
        },
        {
          type: 'prose',
          text: 'For categorical data, use horizontal bars only when category labels cannot fit comfortably below the bars without excessive wrapping, rotation or truncation. Horizontal bars are particularly useful for rankings with long category names and survey responses.',
        },
        {
          type: 'prose',
          text: 'Do not switch orientation based solely on the number of categories. When in doubt, use vertical bars.',
        },
        {
          type: 'prose',
          text: "The rule is the same at every width, including a phone. Switch to horizontal bars only when the category labels can't fit comfortably below the bars at the chart's width, never because the screen is narrow. Time stays on the horizontal axis at every width, with fewer date labels when they crowd. Never switch at a fixed container width: measure the labels at the chart's width, not the width of the screen or container.",
        },
        {
          type: 'prose',
          text: 'Renderers name the orientation differently. In Recharts, `layout="vertical"` on `BarChart` draws horizontal bars: it stacks the categories vertically, on a category `YAxis` with a number `XAxis`. The default layout draws vertical bars. In Vega-Lite, put the category field on `x` for vertical bars and on `y` for horizontal ones. In D3, put the band scale on x for vertical bars and on y for horizontal ones.',
        },
        {
          type: 'prose',
          text: 'Astryx Charts draws vertical bars only. For long names in Astryx Charts, wrap or shorten the labels, as "Labels and available space" under "Layout & responsiveness" in {@link generic:layout-and-interactions-about} says.',
        },
      ],
    },
    {
      id: 'dots-and-value-labels',
      title: 'Dots and value labels',
      content: [
        {
          type: 'prose',
          text: "Leave dots off lines and areas. Show a dot at the hovered or focused x. Draw a dot at a reading that has no neighbor on either side, such as one week between two missing weeks, or the reading isn't visible. Astryx Charts draws dots at every point or at none: turn them on when a gap leaves a reading with no neighbor, so that reading stays visible.",
        },
        {
          type: 'prose',
          text: 'Leave value labels off bars by default. Use the value axis to communicate magnitude and provide exact values through an accessible tooltip and data table.',
        },
        {
          type: 'prose',
          text: 'Add value labels when readers need to compare exact numbers without interacting with the chart, such as in a static report or presentation.',
        },
        {
          type: 'prose',
          text: 'For stacked bars, prefer a single total at the end of each stack rather than individual segment labels.',
        },
        {
          type: 'prose',
          text: 'Only show labels when they remain legible at the smallest supported chart width. Never shrink, rotate or overlap value labels to make them fit.',
        },
        {
          type: 'prose',
          text: 'Lines, areas, and heatmaps show no value labels by default. Put a label inside a segment or a cell only when the text fits, and color it as "Text on data colors" in this guide says.',
        },
        {
          type: 'prose',
          text: 'Value labels never replace the category labels or the non-color cue.',
        },
      ],
    },
    {
      id: 'legend',
      title: 'Legend',
      content: [
        {
          type: 'prose',
          text: 'Use one legend place on every chart type: bottom start, which is bottom left in left-to-right layouts, as **Legend layout** (see "Legend layout" under "Layout & responsiveness" in {@link generic:layout-and-interactions-about}) says. List items in the same order as the stack, the group, or the series in the plot, and give each item the legend highlight in "Non-color cues" in this guide. Size each key for its mark, in the legend and in the tooltip:',
        },
        {
          type: 'table',
          headers: ['Mark', 'Key shape', 'Size', 'Corner radius'],
          rows: [
            [
              'Bar, stacked segment, heatmap step, candle',
              'Filled square',
              '8 × 8 px',
              '`--radius-data-key` (2px in Core, unscaled)',
            ],
            ['Line, area', 'Short line', '10 × 3 px', 'Round ends'],
            [
              'Reference line',
              'Short line with the same dash pattern',
              '10 px long, the line’s width',
              'None',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'Legend labels use `--text-supporting-size`. Leave `--spacing-1` between a key and its label and `--spacing-3` between items, as "Legends" under "Chart styling" in {@link generic:chart-color-guidance} says. That table also says why a filled key uses `--radius-data-key`, which doesn\'t scale with the theme\'s radius multiplier, instead of a scaled radius token. Tooltips use the same keys at the same size, so a key has the same shape in both.',
        },
        {
          type: 'prose',
          text: 'Render the legend as page text below the chart. For a legend and a tooltip key that work with Recharts, D3, and Vega-Lite, see "Legend below the chart" under "Line, legend, and data recipes" in {@link generic:layout-and-interactions-about}.',
        },
      ],
    },
    {
      id: 'text-on-data-colors',
      title: 'Text on data colors',
      content: [
        {
          type: 'prose',
          text: 'Astryx has no token for text on a data color. For a label inside a bar segment or a heatmap cell, use `--color-on-light` or `--color-on-dark`, whichever contrasts more with the fill in the active mode, as Astryx does for text on status colors. The text needs at least 4.5:1 against the fill. When neither reaches it, put the label outside the mark.',
        },
        {
          type: 'prose',
          text: "Resolve the fill with `useTheme().token()` and measure it again when the theme or the mode changes, because data colors change between light and dark. Don't hard-code white or black.",
        },
      ],
    },
    {
      id: 'show-data',
      title: 'Show data',
      content: [
        {
          type: 'prose',
          text: 'Put a "Show data" control below the chart, at the start, after the source or note. It shows the table of exact values below the chart, in the same place for every chart. Use the table structure in **Data table and text alternative** (see {@link generic:chart-data-table-and-text-alternative}). Leave the control out only when the same table is already visible next to the chart.',
        },
        {
          type: 'prose',
          text: 'Use a native `details` element with the summary "Show data" in every renderer. The one exception is a compact card that can\'t grow, as "Chart frame" in this guide says. It is a disclosure: the browser tells assistive technology whether the table is shown, and it needs no script. The code is in "Show data" under "Line, legend, and data recipes" in {@link generic:layout-and-interactions-about}.',
        },
      ],
    },
  ],
};
