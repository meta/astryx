// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {HStack} from '../HStack/HStack';
import {IconButton} from '../IconButton/IconButton';
import {ItemGlyph} from '../Item/itemGlyph';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {DockedBar, type DockedBarProps} from './DockedBar';

/** A mini player's row: artwork, title and artist, play and next (library pieces). */
function MiniPlayer({
  compact = false,
  title = 'Harbour Lights',
  artist = 'The Tidelines',
}: {
  compact?: boolean;
  title?: string;
  artist?: string;
}): React.JSX.Element {
  const [isPlaying, setPlaying] = React.useState(false);
  return (
    <HStack gap={3} vAlign="center" justify="between">
      <HStack gap={3} vAlign="center">
        {compact ? null : <ItemGlyph icon="queue" tone="purple" />}
        <VStack gap={0}>
          <Text type="label" maxLines={1}>
            {title}
          </Text>
          {compact ? null : (
            <Text type="supporting" maxLines={1}>
              {artist}
            </Text>
          )}
        </VStack>
      </HStack>
      <HStack gap={1} vAlign="center">
        <IconButton
          variant="ghost"
          label={isPlaying ? 'Pause' : 'Play'}
          icon={isPlaying ? 'pause' : 'play'}
          onClick={() => setPlaying(!isPlaying)}
        />
        <IconButton variant="ghost" label="Next" icon="next" />
      </HStack>
    </HStack>
  );
}

export const examples = defineExamples<DockedBarProps>({
  name: 'DockedBar',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Core has no docked accessory; the contract is this library’s own (core Toolbar’s label names the region).',
    },
    {
      kind: 'missing',
      text: 'The bar does not place itself: the navigation tier (useDockedBar) hands it to the iOS 26 tab bar accessory, or positions the floating bar above the measured tab bar elsewhere. On a page here it sits where the example puts it.',
    },
    {
      kind: 'missing',
      text: 'No show/hide animation (isHidden removes it at once) and no expanding into a full-screen player (the Music app’s ExpandingPlayer stays app code).',
    },
    {
      kind: 'missing',
      text: 'The system accessory renders the content twice (regular and inline placements); shared state must live outside the bar. The inline placement’s compact layout is the content’s job.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['placement'],
  examples: [
    {
      id: 'default',
      title: 'Mini player (floating)',
      description:
        'The library-drawn bar: on iOS an inset bar on the surface material with the medium shadow; on Android Material 3’s full-width band with a top hairline.',
      props: {label: 'Now playing', placement: 'floating'},
      source: [
        '<DockedBar label="Now playing">',
        '  <MiniPlayer />',
        '</DockedBar>',
      ].join('\n'),
      render: props => (
        <DockedBar {...props} label={props.label ?? 'Now playing'}>
          <MiniPlayer compact={props.placement === 'inline'} />
        </DockedBar>
      ),
    },
  ],
  stories: [
    {
      id: 'long-label',
      label: 'Long accessibility label',
      props: {
        label:
          'Now playing: Harbour Lights by The Tidelines, from the album Low Water',
      },
    },
    {id: 'hidden', label: 'Hidden', props: {isHidden: true}},
    {
      id: 'long-title',
      label: 'Long track and artist names',
      render: props => (
        <DockedBar {...props} label={props.label ?? 'Now playing'}>
          <MiniPlayer
            compact={props.placement === 'inline'}
            title="The Long Way Round to the Harbour Lights (Live at the Royal Albert Hall, 2026 Remaster)"
            artist="The Tidelines featuring the Northern Sinfonia Orchestra and Choir"
          />
        </DockedBar>
      ),
    },
    {
      id: 'long-title-inline',
      label: 'Inline placement, long track name',
      props: {placement: 'inline'},
      render: props => (
        <DockedBar {...props} label={props.label ?? 'Now playing'}>
          <MiniPlayer
            compact
            title="The Long Way Round to the Harbour Lights (Live at the Royal Albert Hall, 2026 Remaster)"
          />
        </DockedBar>
      ),
    },
    {
      id: 'unbroken-title',
      label: 'Unbroken track name',
      render: props => (
        <DockedBar {...props} label={props.label ?? 'Now playing'}>
          <MiniPlayer
            compact={props.placement === 'inline'}
            title="harbour_lights_final_master_v12_2026-03-21_44khz_24bit.wav"
            artist="Unknown artist"
          />
        </DockedBar>
      ),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic names',
      render: props => (
        <DockedBar {...props} label={props.label ?? 'Now playing'}>
          <MiniPlayer
            compact={props.placement === 'inline'}
            title="港口的灯光 · أضواء الميناء"
            artist="潮汐乐队 · فرقة المد"
          />
        </DockedBar>
      ),
    },
    {
      id: 'text-only',
      label: 'Wrapping text only',
      render: props => (
        <DockedBar {...props} label={props.label ?? 'Upload status'}>
          <Text>
            Uploading 128 photos to the shared family album. Keep the app open
            until the upload finishes, or it pauses and resumes later.
          </Text>
        </DockedBar>
      ),
    },
    {
      id: 'empty',
      label: 'No content',
      render: props => (
        <DockedBar {...props} label={props.label ?? 'Now playing'}>
          {null}
        </DockedBar>
      ),
    },
  ],
});
