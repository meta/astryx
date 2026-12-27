// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AspectRatio. These tests check what the view tree sets (layout styles, props), not what a device lays out or what
 * VoiceOver or TalkBack read.
 */
import React from 'react';
import {StyleSheet} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectTwoThemes} from '../../test/themes';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {findByTestID, findByText} from '../../test/tree';
import {
  expectBaseProps,
  expectLayoutOnly,
  hostChildren,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  render,
} from '../Layout/__tests__/layoutTestUtils';
import {Section} from '../Section/Section';
import {Text} from '../Text/Text';
import {AspectRatio} from './AspectRatio';
import {ASPECT_RATIO_CONTRACT} from './AspectRatio.contract';
import {examples} from './AspectRatio.examples';

const slotOf = (host: ReactTestInstance) =>
  (StyleSheet.flatten(hostChildren(host)[0]?.props.style) ?? {}) as Record<
    string,
    unknown
  >;

describe('AspectRatio', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: ratio and children required; shape defaults to rectangle; fit unset', () => {
    expect(ASPECT_RATIO_CONTRACT.core.ratio?.required).toBe(true);
    expect(ASPECT_RATIO_CONTRACT.core.children?.required).toBe(true);
    expect(ASPECT_RATIO_CONTRACT.core.shape?.default).toBe('rectangle');
    expect(ASPECT_RATIO_CONTRACT.core.fit?.default).toBeUndefined();
  });

  it('takes the width from its container, derives the height from the ratio and clips', () => {
    const {style} = render(
      <AspectRatio id="x" ratio={16 / 9}>
        <Text>m</Text>
      </AspectRatio>,
    );
    expect(style()).toMatchObject({
      width: '100%',
      aspectRatio: 16 / 9,
      overflow: 'hidden',
    });
    expect(style().borderRadius).toBeUndefined();
  });

  it('ellipse clips to an oval (50 % radius per axis)', () => {
    expect(
      render(
        <AspectRatio id="x" ratio={2} shape="ellipse">
          <Text>m</Text>
        </AspectRatio>,
      ).style().borderRadius,
    ).toBe('50%');
  });

  it('the content slot fills the box; fit decides how children are placed in it', () => {
    const slot = (fit?: 'cover' | 'contain' | 'center') =>
      slotOf(
        render(
          <AspectRatio id="x" ratio={1} {...(fit ? {fit} : {})}>
            <Text>m</Text>
          </AspectRatio>,
        ).host(),
      );
    expect(slot()).toMatchObject({
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      end: 0,
    });
    expect(slot().alignItems).toBeUndefined();
    expect(slot('cover').alignItems).toBe('stretch');
    expect(slot('contain').alignItems).toBe('stretch');
    expect(slot('center')).toMatchObject({
      alignItems: 'center',
      justifyContent: 'center',
    });
  });

  it('renders words as body Text', () => {
    expect(
      findByText(
        render(
          <AspectRatio id="x" ratio={1}>
            16:9
          </AspectRatio>,
        ).tree.root,
        '16:9',
      ).type,
    ).toBe('Text');
  });

  it('base props: id → testID + nativeID on the box; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => (
      <AspectRatio {...base} ratio={1}>
        {child}
      </AspectRatio>
    ));
  });

  it('accessibility: adds no role and no name; the child carries them', () => {
    expectLayoutOnly(
      <AspectRatio id="x" ratio={1}>
        <Text>Poster</Text>
      </AspectRatio>,
    );
  });

  it('announces nothing', () => {
    expectNoAnnouncement(
      <AspectRatio ratio={1}>
        <Text>m</Text>
      </AspectRatio>,
      <AspectRatio ratio={2} shape="ellipse">
        <Text>m</Text>
      </AspectRatio>,
    );
  });

  it('draws no theme value of its own; renders with no provider', () => {
    // The box is layout only (ratio, clip, slot), identical under every theme; the themed part of a ratio box is its
    // child. The two-theme check runs on a Section holding one, to show the box passes theme values through untouched.
    expectTwoThemes(
      <Section id="x">
        <AspectRatio ratio={1}>
          <Text>m</Text>
        </AspectRatio>
      </Section>,
      root => [findByTestID(root, 'x')],
    );
    expectRendersWithoutProvider(
      <AspectRatio id="x" ratio={1}>
        <Text>m</Text>
      </AspectRatio>,
    );
  });
});
