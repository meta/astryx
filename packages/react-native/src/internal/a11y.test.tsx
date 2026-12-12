// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Tests of src/internal/a11y.ts, link.ts and tooltip.tsx. They check what the code asks React Native for (the
 * fake AccessibilityInfo records announcements), not what VoiceOver or TalkBack read.
 */
import React from 'react';
import {Linking, Pressable, Text, View} from 'react-native';
import type {HostInstance} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  AccessibilityFocusTargetContext,
  composeLabel,
  targetAuditRegistry,
  useAccessibilityFocus,
  useAccessibilityFocusReturn,
  useAccessibilityFocusTarget,
  useAnnounceOnChange,
  useTargetAudit,
} from './a11y';
import type {TargetAuditMeta} from './a11y';
import {LinkContext, useOpenURL} from './link';
import {TooltipHostContext, useTooltipTrigger} from './tooltip';
import type {TooltipHost} from './tooltip';

function mount(node: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(node);
  });
  return tree as ReactTestRenderer;
}

/**
 * React Native's Jest preset renders View and Pressable as mock class components whose measureInWindow never
 * calls back; this makes every such instance in the tree report a fixed rect.
 */
function stubMeasure(
  tree: ReactTestRenderer,
  width: number,
  height: number,
): void {
  for (const node of tree.root.findAll(
    n => n.instance != null && typeof n.instance.measureInWindow === 'function',
  )) {
    node.instance.measureInWindow = (
      callback: (x: number, y: number, w: number, h: number) => void,
    ) => callback(10, 20, width, height);
  }
}

describe('composeLabel', () => {
  const en = {listSeparator: ', '};
  it('joins non-empty parts in order with the locale separator', () => {
    expect(
      composeLabel(en, [
        'Inbox',
        false,
        null,
        undefined,
        '  ',
        ' 3 new ',
        'selected',
      ]),
    ).toBe('Inbox, 3 new, selected');
    expect(composeLabel({listSeparator: '、'}, ['a', 'b'])).toBe('a、b');
    expect(composeLabel(en, [])).toBe('');
  });
});

