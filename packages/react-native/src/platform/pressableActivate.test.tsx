// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * iOS assistive activation of the library's press targets: VoiceOver's double-tap and Full Keyboard Access's Space call
 * the focused element's `accessibilityActivate`, which React Native's new architecture answers only through
 * `onAccessibilityTap`. Every library Pressable carries one that runs its `onPress` (a disabled one none); on Android
 * nothing changes (TalkBack's double-tap goes through the press). Render-model facts; VoiceOver itself is not run here.
 */
import React from 'react';
import {Platform, Text} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID} from '../../test/tree';
import {AppShellContext} from '../AppShell/internal/context';
import {Button} from '../Button/Button';
import {PageDotsView} from '../Carousel/internal/pageDots';
import {DropdownMenu} from '../DropdownMenu/DropdownMenu';
import {IconButton} from '../IconButton/IconButton';
import {MobileNavToggle} from '../MobileNav/MobileNavToggle';
import {
  resetToggleOrigin,
  sideFromLastToggle,
} from '../MobileNav/internal/toggleOrigin';
import {MoreMenu} from '../MoreMenu/MoreMenu';
import {ToggleButton} from '../ToggleButton/ToggleButton';
import {Pressable} from './Pressable';

function withOS(os: 'ios' | 'android', run: () => void): void {
  const restore = jest.replaceProperty(Platform, 'OS', os);
  try {
    run();
  } finally {
    restore.restore();
  }
}

/** VoiceOver's double-tap on the element: its host's `onAccessibilityTap`. */
function activate(node: ReactTestInstance): void {
  const tap = node.props.onAccessibilityTap as (() => void) | undefined;
  expect(typeof tap).toBe('function');
  act(() => tap?.());
}

describe('iOS: a VoiceOver double-tap or Full Keyboard Access Space activates the target itself', () => {
  it('Pressable: onAccessibilityTap runs onPress; a caller’s own is kept; a disabled one has none', () => {
    withOS('ios', () => {
      const onPress = jest.fn();
      const tree = renderWithTheme(
        <Pressable testID="p" accessibilityRole="button" onPress={onPress}>
          <Text>Share</Text>
        </Pressable>,
      );
      activate(findByTestID(tree.root, 'p'));
      expect(onPress).toHaveBeenCalledTimes(1);

      const own = jest.fn();
      const mine = renderWithTheme(
        <Pressable testID="p" onPress={onPress} onAccessibilityTap={own} />,
      );
      activate(findByTestID(mine.root, 'p'));
      expect(own).toHaveBeenCalledTimes(1);
      expect(onPress).toHaveBeenCalledTimes(1);

      const off = renderWithTheme(
        <Pressable testID="p" onPress={onPress} disabled />,
      );
      expect(
        findByTestID(off.root, 'p').props.onAccessibilityTap,
      ).toBeUndefined();
    });
  });

  it('Button, IconButton and ToggleButton: the double-tap runs the button (a toggle flips); disabled or loading runs nothing', () => {
    withOS('ios', () => {
      const onClick = jest.fn();
      const button = renderWithTheme(
        <Button id="b" label="Share" onClick={onClick} />,
      );
      activate(findByTestID(button.root, 'b'));
      expect(onClick).toHaveBeenCalledTimes(1);

      const icon = renderWithTheme(
        <IconButton
          id="i"
          label="More options"
          icon="moreHorizontal"
          onClick={onClick}
        />,
      );
      activate(findByTestID(icon.root, 'i'));
      expect(onClick).toHaveBeenCalledTimes(2);

      const onPressedChange = jest.fn();
      const toggle = renderWithTheme(
        <ToggleButton
          id="t"
          label="Like"
          isPressed={false}
          onPressedChange={onPressedChange}
        />,
      );
      activate(findByTestID(toggle.root, 't'));
      expect(onPressedChange).toHaveBeenCalledWith(true);

      const disabled = renderWithTheme(
        <Button id="b" label="Share" onClick={onClick} isDisabled />,
      );
      const tap = findByTestID(disabled.root, 'b').props.onAccessibilityTap as
        (() => void) | undefined;
      act(() => tap?.());
      const loading = renderWithTheme(
        <Button id="b" label="Share" onClick={onClick} isLoading />,
      );
      activate(findByTestID(loading.root, 'b'));
      expect(onClick).toHaveBeenCalledTimes(2);
    });
  });

  it('DropdownMenu and MoreMenu triggers (the button look): the double-tap opens the menu; a disabled trigger does not', () => {
    withOS('ios', () => {
      const onOpenChange = jest.fn();
      const menu = renderWithTheme(
        <DropdownMenu
          id="m"
          button={{label: 'Actions'}}
          items={[{label: 'Edit'}]}
          onOpenChange={onOpenChange}
        />,
      );
      activate(findByTestID(menu.root, 'm'));
      expect(onOpenChange).toHaveBeenLastCalledWith(true);
      act(() => menu.unmount());

      const onMoreOpenChange = jest.fn();
      const more = renderWithTheme(
        <MoreMenu
          id="more"
          label="More options"
          items={[{label: 'Report'}]}
          onOpenChange={onMoreOpenChange}
        />,
      );
      activate(findByTestID(more.root, 'more'));
      expect(onMoreOpenChange).toHaveBeenLastCalledWith(true);
      act(() => more.unmount());

      const blocked = jest.fn();
      const off = renderWithTheme(
        <DropdownMenu
          id="m"
          button={{label: 'Actions', isDisabled: true}}
          items={[{label: 'Edit'}]}
          onOpenChange={blocked}
        />,
      );
      const tap = findByTestID(off.root, 'm').props.onAccessibilityTap as
        (() => void) | undefined;
      act(() => tap?.());
      expect(blocked).not.toHaveBeenCalled();
      act(() => off.unmount());
    });
  });
});

