// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Kbd} from '../Kbd/Kbd';
import {DropdownMenuRadioGroup} from './DropdownMenuRadioGroup';
import {
  DropdownMenuRadioItem,
  type DropdownMenuRadioItemProps,
} from './DropdownMenuRadioItem';
import {DROPDOWN_MENU_RADIO_ITEM_CONTRACT} from './DropdownMenuRadioItem.contract';
import {MenuPreview} from './internal/MenuPreview';

function Group({
  props,
  initial,
}: {
  props: Partial<DropdownMenuRadioItemProps>;
  initial: string;
}): React.JSX.Element {
  const [value, setValue] = React.useState(initial);
  return (
    <MenuPreview title="Density">
      <DropdownMenuRadioGroup label="Density" value={value} onChange={setValue}>
        <DropdownMenuRadioItem value="option-1" label="Option 1" {...props} />
        <DropdownMenuRadioItem value="option-2" label="Option 2" />
      </DropdownMenuRadioGroup>
    </MenuPreview>
  );
}

export const examples = defineExamples<DropdownMenuRadioItemProps>({
  name: 'DropdownMenuRadioItem',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'An option in its group',
      props: {
        ...seed<DropdownMenuRadioItemProps>(
          'DropdownMenuRadioItem',
          DROPDOWN_MENU_RADIO_ITEM_CONTRACT,
        ),
      },
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<MenuPreview',
        '  title="Density"',
        '>',
        '  <DropdownMenuRadioGroup',
        '    label="Density"',
        '    value="option-1"',
        '    onChange={setValue}',
        '  >',
        '    <DropdownMenuRadioItem',
        '      value="option-1"',
        '      label="Option 1"',
        '    />',
        '    <DropdownMenuRadioItem',
        '      value="option-2"',
        '      label="Option 2"',
        '    />',
        '  </DropdownMenuRadioGroup>',
        '</MenuPreview>',
      ].join('\n'),
      render: props => <Group props={props} initial="option-1" />,
    },
    {
      id: 'described',
      title: 'Icon and description',
      props: {
        value: 'option-1',
        label: 'Compact',
        icon: 'viewColumns',
        description: 'Fits more rows',
      },
      source: [
        '// MenuPreview is the doc site’s static drawing of an open menu; in an app these rows are a DropdownMenu’s children.',
        '<MenuPreview',
        '  title="Density"',
        '>',
        '  <DropdownMenuRadioGroup',
        '    label="Density"',
        '    value="option-2"',
        '    onChange={setValue}',
        '  >',
        '    <DropdownMenuRadioItem',
        '      value="option-1"',
        '      label="Compact"',
        '      icon="viewColumns"',
        '      description="Fits more rows"',
        '    />',
        '    <DropdownMenuRadioItem',
        '      value="option-2"',
        '      label="Option 2"',
        '    />',
        '  </DropdownMenuRadioGroup>',
        '</MenuPreview>',
      ].join('\n'),
      render: props => <Group props={props} initial="option-2" />,
    },
  ],
  stories: [
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'disabled-selected',
      label: 'Disabled and selected',
      example: 'described',
      props: {value: 'option-2', isDisabled: true},
    },
    {id: 'icon-only', label: 'With an icon', props: {icon: 'grid'}},
    {
      id: 'end-content',
      label: 'End content',
      props: {endContent: <Kbd keys="mod+1" />},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Comfortable spacing with larger touch targets for every row in the list',
      },
    },
    {
      id: 'long-description',
      label: 'Long label and description',
      example: 'described',
      props: {
        label: 'Compact rows that fit more on screen',
        description:
          'Rows lose their secondary line and thumbnails shrink so twice as many fit on a phone screen',
      },
    },
    {
      id: 'unbroken-label',
      label: 'Unbroken label',
      props: {label: 'compact_density_with_reduced_row_height_and_padding'},
    },
    {id: 'chinese', label: 'Chinese label', props: {label: '紧凑'}},
    {
      id: 'arabic',
      label: 'Arabic label and description',
      example: 'described',
      props: {label: 'مضغوط', description: 'يعرض صفوفًا أكثر'},
    },
    {id: 'empty-label', label: 'Empty label', props: {label: ''}},
  ],
});
