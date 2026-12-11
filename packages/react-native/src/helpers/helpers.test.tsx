// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The accessibility and input helpers on the root API (src/helpers): each is imported from the root barrel, as an app
 * imports it, and exercised. `./internal` still exports the same functions until 0.8.0. These tests check what the view
 * tree and the helpers return, not what VoiceOver or TalkBack read.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import {AccessibilityInfo} from 'react-native';
import {
  composeLabel,
  createVelocityTracker,
  EN_US_STRINGS,
  Icon,
  setAccessibilityFocus,
  SurroundingText,
  Text,
  TextInput,
  useAnnounce,
  useAnnounceOnChange,
  type AnnounceFn,
  type InputHandle,
  type UseAnnounceOptions,
} from '../index';
import * as internal from '../internal';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {findByTestID, iconTint} from '../../test/tree';

describe('root helpers', () => {
  it('composeLabel joins the non-empty parts with the locale separator, in order', () => {
    expect(
      composeLabel(EN_US_STRINGS, [
        'Inbox',
        false,
        '  ',
        null,
        'Unread',
        undefined,
        ' 3 ',
      ]),
    ).toBe('Inbox, Unread, 3');
    expect(composeLabel({listSeparator: ' · '}, ['a', 'b'])).toBe('a · b');
    expect(composeLabel(EN_US_STRINGS, [])).toBe('');
  });

  it('setAccessibilityFocus sends the focus event for the view; a missing view does nothing', () => {
    const node = {_nativeTag: 7} as never;
    setAccessibilityFocus(node);
    setAccessibilityFocus(null);
    setAccessibilityFocus(undefined);
    expect(fakeAccessibilityInfo.focused).toEqual([node]);
  });

  it('createVelocityTracker reads the velocity over the recent window, and none from one coarse step', () => {
    const tracker = createVelocityTracker();
    tracker.add(0, 0, 0);
    tracker.add(0, 100, 50);
    expect(tracker.velocity()).toEqual({vx: 0, vy: 2});
    // Samples older than the window (100 ms) drop out: a pause then a short flick reads as the flick.
    tracker.add(0, 100, 400);
    tracker.add(0, 130, 420);
    expect(tracker.velocity()).toEqual({vx: 0, vy: 1.5});
    tracker.reset();
    tracker.add(0, 0, 0);
    tracker.add(0, 50, 5);
    expect(tracker.velocity()).toEqual({vx: 0, vy: 0});
    expect(createVelocityTracker(1000).velocity()).toEqual({vx: 0, vy: 0});
  });

  it('SurroundingText publishes a colour that Text and Icon take with color="inherit"', () => {
    const tree = renderWithTheme(
      <SurroundingText color="#abcdefff">
        <Text color="inherit" id="words">
          Saved
        </Text>
        <Icon icon="check" color="inherit" id="mark" />
      </SurroundingText>,
    );
    expect(flattenedStyle(findByTestID(tree.root, 'words')).color).toBe(
      '#abcdefff',
    );
    // The icon's glyph scene is painted with the owner's colour (Icon's own test reads it the same way).
    expect(iconTint(findByTestID(tree.root, 'mark'))).toBe('#abcdefff');
  });

  it('InputHandle types the ref an input forwards: focus, blur, isFocused', () => {
    const ref = React.createRef<InputHandle>();
    renderWithTheme(
      <TextInput label="Name" value="" onChange={() => undefined} ref={ref} />,
    );
    expect(typeof ref.current?.focus).toBe('function');
    expect(typeof ref.current?.blur).toBe('function');
    expect(typeof ref.current?.isFocused).toBe('function');
    act(() => ref.current?.blur());
    expect(ref.current?.isFocused()).toBe(false);
  });

  it("useAnnounce (core's shape) returns a stable announce: polite queues, assertive interrupts, blank says nothing", () => {
    const seen: AnnounceFn[] = [];
    function Probe() {
      seen.push(useAnnounce());
      return null;
    }
    const tree = renderWithTheme(<Probe />);
    act(() => tree.update(themedElement(<Probe />)));
    expect(seen).toHaveLength(2);
    expect(seen[1]).toBe(seen[0]);
    const announce = seen[0]!;
    act(() => announce('Token removed'));
    act(() => announce('Connection lost', 'assertive'));
    act(() => announce('   '));
    expect(fakeAccessibilityInfo.announcements).toEqual([
      'Token removed',
      'Connection lost',
    ]);
    const options = (
      AccessibilityInfo.announceForAccessibilityWithOptions as jest.Mock
    ).mock.calls.map(call => call[1]);
    expect(options).toEqual([{queue: true}, {queue: false}]);
  });

  it("useAnnounce takes core's options: hasReplace is accepted and changes nothing on native", () => {
    let announce: AnnounceFn | undefined;
    const replace: UseAnnounceOptions = {hasReplace: true};
    function Probe() {
      announce = useAnnounce(replace);
      return null;
    }
    renderWithTheme(<Probe />);
    act(() => announce!('First'));
    act(() => announce!('Second'));
    expect(fakeAccessibilityInfo.announcements).toEqual(['First', 'Second']);
  });

  it('useAnnounceOnChange speaks a message when it changes after mount, never at mount or again for the same words', () => {
    function Status({message}: {message?: string}) {
      useAnnounceOnChange(message);
      return null;
    }
    const tree = renderWithTheme(<Status message="Loaded" />);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    act(() => tree.update(themedElement(<Status message="Saved" />)));
    act(() => tree.update(themedElement(<Status message="Saved" />)));
    act(() => tree.update(themedElement(<Status />)));
    expect(fakeAccessibilityInfo.announcements).toEqual(['Saved']);
  });

  it('./internal keeps exporting the same functions until 0.8.0', () => {
    expect(internal.composeLabel).toBe(composeLabel);
    expect(internal.setAccessibilityFocus).toBe(setAccessibilityFocus);
    expect(internal.createVelocityTracker).toBe(createVelocityTracker);
    expect(internal.SurroundingText).toBe(SurroundingText);
    // `./internal`'s `useAnnounce` is the declarative hook under its old name (deprecated), not the root's.
    expect(internal.useAnnounce).toBe(useAnnounceOnChange);
    expect(internal.useAnnounceOnChange).toBe(useAnnounceOnChange);
    expect(internal.useAnnounce).not.toBe(useAnnounce);
  });
});
