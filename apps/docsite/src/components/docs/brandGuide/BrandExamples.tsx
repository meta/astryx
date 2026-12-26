// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @input The surrounding color mode and the reader’s choices in each example.
 * @output One Neutral form, two isolated comparisons and a theme switcher.
 * @position Interactive examples for /docs/make-astryx-match-your-brand.
 */

import {useState, type ReactNode} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {Text} from '@astryxdesign/core/Text';
import {Theme, useTheme, type DefinedTheme} from '@astryxdesign/core/theme';
import {
  colorVars,
  radiusVars,
  spacingVars,
} from '@astryxdesign/core/theme/tokens.stylex';
import {VStack} from '@astryxdesign/core/VStack';
// The docsite already loads Neutral’s CSS. Only the guide needs the family.
import {neutralTheme} from '@astryxdesign/theme-neutral/built';
import {useThemeMode} from '../../../app/providers';
import {
  editorialInkTheme,
  opsConsoleTheme,
  paletteEditorialTheme,
  paletteOpsTheme,
  paletteStudioTheme,
  shapeEditorialTheme,
  shapeOpsTheme,
  shapeStudioTheme,
  softStudioTheme,
} from '../../../themes/brandGuide/brand-guide';
import '../../../themes/brandGuide/brand-guide.css';
import {ThemeModeIcon} from '../../ThemeModeIcon';
import {PlanSettingsCard} from './PlanSettingsCard';

const styles = stylex.create({
  toolbar: {
    backgroundColor: colorVars['--color-background-surface'],
    borderBottomWidth: 1,
    borderBottomStyle: 'solid',
    borderBottomColor: colorVars['--color-border'],
  },
  neutralLabel: {
    paddingInlineStart: spacingVars['--spacing-3'],
  },
  surface: {
    flexGrow: 1,
    backgroundColor: colorVars['--color-background-body'],
    color: colorVars['--color-text-primary'],
  },
  swatch: {
    borderRadius: radiusVars['--radius-inner'],
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: colorVars['--color-border'],
    height: spacingVars['--spacing-6'],
    width: '100%',
  },
  swatchPage: {backgroundColor: colorVars['--color-background-body']},
  swatchCard: {backgroundColor: colorVars['--color-background-card']},
  swatchText: {backgroundColor: colorVars['--color-text-primary']},
  swatchButton: {backgroundColor: colorVars['--color-accent']},
  swatchLabel: {backgroundColor: colorVars['--color-on-accent']},
});

function Example({
  theme,
  toolbar,
  showMode = true,
  children,
}: {
  theme: DefinedTheme;
  toolbar: ReactNode;
  showMode?: boolean;
  children: ReactNode;
}) {
  const {mode: siteMode, themeMode} = useThemeMode();
  const [override, setOverride] = useState<'light' | 'dark' | null>(null);
  // Keep system mode through hydration so CSS can follow a dark OS before JS.
  const mode = override ?? themeMode;
  const dark = (override ?? siteMode) === 'dark';
  const next = dark ? 'light' : 'dark';
  const label =
    mode === 'system' ? 'Switch color mode' : `Switch to ${next} mode`;
  return (
    <VStack width="100%" height="100%">
      {/* Keep the picker the same size when the example changes fonts. */}
      <Theme theme={neutralTheme} mode={mode}>
        <VStack
          hAlign="center"
          paddingBlock={1.5}
          paddingInline={1}
          xstyle={styles.toolbar}>
          <HStack
            width="100%"
            maxWidth={560}
            hAlign="between"
            vAlign="center"
            gap={2}
            wrap="wrap">
            {toolbar}
            {showMode && (
              <Button
                size="sm"
                variant="ghost"
                isIconOnly
                icon={<ThemeModeIcon mode={mode} size={16} />}
                label={label}
                tooltip={label}
                onClick={() => setOverride(next)}
              />
            )}
          </HStack>
        </VStack>
      </Theme>
      <Theme theme={theme} mode={mode}>
        <VStack
          hAlign="center"
          vAlign="center"
          padding={2}
          xstyle={styles.surface}>
          {children}
        </VStack>
      </Theme>
    </VStack>
  );
}

