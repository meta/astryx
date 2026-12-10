// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DrawerHeader. These tests check what the view tree sets (styles, slots, accessibility properties, callbacks), not
 * what VoiceOver or TalkBack read or what a device draws. The row itself is Dialog/internal/HeaderFrame, covered in
 * depth by DialogHeader's tests; these cover DrawerHeader's own contract and defaults.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, press, queryByTestID} from '../../test/tree';
import {EN_US_STRINGS} from '../i18n/strings';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {DrawerHeader, type DrawerHeaderProps} from './DrawerHeader';
import {DRAWER_HEADER_CONTRACT} from './DrawerHeader.contract';
import {examples} from './DrawerHeader.examples';
import {HEADER_DIVIDER_WIDTH} from '../Dialog/DialogHeader.styles';

const light = neutralTheme.light;
const mount = (props: Partial<DrawerHeaderProps> = {}) =>
  renderWithTheme(<DrawerHeader id="h" title="Host details" {...props} />);
const row = (tree: ReactTestRenderer) => findByTestID(tree.root, 'h');

describe('DrawerHeader', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: title required; no documented hasDivider default (core: the parent Layout’s); override A5', () => {
    expect(DRAWER_HEADER_CONTRACT.core.title?.required).toBe(true);
    expect(DRAWER_HEADER_CONTRACT.core.hasDivider?.default).toBeUndefined();
    expect(DRAWER_HEADER_CONTRACT.typeOverrides).toEqual(['onOpenChange']);
    expect(DrawerHeader.astryxPart).toBe('DrawerHeader');
  });

  it('title is a header, subtitle supporting text; an omitted hasDivider draws the divider', () => {
    const tree = mount({subtitle: 'us-east-1'});
    expectAccessible(findByText(tree.root, 'Host details'), {role: 'header'});
    expect(flattenedStyle(findByText(tree.root, 'us-east-1')).color).toBe(
      light.color.textSecondary,
    );
    expect(flattenedStyle(row(tree)).borderBottomWidth).toBe(
      HEADER_DIVIDER_WIDTH,
    );
    expect(
      flattenedStyle(row(mount({hasDivider: false}))).borderBottomWidth,
    ).toBeUndefined();
  });

  it('close button with onOpenChange calls it with false; none without; compensation per axis', () => {
    expect(queryByTestID(mount().root, 'h-close')).toBeNull();
    const onOpenChange = jest.fn();
    const tree = mount({onOpenChange, endContentEdgeCompensation: 'inline'});
    expectAccessible(findByTestID(tree.root, 'h-close'), {
      label: EN_US_STRINGS.close,
    });
    press(findByTestID(tree.root, 'h-close'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(flattenedStyle(findByTestID(tree.root, 'h-end')).marginEnd).toBe(
      -light.space.s1_5,
    );
  });

  it('base props on the row; announces nothing', () => {
    const tree = mount({isHidden: true});
    expect(row(tree).props.nativeID).toBe('h');
    expect(flattenedStyle(row(tree)).display).toBe('none');
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(<DrawerHeader id="h" title="T" subtitle="S" />, root => [
      findByTestID(root, 'h'),
      findByText(root, 'T'),
      findByText(root, 'S'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(<DrawerHeader id="h" title="T" />);
    });
    expect(findByTestID(bare.root, 'h')).toBeTruthy();
  });
});
