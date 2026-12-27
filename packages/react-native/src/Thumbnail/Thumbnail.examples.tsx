// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {
  SAMPLE_DUSK,
  SAMPLE_FOREST,
  SAMPLE_SKY,
} from '../Lightbox/internal/sampleMedia';
import {Thumbnail, type ThumbnailProps} from './Thumbnail';
import {THUMBNAIL_CONTRACT} from './Thumbnail.contract';

/** The library's bundled offline sample gradients (64 × 36 PNG data URIs), so every preview renders with no network. */
const SKY = {src: SAMPLE_SKY, alt: 'Sample image: a blue gradient'};
const DUSK = {
  src: SAMPLE_DUSK,
  alt: 'Sample image: a purple to orange gradient',
};
const FOREST = {src: SAMPLE_FOREST, alt: 'Sample image: a green gradient'};

export const examples = defineExamples<ThumbnailProps>({
  name: 'Thumbnail',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  grid: ['showRemoveOn'],
  examples: [
    {
      id: 'default',
      title: 'Thumbnail',
      description:
        'The image is a small sample gradient bundled with the library (no network), cropped to the square.',
      props: {
        ...seed<ThumbnailProps>('Thumbnail', THUMBNAIL_CONTRACT),
        label: 'sky.png',
        ...SKY,
      },
      source: [
        '<Thumbnail',
        '  label="sky.png"',
        '  src={SAMPLE_SKY}',
        '  alt="Sample image: a blue gradient"',
        '/>',
      ].join('\n'),
      render: props => <Thumbnail {...props} />,
    },
    {
      id: 'upload-states',
      title: 'Upload states',
      description:
        'No source, uploading with no preview, uploading over a preview, done.',
      props: {},
      source: [
        '<HStack',
        '  gap={3}',
        '  wrap="wrap"',
        '>',
        '  <VStack gap={1} hAlign="center">',
        '    <Thumbnail label="untitled.png" />',
        '    <Text type="supporting" color="secondary">Empty</Text>',
        '  </VStack>',
        '  <VStack gap={1} hAlign="center">',
        '    <Thumbnail label="uploading.png" isLoading />',
        '    <Text type="supporting" color="secondary">',
        '      Uploading',
        '    </Text>',
        '  </VStack>',
        '  <VStack gap={1} hAlign="center">',
        '    <Thumbnail',
        '      label="dusk.png"',
        '      src={SAMPLE_DUSK}',
        '      alt="Sample image: a purple to orange gradient"',
        '      isLoading',
        '    />',
        '    <Text type="supporting" color="secondary">Preview</Text>',
        '  </VStack>',
        '  <VStack gap={1} hAlign="center">',
        '    <Thumbnail',
        '      label="dusk.png"',
        '      src={SAMPLE_DUSK}',
        '      alt="Sample image: a purple to orange gradient"',
        '    />',
        '    <Text type="supporting" color="secondary">Done</Text>',
        '  </VStack>',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={3} wrap="wrap">
          <VStack gap={1} hAlign="center">
            <Thumbnail {...props} label="untitled.png" />
            <Text type="supporting" color="secondary">
              Empty
            </Text>
          </VStack>
          <VStack gap={1} hAlign="center">
            <Thumbnail {...props} label="uploading.png" isLoading />
            <Text type="supporting" color="secondary">
              Uploading
            </Text>
          </VStack>
          <VStack gap={1} hAlign="center">
            <Thumbnail {...props} label="dusk.png" {...DUSK} isLoading />
            <Text type="supporting" color="secondary">
              Preview
            </Text>
          </VStack>
          <VStack gap={1} hAlign="center">
            <Thumbnail {...props} label="dusk.png" {...DUSK} />
            <Text type="supporting" color="secondary">
              Done
            </Text>
          </VStack>
        </HStack>
      ),
    },
    {
      id: 'composer-row',
      title: 'Attachments in a composer',
      description:
        'Each opens on press and has its own remove button; long-press shows the file name.',
      props: {},
      source: [
        '<HStack',
        '  gap={2}',
        '>',
        '  <Thumbnail',
        '    label="sky.png"',
        '    src={SAMPLE_SKY}',
        '    alt="Sample image: a blue gradient"',
        '    onClick={() => …}',
        '    onRemove={() => …}',
        '  />',
        '  <Thumbnail',
        '    label="dusk.png"',
        '    src={SAMPLE_DUSK}',
        '    alt="Sample image: a purple to orange gradient"',
        '    onClick={() => …}',
        '    onRemove={() => …}',
        '  />',
        '  <Thumbnail',
        '    label="forest.png"',
        '    src={SAMPLE_FOREST}',
        '    alt="Sample image: a green gradient"',
        '    onClick={() => …}',
        '    onRemove={() => …}',
        '  />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={2}>
          {[
            {file: 'sky.png', ...SKY},
            {file: 'dusk.png', ...DUSK},
            {file: 'forest.png', ...FOREST},
          ].map(({file, ...image}) => (
            <Thumbnail
              key={file}
              {...props}
              label={file}
              {...image}
              onClick={() => undefined}
              onRemove={() => undefined}
            />
          ))}
        </HStack>
      ),
    },
    {
      id: 'files',
      title: 'Files without a preview',
      description: 'With no image, fileName draws its file-type art.',
      props: {},
      source: [
        '<HStack',
        '  gap={2}',
        '>',
        '  <Thumbnail label="brief.pdf" fileName="brief.pdf" onRemove={() => …} />',
        '  <Thumbnail label="budget.csv" fileName="budget.csv" onRemove={() => …} />',
        '  <Thumbnail label="interview.m4a" fileName="interview.m4a" onRemove={() => …} />',
        '</HStack>',
      ].join('\n'),
      render: props => (
        <HStack gap={2}>
          {['brief.pdf', 'budget.csv', 'interview.m4a'].map(file => (
            <Thumbnail
              key={file}
              {...props}
              label={file}
              fileName={file}
              onRemove={() => undefined}
            />
          ))}
        </HStack>
      ),
    },
  ],
  stories: [
    {id: 'loading', label: 'Loading', props: {isLoading: true}},
    {id: 'removable', label: 'Removable', props: {onRemove: () => undefined}},
    {
      id: 'disabled',
      label: 'Disabled',
      props: {
        isDisabled: true,
        onRemove: () => undefined,
        onClick: () => undefined,
      },
    },
    {
      id: 'remove-always',
      label: 'Remove button always shown',
      props: {showRemoveOn: 'always', onRemove: () => undefined},
    },
    {
      id: 'pressable',
      label: 'Opens on press',
      props: {onClick: () => undefined},
    },
    {
      id: 'loading-removable',
      label: 'Loading and removable',
      props: {isLoading: true, onRemove: () => undefined},
    },
    {
      id: 'loading-disabled',
      label: 'Loading and disabled',
      props: {isLoading: true, isDisabled: true},
    },
    {
      id: 'long-label',
      label: 'Long file name',
      props: {
        label:
          'quarterly-planning-offsite-whiteboard-photo-from-the-second-afternoon-session.png',
        onRemove: () => undefined,
      },
    },
    {
      id: 'chinese-label',
      label: 'Chinese file name',
      props: {label: '李小龍的照片.png'},
    },
    {
      id: 'broken-image',
      label: 'Image that fails to load',
      props: {
        src: 'https://thumbnail.example.invalid/photo.png',
        label: 'photo.png',
      },
    },
    {
      id: 'no-image',
      label: 'No image or file name',
      render: ({src: _src, alt: _alt, ...props}) => <Thumbnail {...props} />,
    },
    {
      id: 'file-names',
      label: 'Unusual file names',
      example: 'files',
      render: props => (
        <HStack gap={2} wrap="wrap">
          {[
            'README',
            'archive.xyz',
            'تقرير-الربع-الثالث.pdf',
            '报告.docx',
            'a-very-long-file-name-without-any-spaces-for-the-export.csv',
            '.env',
          ].map(file => (
            <Thumbnail
              key={file}
              {...props}
              label={file}
              fileName={file}
              onRemove={() => undefined}
            />
          ))}
        </HStack>
      ),
    },
    {
      id: 'file-states',
      label: 'File art loading, disabled and removable',
      example: 'files',
      render: props => (
        <HStack gap={2} wrap="wrap">
          <Thumbnail
            {...props}
            label="brief.pdf"
            fileName="brief.pdf"
            isLoading
          />
          <Thumbnail
            {...props}
            label="budget.csv"
            fileName="budget.csv"
            isDisabled
            onRemove={() => undefined}
          />
          <Thumbnail
            {...props}
            label="interview.m4a"
            fileName="interview.m4a"
            showRemoveOn="always"
            onRemove={() => undefined}
          />
        </HStack>
      ),
    },
    {
      id: 'twenty-four',
      label: 'Twenty-four attachments',
      example: 'composer-row',
      render: props => (
        <HStack gap={2} wrap="wrap">
          {Array.from({length: 24}, (_, index) => {
            const image = [SKY, DUSK, FOREST][index % 3]!;
            return (
              <Thumbnail
                key={index}
                {...props}
                label={`photo-${index + 1}.png`}
                {...image}
                onClick={() => undefined}
                onRemove={() => undefined}
              />
            );
          })}
        </HStack>
      ),
    },
  ],
});
