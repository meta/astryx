// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {StyleSheet, View} from 'react-native';
import {defineExamples} from '../examples/defineExamples';
import {Grid} from '../Grid/Grid';
import {Button} from '../Button/Button';
import {
  SAMPLE_DUSK,
  SAMPLE_FOREST,
  SAMPLE_SKY,
} from '../Lightbox/internal/sampleMedia';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {PlaceholderArt} from '../internal/placeholderArt/PlaceholderArt';
import {Image, type ImageProps} from './Image';
import type {ImageLoadInfo} from './Image.contract';
import {prefetchImages} from './imageCache';

// Examples render offline: an empty source shows the fallback; a remote source shows the placeholder, then the fallback
// when the address cannot be reached (as offline) or the picture once it loads.
// The no-ratio story: without `ratio` the frame fills its parent, so the parent gives it a size.
const styles = StyleSheet.create({sized: {width: 160, height: 100}});

/** A four-frame looping GIF (24 × 24, generated for these examples), so the animated example plays offline. */
const SAMPLE_ANIMATED =
  'data:image/gif;base64,R0lGODdhGAAYAMQAAAAAAB8kMyImNCcxSyY0PUJAN2RGN5FcOkZipD1mXqdnO1V6zlZ70NV9Pth/PlmA2ZWCQZmFQu2JP/KMQFadg7ugRlihhc+wSGK3lGa/mejES/LMTf///wAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQFHgAdACwAAAAAGAAYAAAFcGAgjqNgKI4kOYohkDBpNFNt140Rk8Jx/7bDa+cDGg87g3E50fFoTGBjKFJGjU6R4mpUkBxcoIMkCf8kZPMNPQKra+PR9j3xjqzvbEAANU9heGF6I0VcSDs9hlRJfT85OzEmKCosLpCXmJmam5ydlyEAIfkEBR4AHQAsBAAAABQAFAAABWhgJ4pBaZ5jSp5sqXZnAV2adkEFOpZCtP3AX0TgWgkqweSmQgzASj5lMsIqSKU5E+SqhJwu3OTlpAkHNWQzEG0Cqzdj7XvjNVnfWVM0THXxkFxMRU89V0ODTyUyNDY4OiktLS87kYgdIQAh+QQFHgAdACwGAAIAEAAQAAAFTmAndkFpluN4rqZaCgmFYVQitGRAWFnvWwTUi+crWm6mRHGZSZwozCLlhIn6MFRrD2uCaqdJbfMkIDKPQp35FwyITDAZzYbLsU6p9z0VAgAh+QQFHgAdACwIAAQADAAMAAAFMWDXBWRJiqOppsGAMAwyqMPy3M8ylwiOIyaG78YIDh9F3hFYqvl0tFdsF2CpTqIrNgQAOw==';

/** Prefetch, then show: each picture's caption is the cache that answered it. */
function PrefetchExample(props: Partial<ImageProps>): React.JSX.Element {
  const [shown, setShown] = React.useState(false);
  const [sources, setSources] = React.useState<
    Readonly<Record<string, string>>
  >({});
  const pictures = [SAMPLE_SKY, SAMPLE_FOREST];
  return (
    <VStack gap={2}>
      <Button
        label={shown ? 'Shown' : 'Prefetch, then show'}
        isDisabled={shown}
        onPress={() => {
          void prefetchImages(pictures).then(() => setShown(true));
        }}
      />
      {shown ? (
        <Grid columns={2} gap={2} align="start">
          {pictures.map((src, index) => (
            <VStack key={src} gap={1}>
              <Image
                src={src}
                alt={index === 0 ? 'Sky' : 'Forest'}
                {...props}
                ratio={16 / 9}
                radius="inner"
                onLoad={(info: ImageLoadInfo) =>
                  setSources(previous => ({...previous, [src]: info.cacheType}))
                }
              />
              <Text type="supporting" color="secondary">
                {sources[src] ?? ' '}
              </Text>
            </VStack>
          ))}
        </Grid>
      ) : null}
    </VStack>
  );
}