describe('useAnnounceOnChange', () => {
  function Status({
    message,
    priority,
  }: {
    message?: string;
    priority?: 'polite' | 'assertive';
  }) {
    useAnnounceOnChange(message, priority ? {priority} : undefined);
    return null;
  }

  it('never announces at mount', () => {
    mount(<Status message="Saved" />);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('announces once per change to non-empty words, never for the same words', () => {
    const tree = mount(<Status />);
    act(() => tree.update(<Status message="Saved" />));
    act(() => tree.update(<Status message="Saved" />));
    expect(fakeAccessibilityInfo.announcements).toEqual(['Saved']);
    act(() => tree.update(<Status message="" />));
    act(() => tree.update(<Status message="Saved" />));
    act(() => tree.update(<Status message="Failed" priority="assertive" />));
    expect(fakeAccessibilityInfo.announcements).toEqual([
      'Saved',
      'Saved',
      'Failed',
    ]);
  });

  it('queues polite messages and interrupts for assertive ones', () => {
    const {AccessibilityInfo} =
      jest.requireActual<typeof import('react-native')>('react-native');
    const tree = mount(<Status />);
    act(() => tree.update(<Status message="One" />));
    act(() => tree.update(<Status message="Two" priority="assertive" />));
    const calls = (
      AccessibilityInfo.announceForAccessibilityWithOptions as jest.Mock
    ).mock.calls;
    expect(calls).toEqual([
      ['One', {queue: true}],
      ['Two', {queue: false}],
    ]);
  });
});

describe('useTargetAudit / targetAuditRegistry', () => {
  function Target(meta: TargetAuditMeta) {
    const ref = React.useRef<HostInstance>(null);
    useTargetAudit(ref, meta);
    return <View ref={ref} />;
  }

  it('registers mounted targets, measures them, and forgets them on unmount', async () => {
    expect(targetAuditRegistry.size()).toBe(0);
    const hitSlop = {top: 2, bottom: 2, left: 0, right: 0};
    const tree = mount(
      <View>
        <Target component="Button" />
        <Target component="TextInput" part="clear" hitSlop={hitSlop} />
      </View>,
    );
    stubMeasure(tree, 44, 40);
    expect(targetAuditRegistry.size()).toBe(2);
    await expect(targetAuditRegistry.measureAll()).resolves.toEqual([
      {component: 'Button', width: 44, height: 40, hitSlop: undefined},
      {component: 'TextInput', part: 'clear', width: 44, height: 40, hitSlop},
    ]);
    act(() => tree.unmount());
    expect(targetAuditRegistry.size()).toBe(0);
  });

  it('skips targets with no host node', async () => {
    function Detached() {
      const ref = React.useRef<HostInstance>(null);
      useTargetAudit(ref, {component: 'Detached'});
      return null;
    }
    const tree = mount(<Detached />);
    expect(targetAuditRegistry.size()).toBe(1);
    await expect(targetAuditRegistry.measureAll()).resolves.toEqual([]);
    act(() => tree.unmount());
  });
});

describe('screen-reader focus', () => {
  // The views focus events were sent for, by testID (a host node mock, or a mocked composite view's own props).
  const focusedIDs = () =>
    (
      fakeAccessibilityInfo.focused as Array<{
        testID?: string;
        props?: {testID?: string};
      }>
    ).map(view => view.testID ?? view.props?.testID);
  // Library tests run on fake timers (jest.config.cjs): the focus event is sent in a timer task.
  const flush = () =>
    act(() => {
      jest.runOnlyPendingTimers();
    });
  const nodeMock = {
    createNodeMock: (element: React.ReactElement<{testID?: string}>) => ({
      testID: element.props.testID,
    }),
  };

  function Surface({isOpen}: {isOpen: boolean}) {
    const target = React.useRef<HostInstance>(null);
    const trigger = React.useRef<HostInstance>(null);
    useAccessibilityFocus(target, isOpen);
    useAccessibilityFocusReturn(trigger, isOpen);
    return (
      <View>
        <View ref={trigger} testID="trigger" />
        {isOpen ? <View ref={target} testID="first" /> : null}
      </View>
    );
  }

  it('useAccessibilityFocus sends a focus event for the view when it turns active; useAccessibilityFocusReturn refocuses the trigger on close, never at mount', async () => {
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<Surface isOpen={false} />, nodeMock);
    });
    flush();
    expect(focusedIDs()).toEqual([]);
    await act(async () => tree.update(<Surface isOpen />));
    flush();
    expect(focusedIDs()).toEqual(['first']);
    await act(async () => tree.update(<Surface isOpen={false} />));
    flush();
    expect(focusedIDs()).toEqual(['first', 'trigger']);
    act(() => tree.unmount());
  });

  it('AccessibilityFocusTargetContext hears the view a press control registers, and null on unmount', async () => {
    const heard: Array<{testID?: string; props?: {testID?: string}} | null> =
      [];
    function Control() {
      const ref = React.useRef<HostInstance>(null);
      useAccessibilityFocusTarget(ref);
      return <View ref={ref} testID="control" />;
    }
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <AccessibilityFocusTargetContext.Provider
          value={node => heard.push(node as {testID?: string} | null)}>
          <Control />
        </AccessibilityFocusTargetContext.Provider>,
        nodeMock,
      );
    });
    const ids = () =>
      heard.map(view =>
        view === null ? null : (view.testID ?? view.props?.testID),
      );
    expect(ids()).toEqual(['control']);
    act(() => tree.unmount());
    expect(ids()).toEqual(['control', null]);
  });
});

