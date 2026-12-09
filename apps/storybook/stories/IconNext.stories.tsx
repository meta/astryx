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
import {Text} from '@astryxdesign/core/Text';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {galleryGlyphs} from './topoiconGallery';
import {
  prepareMorph,
  frameAt,
} from '../../../packages/lab/src/topoicon/motion/animator';
import {loopsToAbsoluteD} from '../../../packages/lab/src/topoicon/motion/cssAxis';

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

/** Outline, filled and duotone, at each weight. Filled knockouts widen with the weight. */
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

/** Duotone paints secondary parts with `--icon-secondary`. A theme sets it in CSS, with no new render. */
export const Duotone: Story = {
  render: function DuotoneStory() {
    const [secondary, setSecondary] = useState('#2f80ed');
    return (
      <VStack gap={4}>
        <label style={{display: 'flex', gap: 8, alignItems: 'center'}}>
          Secondary colour
          <input
            type="color"
            value={secondary}
            onChange={event => setSecondary(event.target.value)}
          />
        </label>
        <div style={{...grid, ['--icon-secondary' as string]: secondary}}>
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

const MOTION = ['heart', 'bell', 'star', 'message-circle', 'cloud', 'lock'];

function morphPaths(name: string): {outline: string; filled: string} | null {
  const variants = glyph(name).variants as Record<string, unknown>;
  const outline = variants.outline as
    Parameters<typeof prepareMorph>[0] | undefined;
  const filled = variants.filled as
    Parameters<typeof prepareMorph>[0] | undefined;
  if (outline === undefined || filled === undefined) {
    return null;
  }
  const plan = prepareMorph(outline, filled);
  return {
    outline: loopsToAbsoluteD(frameAt(plan, 0)),
    filled: loopsToAbsoluteD(frameAt(plan, 1)),
  };
}

/**
 * Motion: outline to filled as a CSS transition of the path. The animator
 * pairs the parts once, so no part fuses or splits mid-tween, and no script
 * runs per frame. Browsers that do not animate `d` switch at once.
 */
export const Motion: Story = {
  render: function MotionStory() {
    const [filled, setFilled] = useState(false);
    return (
      <VStack gap={4}>
        <Button
          label={filled ? 'Show outline' : 'Fill'}
          onClick={() => setFilled(value => !value)}
        />
        <HStack gap={6}>
          {MOTION.map(name => {
            const paths = morphPaths(name);
            return paths === null ? null : (
              <svg
                key={name}
                viewBox="0 0 24 24"
                width={48}
                height={48}
                aria-hidden="true">
                <path
                  d={filled ? paths.filled : paths.outline}
                  fill="currentColor"
                  fillRule="evenodd"
                  style={{transition: 'd 400ms cubic-bezier(.4,0,.2,1)'}}
                />
              </svg>
            );
          })}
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
