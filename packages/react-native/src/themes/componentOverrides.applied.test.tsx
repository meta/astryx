// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Each component a theme overrides picks up its theme's override (DECISIONS I13) under that theme and not under a theme
 * without that override: Neutral, or core `default` where Neutral itself overrides the same target (Neutral's card,
 * section, segmented-control, switch and progress-bar entries). One distinctive converted value per component, read
 * from the rendered host views. Test-renderer output only; nothing here measures a device.
 */
import React from 'react';
import {processColor, StyleSheet, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {Badge} from '../Badge/Badge';
import {Banner} from '../Banner/Banner';
import {Button} from '../Button/Button';
import {Card} from '../Card/Card';
import {ClickableCard} from '../ClickableCard/ClickableCard';
import {ExampleRenderer} from '../examples/ExampleRenderer';
import {examples} from '../examples';
import type {AnyComponentExamples} from '../examples/types';
import {Field} from '../Field/Field';
import {FieldStatus} from '../FieldStatus/FieldStatus';
import {Heading} from '../Heading/Heading';
import {IconButton} from '../IconButton/IconButton';
import {ProgressBar} from '../ProgressBar/ProgressBar';
import {Section} from '../Section/Section';
import {SegmentedControl} from '../SegmentedControl/SegmentedControl';
import {SegmentedControlItem} from '../SegmentedControl/SegmentedControlItem';
import {SelectableCard} from '../SelectableCard/SelectableCard';
import {Switch} from '../Switch/Switch';
import {AstryxCapabilitiesProvider} from '../platform/capabilities/context';
import {Text} from '../Text/Text';
import {ToggleButton} from '../ToggleButton/ToggleButton';
import {TopNavHeading} from '../TopNav/TopNavHeading';
import {AstryxProvider} from '../theme/AstryxProvider';
import type {ThemeComponentOverrides} from '../theme/componentOverrideTypes';
import {defaultTheme as coreDefaults} from '../theme/generated/defaultTheme';
import {ASTRYX_THEMES, type AstryxThemeName} from '../theme/generated/themes';
import type {ThemeDefinition, Tokens} from '../theme/generated/Tokens';

/** The published themes, plus core's token defaults (the internal base layer) as a baseline with no overrides. */
const THEMES = {
  ...Object.fromEntries(ASTRYX_THEMES.map(entry => [entry.name, entry.theme])),
  coreDefaults,
} as Record<AstryxThemeName | 'coreDefaults', ThemeDefinition>;
const FONTS = {
  Sarina: {400: 'Sarina-Regular'},
  'Manufacturing Consent': {400: 'ManufacturingConsent-Regular'},
  'Crimson Text': {400: 'CrimsonText-Regular'},
} as const;

type Props = Record<string, unknown>;
interface Case {
  readonly name: string;
  readonly theme: AstryxThemeName;
  readonly baseline: AstryxThemeName | 'coreDefaults';
  readonly element: () => React.ReactElement;
  /** The props one host view carries under `theme`, from that theme's light tokens; no host view carries them under `baseline`. */
  readonly expected: (t: Tokens) => Props;
  readonly components?: ThemeComponentOverrides;
}

function hostProps(
  element: React.ReactElement,
  theme: AstryxThemeName | 'coreDefaults',
  components?: ThemeComponentOverrides,
): Props[] {
  let tree: renderer.ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      <AstryxProvider
        theme={THEMES[theme]}
        mode="light"
        textScaleOverride={1}
        fonts={FONTS}
        {...(components ? {components} : null)}>
        {element}
      </AstryxProvider>,
    );
  });
  const out = tree!.root
    .findAll(
      (node: ReactTestInstance) =>
        typeof node.type === 'string' || node.props.trackColor !== undefined,
    )
    .map(node => ({
      ...node.props,
      ...((StyleSheet.flatten(node.props.style) ?? {}) as Props),
    }));
  act(() => tree?.unmount());
  return out;
}

// A colour compares as the colour it draws: a faded track's colour reaches the host as rgba(), a token as hex.
const sameValue = (key: string, actual: unknown, value: unknown) =>
  key.endsWith('Color') &&
  typeof actual === 'string' &&
  typeof value === 'string'
    ? processColor(actual) === processColor(value)
    : JSON.stringify(actual) === JSON.stringify(value);
