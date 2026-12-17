// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Names the package does not take are refused loudly: in development, a value of a public type that carries one of them
 * (platform/src/unsupportedNames.generated.ts) reports it once with `console.error`, naming what to use instead.
 * scripts/unsupported-names.test.mjs type-checks the same names and checks that each type is read where the package
 * takes it.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';
import {
  reportUnsupportedCall,
  reportUnsupportedNames,
  reportUnsupportedValues,
  resetUnsupportedNamesForTesting,
} from '../../platform/src/unsupportedNames';
import {
  UNSUPPORTED_MEMBERS,
  UNSUPPORTED_VALUES,
} from '../../platform/src/unsupportedNames.generated';
import {toNativeMenu} from '../../platform/src/menu/toNative';
import type {SystemMenuAction} from '../../platform/src/menu/types';
import {mockPlatform} from '../../platform/src/testing';
import type {PlatformMocks} from '../../platform/src/testing';
import {AstryxAppRoot} from '../platform/AppRoot';
import {useDragOwner} from '../platform/dragOwner';
import {useMediaPlayer} from '../platform/media/useAudioPlayer';
import type {MediaPlayerOptions} from '../../platform/src/media/types';
import {NativeWebView} from '../../platform/src/web/NativeWebView';
import {NativeTextField} from '../../platform/src/controls/NativeTextInput';
import type {DragOwnerOptions} from '../platform/dragOwner';

let error: jest.SpyInstance;
beforeEach(() => {
  resetUnsupportedNamesForTesting();
  error = jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  error.mockRestore();
});

const members = Object.entries(UNSUPPORTED_MEMBERS).flatMap(([type, names]) =>
  Object.entries(names).map(([name, instead]) => ({type, name, instead})),
);
const values = Object.entries(UNSUPPORTED_VALUES).flatMap(([type, byMember]) =>
  Object.entries(byMember).flatMap(([member, list]) =>
    list.map(value => ({type, member, value})),
  ),
);

test('the tables list names', () => {
  expect(members.length).toBeGreaterThan(0);
  expect(values.length).toBeGreaterThan(0);
});

describe.each(members)('$type.$name', ({type, name, instead}) => {
  test('reports once, naming what to use', () => {
    reportUnsupportedNames(type, {[name]: true});
    reportUnsupportedNames(type, {[name]: true});
    expect(error).toHaveBeenCalledTimes(1);
    const message = String(error.mock.calls[0]?.[0]);
    expect(message).toContain(`${type} has no \`${name}\``);
    if (instead) {
      expect(message).toContain(instead);
    }
  });
});

describe.each(values)('$type.$member = $value', ({type, member, value}) => {
  test('reports once', () => {
    reportUnsupportedValues(type, {[member]: value});
    reportUnsupportedValues(type, {[member]: value});
    expect(error).toHaveBeenCalledTimes(1);
  });
});

test('an undefined value passes nothing', () => {
  const [first] = members;
  reportUnsupportedNames(first!.type, {[first!.name]: undefined});
  expect(error).not.toHaveBeenCalled();
});

test('a call form reports once, and says it still works', () => {
  reportUnsupportedCall('Example.call', 'Pass one options object.');
  reportUnsupportedCall('Example.call', 'Pass one options object.');
  expect(error).toHaveBeenCalledTimes(1);
  expect(String(error.mock.calls[0]?.[0])).toContain('it still works');
});

test('the app root reports a slot it does not take, and still renders its children', () => {
  const Wrapper = ({children}: {children?: React.ReactNode}) => <>{children}</>;
  const props = {native: Wrapper} as unknown as React.ComponentProps<
    typeof AstryxAppRoot
  >;
  let tree: renderer.ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      <AstryxAppRoot {...props}>
        <Text>content</Text>
      </AstryxAppRoot>,
    );
  });
  expect(tree!.root.findByType(Text).props.children).toBe('content');
  const reported = error.mock.calls.some(call =>
    String(call[0]).includes('AstryxAppRootProps has no `native`'),
  );
  expect(reported).toBe(true);
  act(() => tree!.unmount());
});

test('a menu node is checked against the type its `type` names, once', () => {
  const action = {type: 'action', id: 'a', title: 'A', disabled: true};
  toNativeMenu({title: 'Menu', children: [action as SystemMenuAction]});
  const messages = error.mock.calls.map(call => String(call[0]));
  expect(messages).toEqual([
    expect.stringContaining('SystemMenuAction has no `disabled`'),
  ]);
});

test('useDragOwner reports a dropped option', () => {
  function Probe(): null {
    useDragOwner({
      owns: {},
      isBackSwipeAllowed: true,
    } as unknown as DragOwnerOptions);
    return null;
  }
  let tree: renderer.ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(<Probe />);
  });
  act(() => tree!.unmount());
  const reported = error.mock.calls.some(call =>
    String(call[0]).includes('DragOwnerOptions has no `isBackSwipeAllowed`'),
  );
  expect(reported).toBe(true);
});

test('mockPlatform reports a dropped key', () => {
  // The double knows no such key either, and stops on it after the report.
  expect(() =>
    mockPlatform({native: {}} as unknown as PlatformMocks),
  ).toThrow();
  const reported = error.mock.calls.some(call =>
    String(call[0]).includes('PlatformMocks has no `native`'),
  );
  expect(reported).toBe(true);
});

test('the media hooks report a dropped option before they rebuild the options', () => {
  function Probe(): null {
    useMediaPlayer(null, null, {
      background: true,
    } as unknown as MediaPlayerOptions);
    return null;
  }
  let tree: renderer.ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(<Probe />);
  });
  act(() => tree!.unmount());
  const reported = error.mock.calls.some(call =>
    String(call[0]).includes('MediaPlayerOptions has no `background`'),
  );
  expect(reported).toBe(true);
});

test('an absent web view and text field still report a dropped prop', () => {
  const handleRef = React.createRef<never>();
  let tree: renderer.ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      <>
        <NativeWebView
          {...({
            source: {uri: 'https://example.com/'},
            handleRef,
          } as unknown as React.ComponentProps<typeof NativeWebView>)}
        />
        <NativeTextField
          {...({
            value: '',
            onChangeText: () => {},
            handleRef,
          } as unknown as React.ComponentProps<typeof NativeTextField>)}
        />
      </>,
    );
  });
  act(() => tree!.unmount());
  const messages = error.mock.calls.map(call => String(call[0]));
  expect(
    messages.some(message =>
      message.includes('NativeWebViewProps has no `handleRef`'),
    ),
  ).toBe(true);
  expect(
    messages.some(message =>
      message.includes('NativeTextFieldProps has no `handleRef`'),
    ),
  ).toBe(true);
});
