// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Image, StyleSheet, View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Heading} from '../Heading/Heading';
import {HStack} from '../HStack/HStack';
import {IconButton} from '../IconButton/IconButton';
import {StackItem} from '../Stack/StackItem';
import {VStack} from '../VStack/VStack';
import {Button, type ButtonProps} from './Button';
import {BUTTON_CONTRACT} from './Button.contract';

/** The narrow columns of the Storybook's edge cases. */
const styles = StyleSheet.create({
  column: {width: 160},
  /** A photo the glass buttons float over (the VideoView example's poster). */
  media: {
    width: 320,
    minHeight: 220,
    borderRadius: 16,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    padding: 16,
  },
});
const MEDIA = require('./assets/orbit-poster.jpg');

export const examples = defineExamples<ButtonProps>({
  name: 'Button',
  status: 'implemented',
  gaps: [],
  nativeAdditions: ['native presentation', 'glass surface'],
  platforms: ['ios', 'android'],
  grid: ['variant', 'size'],
  examples: [
    {
      id: 'default',
      title: 'Primary action',
      props: {
        ...seed<ButtonProps>('Button', BUTTON_CONTRACT),
        label: 'Press me',
      },
      render: props => <Button {...props} label={props.label ?? 'Press me'} />,
    },
    {
      id: 'variants',
      title: 'Variants',
      description:
        'Reserve primary for the one most important action in a view.',
      props: {},
      source: [
        '<HStack',
        '  gap={2}',
        '  wrap="wrap"',
        '>',
        '  <Button label="Primary" variant="primary" />',
        '  <Button label="Secondary" variant="secondary" />',
        '  <Button label="Ghost" variant="ghost" />',
        '  <Button label="Delete" variant="destructive" />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={2} wrap="wrap">
          <Button {...props} label="Primary" variant="primary" />
          <Button {...props} label="Secondary" variant="secondary" />
          <Button {...props} label="Ghost" variant="ghost" />
          <Button {...props} label="Delete" variant="destructive" />
        </HStack>
      ),
    },
    {
      id: 'sizes-and-icons',
      title: 'Sizes with a leading icon',
      description:
        'The icon is sm in sm and md buttons and md in lg buttons; the ring takes its place while loading.',
      props: {icon: 'upload', variant: 'secondary'},
      source: [
        '<HStack',
        '  gap={2}',
        '  vAlign="center"',
        '  wrap="wrap"',
        '>',
        '  <Button',
        '    icon="upload"',
        '    variant="secondary"',
        '    label="Upload sm"',
        '    size="sm"',
        '  />',
        '  <Button',
        '    icon="upload"',
        '    variant="secondary"',
        '    label="Upload md"',
        '    size="md"',
        '  />',
        '  <Button',
        '    icon="upload"',
        '    variant="secondary"',
        '    label="Upload lg"',
        '    size="lg"',
        '  />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={2} vAlign="center" wrap="wrap">
          {(['sm', 'md', 'lg'] as const).map(size => (
            <Button
              key={size}
              {...props}
              label={`Upload ${size}`}
              size={size}
            />
          ))}
        </HStack>
      ),
    },
    {
      id: 'link',
      title: 'Opens a link',
      description:
        "With href the button is announced as a link and opens through the app's opener.",
      props: {
        label: 'Read the guide',
        href: 'https://example.com/guide',
        variant: 'ghost',
        icon: 'externalLink',
      },
      render: props => (
        <Button {...props} label={props.label ?? 'Read the guide'} />
      ),
    },
    {
      id: 'floating',
      title: 'Raised (elevation)',
      props: {
        label: 'Compose',
        variant: 'primary',
        icon: 'menu',
        elevation: 'med',
      },
      render: props => <Button {...props} label={props.label ?? 'Compose'} />,
    },
    {
      id: 'narrow-rows',
      title: 'Actions in narrow rows',
      description:
        'Long labels truncate as the row narrows; the full label stays the accessible name.',
      props: {},
      source: [
        '<VStack',
        '  gap={4}',
        '  padding={4}',
        '>',
        '  <HStack gap={2} vAlign="center">',
        '    <StackItem size="static">',
        '      <Heading level={4}>Review</Heading>',
        '    </StackItem>',
        '    <Button',
        '      label="Request review from the design team"',
        '      size="sm"',
        '    />',
        '    <IconButton',
        '      label="More review options"',
        '      icon="moreHorizontal"',
        '      variant="ghost"',
        '      size="sm"',
        '    />',
        '  </HStack>',
        '  <HStack gap={2} hAlign="end">',
        '    <StackItem size="static">',
        '      <Button label="Cancel" variant="secondary" />',
        '    </StackItem>',
        '    <Button',
        '      label="Send invitations to all 12 reviewers"',
        '      variant="primary"',
        '    />',
        '  </HStack>',
        '</VStack>',
      ].join('\n'),
      render: () => (
        <VStack gap={4} padding={4}>
          <HStack gap={2} vAlign="center">
            <StackItem size="static">
              <Heading level={4}>Review</Heading>
            </StackItem>
            <Button label="Request review from the design team" size="sm" />
            <IconButton
              label="More review options"
              icon="moreHorizontal"
              variant="ghost"
              size="sm"
            />
          </HStack>
          <HStack gap={2} hAlign="end">
            <StackItem size="static">
              <Button label="Cancel" variant="secondary" />
            </StackItem>
            <Button
              label="Send invitations to all 12 reviewers"
              variant="primary"
            />
          </HStack>
        </VStack>
      ),
    },
  ],
  stories: [
    {
      id: 'toggle-pressed',
      label: 'A toggle, pressed',
      props: {
        label: 'Liked',
        isPressed: true,
        onPressedChange: () => undefined,
      },
    },
    {
      id: 'toggle-unpressed',
      label: 'A toggle, not pressed',
      props: {
        label: 'Like',
        isPressed: false,
        onPressedChange: () => undefined,
      },
    },
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {id: 'loading', label: 'Loading', props: {isLoading: true}},
    {
      id: 'interruptible',
      label: 'Interruptible',
      props: {isLoading: true, isInterruptible: true},
    },
    {
      id: 'with-tooltip',
      label: 'With tooltip',
      props: {tooltip: 'Saves a draft you can finish later'},
    },
    {id: 'content-width', label: 'Content width', props: {width: 'content'}},
    {id: 'fill-width', label: 'Fill width', props: {width: 'fill'}},
    {
      id: 'variants-disabled',
      label: 'Every variant, disabled',
      example: 'variants',
      props: {isDisabled: true},
    },
    {
      id: 'sizes-and-icons-loading',
      label: 'Every size with an icon, loading',
      example: 'sizes-and-icons',
      props: {isLoading: true},
    },
    {
      id: 'link-disabled',
      label: 'Link, disabled',
      example: 'link',
      props: {isDisabled: true},
    },
    {
      id: 'floating-low',
      label: 'Raised, low',
      example: 'floating',
      props: {elevation: 'low'},
    },
    {
      id: 'floating-med',
      label: 'Raised, medium',
      example: 'floating',
      props: {elevation: 'med'},
    },
    {
      id: 'floating-high',
      label: 'Raised, high',
      example: 'floating',
      props: {elevation: 'high'},
    },
    {
      id: 'long-label',
      label: 'Long label',
      props: {
        label:
          'Save these changes and notify everyone who follows this project',
      },
    },
    {
      id: 'long-label-fill',
      label: 'Long label, fill width',
      props: {
        label:
          'Save these changes and notify everyone who follows this project',
        width: 'fill',
      },
    },
    {
      id: 'unbroken-label',
      label: 'One long unbroken word',
      props: {label: 'Supercalifragilisticexpialidocious-configuration-reset'},
    },
    {
      id: 'long-label-narrow',
      label: 'Long label in a 160-point column',
      render: props => (
        <View style={styles.column}>
          <Button
            {...props}
            label="Save these changes and notify everyone"
            icon="check"
          />
        </View>
      ),
    },
    {
      id: 'glass-over-media',
      label: 'Glass over a photo',
      // Glass always draws the Astryx button (the OS button has no glass surface): the story pins its presentation.
      props: {presentation: 'default'},
      render: props => (
        <View style={styles.media} testID="button-glass-media">
          <Image
            source={MEDIA}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
          />
          {/* At large text the capsules wrap onto their own lines (never squeezed into breaking a word), each its own height. */}
          <HStack gap={2} wrap="wrap" vAlign="center">
            <Button
              {...props}
              id="glass-add"
              label="Add · $5.75"
              icon="plus"
              variant="secondary"
              surface="glass"
            />
            <Button
              {...props}
              id="glass-buy"
              label="Buy"
              variant="primary"
              surface="glass"
            />
          </HStack>
        </View>
      ),
    },
    {
      id: 'glass-disabled',
      label: 'Glass, disabled',
      props: {
        label: 'Add · $5.75',
        icon: 'plus',
        variant: 'secondary',
        surface: 'glass',
        isDisabled: true,
        presentation: 'default',
      },
    },
    {id: 'chinese-label', label: 'Chinese label', props: {label: '保存更改'}},
    {
      id: 'arabic-label',
      label: 'Arabic label',
      props: {label: 'حفظ التغييرات'},
    },
    {id: 'single-character', label: 'Single character', props: {label: 'A'}},
    {
      id: 'icon-long-label',
      label: 'Icon with a long label',
      props: {
        icon: 'upload',
        label: 'Upload the signed contract and every attachment',
      },
    },
    {
      id: 'small-icon-loading',
      label: 'Small, icon, loading',
      props: {size: 'sm', icon: 'send', isLoading: true},
    },
    {
      id: 'large-icon-disabled',
      label: 'Large, icon, disabled',
      props: {
        size: 'lg',
        icon: 'trash',
        variant: 'destructive',
        isDisabled: true,
      },
    },
    {
      id: 'destructive-loading',
      label: 'Destructive, loading',
      props: {variant: 'destructive', label: 'Delete project', isLoading: true},
    },
    {
      id: 'ghost-disabled',
      label: 'Ghost, disabled',
      props: {variant: 'ghost', isDisabled: true},
    },
    {
      id: 'loading-disabled',
      label: 'Loading and disabled',
      props: {isLoading: true, isDisabled: true},
    },
    {
      id: 'tooltip-disabled',
      label: 'Tooltip on a disabled button',
      props: {isDisabled: true, tooltip: 'Finish the form to save'},
    },
    {
      id: 'adaptive-native-presentation',
      label: 'Adaptive native presentation',
      props: {presentation: 'adaptive-native'},
    },
    {
      id: 'raised-destructive',
      label: 'Raised destructive',
      props: {
        elevation: 'high',
        variant: 'destructive',
        label: 'Stop recording',
      },
    },
    {
      id: 'many-in-a-row',
      label: 'Twelve in a wrapping row',
      render: props => (
        <HStack gap={2} wrap="wrap">
          {[
            'Reply',
            'Reply all',
            'Forward',
            'Archive',
            'Move',
            'Label',
            'Snooze',
            'Mark unread',
            'Print',
            'Block sender',
            'Report spam',
            'Delete',
          ].map(label => (
            <Button
              key={label}
              {...props}
              label={label}
              variant="secondary"
              size="sm"
            />
          ))}
        </HStack>
      ),
    },
  ],
});