const matches = (props: Props, expected: Props) =>
  Object.entries(expected).every(([key, value]) =>
    sameValue(key, props[key], value),
  );
const example = (name: string, stateProps: Props = {}) => {
  const entry = (examples as unknown as Record<string, AnyComponentExamples>)[
    name
  ]!;
  return () => (
    <ExampleRenderer example={entry.examples[0]!} stateProps={stateProps} />
  );
};
const butterField = (t: Tokens) => ({
  paddingVertical: t.space.s2,
  paddingHorizontal: t.space.s3,
});

const CASES: Case[] = [
  {
    name: 'Button',
    theme: 'stone',
    baseline: 'neutral',
    element: () => <Button label="Save" />,
    expected: t => ({borderRadius: t.radius.full}),
  },
  {
    name: 'IconButton',
    theme: 'stone',
    baseline: 'neutral',
    element: () => <IconButton label="Close" icon="close" />,
    expected: t => ({borderRadius: t.radius.full}),
  },
  {
    name: 'ToggleButton',
    theme: 'y2k',
    baseline: 'neutral',
    element: () => <ToggleButton label="Bold" />,
    expected: () => ({borderWidth: 1, borderColor: 'transparent'}),
  },
  {
    name: 'Badge',
    theme: 'y2k',
    baseline: 'neutral',
    element: () => <Badge label="New" variant="success" />,
    expected: t => ({
      borderWidth: 1.5,
      borderRadius: 9999,
      borderColor: `${t.color.textGreen.slice(0, 7)}4d`,
    }),
  },
  {
    name: 'Banner',
    theme: 'butter',
    baseline: 'neutral',
    element: () => <Banner status="info" title="Heads up" />,
    expected: () => ({backgroundColor: '#4d82ffff'}),
  },
  {
    name: 'Card',
    theme: 'matcha',
    baseline: 'neutral',
    element: () => (
      <Card>
        <View />
      </Card>
    ),
    expected: t => ({borderRadius: t.radius.page}),
  },
  {
    name: 'ClickableCard',
    theme: 'matcha',
    baseline: 'neutral',
    element: () => (
      <ClickableCard label="Open" onClick={() => undefined}>
        <View />
      </ClickableCard>
    ),
    expected: t => ({borderRadius: t.radius.page}),
  },
  {
    name: 'SelectableCard',
    theme: 'matcha',
    baseline: 'neutral',
    element: () => (
      <SelectableCard
        label="Pick"
        isSelected={false}
        onChange={() => undefined}>
        <View />
      </SelectableCard>
    ),
    expected: t => ({borderRadius: t.radius.page}),
  },
  {
    name: 'Card (scope: coloured words)',
    theme: 'gothic',
    baseline: 'neutral',
    element: () => (
      <Card variant="blue">
        <Text>Words</Text>
      </Card>
    ),
    expected: t => ({color: t.color.textBlue, children: 'Words'}),
  },
  {
    name: 'Section',
    theme: 'stone',
    baseline: 'coreDefaults',
    element: () => (
      <Section>
        <View />
      </Section>
    ),
    expected: t => ({padding: t.space.s3}),
  },
  {
    name: 'SegmentedControl',
    theme: 'neutral',
    baseline: 'coreDefaults',
    element: () => (
      <SegmentedControl label="View" value="a" onChange={() => undefined}>
        <SegmentedControlItem value="a" label="A" />
        <SegmentedControlItem value="b" label="B" />
      </SegmentedControl>
    ),
    expected: t => ({padding: t.space.s1}),
  },
  {
    name: 'SegmentedControlItem',
    theme: 'neutral',
    baseline: 'coreDefaults',
    element: () => (
      <SegmentedControl label="View" value="a" onChange={() => undefined}>
        <SegmentedControlItem value="a" label="A" />
      </SegmentedControl>
    ),
    expected: () => ({position: 'absolute', boxShadow: []}),
  },
  // The drawn switch (the default) paints the override on its track; the system switch (a native opt-in) takes it as a tint.
  {
    name: 'Switch',
    theme: 'stone',
    baseline: 'coreDefaults',
    element: () => (
      <Switch label="Wi-Fi" value={false} onChange={() => undefined} />
    ),
    expected: t => ({
      backgroundColor: t.color.skeleton,
      borderRadius: t.radius.full,
    }),
  },
  {
    name: 'Switch (Neutral off track)',
    theme: 'neutral',
    baseline: 'coreDefaults',
    element: () => (
      <Switch label="Wi-Fi" value={false} onChange={() => undefined} />
    ),
    expected: t => ({
      backgroundColor: t.color.borderEmphasized,
      borderRadius: t.radius.full,
    }),
  },
  {
    name: 'Switch (system, native opt-in)',
    theme: 'stone',
    baseline: 'coreDefaults',
    element: () => (
      <AstryxCapabilitiesProvider
        nativePresentation={{Switch: 'adaptive-native'}}>
        <Switch label="Wi-Fi" value={false} onChange={() => undefined} />
      </AstryxCapabilitiesProvider>
    ),
    expected: t => ({
      trackColor: {false: t.color.skeleton, true: t.color.accent},
    }),
  },
  {
    name: 'Switch (system, Neutral off track)',
    theme: 'neutral',
    baseline: 'coreDefaults',
    element: () => (
      <AstryxCapabilitiesProvider
        nativePresentation={{Switch: 'adaptive-native'}}>
        <Switch label="Wi-Fi" value={false} onChange={() => undefined} />
      </AstryxCapabilitiesProvider>
    ),
    expected: t => ({ios_backgroundColor: t.color.borderEmphasized}),
  },
  {
    name: 'ProgressBar (track colour)',
    theme: 'neutral',
    baseline: 'coreDefaults',
    element: () => <ProgressBar label="Upload" value={40} />,
    expected: t => ({
      backgroundColor: t.color.borderEmphasized,
      borderRadius: t.radius.full,
    }),
  },
  {
    name: 'ProgressBar track',
    theme: 'stone',
    baseline: 'neutral',
    element: () => <ProgressBar label="Upload" value={40} />,
    expected: t => ({
      backgroundColor: t.color.skeleton,
      borderRadius: t.radius.full,
    }),
  },
  {
    name: 'ProgressBar fill',
    theme: 'stone',
    baseline: 'neutral',
    element: () => <ProgressBar label="Upload" value={40} />,
    expected: () => ({backgroundColor: '#516074ff'}),
  },
  {
    // The published themes' mark rules restate the library's own on-fill colours (onSuccess, onWarning, onError), so
    // the provider layer carries a distinct one.
    name: 'ProgressBar mark (provider layer: the published themes restate the default)',
    theme: 'neutral',
    baseline: 'neutral',
    element: () => (
      <ProgressBar
        label="Upload"
        value={60}
        marks={[{value: 30, label: 'Goal'}]}
      />
    ),
    expected: t => ({backgroundColor: '#123456ff', width: t.space.s0_5}),
    components: {
      ProgressBarMark: [
        {
          when: {placement: 'fill', variant: 'accent'},
          root: {backgroundColor: '#123456ff'},
        },
      ],
    },
  },
  {
    name: 'FieldStatus',
    theme: 'butter',
    baseline: 'neutral',
    element: () => <FieldStatus type="success" message="Saved" />,
    expected: () => ({backgroundColor: '#7bbf7aff'}),
  },
  {
    name: 'TextInput',
    theme: 'butter',
    baseline: 'neutral',
    element: example('TextInput'),
    expected: butterField,
  },
  {
    name: 'TextArea',
    theme: 'butter',
    baseline: 'neutral',
    element: example('TextArea'),
    expected: t => ({
      paddingHorizontal: t.space.s3,
      paddingVertical: t.space.s2,
    }),
  },
  {
    name: 'NumberInput',
    theme: 'butter',
    baseline: 'neutral',
    element: example('NumberInput'),
    expected: butterField,
  },
  {
    name: 'DateInput',
    theme: 'butter',
    baseline: 'neutral',
    element: example('DateInput'),
    expected: butterField,
  },
  {
    name: 'TimeInput',
    theme: 'butter',
    baseline: 'neutral',
    element: example('TimeInput'),
    expected: butterField,
  },
  {
    name: 'Typeahead',
    theme: 'butter',
    baseline: 'neutral',
    element: example('Typeahead'),
    expected: butterField,
  },
  {
    name: 'Tokenizer',
    theme: 'butter',
    baseline: 'neutral',
    element: example('Tokenizer'),
    expected: butterField,
  },
  {
    name: 'Selector',
    theme: 'butter',
    baseline: 'neutral',
    element: example('Selector'),
    expected: butterField,
  },
  {
    name: 'MultiSelector',
    theme: 'butter',
    baseline: 'neutral',
    element: example('MultiSelector'),
    expected: butterField,
  },
  {
    name: 'ComplexSelector',
    theme: 'y2k',
    baseline: 'neutral',
    element: example('ComplexSelector', {variant: 'secondary'}),
    expected: t => ({
      backgroundColor: t.color.backgroundGreen,
      borderColor: t.color.textGreen,
      borderWidth: 1,
    }),
  },
  {
    name: 'Field',
    theme: 'gothic',
    baseline: 'neutral',
    element: () => (
      <Field label="Name">
        <View />
      </Field>
    ),
    expected: t => ({borderRadius: t.radius.element}),
  },
  {
    name: 'TopNavHeading',
    theme: 'butter',
    baseline: 'neutral',
    element: () => <TopNavHeading heading="Docs" />,
    expected: () => ({color: '#225bffff', children: 'Docs'}),
  },
  {
    name: 'TopNavItem',
    theme: 'butter',
    baseline: 'neutral',
    element: example('TopNavItem', {isSelected: false}),
    expected: () => ({color: '#225bffff'}),
  },
  {
    name: 'TopNavItem (selected)',
    theme: 'butter',
    baseline: 'neutral',
    element: example('TopNavItem'),
    expected: () => ({color: '#194ce8ff'}),
  },
  {
    name: 'Text (display face)',
    theme: 'butter',
    baseline: 'neutral',
    element: () => <Text type="display-1">Hello</Text>,
    expected: () => ({fontFamily: 'Sarina-Regular'}),
  },
  {
    name: 'Text (Gothic display face)',
    theme: 'gothic',
    baseline: 'neutral',
    element: () => <Text type="display-2">Hello</Text>,
    expected: () => ({fontFamily: 'ManufacturingConsent-Regular'}),
  },
  {
    name: 'Text (Y2K display face)',
    theme: 'y2k',
    baseline: 'neutral',
    element: () => <Text type="display-3">Hello</Text>,
    expected: () => ({fontFamily: 'CrimsonText-Regular'}),
  },
  {
    name: 'Heading (provider layer: no published theme restyles it)',
    theme: 'neutral',
    baseline: 'neutral',
    element: () => <Heading level={2}>Title</Heading>,
    expected: () => ({fontSize: 40}),
    components: {Heading: [{when: {level: '2'}, text: {fontSize: 40}}]},
  },
];