export function NeutralExample() {
  return (
    <Example
      theme={neutralTheme}
      toolbar={
        <Text size="sm" xstyle={styles.neutralLabel}>
          Neutral theme
        </Text>
      }>
      <PlanSettingsCard />
    </Example>
  );
}

type Themes = Record<string, DefinedTheme>;

const shapes: Themes = {
  Ink: shapeEditorialTheme,
  Studio: shapeStudioTheme,
  Ops: shapeOpsTheme,
};
const palettes: Themes = {
  Ink: paletteEditorialTheme,
  Studio: paletteStudioTheme,
  Ops: paletteOpsTheme,
};
const themes: Themes = {
  Ink: editorialInkTheme,
  Studio: softStudioTheme,
  Ops: opsConsoleTheme,
};

function ThemePicker({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Themes;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <SegmentedControl label={label} value={value} onChange={onChange} size="sm">
      {Object.keys(options).map(name => (
        <SegmentedControlItem key={name} value={name} label={name} />
      ))}
    </SegmentedControl>
  );
}

export function ShapeExample() {
  const [shape, setShape] = useState('Ink');
  const [seats, setSeats] = useState(3);
  return (
    <Example
      theme={shapes[shape]}
      showMode={false}
      toolbar={
        <ThemePicker
          label="Fonts, shapes and spacing"
          options={shapes}
          value={shape}
          onChange={setShape}
        />
      }>
      <Card width="100%" maxWidth={560}>
        <VStack gap={3}>
          <Heading level={3}>Workspace seats</Heading>
          <Text>
            {seats === 1 ? '1 seat' : `${seats} seats`} · ${seats * 40} per
            month
          </Text>
          <HStack gap={2} wrap="wrap">
            <Button
              variant="primary"
              label="Add a seat"
              onClick={() => setSeats(seats + 1)}
            />
            <Button
              variant="secondary"
              label="Remove a seat"
              isDisabled={seats === 1}
              onClick={() => setSeats(seats - 1)}
            />
          </HStack>
        </VStack>
      </Card>
    </Example>
  );
}

const swatches = [
  ['Page', '--color-background-body', styles.swatchPage],
  ['Card', '--color-background-card', styles.swatchCard],
  ['Text', '--color-text-primary', styles.swatchText],
  ['Button', '--color-accent', styles.swatchButton],
  ['Label', '--color-on-accent', styles.swatchLabel],
] as const;

function PaletteCard() {
  const {token} = useTheme();
  const [showValues, setShowValues] = useState(false);
  return (
    <Card width="100%" maxWidth={560}>
      <VStack gap={3}>
        <HStack gap={3} wrap="wrap">
          {swatches.map(([label, name, swatchStyle]) => (
            <VStack key={name} gap={1} width={80}>
              <div
                aria-hidden="true"
                {...stylex.props(styles.swatch, swatchStyle)}
              />
              <Text size="sm">{label}</Text>
              {showValues && <Text type="supporting">{token(name)}</Text>}
            </VStack>
          ))}
        </HStack>
        <HStack>
          <Button
            variant="primary"
            label={showValues ? 'Hide color values' : 'Show color values'}
            onClick={() => setShowValues(!showValues)}
          />
        </HStack>
      </VStack>
    </Card>
  );
}

export function ColorExample() {
  const [palette, setPalette] = useState('Studio');
  return (
    <Example
      theme={palettes[palette]}
      toolbar={
        <ThemePicker
          label="Color palette"
          options={palettes}
          value={palette}
          onChange={setPalette}
        />
      }>
      <PaletteCard />
    </Example>
  );
}

export function ThemeExample() {
  const [theme, setTheme] = useState('Studio');
  return (
    <Example
      theme={themes[theme]}
      toolbar={
        <ThemePicker
          label="Brand theme"
          options={themes}
          value={theme}
          onChange={setTheme}
        />
      }>
      <PlanSettingsCard />
    </Example>
  );
}