describe('useOpenURL', () => {
  function Opener({href}: {href: string}) {
    const open = useOpenURL();
    return <Pressable testID="open" onPress={() => open(href)} />;
  }

  it('opens through Linking.openURL by default', () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const tree = mount(<Opener href="https://example.com" />);
    act(() => tree.root.findByProps({testID: 'open'}).props.onPress());
    expect(openURL).toHaveBeenCalledWith('https://example.com');
    openURL.mockRestore();
  });

  it('routes through a provided opener and reports a failed open as a warning, not a throw', async () => {
    const openURL = jest.fn(() => Promise.reject(new Error('no handler')));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const tree = mount(
      <LinkContext.Provider value={{openURL}}>
        <Opener href="app://x" />
      </LinkContext.Provider>,
    );
    await act(async () => {
      tree.root.findByProps({testID: 'open'}).props.onPress();
    });
    expect(openURL).toHaveBeenCalledWith('app://x');
    expect(warn).toHaveBeenCalledWith(
      '[astryx/link] Could not open app://x: no handler',
    );
    warn.mockRestore();
  });

  it('refuses a destination the navigation rule rejects before any opener runs (default or provided)', () => {
    const linking = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const provided = jest.fn();
    const scriptURL = [' Java', 'Script:alert(1)'].join('');
    const bare = mount(<Opener href={scriptURL} />);
    act(() => bare.root.findByProps({testID: 'open'}).props.onPress());
    const routed = mount(
      <LinkContext.Provider value={{openURL: provided}}>
        <Opener href="data:text/html,<b>x</b>" />
      </LinkContext.Provider>,
    );
    act(() => routed.root.findByProps({testID: 'open'}).props.onPress());
    expect(linking).not.toHaveBeenCalled();
    expect(provided).not.toHaveBeenCalled();
    linking.mockRestore();
  });

  it('reports a synchronous throw the same way', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const tree = mount(
      <LinkContext.Provider
        value={{
          openURL: () => {
            throw new Error('bad');
          },
        }}>
        <Opener href="x" />
      </LinkContext.Provider>,
    );
    expect(() =>
      act(() => tree.root.findByProps({testID: 'open'}).props.onPress()),
    ).not.toThrow();
    expect(warn).toHaveBeenCalledWith('[astryx/link] Could not open x: bad');
    warn.mockRestore();
  });
});

describe('useTooltipTrigger', () => {
  function Trigger({words}: {words?: string}) {
    const ref = React.useRef<HostInstance>(null);
    const trigger = useTooltipTrigger(words, ref);
    return (
      <Pressable ref={ref} testID="trigger" {...trigger}>
        <Text>Info</Text>
      </Pressable>
    );
  }
  const host = (): TooltipHost & {show: jest.Mock; hide: jest.Mock} => ({
    show: jest.fn(),
    hide: jest.fn(),
  });

  it('returns no props without words', () => {
    const tree = mount(<Trigger />);
    const props = tree.root.findByProps({testID: 'trigger'}).props;
    expect(props.accessibilityHint).toBeUndefined();
    expect(props.onLongPress).toBeUndefined();
    expect(props.onPressOut).toBeUndefined();
  });

  it('puts the words in the hint, shows on long press at the anchor rect, hides on release', () => {
    const h = host();
    const tree = mount(
      <TooltipHostContext.Provider value={h}>
        <Trigger words="Copies the link" />
      </TooltipHostContext.Provider>,
    );
    stubMeasure(tree, 30, 30);
    const props = tree.root.findByProps({testID: 'trigger'}).props;
    expect(props.accessibilityHint).toBe('Copies the link');
    act(() => props.onPressOut());
    expect(h.hide).not.toHaveBeenCalled();
    act(() => props.onLongPress());
    expect(h.show).toHaveBeenCalledWith('Copies the link', {
      x: 10,
      y: 20,
      width: 30,
      height: 30,
    });
    act(() => props.onPressOut());
    expect(h.hide).toHaveBeenCalledTimes(1);
  });

  it('hides a showing tooltip when the trigger unmounts, and does nothing without a host', () => {
    const h = host();
    const tree = mount(
      <TooltipHostContext.Provider value={h}>
        <Trigger words="Hint" />
      </TooltipHostContext.Provider>,
    );
    stubMeasure(tree, 30, 30);
    act(() => tree.root.findByProps({testID: 'trigger'}).props.onLongPress());
    act(() => tree.unmount());
    expect(h.hide).toHaveBeenCalledTimes(1);
    const bare = mount(<Trigger words="Hint" />);
    stubMeasure(bare, 30, 30);
    expect(() =>
      act(() => bare.root.findByProps({testID: 'trigger'}).props.onLongPress()),
    ).not.toThrow();
  });
});