describe('each overridden component reads its theme override', () => {
  it.each(CASES.map(item => [item.name, item] as const))(
    '%s',
    (_name, item) => {
      const themed = hostProps(item.element(), item.theme, item.components);
      expect(
        themed.some(props =>
          matches(props, item.expected(THEMES[item.theme].light)),
        ),
      ).toBe(true);
      const baseline = hostProps(item.element(), item.baseline);
      expect(
        baseline.some(props =>
          matches(props, item.expected(THEMES[item.theme].light)),
        ),
      ).toBe(false);
    },
  );

  it('a disabled Y2K primary button keeps the library disabled fill and words, and the square border', () => {
    const t = THEMES.y2k.light;
    const props = hostProps(
      <Button label="Save" variant="primary" isDisabled />,
      'y2k',
    );
    expect(
      props.some(entry =>
        matches(entry, {
          backgroundColor: t.color.backgroundMuted,
          borderRadius: 0,
          borderWidth: 1,
        }),
      ),
    ).toBe(true);
    expect(
      props.some(entry =>
        matches(entry, {color: t.color.textDisabled, children: 'Save'}),
      ),
    ).toBe(true);
    // Enabled, the inverted pair: primary-text fill with background-body words.
    const enabled = hostProps(<Button label="Save" variant="primary" />, 'y2k');
    expect(
      enabled.some(entry =>
        matches(entry, {
          backgroundColor: t.color.textPrimary,
          borderColor: 'transparent',
        }),
      ),
    ).toBe(true);
    expect(
      enabled.some(entry =>
        matches(entry, {color: t.color.backgroundBody, children: 'Save'}),
      ),
    ).toBe(true);
  });

  it("Butter's field border colour (borderControl) shows on a field box at rest", () => {
    const t = THEMES.butter.light;
    expect(
      hostProps(example('TextInput')(), 'butter').some(entry =>
        matches(entry, {borderColor: t.color.borderControl}),
      ),
    ).toBe(true);
  });
});
