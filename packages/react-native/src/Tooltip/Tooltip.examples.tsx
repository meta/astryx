// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {HStack} from '../HStack/HStack';
import {Icon} from '../Icon/Icon';
import {Text} from '../Text/Text';
import {useFullWidth} from '../Layout/internal/fullWidth';
import {seed} from '../examples/seed';
import {SampleTrigger} from './internal/SampleTrigger';
import {Tooltip, type TooltipProps} from './Tooltip';
import {TOOLTIP_CONTRACT} from './Tooltip.contract';
import {useTooltipStyles} from './Tooltip.styles';

// The manifest's demoDefaults wrap a Button (another batch), so the seed is restricted to `content` and the
// trigger is an internal stand-in. In the doc site the surface floats in the app's LayerProvider.
const SEEDABLE = {
  ...TOOLTIP_CONTRACT,
  core: Object.fromEntries(
    Object.entries(TOOLTIP_CONTRACT.core).filter(
      ([prop]) => prop !== 'children',
    ),
  ),
};

function Row({children}: {children: React.ReactNode}): React.JSX.Element {
  const styles = useTooltipStyles();
  return <View style={styles.sample.row}>{children}</View>;
}

/**
 * The placement example's frame: as wide as the room it is offered, one trigger per line, each where its open bubble
 * has room (above the first, beside the middle two on their open side, below the last), so the four never cover each
 * other or another trigger.
 */
