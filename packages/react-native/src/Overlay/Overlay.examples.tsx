// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {ActionSample, CaptionSample, PhotoSample} from './internal/samples';
import {Overlay, type OverlayProps} from './Overlay';
import {OVERLAY_CONTRACT} from './Overlay.contract';
import {useOverlayStyles} from './Overlay.styles';

function Stack({children}: {children: React.ReactNode}): React.JSX.Element {
  const styles = useOverlayStyles();
  return <View style={styles.sample.stack}>{children}</View>;
}

// The manifest's demoDefaults hold a Button (content) and an AspectRatio around a web `div` (children). Button
// and AspectRatio ship in other batches and `div` is web playground content, so the seed is restricted to the
// non-slot props (none are seeded today) and the slots use internal stand-ins.
const SEEDABLE = {
  ...OVERLAY_CONTRACT,
  core: Object.fromEntries(
    Object.entries(OVERLAY_CONTRACT.core).filter(
      ([prop]) => prop !== 'content' && prop !== 'children',
    ),
  ),
};

export const examples = defineExamples<OverlayProps>({
  name: 'Overlay',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['position', 'align'],
  examples: [
    {
      id: 'default',
      title: 'Quick action over media',
      props: {...seed<OverlayProps>('Overlay', SEEDABLE)},
      source: [
        '// PhotoSample is the doc site’s sample photo (a bundled image), not a library component.',
        '// ActionSample is a plain pressable the doc site draws as the overlay’s action, not a library component.',
        '<Overlay',
        '  content={<ActionSample label="Quick view" />}',
        '>',
        '  <PhotoSample label="A dusk sky, purple to orange" />',
        '</Overlay>',
      ].join('\n'),
      render: props => (
        <Overlay {...props} content={<ActionSample label="Quick view" />}>
          <PhotoSample label="A dusk sky, purple to orange" />
        </Overlay>
      ),
    },
    {
      id: 'reveal-on-hover',
      title: 'Revealed by a pointer or a tap',
      description: 'Hidden until a pointer or a tap reveals it, as below.',
      props: {showOn: 'hover'},
      source: [
        '// PhotoSample is the doc site’s sample photo (a bundled image), not a library component.',
        '// ActionSample is a plain pressable the doc site draws as the overlay’s action, not a library component.',
        '<>',
        '  <Overlay',
        '    showOn="hover"',
        '    content={<ActionSample label="Quick view" />}',
        '  >',
        '    <PhotoSample label="A dusk sky, purple to orange" />',
        '  </Overlay>',
        '  <Overlay',
        '    showOn="hover"',
        '    isOpen',
        '    content={<ActionSample label="Quick view" />}',
        '  >',
        '    <PhotoSample label="A dusk sky, purple to orange" />',
        '  </Overlay>',
        '</>',
      ].join('\n'),
      render: props => (
        <Stack>
          <Overlay {...props} content={<ActionSample label="Quick view" />}>
            <PhotoSample label="A dusk sky, purple to orange" />
          </Overlay>
          <Overlay
            {...props}
            isOpen
            content={<ActionSample label="Quick view" />}>
            <PhotoSample label="A dusk sky, purple to orange" />
          </Overlay>
        </Stack>
      ),
    },
    {
      id: 'caption-strip',
      title: 'Caption strip at the bottom',
      props: {position: 'bottom', align: 'start'},
      source: [
        '// PhotoSample is the doc site’s sample photo (a bundled image), not a library component.',
        '<Overlay',
        '  position="bottom"',
        '  align="start"',
        '  content={<Text dynamicTypeRamp="body">Sunrise over the bay</Text>}',
        '>',
        '  <PhotoSample label="A dusk sky, purple to orange" />',
        '</Overlay>',
      ].join('\n'),
      render: props => (
        <Overlay
          {...props}
          content={<CaptionSample>Sunrise over the bay</CaptionSample>}>
          <PhotoSample label="A dusk sky, purple to orange" />
        </Overlay>
      ),
    },
  ],
  stories: [
    {id: 'light-scrim', label: 'Light scrim', props: {scrim: 'light'}},
    {id: 'no-scrim', label: 'No scrim', props: {scrim: 'none'}},
    {id: 'closed', label: 'Closed', props: {isOpen: false}},
    {id: 'open', label: 'Open', props: {isOpen: true}},
    {
      id: 'reveal-on-hover-open',
      label: 'Revealed by a pointer or a tap, both open',
      example: 'reveal-on-hover',
      props: {isOpen: true},
    },
    {
      id: 'caption-strip-top',
      label: 'Caption strip at the top',
      example: 'caption-strip',
      props: {position: 'top'},
    },
    {
      id: 'caption-strip-end',
      label: 'Caption strip, end-aligned',
      example: 'caption-strip',
      props: {align: 'end'},
    },
    {
      id: 'caption-strip-centre',
      label: 'Caption strip, centred',
      example: 'caption-strip',
      props: {align: 'center'},
    },
    {
      id: 'long-caption',
      label: 'Long caption, several lines',
      example: 'caption-strip',
      render: props => (
        <Overlay
          {...props}
          content={
            <CaptionSample>
              Sunrise over the bay, taken from the northern headland just after
              the fishing boats left the harbour for the day
            </CaptionSample>
          }>
          <PhotoSample label="A dusk sky, purple to orange" />
        </Overlay>
      ),
    },
    {
      id: 'unbroken-caption',
      label: 'One long unbroken word in the caption',
      example: 'caption-strip',
      render: props => (
        <Overlay
          {...props}
          content={
            <CaptionSample>
              IMG_20260321_064512_sunrise_over_the_bay_northern_headland_final.jpg
            </CaptionSample>
          }>
          <PhotoSample label="A dusk sky, purple to orange" />
        </Overlay>
      ),
    },
    {
      id: 'non-latin-caption',
      label: 'Chinese and Arabic caption',
      example: 'caption-strip',
      render: props => (
        <Overlay
          {...props}
          content={<CaptionSample>李小龍 · مرحبا بالعالم</CaptionSample>}>
          <PhotoSample label="A dusk sky, purple to orange" />
        </Overlay>
      ),
    },
    {
      id: 'long-action',
      label: 'Long action label',
      render: props => (
        <Overlay
          {...props}
          content={
            <ActionSample label="Open the full-size photo with its location and camera details" />
          }>
          <PhotoSample label="A dusk sky, purple to orange" />
        </Overlay>
      ),
    },
    {
      id: 'no-media',
      label: 'No media underneath',
      render: props => (
        <Overlay {...props} content={<ActionSample label="Quick view" />} />
      ),
    },
    {
      id: 'empty-content',
      label: 'Empty content',
      render: props => (
        <Overlay {...props} content={null}>
          <PhotoSample label="A dusk sky, purple to orange" />
        </Overlay>
      ),
    },
    {
      id: 'light-scrim-caption',
      label: 'Light scrim, caption at the top',
      example: 'caption-strip',
      props: {scrim: 'light', position: 'top'},
    },
    {
      id: 'hover-no-scrim-open',
      label: 'Revealed, no scrim',
      example: 'reveal-on-hover',
      props: {scrim: 'none', isOpen: true},
    },
    {id: 'action-start', label: 'Action at the start', props: {align: 'start'}},
  ],
});
