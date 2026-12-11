// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import type {BarButtonItem} from '../BarButton/BarButton.contract';
import {defineExamples} from '../examples/defineExamples';
import {BarButtonGroup, type BarButtonGroupProps} from './BarButtonGroup';

const noop = () => undefined;
const SHARED: BarButtonItem[] = [
  {id: 'share', label: 'Share', icon: 'share', onClick: noop},
  {id: 'favorite', label: 'Favorite', icon: 'heart', onClick: noop},
  {
    id: 'more',
    type: 'menu',
    label: 'More',
    icon: 'moreHorizontal',
    menu: [{label: 'Rename'}, {label: 'Move'}],
  },
];

export const examples = defineExamples<BarButtonGroupProps>({
  name: 'BarButtonGroup',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Core has no bar button group; the items are the system bar item data.',
    },
    {
      kind: 'missing',
      text: 'iOS: the shared capsule is drawn on the chrome glass; it does not adapt or overflow as UIKit’s bar does when space runs out.',
    },
    {
      kind: 'missing',
      text: 'Android: Material 3’s top app bar actions in a row, no overflow menu.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Three buttons sharing one glass capsule',
      props: {items: SHARED},
      render: props => <BarButtonGroup id="group" items={SHARED} {...props} />,
    },
    {
      id: 'mixed',
      title: 'Shared, a spacer, and a prominent Done',
      props: {
        items: [
          {id: 'undo', label: 'Undo', icon: 'undo', onClick: noop},
          {id: 'redo', label: 'Redo', icon: 'refresh', onClick: noop},
          {id: 'gap', type: 'spacer'},
          {
            id: 'done',
            label: 'Done',
            icon: 'check',
            prominent: true,
            onClick: noop,
          },
        ],
      },
      render: props => <BarButtonGroup id="mixed" items={[]} {...props} />,
    },
  ],
  stories: [
    {
      id: 'single',
      label: 'One button (its own circle)',
      props: {items: [SHARED[0]!]},
    },
    {
      id: 'unshared',
      label: 'An item that keeps its own glass',
      props: {
        items: [
          SHARED[0]!,
          {
            ...(SHARED[1] as Extract<BarButtonItem, {onClick: () => void}>),
            sharesBackground: false,
          },
        ],
      },
    },
    {
      id: 'words',
      label: 'Words buttons',
      props: {
        items: [
          {id: 'cancel', label: 'Cancel', onClick: noop},
          {id: 'save', label: 'Save', prominent: true, onClick: noop},
        ],
      },
    },
    {
      id: 'compact',
      label: 'Compact drawings',
      props: {items: SHARED, drawnSize: 'compact'},
    },
  ],
});
