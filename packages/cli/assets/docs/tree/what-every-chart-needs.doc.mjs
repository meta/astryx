// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file `astryx docs visualization/accessibility/what-every-chart-needs`: the
 * accessible name, text alternative, description, and accessible controls
 * every chart needs.
 */

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */
export const docs = {
  type: 'generic',
  name: 'what-every-chart-needs',
  title: 'What every chart needs',
  placement: {
    parent: 'namespace:accessibility',
    slot: 'guides',
    order: 10,
  },
  category: 'guide',
  description:
    'The parts every chart needs: an accessible name, a text alternative, a description, and controls that work with assistive technology.',
  keywords: [
    'accessible name',
    'text alternative',
    'chart description',
    'chart controls',
    'assistive technology',
  ],
  sections: [
    {
      title: 'What every chart needs',
      content: [
        {
          type: 'prose',
          text: 'Charts should work for everyone: people who use a screen reader, a keyboard, touch, zoom, or a high-contrast mode.',
        },
        {
          type: 'prose',
          text: 'Every chart needs an accessible name and a text alternative. A description is recommended.',
        },
        {
          type: 'table',
          headers: [
            'Part',
            'Required or Recommended',
            'Usually comes from',
            'What it does',
          ],
          rows: [
            [
              'Accessible name',
              'Required',
              'The visible title',
              'Tells assistive technology what the chart is.',
            ],
            [
              'Text alternative',
              'Required',
              'A data table, a text summary, or both',
              "Serves the same purpose as the plot for people who can't see it.",
            ],
            [
              'Description',
              'Recommended',
              'The subtitle',
              'Gives the context needed to read the chart.',
            ],
          ],
        },
        {type: 'heading', level: 3, text: 'Required'},
        {
          type: 'list',
          style: 'unordered',
          items: [
            "Give every chart an accessible name, usually via a visible title. It's the name a screen reader announces for the chart.",
            "Give every chart a text alternative that serves the same purpose as the plot, such as a data table, a text summary, or both. Include the values readers need. When they matter to the reading, also include the trends, comparisons, annotations, and uncertainty the chart shows. A tooltip doesn't count. It shows one position at a time, and only while someone is inspecting the chart.",
            'Make every chart control work with assistive technology. Controls include a legend toggle, a "Show data" button, and a zoom reset. For each control:',
          ],
        },
        {
          type: 'list',
          style: 'unordered',
          items: [
            'Give it a name and a role that assistive technology can read.',
            'Where it has a state or value, such as whether a series is shown, make that available too.',
            'If people can set the state or value, let assistive technology set it as well.',
            'Report changes to assistive technology.',
          ],
        },
        {type: 'heading', level: 3, text: 'Recommended'},
        {
          type: 'list',
          style: 'unordered',
          items: [
            "Take the accessible name from the visible title, and the description from the subtitle, through your renderer's naming support, so people who see the chart and people who hear it get the same name.",
            "Keep the description short. Name the measure, the period, any filters, and the key finding or limitation, not the colors. Leave the values to the text alternative, so a screen reader doesn't read the data twice.",
            'Use the same series names and consistent formatting conventions everywhere people meet the data, including the legend, the tooltip, announcements, and the table. Give each series one name, or a clearly matching short form. No two series may share a name. In a grouped and stacked chart, the legend lists each segment once across all groups, as long as the tooltip and the table name the group and the segment together. Use names readers know, not field names: "Revenue", not `rev_usd`.',
            "Keep the title, subtitle, legend, and text alternative as real page text. Don't draw them into the image. Real text can be read aloud, resized, translated, and restyled to suit each person's settings.",
          ],
        },
      ],
      id: 'what-every-chart-needs',
    },
  ],
};
