// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BarButtonGroup. Render-model facts: the grouping rules (shared runs, spacers, prominent and
 * unshared items), one interactive glass capsule per shared run with the buttons inside it, the glass group, Android's
 * plain row in reading order. Not device feel.
 */
import React from 'react';
import {Platform} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {
  createRecordingPlatform,
  glassViews,
  itWithGlassView,
  RECORDED_GLASS_CONTAINER,
  RECORDED_MATERIAL,
  type RecordingPlatform,
} from '../../test/capabilities';
import {renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {findByTestID} from '../../test/tree';
import type {BarButtonItem} from '../BarButton/BarButton.contract';
import {AstryxCapabilitiesProvider} from '../platform/capabilities';
import {BarButtonGroup, barButtonRuns} from './BarButtonGroup';
import {BAR_BUTTON_GROUP_CONTRACT} from './BarButtonGroup.contract';
import {examples as groupExamples} from './BarButtonGroup.examples';

const byName = (root: ReactTestInstance, name: string) =>
  root.findAll(
    node => (node.type as {displayName?: string}).displayName === name,
  );
let recording: RecordingPlatform | null = null;
afterEach(() => {
  recording?.restore();
  recording = null;
});
/** The recording platform with its chrome glass views registered (the glass view is read once the platform root exports it). */
const withGlass = (node: React.ReactElement) => {
  recording?.restore();
  recording = createRecordingPlatform({glassView: true, glassContainer: true});
  return (
    <AstryxCapabilitiesProvider isHapticsEnabled={false}>
      {node}
    </AstryxCapabilitiesProvider>
  );
};
const withOS = <T,>(os: 'ios' | 'android', run: () => T): T => {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  const select = jest
    .spyOn(Platform, 'select')
    .mockImplementation(((spec: Record<string, unknown>) =>
      os in spec ? spec[os] : spec.default) as never);
  try {
    return run();
  } finally {
    select.mockRestore();
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
};
const noop = () => undefined;

describe('BarButtonGroup', () => {
  const ITEMS: BarButtonItem[] = [
    {id: 'a', label: 'A', icon: 'share', onClick: noop},
    {id: 'b', label: 'B', icon: 'heart', onClick: noop},
    {id: 'gap', type: 'spacer'},
    {id: 'c', label: 'C', icon: 'bell', onClick: noop},
    {id: 'd', label: 'D', icon: 'check', prominent: true, onClick: noop},
    {id: 'e', label: 'E', icon: 'pin', sharesBackground: false, onClick: noop},
    {id: 'f', label: 'F', icon: 'flag', onClick: noop},
    {id: 'g', label: 'G', icon: 'star', onClick: noop},
  ];

  it('renders every example and story under both modes and themes', () => {
    expect(renderEveryExample(groupExamples).length).toBe(
      4 * storyCount(groupExamples),
    );
    expect(BAR_BUTTON_GROUP_CONTRACT.core.items?.required).toBe(true);
  });

  it('runs: neighbours share; a spacer, a prominent or an unshared item splits; a shared run of one is its own button', () => {
    expect(
      barButtonRuns(ITEMS).map(run =>
        run.kind === 'shared'
          ? run.items.map(item => item.id).join('+')
          : `${run.kind}:${run.item.id}`,
      ),
    ).toEqual(['a+b', 'spacer:gap', 'own:c', 'own:d', 'own:e', 'f+g']);
  });

  it('iOS without the platform’s glass view: each shared run is one capsule with the material behind its buttons, all in the platform’s glass container', () => {
    withOS('ios', () => {
      const tree = renderWithTheme(
        withGlass(<BarButtonGroup id="g" items={ITEMS} />),
      );
      expect(byName(tree.root, RECORDED_GLASS_CONTAINER)).toHaveLength(1);
      if (glassViews(tree.root).length > 0) return;
      const materials = byName(tree.root, RECORDED_MATERIAL).map(
        node => node.props.testID as string,
      );
      expect(materials).toContain('g-capsule-0-material');
      expect(
        materials.filter(
          id => id === 'a-glass-material' || id === 'b-glass-material',
        ),
      ).toHaveLength(0);
    });
  });

  itWithGlassView(
    'iOS with glass: each shared run is one interactive glass capsule holding its buttons (no glass of their own), all in one glass group',
    () => {
      withOS('ios', () => {
        const tree = renderWithTheme(
          withGlass(<BarButtonGroup id="g" items={ITEMS} />),
        );
        const views = glassViews(tree.root);
        const capsule = views.find(
          node => node.props.testID === 'g-capsule-0',
        )!;
        expect(capsule.props.interactive).toBe(true);
        expect(
          capsule.findAll(
            node => node.props.testID === 'a' && typeof node.type === 'string',
          ),
        ).toHaveLength(1);
        expect(
          views.filter(
            node =>
              node.props.testID === 'a-glass' ||
              node.props.testID === 'b-glass',
          ),
        ).toHaveLength(0);
        // Own buttons keep their glass: c, d (prominent), e (unshared).
        expect(
          ['c-glass', 'd-glass', 'e-glass'].every(id =>
            views.some(node => node.props.testID === id),
          ),
        ).toBe(true);
        expect(byName(tree.root, RECORDED_GLASS_CONTAINER)).toHaveLength(1);
      });
    },
  );

  it('Android: the buttons in a row, no glass, in reading order', () => {
    withOS('android', () => {
      const tree: ReactTestRenderer = renderWithTheme(
        withGlass(<BarButtonGroup id="g" items={ITEMS} />),
      );
      expect(glassViews(tree.root)).toHaveLength(0);
      expect(byName(tree.root, RECORDED_GLASS_CONTAINER)).toHaveLength(0);
      const order = tree.root
        .findAll(
          node =>
            typeof node.type === 'string' &&
            node.props.accessibilityRole === 'button',
        )
        .map(node => node.props.accessibilityLabel as string);
      expect(order).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G']);
    });
  });

  it('a hidden item is left out (as a system bar removes it)', () => {
    expect(
      barButtonRuns([
        {id: 'a', label: 'A', icon: 'share', onClick: noop, hidden: true},
        {id: 'b', label: 'B', icon: 'heart', onClick: noop},
      ]).map(run => (run.kind === 'own' ? run.item.id : run.kind)),
    ).toEqual(['b']);
  });

  it('isHidden hides the group from screen readers', () => {
    const tree = renderWithTheme(
      <BarButtonGroup id="g" items={ITEMS.slice(0, 2)} isHidden />,
    );
    act(() => undefined);
    expect(findByTestID(tree.root, 'g').props.accessibilityElementsHidden).toBe(
      true,
    );
  });

  it('Large Content Viewer (iOS): each button in a group keeps it (its 44 pt target around a fixed drawing)', () => {
    const tree = renderWithTheme(
      <BarButtonGroup
        id="g"
        items={[
          {id: 'share', label: 'Share', icon: 'share', onClick: noop},
          {
            id: 'more',
            type: 'menu',
            label: 'More',
            icon: 'moreHorizontal',
            menu: [{label: 'Rename'}],
          },
        ]}
      />,
    );
    const named = (words: string) =>
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityLargeContentTitle === words &&
          node.props.accessibilityShowsLargeContentViewer === true,
      );
    expect(named('Share').length).toBeGreaterThan(0);
    expect(named('More').length).toBeGreaterThan(0);
  });
});