function PlacementFrame({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const styles = useTooltipStyles();
  return (
    <View style={[styles.sample.placementFrame, useFullWidth()]}>
      {children}
    </View>
  );
}

export const examples = defineExamples<TooltipProps>({
  name: 'Tooltip',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'On a phone a tooltip opens only for a pointer (iPad trackpad, mouse) or keyboard focus (HIG › Offering help): a touch never opens it — not a hold, and not a tap under touchTrigger "auto" — so the trigger keeps its own tap and hold, and touch and screen-reader users get the words as the trigger’s accessibility hint. touchTrigger "always" still opens it on a tap, for a trigger whose only job is the tooltip. Core’s auto opens on a tap when the trigger has no action of its own; here it does not.',
    },
    {
      kind: 'platform',
      text: 'Any open tooltip holds the LayerProvider’s dismiss shield: a touch outside closes it and reaches nothing beneath (so a shown tooltip is modal to touch, unlike a web tooltip). A parent that keeps isOpen true after that touch keeps the tooltip, but the shield lets go until it closes and reopens.',
    },
    {
      kind: 'platform',
      text: 'React Native has no describedby relation and the wrapper does not clone its child, so text words reach screen readers as the hint only of the library press controls that read them from context (Button, IconButton, ToggleButton); any other trigger, or content that is not text, gets them as a separate VisuallyHidden element right after it. Whether VoiceOver/TalkBack read the hint was not heard on a device.',
    },
    {
      kind: 'platform',
      text: 'The position is measured when the tooltip opens, when the trigger’s own layout changes and every 120 ms while it shows, so it follows a trigger that an ancestor scrolls (up to that delay); while the trigger is outside its layer (scrolled off the window) nothing is drawn and no touch is held.',
    },
    {
      kind: 'platform',
      text: 'Without a LayerProvider the surface draws in place beside the trigger: no flip, no clamp, and an ancestor that clips its overflow clips it.',
    },
    {
      kind: 'platform',
      text: 'focusTrigger "auto" shows on every focus, as "always" does: React Native reports no keyboard-only (focus-visible) distinction.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Point at or focus the trigger',
      description:
        'A pointer (iPad trackpad or mouse) or keyboard focus shows it; a touch does not — the words are the trigger’s accessibility hint. While shown, a touch anywhere only closes it.',
      props: {...seed<TooltipProps>('Tooltip', SEEDABLE)},
      source: [
        '// SampleTrigger is a plain pressable the doc site uses as the trigger, not a library component.',
        '<Tooltip',
        '  content="Helpful tooltip text"',
        '  isOpen={false}',
        '  onOpenChange={setIsOpen}',
        '>',
        '  <SampleTrigger label="Point at me" />',
        '</Tooltip>',
      ].join('\n'),
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue('isOpen', false);
        // The "open" state shows it as the state names it, on any device (M3: on a phone the tile drew no bubble once a
        // touch had closed it): a parent holding isOpen true keeps it, and the first touch only lets the shield go.
        const shown = props.isOpen === true || isOpen === true;
        return (
          <Row>
            <Tooltip
              {...props}
              content={props.content ?? 'Helpful tooltip text'}
              isOpen={shown}
              onOpenChange={setOpen}>
              <SampleTrigger label="Point at me" />
            </Tooltip>
          </Row>
        );
      },
    },
    {
      id: 'placement',
      title: 'Placement and alignment',
      description:
        'Each opens on mount; the next touch anywhere closes them and does nothing else.',
      props: {isDefaultOpen: true},
      source: [
        '// SampleTrigger is a plain pressable the doc site uses as the trigger, not a library component.',
        '<>',
        '  <HStack',
        '    hAlign="start"',
        '  >',
        '    <Tooltip',
        '      isDefaultOpen',
        '      content="Above, start"',
        '      placement="above"',
        '      alignment="start"',
        '    >',
        '      <SampleTrigger label="Above" testID="tooltip-above" />',
        '    </Tooltip>',
        '  </HStack>',
        '  <HStack',
        '    hAlign="start"',
        '  >',
        '    <Tooltip',
        '      isDefaultOpen',
        '      content="End, end"',
        '      placement="end"',
        '      alignment="end"',
        '    >',
        '      <SampleTrigger label="End" testID="tooltip-end" />',
        '    </Tooltip>',
        '  </HStack>',
        '  <HStack',
        '    hAlign="end"',
        '  >',
        '    <Tooltip isDefaultOpen content="Start" placement="start">',
        '      <SampleTrigger label="Start" testID="tooltip-start" />',
        '    </Tooltip>',
        '  </HStack>',
        '  <HStack',
        '    hAlign="center"',
        '  >',
        '    <Tooltip isDefaultOpen content="Below" placement="below">',
        '      <SampleTrigger label="Below" testID="tooltip-below" />',
        '    </Tooltip>',
        '  </HStack>',
        '</>',
      ].join('\n'),
      render: props => (
        <PlacementFrame>
          <HStack hAlign="start">
            <Tooltip
              {...props}
              content="Above, start"
              placement="above"
              alignment="start">
              <SampleTrigger label="Above" testID="tooltip-above" />
            </Tooltip>
          </HStack>
          <HStack hAlign="start">
            <Tooltip
              {...props}
              content="End, end"
              placement="end"
              alignment="end">
              <SampleTrigger label="End" testID="tooltip-end" />
            </Tooltip>
          </HStack>
          <HStack hAlign="end">
            <Tooltip {...props} content="Start" placement="start">
              <SampleTrigger label="Start" testID="tooltip-start" />
            </Tooltip>
          </HStack>
          <HStack hAlign="center">
            <Tooltip {...props} content="Below" placement="below">
              <SampleTrigger label="Below" testID="tooltip-below" />
            </Tooltip>
          </HStack>
        </PlacementFrame>
      ),
    },
    {
      id: 'tap-to-reveal',
      title: 'A trigger whose only job is the tooltip',
      description:
        'touchTrigger="always" opens on a tap (the only touch that opens a tooltip); the next touch anywhere closes it and does nothing else.',
      props: {touchTrigger: 'always', content: 'Shipping is free over $50'},
      source: [
        '// SampleTrigger is a plain pressable the doc site uses as the trigger, not a library component.',
        '<Tooltip',
        '  touchTrigger="always"',
        '  content="Shipping is free over $50"',
        '>',
        '  <SampleTrigger label="Why free shipping?" />',
        '</Tooltip>',
      ].join('\n'),
      render: props => (
        <Row>
          <Tooltip {...props}>
            <SampleTrigger label="Why free shipping?" />
          </Tooltip>
        </Row>
      ),
    },
  ],
  stories: [
    {id: 'open', label: 'Open', props: {isOpen: true}},
    {id: 'disabled', label: 'Turned off', props: {isEnabled: false}},
    {
      id: 'placement-closed',
      label: 'Placement and alignment, closed',
      example: 'placement',
      props: {isDefaultOpen: false},
    },
    {
      id: 'open-below',
      label: 'Open below',
      props: {isOpen: true, placement: 'below'},
    },
    {
      id: 'open-start',
      label: 'Open at the start side',
      props: {isOpen: true, placement: 'start'},
    },
    {
      id: 'open-end',
      label: 'Open at the end side',
      props: {isOpen: true, placement: 'end'},
    },
    {
      id: 'open-above-start',
      label: 'Open above, aligned to the start',
      props: {isOpen: true, alignment: 'start'},
    },
    {
      id: 'open-above-end',
      label: 'Open above, aligned to the end',
      props: {isOpen: true, alignment: 'end'},
    },
    {
      id: 'long-content',
      label: 'Long text, open',
      props: {
        isOpen: true,
        content:
          'Changes you make here apply to every project in this workspace, including archived projects and the ones shared with you by other teams',
      },
    },
    {
      id: 'long-word',
      label: 'Long unbroken URL, open',
      props: {
        isOpen: true,
        content:
          'https://example.com/workspaces/design-systems/projects/archived/settings',
      },
    },
    {
      id: 'multi-line',
      label: 'Several lines, open',
      props: {
        isOpen: true,
        content: 'Saved 2 minutes ago\nEdited by Ada Lovelace\nVersion 14',
      },
    },
    {
      id: 'chinese',
      label: 'Chinese text, open',
      props: {isOpen: true, content: '这里的更改会应用到工作区中的每个项目'},
    },
    {
      id: 'arabic',
      label: 'Arabic text, open',
      props: {isOpen: true, content: 'مرحبا بالعالم'},
    },
    {
      id: 'single-word',
      label: 'One short word, open',
      props: {isOpen: true, content: 'Copy'},
    },
    {
      id: 'rich-content',
      label: 'Icon and text content, open',
      props: {
        isOpen: true,
        content: (
          <HStack gap={1} vAlign="center">
            <Icon icon="info" size="sm" />
            <Text type="supporting">Shared with 4 teams</Text>
          </HStack>
        ),
      },
    },
    {
      id: 'long-trigger',
      label: 'Long trigger label',
      render: props => (
        <Row>
          <Tooltip {...props} content={props.content ?? 'Helpful tooltip text'}>
            <SampleTrigger label="Why can’t I change the sharing settings for this archived project?" />
          </Tooltip>
        </Row>
      ),
    },
    {
      id: 'tap-turned-off',
      label: 'Tap to reveal, turned off',
      example: 'tap-to-reveal',
      props: {isEnabled: false},
    },
  ],
});
