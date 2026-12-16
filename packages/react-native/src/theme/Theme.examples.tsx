// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {StyleSheet, View} from 'react-native';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {AppHeader} from '../AppHeader/AppHeader';
import {Heading} from '../Heading/Heading';
import {Icon} from '../Icon/Icon';
import {Item} from '../Item/Item';
import {PlaceholderArt} from '../internal/placeholderArt/PlaceholderArt';
import {createChromeScroll} from '../platform/chromeScroll';
import {useStackAtLargeText} from '../platform/useSystemSettings';
import {TabBar, TabBarItem} from '../TabBar/TabBar';
import {IconButton} from '../IconButton/IconButton';
import type {ThemeDefinition} from './generated/Tokens';
import {neutralTheme} from './generated/neutralTheme';
import {
  butterTheme,
  chocolateTheme,
  gothicTheme,
  iosDefaultTheme,
  matchaTheme,
  stoneTheme,
} from './generated/themes';
import {y2kTheme} from './generated/y2kTheme';
import {ThemeSample} from './internal/ThemeSample';
import {Theme, type ThemeProps} from './Theme';
import {THEME_CONTRACT} from './Theme.contract';
import {withTokenOverrides} from './tokenOverrides';
import {useAstryx} from './useAstryx';

// The manifest's demoDefaults name a web theme package (`theme: '@astryxdesign/theme-matcha'`) and an element
// tree of Card/VStack/Heading/Text/Button, which ship in later batches. Seeding reads only `mode` from them; the
// examples pass a generated theme and draw the preview with the library's internal sample instead.
const SEEDED = seed<ThemeProps>('Theme', {
  ...THEME_CONTRACT,
  core: {mode: THEME_CONTRACT.core.mode},
});

const preview = (
  <ThemeSample
    title="Theme preview"
    body="Cards, text, and buttons inherit tokens from the selected theme."
    action="Primary action"
  />
);

/**
 * An app's own theme (docs/custom-themes.md): Stone with a coral accent and rounder corners in both modes, and a
 * component override that gives Stone's capsule primary button the element radius and bold words.
 */
const coralTheme: ThemeDefinition = {
  ...withTokenOverrides(stoneTheme, {
    light: {color: {accent: '#c2410c'}, radius: {container: 20, element: 12}},
    dark: {color: {accent: '#fb923c'}, radius: {container: 20, element: 12}},
  }),
  name: 'coral',
  components: {
    ...stoneTheme.components,
    Button: [
      ...(stoneTheme.components?.Button ?? []),
      {
        when: {variant: 'primary'},
        root: {borderRadius: '$radius.element'},
        text: {fontWeight: '$font.weight.bold'},
      },
    ],
  },
};

const PLACES = [
  {name: 'Harbour Café', distance: '400 m'},
  {name: 'North Pier', distance: '1.2 km'},
  {name: 'Lighthouse Museum', distance: '2.5 km'},
];
const TABS = [
  {key: 'map', label: 'Map', icon: 'location'},
  {key: 'saved', label: 'Saved', icon: 'bookmark'},
  {key: 'profile', label: 'Profile', icon: 'person'},
] as const;
const noop = () => undefined;

const customStyles = StyleSheet.create({
  // A phone-width screen (the card's stage shrink-wraps its example), never wider than the stage.
  screen: {height: 520, width: 390, maxWidth: '100%', overflow: 'hidden'},
  map: {flex: 1},
  // The title and the action share a line while both fit at their own widths, wrapping by intrinsic widths. At large
  // text (the library's two-column rule, useStackAtLargeText: iOS AX1 and above, Android font scale 1.6 and above) they
  // stack: the title takes the whole row and wraps only between words, the action sits below it. Leaving that to the
  // wrapping row broke the title inside a word on Android at font scale 2.0 ("Save / d pl / aces"): Yoga kept both on
  // one line and shrank them, so the title column was narrower than one word.
  sheetTitle: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
    rowGap: 8,
  },
  panel: {position: 'absolute', start: 0, end: 0, bottom: 0, height: '55%'},
  sheetTitleText: {flexGrow: 1, flexShrink: 1},
  sheetTitleStacked: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    rowGap: 8,
  },
  sheetTitleTextStacked: {alignSelf: 'stretch'},
});

