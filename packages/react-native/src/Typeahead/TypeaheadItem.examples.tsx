// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Avatar} from '../Avatar/Avatar';
import {defineExamples} from '../examples/defineExamples';
import {Icon} from '../Icon/Icon';
import {VStack} from '../VStack/VStack';
import {TypeaheadItem, type TypeaheadItemProps} from './TypeaheadItem';

export const examples = defineExamples<TypeaheadItemProps>({
  name: 'TypeaheadItem',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Core places TypeaheadItem through renderItem, which is web-only here (a render function returning web UI); typeahead result rows draw the same Item from the item’s label and auxiliaryData.description, so this part is placed directly.',
    },
    {
      kind: 'platform',
      text: 'item is a SearchableItem ({id, label, auxiliaryData?}); core’s generic item type has no portable form.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Result row',
      props: {item: {id: 'ada', label: 'Ada Lovelace'}},
      render: props => (
        <TypeaheadItem
          {...props}
          item={props.item ?? {id: 'ada', label: 'Ada Lovelace'}}
        />
      ),
    },
    {
      id: 'icon-and-avatar',
      title: 'Icon or avatar',
      description:
        'icon takes a part: an Icon for places and things, an Avatar for people.',
      props: {},
      source: [
        '<VStack',
        '  gap={1}',
        '>',
        '  <TypeaheadItem',
        '    item={{id: "ada", label: "Ada Lovelace"}}',
        '    description="Analyst"',
        '    icon={<Avatar name="Ada Lovelace" size="sm" />}',
        '  />',
        '  <TypeaheadItem',
        '    item={{id: "cal", label: "Team calendar"}}',
        '    icon={<Icon icon="calendar" />}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={1}>
          <TypeaheadItem
            {...props}
            item={{id: 'ada', label: 'Ada Lovelace'}}
            description="Analyst"
            icon={<Avatar name="Ada Lovelace" size="sm" />}
          />
          <TypeaheadItem
            {...props}
            item={{id: 'cal', label: 'Team calendar'}}
            icon={<Icon icon="calendar" />}
          />
        </VStack>
      ),
    },
  ],
  stories: [
    {
      id: 'description',
      label: 'With a description',
      props: {description: 'Analyst'},
    },
    {
      id: 'disabled',
      label: 'Disabled with a description',
      props: {isDisabled: true, description: 'Out of office'},
    },
    {
      id: 'auxiliary-description',
      label: 'Description from the item’s data',
      props: {
        item: {
          id: 'grace',
          label: 'Grace Hopper',
          auxiliaryData: {description: 'Rear admiral'},
        },
      },
    },
    {id: 'disabled-plain', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'avatar',
      label: 'Avatar',
      props: {
        icon: <Avatar name="Ada Lovelace" size="sm" />,
        description: 'Analyst',
      },
    },
    {
      id: 'avatar-photo-missing',
      label: 'Avatar with no name',
      props: {icon: <Avatar size="sm" />},
    },
    {
      id: 'icon',
      label: 'Icon',
      props: {
        item: {id: 'cal', label: 'Team calendar'},
        icon: <Icon icon="calendar" />,
      },
    },
    {
      id: 'icon-disabled',
      label: 'Icon, disabled',
      props: {
        item: {id: 'cal', label: 'Team calendar'},
        icon: <Icon icon="calendar" />,
        isDisabled: true,
      },
    },
    {id: 'group', label: 'In a group', props: {group: 'People'}},
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        item: {
          id: 'long',
          label:
            'María José Carreño Quiñones de la Torre y Fernández-Villaverde',
        },
      },
    },
    {
      id: 'long-description',
      label: 'Long description',
      props: {
        icon: <Avatar name="Ada Lovelace" size="sm" />,
        description:
          'Principal analyst, mathematics and computing research group, London office, on leave until March',
      },
    },
    {
      id: 'long-word',
      label: 'Long unbroken label',
      props: {
        item: {
          id: 'url',
          label: 'https://people.example.com/directory/ada-lovelace/profile',
        },
      },
    },
    {
      id: 'chinese',
      label: 'Chinese',
      props: {
        item: {id: 'li', label: '李小龍'},
        description: '武术家',
        icon: <Avatar name="李小龍" size="sm" />,
      },
    },
    {
      id: 'arabic',
      label: 'Arabic',
      props: {
        item: {id: 'ar', label: 'مرحبا بالعالم'},
        description: 'مهندسة برمجيات',
      },
    },
    {
      id: 'single-character',
      label: 'Single character',
      props: {item: {id: 'x', label: 'X'}},
    },
  ],
});
