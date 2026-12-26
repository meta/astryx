// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {useState, type CSSProperties} from 'react';
import {
  IconNext,
  topoiconMonoSet,
  topoiconStandardSet,
  type IconNextProps,
  type TopoiconGlyph,
} from '@astryxdesign/lab';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Theme, defineTheme} from '@astryxdesign/core/theme';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {galleryGlyphs} from './topoiconGallery';
import {buildAnimations} from '../../../packages/lab/src/topoicon/motion/frameAnimations';
import {renderIcon} from '../../../packages/lab/src/topoicon/generate/renderer';

const meta: Meta<typeof IconNext> = {
  title: 'Lab/IconNext',
  component: IconNext,
  parameters: {layout: 'padded'},
};

export default meta;

type Story = StoryObj<typeof IconNext>;

const NAMES = Object.keys(galleryGlyphs);
const WEIGHTS = [300, 400, 500, 600, 700] as const;
const SHOWCASE = [
  'bell',
  'house',
  'search',
  'settings',
  'mail',
  'heart',
  'calendar',
  'camera',
  'lock',
  'message-circle',
];

const grid: CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(88px, 1fr))',
  gap: 12,
};
const cell: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 6,
  padding: 8,
};
const caption: CSSProperties = {
  fontSize: 11,
  opacity: 0.7,
  textAlign: 'center',
};

function glyph(name: string): TopoiconGlyph {
  const found = galleryGlyphs[name];
  if (found === undefined) {
    throw new Error(`no glyph named ${name}`);
  }
  return found;
}

/** Every glyph in the gallery model. Change the controls to restyle all of them at once. */
export const Gallery: Story = {
  args: {variant: 'outline', weight: 500, size: 'lg', pixelGrid: 0},
  argTypes: {
    variant: {
      control: 'inline-radio',
      options: ['outline', 'filled', 'duotone'],
    },
    weight: {control: 'inline-radio', options: WEIGHTS},
    size: {control: 'inline-radio', options: ['xsm', 'sm', 'md', 'lg']},
    pixelGrid: {control: 'inline-radio', options: [0, 8, 10, 12, 16, 24]},
  },
  render: args => (
    <div style={grid}>
      {NAMES.map(name => (
        <div key={name} style={cell}>
          <IconNext
            {...(args as Omit<IconNextProps, 'icon'>)}
            icon={glyph(name)}
          />
          <span style={caption}>{name}</span>
        </div>
      ))}
    </div>
  ),
};

/** The weight axis: 300 to 700 in the standard set, and any value in the mono set. */
export const WeightAxis: Story = {
  render: function WeightAxisStory() {
    const [mono, setMono] = useState(450);
    return (
      <VStack gap={6}>
        {WEIGHTS.map(weight => (
          <HStack key={weight} gap={4} vAlign="center">
            <span style={{width: 40, fontWeight: weight}}>{weight}</span>
            {SHOWCASE.map(name => (
              <IconNext
                key={name}
                icon={glyph(name)}
                weight={weight}
                size="lg"
              />
            ))}
            <span style={{fontWeight: weight}}>Notifications and settings</span>
          </HStack>
        ))}
        <VStack gap={2}>
          <Text type="label">Mono set, weight {mono}</Text>
          <input
            type="range"
            min={100}
            max={900}
            step={10}
            value={mono}
            aria-label="Mono weight"
            onChange={event => setMono(Number(event.target.value))}
          />
          <HStack gap={4}>
            {SHOWCASE.map(name => (
              <IconNext
                key={name}
                icon={glyph(name)}
                set={topoiconMonoSet}
                weight={mono}
                size="lg"
              />
            ))}
          </HStack>
        </VStack>
      </VStack>
    );
  },
};

/** Outline, filled and duotone at three weights. These models carry no weight limits for filled variants, so filled glyphs draw at their drawn weight. */
export const FillAxis: Story = {
  render: () => (
    <VStack gap={6}>
      {(['outline', 'filled', 'duotone'] as const).map(variant => (
        <VStack key={variant} gap={2}>
          <Text type="label">{variant}</Text>
          {[300, 500, 700].map(weight => (
            <HStack key={weight} gap={4}>
              {SHOWCASE.map(name => (
                <IconNext
                  key={name}
                  icon={glyph(name)}
                  variant={variant}
                  weight={weight}
                  size="lg"
                />
              ))}
            </HStack>
          ))}
        </VStack>
      ))}
    </VStack>
  ),
};

