// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'SVGIcon',
  displayName: 'SVG Icon',
  group: 'SVGIcon',
  category: 'Content',
  keywords: [
    'icon',
    'svg',
    'variation',
    'bold',
    'twotone',
    'duotone',
    'outline',
  ],
  usage: {
    description:
      'An SVG icon drawn from an icon definition, in one of five styles. Each shape in the definition has a role: a "fill" shape is outlined in linear style and filled in bold style, and a "stroke" shape stays a line in every style. Shapes in the optional secondary layer are the details that twotone, bulk and broken styles fade or hide. In bold style, secondary shapes are cut out of the primary shapes with a small gap, so the icon reads on any background. Stroke width grows at smaller sizes to keep the weight even. The package exports starter definitions (xIcon, checkIcon, bellIcon, homeIcon and more, all in starterIcons).',
    accessibility: [
      {
        name: 'Accessible name',
        description:
          'The icon is decorative (aria-hidden) by default. Pass aria-label or aria-labelledby to give it role="img" and a name.',
      },
    ],
  },
  props: [
    {
      name: 'icon',
      type: 'SVGIconDef',
      description:
        'The icon definition: {name, viewBox?, primary, secondary?}, where each layer is a list of shapes ({type, attrs, role?}).',
      required: true,
    },
    {
      name: 'variation',
      type: "'linear' | 'bold' | 'twotone' | 'bulk' | 'broken'",
      description:
        "Style: 'linear' outlines, 'bold' fills shapes, 'twotone' outlines with faded details, 'bulk' fills with faded details, 'broken' outlines without the secondary layer.",
      default: "'linear'",
    },
    {
      name: 'size',
      type: "'xsm' | 'sm' | 'md' | 'lg'",
      description:
        'Icon size: 12, 16, 20 or 24 pixels, with a thicker stroke at the smaller sizes.',
      default: "'md'",
    },
    {
      name: 'color',
      type: 'SVGIconColor',
      description:
        "Semantic color: 'primary', 'secondary', 'disabled', 'accent', 'positive', 'negative', 'warning', or 'inherit' for the text color.",
      default: "'primary'",
    },
    {
      name: 'strokeWidth',
      type: 'number',
      description: 'Fixed stroke width; replaces the size-based stroke width.',
    },
  ],
  examples: [
    {
      label: 'Bold bell',
      code: '<SVGIcon icon={bellIcon} variation="bold" color="accent" />',
    },
    {
      label: 'Named icon',
      code: '<SVGIcon icon={checkIcon} color="positive" aria-label="Done" />',
    },
  ],
};