describe('iOS: a press that reads its touch answers the activation itself (an activation has no position)', () => {
  it('page dots (adjustable): the double-tap steps forward, as the increment action does; at the last page or disabled it does nothing', () => {
    withOS('ios', () => {
      const onChange = jest.fn();
      const dots = (page: number, isDisabled = false) =>
        renderWithTheme(
          <PageDotsView
            id="dots"
            inspectName="PageDots"
            page={page}
            totalPages={4}
            onChange={onChange}
            isDisabled={isDisabled}
          />,
        );
      activate(findByTestID(dots(2).root, 'dots'));
      expect(onChange).toHaveBeenLastCalledWith(3);
      activate(findByTestID(dots(4).root, 'dots'));
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(
        findByTestID(dots(2, true).root, 'dots').props.onAccessibilityTap,
      ).toBeUndefined();
    });
  });

  it('MobileNavToggle: the double-tap opens the drawer from the toggle’s side (its measured centre stands for the touch)', () => {
    withOS('ios', () => {
      resetToggleOrigin();
      const setMobileNavOpen = jest.fn();
      const tree = renderWithTheme(
        <AppShellContext.Provider
          value={{
            isMobile: true,
            hasMobileNav: true,
            isMobileNavOpen: false,
            setMobileNavOpen,
          }}>
          <MobileNavToggle id="toggle" />
        </AppShellContext.Provider>,
      );
      // The toggle measured at the window's right end (a trailing toggle).
      const node = findByTestID(tree.root, 'toggle');
      const owner = node.instance ? node : node.parent;
      (
        owner?.instance as {
          measureInWindow: (
            callback: (x: number, y: number, width: number) => void,
          ) => void;
        }
      ).measureInWindow = callback => callback(700, 0, 44);
      activate(node);
      expect(setMobileNavOpen).toHaveBeenCalledWith(true);
      expect(sideFromLastToggle(false)).toBe('end');
      act(() => tree.unmount());
    });
  });
});

describe('Android: nothing changes (TalkBack activates through the press)', () => {
  it('the library Pressable, a Button and a menu trigger carry no onAccessibilityTap', () => {
    withOS('android', () => {
      const tree = renderWithTheme(
        <>
          <Pressable testID="p" onPress={() => undefined} />
          <Button id="b" label="Share" onClick={() => undefined} />
          <DropdownMenu
            id="m"
            button={{label: 'Actions'}}
            items={[{label: 'Edit'}]}
          />
        </>,
      );
      for (const id of ['p', 'b', 'm']) {
        expect(
          findByTestID(tree.root, id).props.onAccessibilityTap,
        ).toBeUndefined();
      }
      act(() => tree.unmount());
    });
  });
});
