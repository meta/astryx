// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {View} from 'react-native';
import {StageFill} from '../examples/internal/StageFill';
import {HStack} from '../HStack/HStack';
import {Icon} from '../Icon/Icon';
import {IconButton, type IconButtonProps} from './IconButton';
import {ICON_BUTTON_CONTRACT} from './IconButton.contract';
import {Text} from '../Text/Text';
import {Toolbar} from '../Toolbar/Toolbar';
import {VStack} from '../VStack/VStack';
import {useIconButtonStyles} from './IconButton.styles';

/** The Save toggle beside Like: its own pressed state (the example's state drives Like). */
function SaveToggle(
  props: Pick<IconButtonProps, 'variant' | 'isDisabled'>,
): React.JSX.Element {
  const [isSaved, setSaved] = React.useState(false);
  return (
    <IconButton
      {...props}
      label="Save"
      icon="bookmark"
      pressedIcon="bookmarkFill"
      isPressed={isSaved}
      onPressedChange={setSaved}
    />
  );
}

/** A message list with the floating action over its end corner (the doc stage's stand-in for a screen). */
function FloatingOverList({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const s = useIconButtonStyles();
  return (
    <StageFill>
      <View style={s.sample.list}>
        <Text>Ada Park</Text>
        <Text>Sam Li</Text>
        <Text>Team lunch</Text>
        <View style={s.sample.fab}>{children}</View>
      </View>
    </StageFill>
  );
}

/** The transport row's shared look (variant and size) for the buttons beside the example's own. */
function transportLook(
  props: Partial<IconButtonProps>,
): Pick<IconButtonProps, 'variant' | 'size'> {
  return {
    ...(props.variant ? {variant: props.variant} : null),
    ...(props.size ? {size: props.size} : null),
  };
}

/** The transport row (moved off the page to the Storybook): Previous and Next beside the story's own button. */
function TransportRow(props: Partial<IconButtonProps>): React.JSX.Element {
  return (
    <HStack gap={4} vAlign="center">
      <IconButton {...transportLook(props)} label="Previous" icon="previous" />
      <IconButton
        {...props}
        label={props.label ?? 'Play'}
        icon={props.icon ?? 'play'}
      />
      <IconButton {...transportLook(props)} label="Next" icon="next" />
    </HStack>
  );
}

/** The props without the default example's tooltip ("Close"), for stories whose button does something else. */
function withoutTooltip({
  tooltip: _tooltip,
  ...props
}: Partial<IconButtonProps>): Partial<IconButtonProps> {
  return props;
}

const ROW_ACTIONS = [
  'Bold',
  'Italic',
  'Underline',
  'Strikethrough',
  'Code',
  'Link',
  'Quote',
  'List',
  'Numbered list',
  'Checklist',
  'Indent',
  'Outdent',
  'Undo',
  'Redo',
  'Image',
  'Table',
  'Divider',
  'Emoji',
  'Mention',
  'More',
] as const;

export const examples = defineExamples<IconButtonProps>({
  name: 'IconButton',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['variant', 'size'],
  examples: [
    {
      id: 'default',
      title: 'Close',
      // demoDefaults are empty for IconButton; label and icon are required, so the example supplies them.
      props: {
        ...seed<IconButtonProps>('IconButton', ICON_BUTTON_CONTRACT),
        label: 'Close',
        icon: 'close',
        tooltip: 'Close',
      },
      render: props => (
        <IconButton
          {...props}
          label={props.label ?? 'Close'}
          icon={props.icon ?? 'close'}
        />
      ),
    },
    {
      id: 'toolbar',
      title: 'Ghost toolbar',
      description:
        'Ghost icon buttons in a dense row; each label names the action, each tooltip helps sighted users.',
      props: {variant: 'ghost', size: 'sm'},
      source: [
        '<HStack',
        '  gap={1}',
        '  vAlign="center"',
        '>',
        '  <IconButton',
        '    variant="ghost"',
        '    size="sm"',
        '    label="Copy link"',
        '    icon="copy"',
        '    tooltip="Copy link"',
        '  />',
        '  <IconButton',
        '    variant="ghost"',
        '    size="sm"',
        '    label="Filter results"',
        '    icon="funnel"',
        '    tooltip="Filter"',
        '  />',
        '  <IconButton',
        '    variant="ghost"',
        '    size="sm"',
        '    label="More options"',
        '    icon="moreHorizontal"',
        '    tooltip="More"',
        '  />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={1} vAlign="center">
          <IconButton
            {...props}
            label="Copy link"
            icon="copy"
            tooltip="Copy link"
          />
          <IconButton
            {...props}
            label="Filter results"
            icon="funnel"
            tooltip="Filter"
          />
          <IconButton
            {...props}
            label="More options"
            icon="moreHorizontal"
            tooltip="More"
          />
        </HStack>
      ),
    },
    {
      id: 'variants-and-sizes',
      title: 'Variants and sizes',
      props: {icon: 'check', label: 'Approve'},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <Text type="supporting" color="secondary">Variants</Text>',
        '  <HStack gap={2} vAlign="center">',
        '    <IconButton',
        '      icon="check"',
        '      label="Approve"',
        '      variant="primary"',
        '    />',
        '    <IconButton',
        '      icon="check"',
        '      label="Approve"',
        '      variant="secondary"',
        '    />',
        '    <IconButton icon="check" label="Approve" variant="ghost" />',
        '    <IconButton',
        '      icon="check"',
        '      label="Approve"',
        '      variant="destructive"',
        '    />',
        '  </HStack>',
        '  <Text type="supporting" color="secondary">Sizes</Text>',
        '  <HStack gap={2} vAlign="center">',
        '    <IconButton icon="check" label="Approve" size="sm" />',
        '    <IconButton icon="check" label="Approve" size="md" />',
        '    <IconButton icon="check" label="Approve" size="lg" />',
        '  </HStack>',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={2}>
          <Text type="supporting" color="secondary">
            Variants
          </Text>
          <HStack gap={2} vAlign="center">
            {(['primary', 'secondary', 'ghost', 'destructive'] as const).map(
              variant => (
                <IconButton
                  key={variant}
                  {...props}
                  label={props.label ?? 'Approve'}
                  icon={props.icon ?? 'check'}
                  variant={variant}
                />
              ),
            )}
          </HStack>
          <Text type="supporting" color="secondary">
            Sizes
          </Text>
          <HStack gap={2} vAlign="center">
            {(['sm', 'md', 'lg'] as const).map(size => (
              <IconButton
                key={size}
                {...props}
                label={props.label ?? 'Approve'}
                icon={props.icon ?? 'check'}
                size={size}
              />
            ))}
          </HStack>
        </VStack>
      ),
    },
    {
      id: 'floating-action',
      title: 'Floating action (elevation)',
      props: {
        label: 'New message',
        icon: 'compose',
        variant: 'primary',
        size: 'lg',
        elevation: 'high',
      },
      source: [
        '<>',
        '  <Text>Ada Park</Text>',
        '  <Text>Sam Li</Text>',
        '  <Text>Team lunch</Text>',
        '  <IconButton',
        '    label="New message"',
        '    icon="compose"',
        '    variant="primary"',
        '    size="lg"',
        '    elevation="high"',
        '  />',
        '</>',
      ].join('\n'),
      render: props => (
        <FloatingOverList>
          <IconButton
            {...props}
            label={props.label ?? 'New message'}
            icon={props.icon ?? 'compose'}
          />
        </FloatingOverList>
      ),
    },
    {
      id: 'toggle',
      title: 'Like and Save (toggle)',
      description:
        'The filled glyph carries the pressed state (core ToggleButton’s names).',
      props: {variant: 'ghost', label: 'Like', icon: 'heart'},
      source: [
        '<HStack',
        '  gap={1}',
        '  vAlign="center"',
        '>',
        '  <IconButton',
        '    variant="ghost"',
        '    label="Like"',
        '    icon="heart"',
        '    pressedIcon={<Icon icon="heartFill" color="error" />}',
        '    isPressed={false}',
        '    onPressedChange={setIsPressed}',
        '  />',
        '  <IconButton',
        '    variant="ghost"',
        '    label="Save"',
        '    icon="bookmark"',
        '    pressedIcon="bookmarkFill"',
        '    isPressed={false}',
        '    onPressedChange={setState}',
        '  />',
        '</HStack>',
      ].join('\n'),
      render: (props, state) => {
        const [isLiked, setLiked] = state.useValue('isPressed', false);
        return (
          <HStack gap={1} vAlign="center">
            <IconButton
              {...props}
              label={props.label ?? 'Like'}
              icon={props.icon ?? 'heart'}
              pressedIcon={
                props.pressedIcon ?? <Icon icon="heartFill" color="error" />
              }
              isPressed={isLiked === true}
              onPressedChange={setLiked}
            />
            <SaveToggle
              {...(props.variant ? {variant: props.variant} : null)}
              {...(props.isDisabled ? {isDisabled: true} : null)}
            />
          </HStack>
        );
      },
    },
    {
      id: 'engagement-counts',
      title: 'Engagement row with counts',
      description:
        'The count is read after the label (“Like, 12”); zero draws none.',
      props: {variant: 'ghost', label: 'Like', icon: 'heart', count: 12},
      source: [
        '<Toolbar',
        '  label="Post actions"',
        '  size="sm"',
        '  gap={1}',
        '  startContent={',
        '    <>',
        '      <IconButton',
        '        variant="ghost"',
        '        label="Like"',
        '        icon="heart"',
        '        count={12}',
        '        pressedIcon={<Icon icon="heartFill" color="error" />}',
        '        isPressed={false}',
        '        onPressedChange={setIsPressed}',
        '      />',
        '      <IconButton',
        '        variant="ghost"',
        '        label="Reply"',
        '        icon="comment"',
        '        count={3}',
        '      />',
        '      <IconButton',
        '        variant="ghost"',
        '        label="Repost"',
        '        icon="repeat"',
        '        count={1250}',
        '        countLabel="1.2K"',
        '      />',
        '      <IconButton',
        '        variant="ghost"',
        '        label="Share"',
        '        icon="send"',
        '        count={0}',
        '      />',
        '    </>',
        '  }',
        '/>',
      ].join('\n'),
      render: (props, state) => {
        const [isLiked, setLiked] = state.useValue('isPressed', false);
        const likes = (props.count ?? 12) + (isLiked === true ? 1 : 0);
        return (
          <Toolbar
            label="Post actions"
            size="sm"
            gap={1}
            startContent={
              <>
                <IconButton
                  {...props}
                  label={props.label ?? 'Like'}
                  icon={props.icon ?? 'heart'}
                  count={likes}
                  pressedIcon={<Icon icon="heartFill" color="error" />}
                  isPressed={isLiked === true}
                  onPressedChange={setLiked}
                />
                <IconButton
                  variant="ghost"
                  label="Reply"
                  icon="comment"
                  count={3}
                />
                <IconButton
                  variant="ghost"
                  label="Repost"
                  icon="repeat"
                  count={1250}
                  countLabel="1.2K"
                />
                <IconButton
                  variant="ghost"
                  label="Share"
                  icon="send"
                  count={0}
                />
              </>
            }
          />
        );
      },
    },
  ],
  stories: [
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {id: 'loading', label: 'Loading', props: {isLoading: true}},
    {
      id: 'interruptible',
      label: 'Loading, interruptible',
      props: {isLoading: true, isInterruptible: true},
    },
    {id: 'content-width', label: 'Content width', props: {width: 'content'}},
    {id: 'fill-width', label: 'Fill width', props: {width: 'fill'}},
    {
      id: 'toggle-liked',
      label: 'Like and Save, liked',
      example: 'toggle',
      props: {isPressed: true},
    },
    {
      id: 'toggle-disabled',
      label: 'Like and Save, disabled',
      example: 'toggle',
      props: {isDisabled: true},
    },
    {
      id: 'engagement-counts-liked',
      label: 'Engagement row, liked',
      example: 'engagement-counts',
      props: {isPressed: true},
    },
    {
      id: 'custom-glyph',
      label: 'A custom glyph',
      props: {
        label: 'Location',
        icon: <Icon icon="location" color="success" />,
        variant: 'secondary',
      },
      render: props => (
        <IconButton
          {...withoutTooltip(props)}
          label={props.label ?? 'Location'}
          icon={props.icon ?? 'location'}
        />
      ),
    },
    {
      id: 'transport',
      label: 'Transport row (size xl)',
      props: {variant: 'ghost', size: 'xl', label: 'Play', icon: 'play'},
      render: props => <TransportRow {...withoutTooltip(props)} />,
    },
    {
      id: 'transport-pause',
      label: 'Transport row, playing (Pause)',
      props: {variant: 'ghost', size: 'xl', label: 'Pause', icon: 'pause'},
      render: props => <TransportRow {...withoutTooltip(props)} />,
    },
    {
      id: 'link',
      label: 'Opens a link',
      props: {
        label: 'Open in browser',
        icon: 'externalLink',
        href: 'https://example.com',
        variant: 'ghost',
      },
      render: props => (
        <IconButton
          {...withoutTooltip(props)}
          label={props.label ?? 'Open in browser'}
          icon={props.icon ?? 'externalLink'}
        />
      ),
    },
    {
      id: 'link-disabled',
      label: 'Link, disabled',
      props: {
        label: 'Open in browser',
        icon: 'externalLink',
        href: 'https://example.com',
        variant: 'ghost',
        isDisabled: true,
      },
    },
    {
      id: 'disabled-loading',
      label: 'Disabled while loading',
      props: {isDisabled: true, isLoading: true},
    },
    {
      id: 'destructive-disabled',
      label: 'Destructive, disabled',
      props: {
        variant: 'destructive',
        label: 'Delete',
        icon: 'trash',
        isDisabled: true,
      },
    },
    {
      id: 'pressed',
      label: 'Pressed, with a pressed glyph',
      props: {
        label: 'Like',
        icon: 'heart',
        pressedIcon: 'heartFill',
        isPressed: true,
        variant: 'ghost',
      },
    },
    {
      id: 'pressed-no-glyph',
      label: 'Pressed, same glyph',
      props: {label: 'Pin', icon: 'pin', isPressed: true, variant: 'secondary'},
    },
    {
      id: 'count-zero-visible',
      label: 'Zero count, shown',
      props: {
        label: 'Reply',
        icon: 'comment',
        count: 0,
        isCountVisible: true,
        variant: 'ghost',
      },
    },
    {
      id: 'count-hidden',
      label: 'Count hidden',
      props: {
        label: 'Reply',
        icon: 'comment',
        count: 5,
        isCountVisible: false,
        variant: 'ghost',
      },
    },
    {
      id: 'huge-count',
      label: 'Seven-digit count',
      props: {label: 'Views', icon: 'eye', count: 1234567, variant: 'ghost'},
    },
    {
      id: 'long-count-label',
      label: 'Long count text',
      props: {
        label: 'Views',
        icon: 'eye',
        count: 1234567,
        countLabel: '1.2 million views',
        variant: 'ghost',
      },
    },
    {
      id: 'loading-with-count',
      label: 'Loading with a count',
      props: {
        label: 'Reply',
        icon: 'comment',
        count: 42,
        isLoading: true,
        variant: 'ghost',
      },
    },
    {
      id: 'long-label',
      label: 'Long label and tooltip',
      props: {
        label:
          'Close this conversation and return to the list of every message in the inbox',
        tooltip:
          'Close this conversation and return to the list of every message in the inbox',
      },
    },
    {
      id: 'non-latin-label',
      label: 'Non-Latin label and tooltip',
      props: {label: 'إغلاق', tooltip: '关闭'},
    },
    {
      id: 'with-hint',
      label: 'With an accessibility hint',
      props: {hint: 'Closes the panel and keeps your draft'},
    },
    {
      id: 'no-tooltip',
      label: 'No tooltip',
      render: props => (
        <IconButton
          {...withoutTooltip(props)}
          label={props.label ?? 'Close'}
          icon={props.icon ?? 'close'}
        />
      ),
    },
    {
      id: 'glass',
      label: 'Glass surface',
      props: {surface: 'glass', variant: 'secondary'},
    },
    {
      id: 'muted',
      label: 'Muted circle (a sheet title bar’s close)',
      props: {surface: 'muted', label: 'Close', icon: 'close'},
    },
    {
      id: 'elevation-low',
      label: 'Low elevation',
      props: {elevation: 'low', variant: 'secondary'},
    },
    {
      id: 'elevation-med',
      label: 'Medium elevation',
      props: {elevation: 'med', variant: 'primary'},
    },
    {
      id: 'engagement-huge-counts',
      label: 'Engagement row, large counts',
      example: 'engagement-counts',
      props: {count: 98765},
    },
    {
      id: 'many-in-a-row',
      label: 'Twenty buttons, wrapping',
      props: {variant: 'ghost', size: 'sm'},
      render: props => (
        <HStack gap={1} wrap="wrap">
          {ROW_ACTIONS.map(action => (
            <IconButton
              key={action}
              {...withoutTooltip(props)}
              label={action}
              icon="check"
            />
          ))}
        </HStack>
      ),
    },
  ],
});
