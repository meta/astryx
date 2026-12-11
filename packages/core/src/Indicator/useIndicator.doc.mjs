// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').HookDoc} */
export const docs = {
  name: 'useIndicator',
  displayName: 'useIndicator',
  keywords: ['indicator', 'checkbox', 'radio', 'theme', 'mark'],
  params: [
    {
      name: 'name',
      type: 'IndicatorName',
      description: 'The indicator to resolve.',
      required: true,
    },
  ],
  returns: [
    {
      name: 'Indicator',
      type: 'IndicatorComponent | undefined',
      description: 'The component the theme uses for that indicator.',
    },
  ],
  usage: {
    description:
      'Resolves an indicator component (such as the checkbox mark) from the nearest Theme: `const Checkbox = useIndicator(\'checkbox\')`. A Core indicator always resolves; a name added by augmentation resolves only when a theme supplies it, so it may be undefined.',
  },
  relatedComponents: ['Indicator', 'CheckboxInput', 'RadioList'],
  importPath: '@astryxdesign/core/Indicator',
  category: 'theming',
};