export const examples = defineExamples<ImageProps>({
  name: 'Image',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Core and lab have no general image component; the contract is this library’s own (names follow core Thumbnail and AspectRatio), not a core contract.',
    },
    {
      kind: 'missing',
      text: 'No progressive loading, `srcSet` or density selection.',
    },
    {
      kind: 'missing',
      text: 'The loading placeholder is a static skeleton fill (no pulse); a blurhash or thumbhash placeholder needs the platform’s image view (elsewhere the skeleton).',
    },
    {
      kind: 'platform',
      text: 'fit="fill" stretches the picture; AspectRatio’s `center` is `none` here (CSS object-fit).',
    },
    {
      kind: 'missing',
      text: 'Where React Native’s Image draws instead of the platform’s image view (the web, a namespaced runtime), `position` is not applied, `scale-down` fits like `contain`, and nothing is cached on disk beyond React Native’s own loader.',
    },
    {
      kind: 'platform',
      text: 'Android plays animated pictures from Android 9; earlier versions show the first frame.',
    },
    {
      kind: 'missing',
      text: 'Without `ratio` the frame fills its parent, which must give it a size; the picture’s own aspect ratio is not read.',
    },
    {kind: 'missing', text: 'A source that fails is not retried.'},
  ],
  platforms: ['ios', 'android'],
  grid: ['fit', 'radius'],
  examples: [
    {
      id: 'default',
      title: 'Image with seeded art as its fallback',
      description: 'No source yet: the fallback fills the 4:5 frame.',
      props: {
        src: '',
        alt: 'Harbour at dusk',
        ratio: 4 / 5,
        radius: 'container',
      },
      source:
        '<Image\n  src=""\n  alt="Harbour at dusk"\n  ratio={4 / 5}\n  radius="container"\n  fallback={<PlaceholderArt seed="harbour" />}\n/>',
      render: props => (
        <Grid columns={2}>
          <Image
            src=""
            alt="Harbour at dusk"
            {...props}
            fallback={
              props.fallback === undefined ? (
                <PlaceholderArt seed="harbour" />
              ) : (
                props.fallback
              )
            }
          />
        </Grid>
      ),
    },
    {
      id: 'ratios',
      title: 'Aspect ratios',
      props: {src: '', alt: ''},
      source:
        '<Grid columns={3} gap={2}>\n  <Image src="" alt="" ratio={1} fallback={<PlaceholderArt seed="a" />} />\n  <Image src="" alt="" ratio={4 / 5} … />\n  <Image src="" alt="" ratio={16 / 9} … />\n</Grid>',
      render: props => (
        <Grid columns={3} gap={2} align="start">
          {[1, 4 / 5, 16 / 9].map((ratio, index) => (
            <Image
              key={ratio}
              src=""
              alt=""
              {...props}
              ratio={ratio}
              radius="inner"
              fallback={<PlaceholderArt seed={`ratio-${index}`} />}
            />
          ))}
        </Grid>
      ),
    },
    {
      id: 'remote',
      title: 'Remote source: placeholder, then picture or fallback',
      description: 'The skeleton while loading; offline, the default fallback.',
      props: {
        src: 'https://example.com/photos/harbour.jpg',
        alt: 'Harbour at dusk',
        ratio: 16 / 9,
        radius: 'element',
      },
      render: props => (
        <Image
          src="https://example.com/photos/harbour.jpg"
          alt="Harbour at dusk"
          {...props}
        />
      ),
    },
    {
      id: 'fit',
      title: 'Fit: cover, contain, fill, none, scale-down',
      props: {alt: 'Harbour at dusk'},
      render: props => (
        <Grid columns={3} gap={2} align="start">
          {(['cover', 'contain', 'fill', 'none', 'scale-down'] as const).map(
            fit => (
              <VStack key={fit} gap={1}>
                <Image
                  src={SAMPLE_DUSK}
                  alt="Harbour at dusk"
                  {...props}
                  ratio={1}
                  radius="inner"
                  fit={fit}
                />
                <Text type="supporting" color="secondary">
                  {fit}
                </Text>
              </VStack>
            ),
          )}
        </Grid>
      ),
    },
    {
      id: 'position',
      title: 'Position: where a cropped picture sits',
      props: {alt: 'Harbour at dusk'},
      render: props => (
        <Grid columns={3} gap={2} align="start">
          {(['left', 'center', 'right'] as const).map(position => (
            <VStack key={position} gap={1}>
              <Image
                src={SAMPLE_DUSK}
                alt="Harbour at dusk"
                {...props}
                ratio={1 / 2}
                radius="inner"
                position={position}
              />
              <Text type="supporting" color="secondary">
                {position}
              </Text>
            </VStack>
          ))}
        </Grid>
      ),
    },
    {
      id: 'hash-placeholder',
      title: 'Placeholder from a hash',
      description:
        'A blurhash or thumbhash shows at once; the picture fades in over it.',
      props: {alt: 'Harbour at dusk'},
      render: props => (
        <Grid columns={2} gap={2} align="start">
          {[
            {blurhash: 'LEHV6nWB2yk8pyo0adR*.7kCMdnj'},
            {thumbhash: '1QcSHQRnh493V4dIh4eXh1h4kJUI'},
          ].map((placeholder, index) => (
            <Image
              key={index}
              src={SAMPLE_DUSK}
              alt="Harbour at dusk"
              {...props}
              ratio={4 / 3}
              radius="element"
              placeholder={placeholder}
              transition={1500}
              cachePolicy="none"
            />
          ))}
        </Grid>
      ),
    },
    {
      id: 'prefetch',
      title: 'Prefetch',
      props: {alt: ''},
      render: ({src: _src, alt: _alt, ...props}) => (
        <PrefetchExample {...props} />
      ),
    },
    {
      id: 'animated',
      title: 'Animated picture',
      props: {
        src: SAMPLE_ANIMATED,
        alt: 'A dot that grows and changes colour',
        ratio: 1,
        radius: 'element',
      },
      render: props => (
        <Grid columns={2} gap={2} align="start">
          <Image
            src={SAMPLE_ANIMATED}
            alt="A dot that grows and changes colour"
            {...props}
          />
          <Image
            src={SAMPLE_ANIMATED}
            alt="The same dot, paused"
            {...props}
            autoplay={false}
          />
        </Grid>
      ),
    },
  ],
  stories: [
    {
      id: 'default-fallback',
      label: 'Default fallback',
      props: {fallback: null},
    },
    {id: 'square', label: 'Square', props: {ratio: 1, radius: 'element'}},
    {id: 'circle', label: 'Circle', props: {ratio: 1, radius: 'full'}},
    {id: 'decorative', label: 'Decorative', props: {alt: ''}},
    {
      id: 'remote-contain',
      label: 'Remote, contain',
      example: 'remote',
      props: {fit: 'contain'},
    },
    {
      id: 'remote-fill',
      label: 'Remote, fill',
      example: 'remote',
      props: {fit: 'fill'},
    },
    {
      id: 'remote-custom-placeholder',
      label: 'Remote, custom placeholder',
      example: 'remote',
      props: {placeholder: <PlaceholderArt seed="loading" />},
    },
    {id: 'loaded', label: 'Loaded picture', props: {src: SAMPLE_DUSK}},
    {
      id: 'remote-blurhash',
      label: 'Remote, blurhash placeholder',
      example: 'remote',
      props: {placeholder: {blurhash: 'LGF5]+Yk^6#M@-5c,1J5@[or[Q6.'}},
    },
    {
      id: 'remote-thumbhash',
      label: 'Remote, thumbhash placeholder',
      example: 'remote',
      props: {placeholder: {thumbhash: '3OcRJYB4d3h/iIeHeEh3eIhw+j3A'}},
    },
    {
      id: 'no-fade',
      label: 'No cross-fade',
      props: {src: SAMPLE_DUSK, transition: 0},
    },
    {
      id: 'low-priority',
      label: 'Low priority, memory only',
      props: {src: SAMPLE_DUSK, priority: 'low', cachePolicy: 'memory'},
    },
    {
      id: 'position-xy',
      label: 'Position as fractions',
      props: {src: SAMPLE_DUSK, ratio: 1 / 2, position: {x: 0.2, y: 0.5}},
    },
    {
      id: 'unreachable',
      label: 'Unreachable address, fallback',
      props: {
        src: 'https://photos.example.invalid/harbour.jpg',
        fallback: undefined,
      },
    },
    {
      id: 'very-tall',
      label: 'Very tall (1:4)',
      props: {src: SAMPLE_DUSK, ratio: 1 / 4},
    },
    {
      id: 'very-wide',
      label: 'Very wide (4:1)',
      props: {src: SAMPLE_DUSK, ratio: 4},
    },
    {
      id: 'pill',
      label: 'Full radius on a wide frame',
      props: {src: SAMPLE_DUSK, ratio: 3, radius: 'full'},
    },
    {
      id: 'no-radius',
      label: 'No radius',
      props: {src: SAMPLE_DUSK, radius: 'none'},
    },
    {
      id: 'long-alt',
      label: 'Long alt text',
      props: {
        alt: 'The harbour at dusk from the old lighthouse, with fishing boats moored along the stone pier and the town lights coming on',
      },
    },
    {
      id: 'non-latin-alt',
      label: 'Non-Latin alt text',
      props: {alt: 'الميناء عند الغسق'},
    },
    {
      id: 'text-fallback',
      label: 'Text as the fallback',
      props: {
        fallback: (
          <Text type="supporting" color="secondary">
            No photo yet
          </Text>
        ),
      },
    },
    {
      id: 'no-ratio',
      label: 'No ratio, fills a sized parent',
      props: {src: SAMPLE_DUSK},
      render: ({ratio: _ratio, ...props}) => (
        <View style={styles.sized}>
          <Image src="" alt="Harbour at dusk" {...props} />
        </View>
      ),
    },
    {
      id: 'many',
      label: 'Twenty-four thumbnails',
      render: props => (
        <Grid columns={4} gap={1}>
          {Array.from({length: 24}, (_, index) => (
            <Image
              key={index}
              src=""
              alt={`Photo ${index + 1}`}
              {...props}
              ratio={1}
              radius="inner"
              fallback={<PlaceholderArt seed={`photo-${index}`} />}
            />
          ))}
        </Grid>
      ),
    },
  ],
});
