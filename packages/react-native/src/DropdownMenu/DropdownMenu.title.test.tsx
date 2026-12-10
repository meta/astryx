// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenu `triggerLook` (library addition: a title look for the
 * menu's trigger, not its own component): the title words in the navigation title type with a chevron, no fill, a
 * touch-floor target; the header role (the headings rotor) with the expanded state, the activate action and the menu
 * hint; DropdownMenu's rows opening from it; the large title; disabled; controlled.
 */
import React from 'react';
import {Dimensions, Platform} from 'react-native';
import {act} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {findByTestID, press} from '../../test/tree';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {textStyle} from '../theme/typography';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {DropdownMenu} from './DropdownMenu';

let a: Astryx;
function Probe(): null {
  a = useAstryx();
  return null;
}

describe('DropdownMenu triggerLook (a title that opens a menu)', () => {
  it('title: the words in the navigation title type with a chevron, no fill, at least the touch floor tall; a heading that keeps the expanded state and opens on activate', () => {
    const tree = renderWithTheme(
      <>
        <Probe />
        <DropdownMenu
          id="places"
          button={{label: 'Library'}}
          triggerLook="title"
          items={[{label: 'Created by me'}, {label: 'Shared with me'}]}
        />
      </>,
    );
    const trigger = findByTestID(tree.root, 'places');
    // The headings rotor finds it; the rest of a button stays.
    expect(trigger.props.accessibilityRole).toBe('header');
    expect(trigger.props.accessibilityLabel).toBe('Library');
    expect(trigger.props.accessibilityHint).toBe('Menu');
    expect(trigger.props.accessibilityState).toMatchObject({expanded: false});
    expect(trigger.props.accessibilityActions).toEqual([{name: 'activate'}]);
    expect(flattenedStyle(trigger).backgroundColor).toBeUndefined();
    expect(Number(flattenedStyle(trigger).minHeight)).toBeGreaterThanOrEqual(
      MIN_TOUCH_TARGET,
    );
    const words = trigger.findAll(
      node =>
        typeof node.type === 'string' && node.props.children === 'Library',
    )[0]!;
    // iOS: the inline title keeps its size at every text size (UINavigationBar's): the style is divided by the window's
    // font scale (React Native's Jest window reports 2), so it draws at the navigation title type.
    const {fontScale} = Dimensions.get('window');
    expect(
      (flattenedStyle(words).fontSize as number) *
        (Platform.OS === 'ios' ? fontScale : 1),
    ).toBeCloseTo(textStyle(a, {heading: 4}).fontSize as number, 2);
    // A screen reader's activate opens it, as a press does.
    act(() =>
      trigger.props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    expect(
      findByTestID(tree.root, 'places').props.accessibilityState,
    ).toMatchObject({expanded: true});
    expect(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityLabel === 'Shared with me',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('large-title draws the large title type; a disabled title opens nothing', () => {
    const tree = renderWithTheme(
      <>
        <Probe />
        <DropdownMenu
          id="t"
          button={{label: 'Library', isDisabled: true}}
          triggerLook="large-title"
          items={[{label: 'Created by me'}]}
        />
      </>,
    );
    const trigger = findByTestID(tree.root, 't');
    const words = trigger.findAll(
      node =>
        typeof node.type === 'string' && node.props.children === 'Library',
    )[0]!;
    expect(flattenedStyle(words).fontSize).toBe(
      textStyle(a, {heading: 1}).fontSize,
    );
    act(() => press(trigger));
    expect(findByTestID(tree.root, 't').props.accessibilityState).toMatchObject(
      {expanded: false, disabled: true},
    );
  });

  it('controlled: onOpenChange reports a press; the button look is unchanged by default', () => {
    const onOpenChange = jest.fn();
    const tree = renderWithTheme(
      <DropdownMenu
        id="t"
        button={{label: 'Library'}}
        triggerLook="title"
        isMenuOpen={false}
        onOpenChange={onOpenChange}
        items={[{label: 'Favorites'}]}
      />,
    );
    press(findByTestID(tree.root, 't'));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    const plain = renderWithTheme(
      <DropdownMenu
        id="b"
        button={{label: 'Actions'}}
        items={[{label: 'Edit'}]}
      />,
    );
    expect(
      flattenedStyle(findByTestID(plain.root, 'b')).backgroundColor,
    ).toBeDefined();
    expect(findByTestID(plain.root, 'b').props.accessibilityRole).toBe(
      'button',
    );
  });

  it('the app’s spoken name and hint reach the title trigger (React Native’s accessibilityLabel / accessibilityHint, as Button takes them): "Library, places"', () => {
    const tree = renderWithTheme(
      <DropdownMenu
        id="places"
        button={{
          label: 'Library',
          accessibilityLabel: 'Library, places',
          accessibilityHint: 'Shows the places',
        }}
        triggerLook="large-title"
        items={[{label: 'Created by me'}]}
      />,
    );
    const trigger = findByTestID(tree.root, 'places');
    expect(trigger.props).toMatchObject({
      accessibilityRole: 'header',
      accessibilityLabel: 'Library, places',
      accessibilityHint: 'Shows the places',
    });
    // Without them: the visible words and the catalog's menu word, as before.
    const plain = findByTestID(
      renderWithTheme(
        <DropdownMenu
          id="p2"
          button={{label: 'Library'}}
          triggerLook="title"
          items={[{label: 'A'}]}
        />,
      ).root,
      'p2',
    );
    expect(plain.props.accessibilityLabel).toBe('Library');
    expect(plain.props.accessibilityHint).toBe('Menu');
    // The button look takes them too.
    const button = findByTestID(
      renderWithTheme(
        <DropdownMenu
          id="b"
          button={{
            label: 'Sort',
            accessibilityLabel: 'Sort files',
            accessibilityHint: 'Changes the order',
          }}
          items={[{label: 'A'}]}
        />,
      ).root,
      'b',
    );
    expect(button.props).toMatchObject({
      accessibilityRole: 'button',
      accessibilityLabel: 'Sort files',
      accessibilityHint: 'Changes the order',
    });
  });
});
