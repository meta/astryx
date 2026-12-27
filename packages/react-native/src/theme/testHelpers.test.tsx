// Copyright (c) Meta Platforms, Inc. and affiliates.

/** The theme-aware test helpers (test/render.tsx, test/themes.ts, test/renderEveryExample.tsx). */
import React from 'react';
import {Text, View} from 'react-native';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample} from '../../test/renderEveryExample';
import {expectTwoThemes, themeFixtures} from '../../test/themes';
import {findByText} from '../../test/tree';
import {defineExamples} from '../examples/defineExamples';
import {useStrings} from '../i18n/strings';
import {createStyles} from '../styles/createStyles';
import {neutralTheme} from './generated/neutralTheme';
import {y2kTheme} from './generated/y2kTheme';
import {useAstryx} from './useAstryx';

const useThemed = createStyles(a => ({
  box: {
    backgroundColor: a.tokens.color.accent,
    borderRadius: a.tokens.radius.element,
    padding: a.tokens.space.s0,
  },
}));
const useLiteral = createStyles(a => ({
  box: {backgroundColor: a.tokens.color.accent, borderColor: '#123456'},
}));
const useFlat = createStyles(() => ({box: {flexDirection: 'row'}}));

const Themed = () => <View testID="box" style={useThemed().box} />;
const Literal = () => <View testID="box" style={useLiteral().box} />;
const Flat = () => <View testID="box" style={useFlat().box} />;
const pickBox = (root: Parameters<Parameters<typeof expectTwoThemes>[1]>[0]) =>
  root.findAll(
    node => node.props.testID === 'box' && typeof node.type === 'string',
  );

describe('theme test helpers', () => {
  it('renderWithTheme applies the fixture theme, mode, text scale and strings', () => {
    let seen:
      {name: string; mode: string; scale: number; close: string} | undefined;
    function Probe() {
      const a = useAstryx();
      seen = {
        name: a.themeName,
        mode: a.mode,
        scale: a.textScale,
        close: useStrings().close,
      };
      return <Text>{a.themeName}</Text>;
    }
    const tree = renderWithTheme(<Probe />, {
      theme: 'y2k',
      mode: 'dark',
      textScale: 2,
      strings: {close: 'Shut'},
    });
    expect(seen).toEqual({name: 'y2k', mode: 'dark', scale: 2, close: 'Shut'});
    expect(findByText(tree.root, 'y2k')).toBeDefined();
    expect(Object.keys(themeFixtures)).toEqual([
      'neutral',
      'stone',
      'matcha',
      'gothic',
      'chocolate',
      'butter',
      'y2k',
      'iosDefault',
      'coreDefaults',
    ]);
    expect(themeFixtures).toMatchObject({
      neutral: neutralTheme,
      y2k: y2kTheme,
      coreDefaults: expect.objectContaining({name: 'default'}),
    });
  });

  it('flattenedStyle merges style arrays', () => {
    const tree = renderWithTheme(
      <View testID="v" style={[{padding: 1}, [{margin: 2}]]} />,
    );
    expect(flattenedStyle(tree.root.findByProps({testID: 'v'}))).toEqual({
      padding: 1,
      margin: 2,
    });
  });

  it('expectTwoThemes passes on theme-bound styles and catches literals and theme-blind nodes', () => {
    expect(() => expectTwoThemes(<Themed />, pickBox)).not.toThrow();
    expect(() => expectTwoThemes(<Literal />, pickBox)).toThrow(
      /borderColor = "#123456"/,
    );
    expect(() =>
      expectTwoThemes(<Literal />, pickBox, {allowEqual: ['borderColor']}),
    ).not.toThrow();
    expect(() => expectTwoThemes(<Flat />, pickBox)).toThrow(
      /do not read the theme/,
    );
    expect(() => expectTwoThemes(<Themed />, () => [])).toThrow(/no nodes/);
    expect(() =>
      expectTwoThemes(<Themed />, pickBox, {themes: ['neutral', 'stone']}),
    ).not.toThrow();
    expect(() =>
      expectTwoThemes(<Literal />, pickBox, {themes: ['neutral', 'butter']}),
    ).toThrow(/under neutral and butter|borderColor = "#123456"/);
  });

  it('renderEveryExample renders each example and story under both modes and themes', () => {
    const examples = defineExamples<{label?: string}>({
      name: 'Theme',
      status: 'implemented',
      gaps: [],
      platforms: ['ios', 'android'],
      examples: [
        {
          id: 'default',
          title: 'D',
          props: {label: 'a'},
          render: props => <Text>{props.label}</Text>,
        },
      ],
      stories: [{id: 'b', label: 'B', props: {label: 'b'}}],
    });
    const results = renderEveryExample(examples);
    expect(results.map(r => `${r.id}:${r.theme}:${r.mode}`)).toEqual([
      'default:neutral:light',
      'default:neutral:dark',
      'default:y2k:light',
      'default:y2k:dark',
      'b:neutral:light',
      'b:neutral:dark',
      'b:y2k:light',
      'b:y2k:dark',
    ]);
    expect(results[4]?.json).toMatchObject({children: ['b']});
    const nothing = defineExamples<object>({
      name: 'Theme',
      status: 'implemented',
      gaps: [],
      platforms: ['ios'],
      examples: [{id: 'default', title: 'D', props: {}, render: () => <></>}],
    });
    expect(() => renderEveryExample(nothing)).toThrow(/rendered nothing/);
    expect(
      renderEveryExample(examples, {themes: ['matcha', 'coreDefaults']})
        .map(r => `${r.id}:${r.theme}:${r.mode}`)
        .slice(0, 4),
    ).toEqual([
      'default:matcha:light',
      'default:matcha:dark',
      'default:coreDefaults:light',
      'default:coreDefaults:dark',
    ]);
  });
});