/** Duotone washes each glyph's counters with `--icon-wash`. A theme sets it in CSS, with no new render. */
export const Duotone: Story = {
  render: function DuotoneStory() {
    const [wash, setWash] = useState('#2f80ed');
    return (
      <VStack gap={4}>
        <label style={{display: 'flex', gap: 8, alignItems: 'center'}}>
          Wash colour
          <input
            type="color"
            value={wash}
            onChange={event => setWash(event.target.value)}
          />
        </label>
        <div style={{...grid, ['--icon-wash' as string]: wash}}>
          {NAMES.filter(name => 'duotone' in glyph(name).variants).map(name => (
            <div key={name} style={cell}>
              <IconNext icon={glyph(name)} variant="duotone" size="lg" />
              <span style={caption}>{name}</span>
            </div>
          ))}
        </div>
      </VStack>
    );
  },
};

/** Geometry for the motion demos, built once from the gallery glyphs. */
const animations = buildAnimations({
  renderer: {renderIcon},
  model: {icons: galleryGlyphs},
});

const tween = (property: string, ms: number) =>
  `${property} ${ms}ms cubic-bezier(.4,0,.2,1)`;

/**
 * Motion in CSS: a heart fills, play turns into pause, and the menu turns
 * into a close mark. The parts are paired once, so no part fuses or splits
 * mid-tween, and no script runs per frame. Browsers that do not animate the
 * path `d` switch at once.
 */
export const Motion: Story = {
  render: function MotionStory() {
    const [on, setOn] = useState(false);
    const heartStart = animations.heart?.at(0);
    const heartEnd = animations.heart?.at(-1);
    const playPause = animations.playPause;
    const menu = animations.menu;
    return (
      <VStack gap={4}>
        <Button
          label={on ? 'Back' : 'Animate'}
          onClick={() => setOn(value => !value)}
        />
        <HStack gap={8} vAlign="center">
          {heartStart && heartEnd && (
            <svg viewBox="0 0 24 24" width={64} height={64} aria-hidden="true">
              <path
                d={on ? heartEnd.d : heartStart.d}
                fill="currentColor"
                fillRule="evenodd"
                style={{transition: tween('d', 500)}}
              />
            </svg>
          )}
          {playPause && playPause.fallback === undefined && (
            <svg viewBox="0 0 24 24" width={64} height={64} aria-hidden="true">
              <path
                d={on ? playPause.b : playPause.a}
                fill="currentColor"
                fillRule="evenodd"
                style={{transition: tween('d', 400)}}
              />
            </svg>
          )}
          {menu && (
            <svg viewBox="0 0 24 24" width={64} height={64} aria-hidden="true">
              {menu.map(bar => (
                <path
                  key={bar.d}
                  d={bar.d}
                  fill="currentColor"
                  style={{
                    transformBox: 'view-box',
                    transformOrigin: `${bar.center[0]}px ${bar.center[1]}px`,
                    transform:
                      on && bar.to
                        ? `translate(${bar.to.dx}px, ${bar.to.dy}px) rotate(${bar.to.rot}deg)`
                        : 'none',
                    opacity: on && bar.to === null ? 0 : 1,
                    transition: `${tween('transform', 400)}, ${tween('opacity', 300)}`,
                  }}
                />
              ))}
            </svg>
          )}
        </HStack>
      </VStack>
    );
  },
};

const THEMES = {
  Light: {weight: 300, variant: 'outline'},
  Regular: {weight: 500, variant: 'outline'},
  Bold: {weight: 700, variant: 'filled'},
  Duotone: {weight: 500, variant: 'duotone'},
  Pixel: {weight: 500, variant: 'outline', pixelGrid: 12},
} as const satisfies Record<
  string,
  Pick<IconNextProps, 'weight' | 'variant' | 'pixelGrid'>
>;

type ThemeName = keyof typeof THEMES;

