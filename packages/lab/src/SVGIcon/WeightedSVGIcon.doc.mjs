// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'WeightedSVGIcon',
  displayName: 'Weighted SVG Icon',
  group: 'SVGIcon',
  category: 'Content',
  keywords: ['icon', 'svg', 'weight', 'font-weight', 'sprite', 'variable'],

  usage: {
    description:
      'An SVG icon that holds one drawing per weight (300-700) and shows the one matching the surrounding font-weight, so an icon in bold text draws its bold version with no prop. Weight switching happens in CSS; the drawings themselves are static. Render WeightedIconSprite once and pass `sprite` to draw each icon as a lightweight reference.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Let the icon follow the text around it; use `weight` only when the icon must differ from that text.',
      },
      {
        guidance: true,
        description:
          'Use sprite mode when the same icon repeats many times on a page, such as in list rows.',
      },
      {
        guidance: true,
        description:
          'Build each icon with the exported buildWeightedIcon from one drawing per weight, and keep only the weights the type scale can reach (its `weights` option).',
      },
      {
        guidance: false,
        description:
          'Expect smooth in-between weights: a weight between two drawings, such as 450, shows one of its two neighbours (400 or 500), depending on how the browser rounds the measurement.',
      },
    ],
  },

  props: [
    {
      name: 'icon',
      type: 'WeightedIconDef',
      description: 'The icon: one drawing per weight range.',
      required: true,
    },
    {
      name: 'size',
      type: "'xsm' | 'sm' | 'md' | 'lg'",
      description: 'Icon size.',
      default: "'md'",
    },
    {
      name: 'color',
      type: 'SVGIconColor',
      description: 'Semantic color.',
      default: "'primary'",
    },
    {
      name: 'weight',
      type: '300 | 400 | 500 | 600 | 700',
      description:
        'Pin the drawing to one weight instead of following the surrounding font-weight.',
    },
    {
      name: 'sprite',
      type: 'boolean',
      description:
        'Reference the symbol from a WeightedIconSprite on the page instead of drawing inline.',
      default: 'false',
    },
  ],

  components: [
    {
      name: 'WeightedIconSprite',
      displayName: 'Weighted Icon Sprite',
      description:
        'Renders the drawings of each listed icon once, as hidden `<symbol>` elements, for the WeightedSVGIcon instances that pass `sprite`. Render it once per page, before or after the icons. Each symbol id is `weightedIconSymbolId(icon)`.',
      props: [
        {
          name: 'icons',
          type: 'readonly WeightedIconDef[]',
          description:
            'Every icon the page draws with `sprite`. An icon missing from the list draws nothing in sprite mode.',
          required: true,
        },
      ],
    },
  ],

  examples: [
    {
      label: 'Sprite mode',
      code: `<>
  <WeightedIconSprite icons={[heartWeightedIcon, starWeightedIcon]} />
  <WeightedSVGIcon icon={heartWeightedIcon} sprite />
  <WeightedSVGIcon icon={starWeightedIcon} sprite />
</>`,
    },
  ],
};