/** A small screen in the theme it sits in: a header, a map under a panel of saved places, and a tab bar. */
function CustomThemeScreen(): React.JSX.Element {
  const a = useAstryx();
  const isStacked = useStackAtLargeText();
  const [tab, setTab] = React.useState<string>('map');
  // The screen's own scroll source (a story's stage has no scrolling list for the header to follow).
  const [scroll] = React.useState(() => createChromeScroll());
  return (
    <View
      style={[
        customStyles.screen,
        {
          backgroundColor: a.tokens.color.backgroundBody,
          borderRadius: a.tokens.radius.container,
        },
      ]}>
      <AppHeader
        id="custom-theme-header"
        title="Places"
        titleDisplayMode="inline"
        placement="inline"
        collapseWith={scroll}
        endContent={
          <IconButton id="add" label="Add a place" icon="plus" onClick={noop} />
        }
      />
      <View style={customStyles.map}>
        <View
          style={StyleSheet.absoluteFill}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <PlaceholderArt seed="harbour-map" recipe="grid" tone="orange" />
        </View>
        <View
          testID="custom-theme-sheet"
          accessibilityLabel="Saved places"
          style={[
            customStyles.panel,
            {
              backgroundColor: a.tokens.color.backgroundSurface,
              borderTopLeftRadius: a.tokens.radius.container,
              borderTopRightRadius: a.tokens.radius.container,
              paddingTop: a.tokens.space.s4,
            },
          ]}>
          <View
            style={[
              isStacked
                ? customStyles.sheetTitleStacked
                : customStyles.sheetTitle,
              {paddingHorizontal: a.tokens.space.s4},
            ]}>
            <View
              style={
                isStacked
                  ? customStyles.sheetTitleTextStacked
                  : customStyles.sheetTitleText
              }>
              <Heading level={4}>Saved places</Heading>
            </View>
            <Button
              id="custom-theme-directions"
              label="Directions"
              variant="primary"
              onClick={noop}
            />
          </View>
          {PLACES.map(place => (
            <Item
              key={place.name}
              label={place.name}
              description={place.distance}
              startContent={<Icon icon="mapPin" color="accent" />}
            />
          ))}
        </View>
      </View>
      <TabBar
        id="custom-theme-tabs"
        label="Tabs"
        placement="inline"
        scrollSource={scroll}
        value={tab}
        onChange={setTab}>
        {TABS.map(item => (
          <TabBarItem
            key={item.key}
            value={item.key}
            label={item.label}
            icon={item.icon}
          />
        ))}
      </TabBar>
    </View>
  );
}

