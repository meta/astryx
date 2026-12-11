// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {StyleSheet, View} from 'react-native';
import type {DropdownMenuOption} from '../DropdownMenu/DropdownMenu.contract';
import {defineExamples} from '../examples/defineExamples';
import {BarButton, type BarButtonProps} from './BarButton';

const SORT: DropdownMenuOption[] = [
  {label: 'Name'},
  {label: 'Date modified'},
  {label: 'Size'},
];
const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', gap: 8},
});

export const examples = defineExamples<BarButtonProps>({
  name: 'BarButton',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Core has no bar button; its props are the system bar item data (a press is `onClick`, the data’s `onPress`).',
    },
    {
      kind: 'missing',
      text: 'iOS: drawn on the chrome glass to the bar button’s sizes; it is not UIBarButtonItem, so it has no system customization or overflow menu.',
    },
    {
      kind: 'missing',
      text: 'Android: Material 3’s top app bar icon button, drawn.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'A glass bar button',
      props: {label: 'Share', icon: 'share', onClick: () => undefined},
      render: props => (
        <BarButton id="bar-button" {...(props as BarButtonProps)} />
      ),
    },
    {
      id: 'kinds',
      title: 'Glyph, words, prominent, a menu',
      props: {},
      source: [
        '<BarButton label="Share" icon="share" onClick={share} />',
        '<BarButton label="Edit" onClick={edit} />',
        '<BarButton label="Done" icon="check" prominent onClick={done} />',
        '<BarButton type="menu" label="Sort" icon="arrowsUpDown" menu={sortOptions} />',
      ].join('\n'),
      render: () => (
        <View style={styles.row}>
          <BarButton
            id="share"
            label="Share"
            icon="share"
            onClick={() => undefined}
          />
          <BarButton id="edit" label="Edit" onClick={() => undefined} />
          <BarButton
            id="done"
            label="Done"
            icon="check"
            prominent
            onClick={() => undefined}
          />
          <BarButton
            id="sort"
            type="menu"
            label="Sort"
            icon="arrowsUpDown"
            menu={SORT}
          />
        </View>
      ),
    },
    {
      id: 'compact',
      title: 'Compact: a 36 pt drawing in the whole 44 pt target',
      props: {},
      source:
        '<BarButton type="menu" label="More" icon="moreHorizontal" drawnSize="compact" menu={options} />',
      render: () => (
        <View style={styles.row}>
          <BarButton
            id="regular"
            type="menu"
            label="More"
            icon="moreHorizontal"
            menu={SORT}
          />
          <BarButton
            id="compact"
            type="menu"
            label="More"
            icon="moreHorizontal"
            drawnSize="compact"
            menu={SORT}
          />
        </View>
      ),
    },
  ],
  stories: [
    {
      id: 'badge-dot',
      label: 'A dot badge',
      props: {
        label: 'Inbox',
        icon: 'inbox',
        badge: 'dot',
        onClick: () => undefined,
      },
    },
    {
      id: 'badge-count',
      label: 'A count badge',
      props: {
        label: 'Inbox',
        icon: 'inbox',
        badge: 12,
        onClick: () => undefined,
      },
    },
    {
      id: 'selected',
      label: 'Selected (a filter in use)',
      props: {
        label: 'Filter',
        icon: 'funnel',
        isSelected: true,
        onClick: () => undefined,
      },
    },
    {
      id: 'disabled',
      label: 'Disabled',
      props: {
        label: 'Share',
        icon: 'share',
        isDisabled: true,
        onClick: () => undefined,
      },
    },
    {
      id: 'no-glass',
      label: 'No glass behind it',
      props: {
        label: 'Share',
        icon: 'share',
        hidesSharedBackground: true,
        onClick: () => undefined,
      },
    },
    {
      id: 'long-words',
      label: 'Long words',
      props: {label: 'Share with everyone', onClick: () => undefined},
    },
  ],
});
