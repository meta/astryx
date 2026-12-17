// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import type {ExampleState} from '../examples/types';
import type {LightboxMedia} from './Lightbox.contract';
import {Lightbox, type LightboxProps} from './Lightbox';
import {LIGHTBOX_CONTRACT} from './Lightbox.contract';
import {useLightboxStyles} from './Lightbox.styles';
import {SAMPLE_DUSK, SAMPLE_FOREST, SAMPLE_SKY} from './internal/sampleMedia';

// The manifest's demoDefaults name a web asset path (`/template-assets/…`) as one media object; examples must render
// offline, so they use embedded sample images, and `media` is the array the RN contract takes. The seed keeps the rest
// (isOpen: false); the trigger opens it.
const SEEDABLE = {
  ...LIGHTBOX_CONTRACT,
  core: Object.fromEntries(
    Object.entries(LIGHTBOX_CONTRACT.core).filter(([prop]) => prop !== 'media'),
  ),
};
const ONE: readonly LightboxMedia[] = [
  {
    src: SAMPLE_SKY,
    alt: 'Sample image: a blue gradient',
    caption: 'A single image with a caption.',
  },
];
const GALLERY: readonly LightboxMedia[] = [
  {src: SAMPLE_SKY, alt: 'Sample image: a blue gradient', caption: 'Sky'},
  {
    src: SAMPLE_DUSK,
    alt: 'Sample image: a purple to orange gradient',
    caption: 'Dusk',
  },
  {
    src: SAMPLE_FOREST,
    alt: 'Sample image: a green gradient',
    caption: 'Forest',
  },
];
const WITH_VIDEO: readonly LightboxMedia[] = [
  GALLERY[0] as LightboxMedia,
  {
    src: 'sample-video',
    alt: 'Sample video: a product walkthrough',
    type: 'video',
  },
];

const SAMPLES = [SAMPLE_SKY, SAMPLE_DUSK, SAMPLE_FOREST] as const;
const MANY: readonly LightboxMedia[] = Array.from({length: 24}, (_, index) => ({
  src: SAMPLES[index % 3] ?? SAMPLE_SKY,
  alt: `Sample image ${index + 1} of 24`,
  caption: `Photo ${index + 1}`,
}));
const LONG_CAPTION =
  'The harbour at dusk from the old lighthouse, with fishing boats moored along the stone pier and the first lights of the town coming on across the water.';

function Column({children}: {children: React.ReactNode}): React.JSX.Element {
  const styles = useLightboxStyles();
  return <View style={styles.sample.column}>{children}</View>;
}

function viewer(trigger: string, media: readonly LightboxMedia[]) {
  return (
    props: Partial<LightboxProps>,
    state: ExampleState<LightboxProps>,
  ) => {
    const [isOpen, setOpen] = state.useValue('isOpen', false);
    return (
      <Column>
        <Button
          label={trigger}
          variant="secondary"
          onClick={() => setOpen(true)}
        />
        <Lightbox
          {...props}
          media={props.media ?? media}
          isOpen={isOpen ?? false}
          onOpenChange={setOpen}
        />
      </Column>
    );
  };
}

