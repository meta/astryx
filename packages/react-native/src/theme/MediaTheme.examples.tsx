// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {MediaSample, MediaSurface} from './internal/MediaSample';
import {MediaTheme, resolveMediaSide, type MediaThemeProps} from './MediaTheme';
import {MEDIA_THEME_CONTRACT} from './MediaTheme.contract';

// demoDefaults: `mode: 'auto'` is seeded; its children tree (Section/VStack/Text/Button) ships in later
// batches, so the preview is the library's internal sample on a surface painted by the ambient theme.
const SEEDED = seed<MediaThemeProps>('MediaTheme', {
  ...MEDIA_THEME_CONTRACT,
  core: {
    mode: MEDIA_THEME_CONTRACT.core.mode,
    fallback: MEDIA_THEME_CONTRACT.core.fallback,
  },
});

function render(props: Partial<MediaThemeProps>) {
  const mode = props.mode ?? 'auto';
  const side = resolveMediaSide(mode, props.fallback) ?? 'light';
  return (
    <MediaSurface side={side}>
      <MediaTheme {...props} mode={mode}>
        <MediaSample
          title="Media overlay"
          body="Text and actions adapt to the media surface."
          action="Watch now"
        />
      </MediaTheme>
    </MediaSurface>
  );
}

/** A story's render: the file's preview with its own words. */
function sample(title: string, body: string, action: string) {
  return (props: Partial<MediaThemeProps>) => {
    const mode = props.mode ?? 'auto';
    const side = resolveMediaSide(mode, props.fallback) ?? 'light';
    return (
      <MediaSurface side={side}>
        <MediaTheme {...props} mode={mode}>
          <MediaSample title={title} body={body} action={action} />
        </MediaTheme>
      </MediaSurface>
    );
  };
}

export const examples = defineExamples<MediaThemeProps>({
  name: 'MediaTheme',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: "mode 'auto' cannot measure the painted surface in React Native and always uses fallback",
    },
    {
      kind: 'missing',
      text: "A theme's onDark/onLight component overrides are not applied; only its on-media token overrides are",
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Auto (uses fallback)',
      description:
        "React Native exposes no painted colour to measure, so 'auto' takes the fallback side.",
      props: {...SEEDED},
      source: [
        '// MediaSample is the doc site’s content (words and a chip that read the media tokens), not a library component.',
        '// MediaSurface is the doc site’s stand-in for the media a MediaTheme sits on, not a library component.',
        '<MediaSurface',
        '  side="dark"',
        '>',
        '  <MediaTheme mode="auto">',
        '    <MediaSample',
        '      title="Media overlay"',
        '      body="Text and actions adapt to the media surface."',
        '      action="Watch now"',
        '    />',
        '  </MediaTheme>',
        '</MediaSurface>',
      ].join('\n'),
      render,
    },
    {
      id: 'dark-surface',
      title: 'Content on a dark surface',
      props: {mode: 'dark'},
      source: [
        '// MediaSample is the doc site’s content (words and a chip that read the media tokens), not a library component.',
        '// MediaSurface is the doc site’s stand-in for the media a MediaTheme sits on, not a library component.',
        '<MediaSurface',
        '  side="dark"',
        '>',
        '  <MediaTheme mode="dark">',
        '    <MediaSample',
        '      title="Media overlay"',
        '      body="Text and actions adapt to the media surface."',
        '      action="Watch now"',
        '    />',
        '  </MediaTheme>',
        '</MediaSurface>',
      ].join('\n'),
      render,
    },
    {
      id: 'light-surface',
      title: 'Content on a light surface',
      props: {mode: 'light'},
      source: [
        '// MediaSample is the doc site’s content (words and a chip that read the media tokens), not a library component.',
        '// MediaSurface is the doc site’s stand-in for the media a MediaTheme sits on, not a library component.',
        '<MediaSurface',
        '  side="light"',
        '>',
        '  <MediaTheme mode="light">',
        '    <MediaSample',
        '      title="Media overlay"',
        '      body="Text and actions adapt to the media surface."',
        '      action="Watch now"',
        '    />',
        '  </MediaTheme>',
        '</MediaSurface>',
      ].join('\n'),
      render,
    },
  ],
  stories: [
    {
      id: 'auto-light-fallback',
      label: 'Auto, light fallback',
      props: {mode: 'auto', fallback: 'light'},
    },
    {id: 'off', label: 'Off', props: {mode: 'off'}},
    {
      id: 'auto-dark-fallback',
      label: 'Auto, dark fallback',
      props: {mode: 'auto', fallback: 'dark'},
    },
    {
      id: 'off-on-dark',
      label: 'Off over a dark surface',
      render: props => (
        <MediaSurface side="dark">
          <MediaTheme {...props} mode="off">
            <MediaSample
              title="Media overlay"
              body="Text and actions adapt to the media surface."
              action="Watch now"
            />
          </MediaTheme>
        </MediaSurface>
      ),
    },
    {
      id: 'nested',
      label: 'Light inside dark',
      render: props => (
        <MediaSurface side="dark">
          <MediaTheme {...props} mode="dark">
            <MediaSample
              title="Now playing"
              body="Episode 4 of 12"
              action="Pause"
            />
            <MediaSurface side="light">
              <MediaTheme mode="light">
                <MediaSample
                  title="Up next"
                  body="Episode 5 of 12"
                  action="Play"
                />
              </MediaTheme>
            </MediaSurface>
          </MediaTheme>
        </MediaSurface>
      ),
    },
    {
      id: 'long-text-dark',
      label: 'Long text, dark',
      props: {mode: 'dark'},
      render: sample(
        'The night sky over the Atacama desert, filmed over six months',
        'A time-lapse of the Milky Way rising over the observatories, with commentary from the astronomers who work there every night of the year.',
        'Watch the full documentary',
      ),
    },
    {
      id: 'long-text-light',
      label: 'Long text, light',
      props: {mode: 'light'},
      render: sample(
        'The night sky over the Atacama desert, filmed over six months',
        'A time-lapse of the Milky Way rising over the observatories, with commentary from the astronomers who work there every night of the year.',
        'Watch the full documentary',
      ),
    },
    {
      id: 'long-word',
      label: 'Long unbroken word',
      props: {mode: 'dark'},
      render: sample(
        'https://video.example.com/watch/atacama-night-sky',
        'Shared link',
        'Open',
      ),
    },
    {
      id: 'chinese',
      label: 'Chinese',
      props: {mode: 'dark'},
      render: sample('媒体叠加层', '文字和操作会适应媒体表面。', '立即观看'),
    },
    {
      id: 'arabic',
      label: 'Arabic',
      props: {mode: 'dark'},
      render: sample(
        'مرحبا بالعالم',
        'يتكيف النص والإجراءات مع سطح الوسائط.',
        'شاهد الآن',
      ),
    },
  ],
});
