// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * In the open package, a name that left the types reports like any other unknown name: the app root's former slot,
 * a media option's first name and a sheet option's first name. The suite runs in the open package only (its
 * Jest run); this source still takes those names, so its library project skips the suite.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {Text} from 'react-native';
import {NativePresentationHost} from '../../platform/src/presentation/NativePresentationHost';
import {resetUnknownPropsForTesting} from '../../platform/src/unknownProps';
import {themedElement} from '../../test/render';
import {AstryxAppRoot} from '../platform/AppRoot';
import {useAudioPlayer} from '../platform/media/useAudioPlayer';

let error: jest.SpyInstance;
beforeEach(() => {
  resetUnknownPropsForTesting();
  error = jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => error.mockRestore());

function mount(element: React.ReactElement): renderer.ReactTestRenderer {
  let tree: renderer.ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(themedElement(element));
  });
  return tree!;
}

const messages = (): string[] => error.mock.calls.map(call => String(call[0]));

test('AstryxAppRoot reports a `native` wrapper and still renders its children', () => {
  const Wrapper = ({children}: {children?: React.ReactNode}) => <>{children}</>;
  const tree = mount(
    <AstryxAppRoot {...({native: Wrapper} as object)}>
      <Text>child</Text>
    </AstryxAppRoot>,
  );
  expect(tree.root.findByType(Text).props.children).toBe('child');
  expect(messages()).toEqual([
    'Astryx: AstryxAppRoot takes no `native`; it is ignored.',
  ]);
  act(() => tree.unmount());
});

test('useAudioPlayer reports `background`', () => {
  function Probe(): null {
    useAudioPlayer({uri: 'https://example.com/a.mp3'}, {
      background: true,
    } as object);
    return null;
  }
  const tree = mount(<Probe />);
  expect(messages()).toContain(
    'Astryx: useAudioPlayer takes no `background`; it is ignored.',
  );
  act(() => tree.unmount());
});

test('PresentationHostView reports the sheet option `grabber`', () => {
  const tree = mount(
    <NativePresentationHost
      {...({
        kind: 'sheet',
        isPresented: false,
        estimatedSize: {width: 0, height: 0},
        onError: () => {},
        sheet: {grabber: true},
      } as unknown as React.ComponentProps<typeof NativePresentationHost>)}
    />,
  );
  expect(messages()).toContain(
    'Astryx: PresentationHostView sheet takes no `grabber`; it is ignored.',
  );
  act(() => tree.unmount());
});