export const examples = defineExamples<LightboxProps>({
  name: 'Lightbox',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Video items are not played: React Native ships no video view, so a video shows a play mark and its alt text in a frame and hasAutoPlay has nothing to start.',
    },
    {
      kind: 'missing',
      text: 'The backdrop is opaque black: core blurs the page under a translucent overlay, which React Native cannot draw.',
    },
    {
      kind: 'missing',
      text: 'On iOS in light mode the status bar keeps its dark content over the black backdrop (React Native’s Modal does not take a status-bar style), so the time and battery are hard to read while the viewer is open.',
    },
    {
      kind: 'missing',
      text: 'hasZoom differs by platform. iOS: ScrollView pinch zoom, with no double-tap zoom. Android: the native zoom pager from the native controls, which every app links with the platform (pinch, double tap, pan while zoomed, swipe between items); without the native platform (Jest, the web) Android does not zoom.',
    },
    {
      kind: 'missing',
      text: 'media takes an array only: core also takes a single object, which the generated contract cannot express (typeOverrides).',
    },
    {
      kind: 'missing',
      text: 'iOS has no swipe between gallery items (Android swipes with hasZoom); Previous and Next are the navigation on both.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Single image',
      props: {...seed<LightboxProps>('Lightbox', SEEDABLE)},
      source: [
        '<>',
        '  <Button',
        '    label="View image"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <Lightbox',
        '    isOpen={false}',
        '    media={[',
        '      {',
        '        src: SAMPLE_SKY,',
        '        alt: "Sample image: a blue gradient",',
        '        caption: "A single image with a caption.",',
        '      },',
        '    ]}',
        '    onOpenChange={setIsOpen}',
        '  />',
        '</>',
      ].join('\n'),
      render: viewer('View image', ONE),
    },
    {
      id: 'gallery',
      title: 'Gallery with Previous and Next',
      props: {},
      source: [
        '<>',
        '  <Button',
        '    label="View gallery"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <Lightbox',
        '    media={[',
        '      {',
        '        src: SAMPLE_SKY,',
        '        alt: "Sample image: a blue gradient",',
        '        caption: "Sky",',
        '      },',
        '      {',
        '        src: SAMPLE_DUSK,',
        '        alt: "Sample image: a purple to orange gradient",',
        '        caption: "Dusk",',
        '      },',
        '      {',
        '        src: SAMPLE_FOREST,',
        '        alt: "Sample image: a green gradient",',
        '        caption: "Forest",',
        '      },',
        '    ]}',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  />',
        '</>',
      ].join('\n'),
      render: viewer('View gallery', GALLERY),
    },
    {
      id: 'zoom',
      title: 'Zoomable image',
      description:
        'hasZoom: pinch to zoom up to 3×; on Android also double-tap to zoom.',
      props: {hasZoom: true},
      source: [
        '<>',
        '  <Button',
        '    label="View and zoom"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <Lightbox',
        '    hasZoom',
        '    media={[',
        '      {',
        '        src: SAMPLE_SKY,',
        '        alt: "Sample image: a blue gradient",',
        '        caption: "A single image with a caption.",',
        '      },',
        '    ]}',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  />',
        '</>',
      ].join('\n'),
      render: viewer('View and zoom', ONE),
    },
    {
      id: 'zoomable-gallery',
      title: 'Zoomable gallery',
      description:
        'hasZoom on a gallery: on Android, swipe between items at 1× and pan past a zoomed edge to turn the page.',
      props: {hasZoom: true},
      source: [
        '<>',
        '  <Button',
        '    label="View and zoom gallery"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <Lightbox',
        '    hasZoom',
        '    media={[',
        '      {src: SAMPLE_SKY, alt: "Sample image: a blue gradient", caption: "Sky"},',
        '      {src: SAMPLE_DUSK, alt: "Sample image: a purple to orange gradient", caption: "Dusk"},',
        '      {src: SAMPLE_FOREST, alt: "Sample image: a green gradient", caption: "Forest"},',
        '    ]}',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  />',
        '</>',
      ].join('\n'),
      render: viewer('View and zoom gallery', GALLERY),
    },
    {
      id: 'video',
      title: 'Gallery with a video item',
      props: {hasAutoPlay: true},
      source: [
        '<>',
        '  <Button',
        '    label="View media"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <Lightbox',
        '    hasAutoPlay',
        '    media={[',
        '      {',
        '        src: SAMPLE_SKY,',
        '        alt: "Sample image: a blue gradient",',
        '        caption: "Sky",',
        '      },',
        '      {',
        '        src: "sample-video",',
        '        alt: "Sample video: a product walkthrough",',
        '        type: "video",',
        '      },',
        '    ]}',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  />',
        '</>',
      ].join('\n'),
      render: viewer('View media', WITH_VIDEO),
    },
  ],
  stories: [
    {id: 'open', label: 'Open', props: {isOpen: true}},
    {
      id: 'gallery-open',
      label: 'Gallery, open',
      example: 'gallery',
      props: {isOpen: true},
    },
    {
      id: 'gallery-last-item',
      label: 'Gallery, open at the last item',
      example: 'gallery',
      props: {isOpen: true, defaultIndex: 2},
    },
    {
      id: 'zoom-open',
      label: 'Zoomable image, open',
      example: 'zoom',
      props: {isOpen: true},
    },
    {
      id: 'video-open',
      label: 'Video item, open',
      example: 'video',
      props: {isOpen: true, defaultIndex: 1},
    },
    {
      id: 'long-caption',
      label: 'Long caption, open',
      props: {
        isOpen: true,
        media: [
          {
            src: SAMPLE_DUSK,
            alt: 'Sample image: a purple to orange gradient',
            caption: LONG_CAPTION,
          },
        ],
      },
    },
    {
      id: 'unbroken-caption',
      label: 'One long unbroken caption, open',
      props: {
        isOpen: true,
        media: [
          {
            src: SAMPLE_SKY,
            alt: 'Sample image: a blue gradient',
            caption:
              'https://example.com/photos/2026/harbour/lighthouse-dusk-original-full-resolution.jpg',
          },
        ],
      },
    },
    {
      id: 'non-latin-caption',
      label: 'Non-Latin caption and alt, open',
      props: {
        isOpen: true,
        media: [
          {
            src: SAMPLE_FOREST,
            alt: 'صورة: غابة خضراء',
            caption: '森林 · غابة · Лес',
          },
        ],
      },
    },
    {
      id: 'no-caption',
      label: 'No caption, open',
      props: {
        isOpen: true,
        media: [{src: SAMPLE_SKY, alt: 'Sample image: a blue gradient'}],
      },
    },
    {
      id: 'empty-alt',
      label: 'Empty alt text, open',
      props: {
        isOpen: true,
        media: [{src: SAMPLE_SKY, alt: '', caption: 'Sky'}],
      },
    },
    {
      id: 'element-caption',
      label: 'Caption as an element, open',
      props: {
        isOpen: true,
        media: [
          {
            src: SAMPLE_DUSK,
            alt: 'Sample image: a purple to orange gradient',
            caption: <Button label="Download original" variant="secondary" />,
          },
        ],
      },
    },
    {id: 'no-media', label: 'No media, open', props: {isOpen: true, media: []}},
    {
      id: 'many-items',
      label: 'Twenty-four items, open in the middle',
      example: 'gallery',
      props: {isOpen: true, media: MANY, defaultIndex: 11},
    },
    {
      id: 'index-out-of-range',
      label: 'Start index past the end (clamped), open',
      example: 'gallery',
      props: {isOpen: true, defaultIndex: 99},
    },
    {
      id: 'controlled-index',
      label: 'Controlled index, open',
      example: 'gallery',
      props: {isOpen: true, index: 1},
    },
    {
      id: 'video-only',
      label: 'Video only, no autoplay, open',
      props: {
        isOpen: true,
        media: [
          {
            src: 'sample-video',
            alt: 'Sample video: a product walkthrough',
            type: 'video',
          },
        ],
      },
    },
    {
      id: 'zoom-gallery',
      label: 'Zoomable gallery, open',
      example: 'zoomable-gallery',
      props: {isOpen: true},
    },
  ],
});
