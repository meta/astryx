// Copyright (c) Meta Platforms, Inc. and affiliates.

/** createStyles: tree flattening and memoisation (what the hook hands React Native, not a render on device). */
import React from 'react';
import {act} from 'react-test-renderer';
import renderer from 'react-test-renderer';
import {AccessibilityInfo} from 'react-native';
import {AstryxProvider} from '../theme/AstryxProvider';
import {InternationalizationProvider} from '../i18n/InternationalizationProvider';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {y2kTheme} from '../theme/generated/y2kTheme';
import {buildStyleTree, createStyles, isStyleGroup} from './createStyles';

const useProbeStyles = createStyles(a => ({
  root: {
    backgroundColor: a.tokens.color.accent,
    borderRadius: a.tokens.radius.element,
  },
  shadowed: {shadowOffset: {width: 0, height: 1}},
  variant: {
    primary: {padding: a.tokens.space.s2},
    ghost: {padding: a.tokens.space.s1},
  },
  size: {sm: {minHeight: a.scaled(a.tokens.size.elementSm)}},
  border: {borderColor: a.border()},
}));

describe('createStyles', () => {
  it('keeps groups as lookup tables and leaves as styles', () => {
    expect(isStyleGroup({primary: {padding: 1}})).toBe(true);
    expect(isStyleGroup({padding: 1})).toBe(false);
    expect(isStyleGroup({shadowOffset: {width: 0, height: 1}})).toBe(false);
    expect(isStyleGroup({})).toBe(false);
    const tree = buildStyleTree({
      root: {padding: 2},
      variant: {a: {margin: 2}},
    });
    expect(tree.variant.a).toEqual({margin: 2});
  });

  it('reads the provider theme, text scale and contrast, and memoises per input', () => {
    const seen: Array<ReturnType<typeof useProbeStyles>> = [];
    function Probe() {
      seen.push(useProbeStyles());
      return null;
    }
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <AstryxProvider theme={neutralTheme} mode="light" textScaleOverride={2}>
          <Probe />
        </AstryxProvider>,
      );
    });
    const first = seen[seen.length - 1]!;
    expect(first.root.backgroundColor).toBe(neutralTheme.light.color.accent);
    expect(first.variant.primary.padding).toBe(neutralTheme.light.space.s2);
    expect(first.size.sm.minHeight).toBe(neutralTheme.light.size.elementSm * 2);
    expect(first.shadowed.shadowOffset).toEqual({width: 0, height: 1});
    act(() => {
      tree!.update(
        <AstryxProvider theme={neutralTheme} mode="light" textScaleOverride={2}>
          <Probe />
        </AstryxProvider>,
      );
    });
    expect(seen[seen.length - 1]).toBe(first);
    act(() => {
      tree!.update(
        <AstryxProvider theme={y2kTheme} mode="light" textScaleOverride={2}>
          <Probe />
        </AstryxProvider>,
      );
    });
    expect(seen[seen.length - 1]!.root.borderRadius).toBe(
      y2kTheme.light.radius.element,
    );
    act(() => tree!.unmount());
  });

  it('rebuilds when only the type scale changes (an override equal to the window font scale)', () => {
    const useType = createStyles(a => ({
      words: {fontSize: a.tokens.font.size.base * a.typeScale},
    }));
    const seen: number[] = [];
    function Probe() {
      seen.push(useType().words.fontSize as number);
      return null;
    }
    let tree: renderer.ReactTestRenderer | undefined;
    // React Native's Jest window reports fontScale 2, so textScale is 2 in both renders; typeScale goes 1 → 2.
    act(() => {
      tree = renderer.create(
        <AstryxProvider theme={neutralTheme} mode="light">
          <Probe />
        </AstryxProvider>,
      );
    });
    act(() => {
      tree!.update(
        <AstryxProvider theme={neutralTheme} mode="light" textScaleOverride={2}>
          <Probe />
        </AstryxProvider>,
      );
    });
    const unscaled = seen[0]!;
    expect(seen[seen.length - 1]).toBe(unscaled * 2);
    act(() => tree!.unmount());
  });

  it('rebuilds when Increase Contrast changes border()', async () => {
    const info = AccessibilityInfo as unknown as Record<string, unknown>;
    const original = info.isDarkerSystemColorsEnabled;
    info.isDarkerSystemColorsEnabled = jest.fn(() => Promise.resolve(true));
    const seen: string[] = [];
    function Probe() {
      seen.push(String(useProbeStyles().border.borderColor));
      return null;
    }
    try {
      await act(async () => {
        renderer.create(
          <AstryxProvider theme={neutralTheme} mode="light">
            <Probe />
          </AstryxProvider>,
        );
      });
      expect(seen[0]).toBe(neutralTheme.light.color.border);
      expect(seen[seen.length - 1]).toBe(
        neutralTheme.light.color.borderEmphasized,
      );
    } finally {
      info.isDarkerSystemColorsEnabled = original;
    }
  });

  it('builds a tree once per theme and shares it across instances', () => {
    let runs = 0;
    const useCounted = createStyles(a => {
      runs += 1;
      return {root: {padding: a.tokens.space.s2}};
    });
    const seen: object[] = [];
    function Probe() {
      seen.push(useCounted());
      return null;
    }
    const rows = Array.from({length: 20}, (_, index) => <Probe key={index} />);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <AstryxProvider theme={neutralTheme} mode="light">
          <>{rows}</>
        </AstryxProvider>,
      );
    });
    expect(runs).toBe(1);
    expect(new Set(seen).size).toBe(1);
    // A second theme beside the first: one more build, shared by its own rows.
    act(() => {
      tree!.update(
        <>
          <AstryxProvider theme={neutralTheme} mode="light">
            <>{rows}</>
          </AstryxProvider>
          <AstryxProvider theme={y2kTheme} mode="light">
            <>{rows}</>
          </AstryxProvider>
        </>,
      );
    });
    expect(runs).toBe(2);
    expect(new Set(seen).size).toBe(2);
    // The direction is one of the inputs: rows in an RTL subtree get their own tree, LTR rows keep theirs.
    act(() => {
      tree!.update(
        <AstryxProvider theme={neutralTheme} mode="light">
          <>{rows}</>
          <InternationalizationProvider locale="en-US" dir="rtl">
            <>{rows}</>
          </InternationalizationProvider>
        </AstryxProvider>,
      );
    });
    expect(runs).toBe(3);
    act(() => tree!.unmount());
  });

  it('shares one tree across instances outside a provider', () => {
    let runs = 0;
    const useCounted = createStyles(a => {
      runs += 1;
      return {root: {padding: a.tokens.space.s2}};
    });
    const seen: object[] = [];
    function Probe() {
      seen.push(useCounted());
      return null;
    }
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <>
          {Array.from({length: 20}, (_, index) => (
            <Probe key={index} />
          ))}
        </>,
      );
    });
    expect(runs).toBe(1);
    expect(new Set(seen).size).toBe(1);
    act(() => tree!.unmount());
  });
});