export const examples = defineExamples<ThemeProps>({
  name: 'Theme',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'theme takes a build-time generated ThemeDefinition (npm run theme); runtime defineTheme() objects are not accepted',
    },
    {
      kind: 'platform',
      text: "A theme's component overrides (defineTheme components) are converted at build time and applied over each component's own look; hover-only rules and computed values React Native cannot draw are not applied, and each generated theme lists them",
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Neutral theme',
      description: 'The subtree reads Neutral tokens in the chosen mode.',
      props: {...SEEDED, theme: neutralTheme},
      source: [
        '// ThemeSample is the doc site’s preview (a heading, body text and a primary-action chip drawn from the theme’s tokens), not a library component.',
        '<Theme',
        '  mode="light"',
        '  theme={neutralTheme}',
        '>',
        '  <ThemeSample',
        '    title="Theme preview"',
        '    body="Cards, text, and buttons inherit tokens from the selected theme."',
        '    action="Primary action"',
        '  />',
        '</Theme>',
      ].join('\n'),
      render: props => (
        <Theme {...props} theme={props.theme ?? neutralTheme}>
          {preview}
        </Theme>
      ),
    },
    {
      id: 'y2k',
      title: 'Second theme (y2k)',
      description:
        'Square corners, a different family and accent from the same component code.',
      props: {theme: y2kTheme, mode: 'light'},
      source: [
        '// ThemeSample is the doc site’s preview (a heading, body text and a primary-action chip drawn from the theme’s tokens), not a library component.',
        '<Theme',
        '  theme={y2kTheme}',
        '  mode="light"',
        '>',
        '  <ThemeSample',
        '    title="Theme preview"',
        '    body="Cards, text, and buttons inherit tokens from the selected theme."',
        '    action="Primary action"',
        '  />',
        '</Theme>',
      ].join('\n'),
      render: props => (
        <Theme {...props} theme={props.theme ?? y2kTheme}>
          {preview}
        </Theme>
      ),
    },
    {
      id: 'custom',
      title: 'Custom theme',
      description:
        'Stone with a coral accent, rounder corners and a primary-button override (withTokenOverrides), on a header, a sheet and a tab bar.',
      props: {theme: coralTheme},
      source: [
        '// CustomThemeScreen is the doc site’s small screen (an AppHeader, a panel over a map and a TabBar, drawn in the theme around it), not a library component.',
        '<Theme',
        '  theme={coralTheme}',
        '>',
        '  <CustomThemeScreen />',
        '</Theme>',
      ].join('\n'),
      render: props => (
        <Theme {...props} theme={props.theme ?? coralTheme}>
          <CustomThemeScreen />
        </Theme>
      ),
    },
    {
      id: 'nested',
      title: 'Nested theme',
      description: 'A Theme inside another re-themes only its own subtree.',
      props: {theme: y2kTheme, mode: 'light'},
      source: [
        '// ThemeSample is the doc site’s preview (a heading, body text and a primary-action chip drawn from the theme’s tokens), not a library component.',
        '<Theme',
        '  theme={neutralTheme}',
        '  mode="light"',
        '>',
        '  <ThemeSample',
        '    title="Theme preview"',
        '    body="Cards, text, and buttons inherit tokens from the selected theme."',
        '    action="Primary action"',
        '  />',
        '  <Theme theme={y2kTheme} mode="light">',
        '    <ThemeSample',
        '      title="Theme preview"',
        '      body="Cards, text, and buttons inherit tokens from the selected theme."',
        '      action="Primary action"',
        '    />',
        '  </Theme>',
        '</Theme>',
      ].join('\n'),
      render: props => (
        <Theme theme={neutralTheme} mode="light">
          <View>
            {preview}
            <Theme {...props} theme={props.theme ?? y2kTheme}>
              {preview}
            </Theme>
          </View>
        </Theme>
      ),
    },
  ],
  stories: [
    {id: 'dark', label: 'Dark mode', props: {mode: 'dark'}},
    {id: 'system', label: 'Follows the system', props: {mode: 'system'}},
    {
      id: 'y2k-dark',
      label: 'y2k, dark mode',
      example: 'y2k',
      props: {mode: 'dark'},
    },
    {
      id: 'custom-dark',
      label: 'Custom theme, dark mode',
      example: 'custom',
      props: {mode: 'dark'},
    },
    {
      id: 'stone',
      label: 'Stone theme',
      props: {theme: stoneTheme, mode: 'light'},
    },
    {
      id: 'stone-dark',
      label: 'Stone theme, dark mode',
      props: {theme: stoneTheme, mode: 'dark'},
    },
    {
      id: 'matcha',
      label: 'Matcha theme',
      props: {theme: matchaTheme, mode: 'light'},
    },
    {
      id: 'matcha-dark',
      label: 'Matcha theme, dark mode',
      props: {theme: matchaTheme, mode: 'dark'},
    },
    {
      id: 'gothic',
      label: 'Gothic theme',
      props: {theme: gothicTheme, mode: 'light'},
    },
    {
      id: 'gothic-dark',
      label: 'Gothic theme, dark mode',
      props: {theme: gothicTheme, mode: 'dark'},
    },
    {
      id: 'chocolate',
      label: 'Chocolate theme',
      props: {theme: chocolateTheme, mode: 'light'},
    },
    {
      id: 'chocolate-dark',
      label: 'Chocolate theme, dark mode',
      props: {theme: chocolateTheme, mode: 'dark'},
    },
    {
      id: 'butter',
      label: 'Butter theme',
      props: {theme: butterTheme, mode: 'light'},
    },
    {
      id: 'butter-dark',
      label: 'Butter theme, dark mode',
      props: {theme: butterTheme, mode: 'dark'},
    },
    {
      id: 'ios-default',
      label: 'iOS default theme',
      props: {theme: iosDefaultTheme, mode: 'light'},
    },
    {
      id: 'ios-default-dark',
      label: 'iOS default theme, dark mode',
      props: {theme: iosDefaultTheme, mode: 'dark'},
    },
    {
      id: 'long-text',
      label: 'Long text in the preview',
      render: props => (
        <Theme {...props} theme={props.theme ?? neutralTheme}>
          <ThemeSample
            title="Quarterly planning notes for the design systems and accessibility teams"
            body="Every card, line of text and button below reads its colours, type and corner radius from the theme that wraps it, including the ones added later by other teams."
            action="Open the planning document"
          />
        </Theme>
      ),
    },
    {
      id: 'long-word',
      label: 'Long unbroken word',
      render: props => (
        <Theme {...props} theme={props.theme ?? neutralTheme}>
          <ThemeSample
            title="design-systems.example.com/themes/neutral"
            body="https://example.com/themes/neutral/tokens/colors/background/surface"
            action="Open"
          />
        </Theme>
      ),
    },
    {
      id: 'chinese',
      label: 'Chinese',
      render: props => (
        <Theme {...props} theme={props.theme ?? neutralTheme}>
          <ThemeSample
            title="主题预览"
            body="卡片、文字和按钮都会继承所选主题的样式。"
            action="主要操作"
          />
        </Theme>
      ),
    },
    {
      id: 'arabic',
      label: 'Arabic',
      render: props => (
        <Theme {...props} theme={props.theme ?? neutralTheme}>
          <ThemeSample
            title="مرحبا بالعالم"
            body="ترث البطاقات والنصوص والأزرار رموز السمة المحددة."
            action="الإجراء الرئيسي"
          />
        </Theme>
      ),
    },
    {
      id: 'nested-dark-in-light',
      label: 'Dark inside light',
      example: 'nested',
      render: props => (
        <Theme theme={neutralTheme} mode="light">
          <View>
            {preview}
            <Theme {...props} theme={neutralTheme} mode="dark">
              {preview}
            </Theme>
          </View>
        </Theme>
      ),
    },
    {
      id: 'nested-three',
      label: 'Three nested themes',
      example: 'nested',
      render: () => (
        <Theme theme={neutralTheme} mode="light">
          <View>
            {preview}
            <Theme theme={y2kTheme} mode="dark">
              <View>
                {preview}
                <Theme theme={matchaTheme} mode="light">
                  {preview}
                </Theme>
              </View>
            </Theme>
          </View>
        </Theme>
      ),
    },
  ],
});