/** One switch restyles every icon on the screen: no icon file changes. */
export const ThemeSwitch: Story = {
  render: function ThemeSwitchStory() {
    const [theme, setTheme] = useState<ThemeName>('Regular');
    const axes = THEMES[theme];
    return (
      <VStack gap={6}>
        <SegmentedControl
          label="Icon theme"
          value={theme}
          onChange={value => setTheme(value as ThemeName)}>
          {(Object.keys(THEMES) as ThemeName[]).map(name => (
            <SegmentedControlItem key={name} value={name} label={name} />
          ))}
        </SegmentedControl>
        <VStack gap={3}>
          {[
            ['bell', 'Notifications'],
            ['mail', 'Inbox'],
            ['calendar', 'Calendar'],
            ['settings', 'Settings'],
            ['user', 'Profile'],
          ].map(([name, label]) => (
            <HStack key={name} gap={3} vAlign="center">
              <IconNext icon={glyph(name)} {...axes} size="md" />
              <span style={{fontWeight: axes.weight}}>{label}</span>
            </HStack>
          ))}
        </VStack>
        <div style={grid}>
          {NAMES.slice(0, 48).map(name => (
            <div key={name} style={cell}>
              <IconNext icon={glyph(name)} {...axes} size="lg" />
            </div>
          ))}
        </div>
      </VStack>
    );
  },
};

// The type scale makes a nested theme declare every text weight itself. Without
// it, the text keeps the weights of the theme around it.
const typography = {scale: {base: 14, ratio: 1.2}};

const TEXT_THEMES = {
  Light: defineTheme({
    name: 'icon-weight-light',
    typography,
    tokens: {
      '--font-weight-normal': '300',
      '--font-weight-medium': '300',
      '--font-weight-semibold': '400',
      '--font-weight-bold': '500',
    },
  }),
  Regular: defineTheme({name: 'icon-weight-regular', typography}),
  Bold: defineTheme({
    name: 'icon-weight-bold',
    typography,
    tokens: {
      '--font-weight-normal': '600',
      '--font-weight-medium': '700',
      '--font-weight-semibold': '800',
      '--font-weight-bold': '900',
    },
  }),
};

type TextThemeName = keyof typeof TEXT_THEMES;

/** The theme sets the font weights, and the icons follow the text beside them. No icon takes a numeric weight. */
export const ThemeFontWeight: Story = {
  render: function ThemeFontWeightStory() {
    const [name, setName] = useState<TextThemeName>('Regular');
    return (
      <VStack gap={6}>
        <SegmentedControl
          label="Theme font weight"
          value={name}
          onChange={value => setName(value as TextThemeName)}>
          {(Object.keys(TEXT_THEMES) as TextThemeName[]).map(option => (
            <SegmentedControlItem key={option} value={option} label={option} />
          ))}
        </SegmentedControl>
        <Theme theme={TEXT_THEMES[name]}>
          <VStack gap={6}>
            <HStack gap={3} vAlign="center">
              <IconNext icon={glyph('house')} weight="heading-1" size="lg" />
              <Heading level={1}>Home</Heading>
            </HStack>
            <HStack gap={2} vAlign="center">
              <IconNext icon={glyph('settings')} weight="heading-3" size="md" />
              <Heading level={3}>Settings</Heading>
            </HStack>
            <VStack gap={3}>
              {[
                ['bell', 'Notifications'],
                ['mail', 'Inbox'],
                ['calendar', 'Calendar'],
                ['lock', 'Privacy'],
              ].map(([icon, label]) => (
                <HStack key={icon} gap={2} vAlign="center">
                  <IconNext icon={glyph(icon)} size="md" />
                  <Text>{label}</Text>
                </HStack>
              ))}
            </VStack>
            <HStack gap={3}>
              <Button
                label="Search"
                variant="primary"
                icon={<IconNext icon={glyph('search')} weight="label" />}
              />
              <Button
                label="Favourite"
                icon={<IconNext icon={glyph('heart')} weight="label" />}
              />
            </HStack>
          </VStack>
        </Theme>
      </VStack>
    );
  },
};

/** Sizes: below 24px the drawing grows into the frame and lands on whole pixels. */
export const Sizes: Story = {
  render: () => (
    <VStack gap={4}>
      {(['xsm', 'sm', 'md', 'lg'] as const).map(size => (
        <HStack key={size} gap={4} vAlign="center">
          <span style={{width: 40}}>{size}</span>
          {SHOWCASE.map(name => (
            <IconNext key={name} icon={glyph(name)} size={size} />
          ))}
        </HStack>
      ))}
    </VStack>
  ),
};

/** Names and SVG components render exactly as core Icon renders them. */
export const SameAsIcon: Story = {
  render: () => (
    <HStack gap={4} vAlign="center">
      <IconNext icon="close" size="lg" />
      <IconNext icon="search" size="lg" color="accent" />
      <IconNext icon={glyph('search')} size="lg" color="accent" />
      <IconNext
        icon={glyph('heart')}
        size="lg"
        color="error"
        label="Favourite"
        set={topoiconStandardSet}
      />
    </HStack>
  ),
};
