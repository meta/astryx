// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/chart-anatomy`: the parts of a chart and what each does: title and subtitle, text alternative, axes and grid, legends, tooltips, and annotations.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'chart-anatomy',
  title: 'Anatomy',
  placement: {parent: 'namespace:visualization', slot: 'guides', order: 6},
  category: 'guide',
  description:
    'What each part of a chart does: the title and subtitle, the text alternative, axes and grid lines, the legend, the tooltip, annotations, and the data marks.',
  keywords: [
    'chart title',
    'chart subtitle',
    'axes',
    'grid lines',
    'legend',
    'annotations',
    'reference range',
  ],
  sections: [
    {
      title: 'Anatomy',
      content: [
        {
          type: 'list',
          style: 'ordered',
          items: [
            "**Title:** names the chart. It is also the chart's accessible name.",
            '**Subtitle:** describes the chart.',
            '**Axes:** measure the values and place each category or point in time.',
            '**Gridlines:** help readers estimate values between axis labels.',
            "**Legend:** maps each series' color and shape to its name.",
            '**Tooltip:** shows exact values for the hovered or focused position.',
            '**Annotation:** adds context, such as reference lines, confidence bands, or error bars.',
            '**Data marks:** the bars, lines, areas, or dots.',
          ],
        },
      ],
      id: 'anatomy',
    },
    {
      title: 'Name and describe the chart',
      content: [
        {
          type: 'prose',
          text: 'The title and subtitle also give the chart its accessible name and description. **What every chart needs** (see {@link generic:what-every-chart-needs}) says how to set them. Without a title, `@astryxdesign/charts` generates a name from the series labels and the x key.',
        },
        {
          type: 'heading',
          level: 3,
          text: "Do and don't",
        },
        {
          type: 'list',
          style: 'do',
          items: [
            'Say what the chart is about ("Quarterly revenue"), not its type ("Bar chart"), which says nothing about the data.',
            'State a finding in the title only when the data shown supports it.',
            'Put units, the period, and how to read the chart in the subtitle. Add the population or comparison when it matters.',
          ],
        },
        {
          type: 'list',
          style: 'dont',
          items: ['Describe colors ("the blue line"). Describe the data.'],
        },
      ],
      id: 'name-and-describe-the-chart',
    },
    {
      title: 'Give a text alternative',
      content: [
        {
          type: 'prose',
          text: "For a small chart, use a data table. `@astryxdesign/charts` adds a visually hidden one for screen readers when the chart has rows, at least one series reads a data key, and rows × distinct data keys (annotations excluded) is 100 or less. Above 100, it adds a visually hidden summary instead: for each column, the number of points, the lowest and highest values with where they occur (when the column has any), and the number of missing values. Table columns and summary entries are named by the raw data keys, and heatmaps and stream charts get neither. The summary doesn't give individual values, so supply your own table or data view when people need them. Also supply your own table or summary for a heatmap or stream, uncertainty such as a band's bounds, or keys that aren't readable names. When people compare exact values, also show a visible table. A tooltip is not a text alternative. For larger charts, see **how to provide a text alternative** (see {@link generic:chart-data-table-and-text-alternative}).",
        },
        {
          type: 'prose',
          text: 'Shape the table to the chart:',
        },
        {
          type: 'table',
          headers: ['Chart', 'Table shape'],
          rows: [
            [
              'Charts whose series share an x-axis, such as bar, line, and area charts',
              'One row per x value and one column per series, with a caption.',
            ],
            [
              'Scatter charts',
              'One row per record, with both measures and its group when color or shape marks one.',
            ],
            [
              'Candlestick charts',
              'One row per period, with all four values: open, high, low, and close.',
            ],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: "Do and don't",
        },
        {
          type: 'list',
          style: 'do',
          items: ['Use the same units and locale as the chart.'],
        },
      ],
      id: 'give-a-text-alternative',
    },
    {
      title: 'Axes and grid',
      content: [
        {
          type: 'prose',
          text: 'Axes turn positions into values, and the grid helps readers compare marks against those values. Keep both quieter than the data.',
        },
        {
          type: 'table',
          headers: ['Element', 'Guidance'],
          rows: [
            [
              'Axis lines',
              'Show the main axis line to place each category or point in time, usually at the bottom or at zero (when the value domain spans zero) on cartesian charts. Show the secondary axis line when readers compare sizes or read values off the scale. You can hide it when every mark prints its own value, because the axis may then be redundant.',
            ],
            [
              'Zero line',
              'When the y-axis range spans zero, show a zero line so marks grow up and down from it. Its position follows the data. Follow the **axis and gridline styling guidance** (see "Axes and gridlines" under "Chart styling" in {@link generic:chart-color-guidance}).',
            ],
            [
              'Tick labels',
              'Keep labels horizontal when they fit. When they don\'t, **make room for labels** (see "Labels and available space" under "Layout & responsiveness" in {@link generic:layout-and-interactions-about}): date and time labels stay on one line, and only category labels wrap.',
            ],
            [
              'Units and formats',
              'Format axis labels for the reader: a unit, a locale-aware number, and abbreviations for large values (for example 1.2M). Use the same format in the axis, the tooltip, and the table.',
            ],
            [
              'Grid',
              'Add gridlines when readers estimate values between axis labels. Draw horizontal lines at the y-axis labels; vertical lines are optional.',
            ],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: "Do and don't",
        },
        {
          type: 'list',
          style: 'do',
          items: [
            'Keep tick labels horizontal and readable. When they crowd, show fewer date labels, and wrap or shorten category labels before rotating them. Hide labels, never data or marks.',
            'State the unit once, where readers look first: in the axis label, subtitle, tick format, or series name. Repeat it in tooltip rows and table headers.',
            'Let the value axis show magnitude, and leave value labels off bars unless readers need exact numbers without interacting, as "Dots and value labels" in {@link generic:chart-defaults} says.',
          ],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            'Draw a box of axis lines around the plot.',
            'Show raw unformatted numbers, such as long decimals or unscaled large values.',
            'Drop the value axis unless every mark prints its value.',
          ],
        },
      ],
      id: 'axes-and-grid',
    },
    {
      title: 'Legends',
      content: [
        {
          type: 'prose',
          text: 'Use a legend whenever an encoding needs a key: several series, status colors, or a color ramp. Skip it for a single series; the title names it.',
        },
        {
          type: 'prose',
          text: 'List legend items in the series order that **Non-color cues** (see "Non-color cues" in {@link generic:chart-defaults}) sets, and match each key to its series\' color and any mark cue.',
        },
        {
          type: 'prose',
          text: 'Use the **legend layout guidance** (see "Legend layout" under "Layout & responsiveness" in {@link generic:layout-and-interactions-about}) for placement and the **legend styling guidance** (see "Legends" under "Chart styling" in {@link generic:chart-color-guidance}) for swatches.',
        },
        {
          type: 'table',
          headers: ['Element', 'Guidance'],
          rows: [
            [
              'Items',
              'Show one item per data series, in plot order, each pairing a key with the series name as real text and a color swatch. Use the same names as the tooltip and the table: **one name per series** (see "Recommended" under "What every chart needs" in {@link generic:what-every-chart-needs}). A grouped and stacked chart is the exception: its legend lists each segment once, such as Online, the group labels name each group, such as 2025, and the tooltip and the table name both, such as 2025 Online.',
            ],
            [
              'Swatches',
              'The legend swatches should match their mark: a square for bars, a short line for lines and areas, sized as "Legend" in {@link generic:chart-defaults} says. A reference line key repeats the line\'s dash pattern.',
            ],
            [
              'Annotations',
              'Annotations carry their own labels, so leave them out of the legend by default. When a key helps, add a reference key with the same line treatment. See **how to style reference marks** (see "Annotations" under "Chart styling" in {@link generic:chart-color-guidance}).',
            ],
            [
              'Color ramps',
              'Show a legend when using sequential or diverging ramps on a single series. See **how to use sequential colors** (see "Sequential" under "Color sets" in {@link generic:chart-color-guidance}) and **how to use diverging colors** (see "Diverging" under "Color sets" in {@link generic:chart-color-guidance}).',
            ],
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: "Do and don't",
        },
        {
          type: 'list',
          style: 'do',
          items: [
            'Order legend entries by the rules in **Data series** (see "Data series" under "Data content" in {@link generic:layout-and-interactions-about}).',
            'If you add annotations to the legend, list them after the data series.',
          ],
        },
      ],
      id: 'legends',
    },
    {
      title: 'Tooltips',
      content: [
        {
          type: 'prose',
          text: "Use tooltips for values the plot doesn't print, and keep the key findings readable without them.",
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            '**Grouped:** Show one tooltip for every visible series at the hovered x value: the x value as its heading, then one row per series, with consistent series names, units, and order. Mark unavailable values explicitly. With a single series, it shows the value alone.',
            '**Nearest by x:** Snap the tooltip to the x value nearest the pointer. The whole column above an x value is its hover area, so readers need not hit a thin line or a small dot.',
            '**Hover indicator:** On bars along a category axis, show a translucent band to highlight the hovered column. On lines and areas, use a vertical crosshair to mark the hovered x. The indicator does not replace the series color.',
            '**Hover dots:** On lines and areas, a dot marks each series\' value at the hovered x. Bars get no dots. See the **hover styling guidance** (see "Chart marks" under "Chart styling" in {@link generic:chart-color-guidance}).',
            "**Placement:** Snap and fix the tooltip to avoid unnecessary motion from following the pointer. Vertically align it to a point, crosshair or center of a bar and anchor it horizontally. Flip it near the chart's edge.",
            '**Pointer and keyboard:** Open the tooltip on pointer hover and when keyboard focus moves to a position, as **Keyboard** (see {@link generic:chart-keyboard}) describes. The Astryx Charts tooltip opens on pointer hover only, so give keyboard users the values in a visible table or behind "Show data" (see "Show data" in {@link generic:chart-defaults}). Its automatic table is visually hidden and covers only some charts, as "Give a text alternative" in this guide says.',
            '**Focus:** The tooltip never takes focus. It is a description of the current position, not a control.',
          ],
        },
        {
          type: 'heading',
          level: 3,
          text: "Do and don't",
        },
        {
          type: 'list',
          style: 'do',
          items: [
            'Group all series at the hovered x in one tooltip.',
            'Snap to the nearest x so the hover area is the whole column.',
            'Format values with their units, in the same format as the axis and the table.',
            'Show the series name next to a swatch that repeats the series color and cue, the same swatch as the legend.',
            'Put interactive content in an appropriately named popover, dialog, bottom sheet, or detail panel.',
          ],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            'Show one point at a time when several series share the x value.',
            "Use tooltips to carry the chart's main message; it belongs in the title, subtitle, or visible labels.",
            'Put actions or links in a tooltip.',
            'Let a container clip the tooltip.',
          ],
        },
      ],
      id: 'tooltips',
    },
    {
      title: 'Annotations',
      content: [
        {
          type: 'prose',
          text: "Annotations add context the data marks don't carry: a target, a normal range, uncertainty, or an event.",
        },
        {
          type: 'table',
          headers: ['Annotation', 'What it shows', 'Use it for'],
          rows: [
            [
              'Reference line',
              'One value across the plot, usually dashed',
              'A target, threshold, average, or, on the x-axis, an event',
            ],
            [
              'Reference range',
              'A shaded span between two values',
              'A normal or acceptable range',
            ],
            [
              'Confidence band',
              'A shaded range around a line, following its values',
              'Forecast or measurement uncertainty over x',
            ],
            [
              'Error bars',
              'A whisker with caps at each point or bar',
              'Uncertainty of single values; lower and upper bounds may differ',
            ],
          ],
        },
        {
          type: 'prose',
          text: 'In general, keep annotations out of the legend, the tooltip\'s series rows, and the series color order. Show a text label with its meaning and value inside the plot. See **how to style and label reference marks** (see "Annotations" under "Chart styling" in {@link generic:chart-color-guidance}).',
        },
        {
          type: 'heading',
          level: 3,
          text: "Do and don't",
        },
        {
          type: 'list',
          style: 'do',
          items: [
            'Label every reference line and range in words, with its value.',
            'Set annotation labels in a readable text role.',
            'Keep a band or range quieter than the series it surrounds.',
            'Say in the subtitle or table what a band or error bar represents, such as a standard deviation, a standard error, or a 95% confidence interval.',
            'Give a label a backing where it would cover a mark, as "Annotations" under "Chart styling" in {@link generic:chart-color-guidance} says.',
          ],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            "Use a second data series to draw a target. It's context, not data.",
            'Move a label away from the end of its line to clear a mark.',
            'Use color alone to say what an annotation means.',
          ],
        },
      ],
      id: 'annotations',
    },
  ],
};
