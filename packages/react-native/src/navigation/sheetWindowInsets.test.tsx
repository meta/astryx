// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * A sheet opened inside a screen whose host pads its sides natively (`safeAreaEdges`) spans the whole window: its
 * content reads the window's insets (`useInsets()`, `useSafeAreaInsets()`), not the padded screen's zeroed sides.
 * Render-model facts (the contexts the content reads), not what a device draws.
 */
import React from 'react';
import {StyleSheet, Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {
  SafeAreaInsetsContext,
  useSafeAreaInsets,
} from '../../platform/src/safeArea/index';
import {themedElement} from '../../test/render';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {Dialog} from '../Dialog/Dialog';
import {Drawer} from '../Drawer/Drawer';
import {Lightbox} from '../Lightbox/Lightbox';
import {findByTestID} from '../../test/tree';
import {InsetsProvider, useInsets} from '../platform/insets';
import {ScreenInsetsProvider} from './core/insets';

jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));
jest.useFakeTimers();

const WINDOW = {top: 0, right: 84, bottom: 34, left: 0};

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});

describe("sheets restore the window's insets inside a natively padded screen", () => {
  it("the page reads 0 on the padded side; the sheet's content reads the window's 84", () => {
    const seen: Record<string, {insets: number; safeArea: number}> = {};
    function Probe({name}: {name: string}) {
      seen[name] = {
        insets: useInsets().right,
        safeArea: useSafeAreaInsets().right,
      };
      return <Text>{name}</Text>;
    }
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        themedElement(
          <InsetsProvider insets={WINDOW}>
            <SafeAreaInsetsContext.Provider value={WINDOW}>
              <ScreenInsetsProvider
                base={WINDOW}
                paddedEdges={['left', 'right']}>
                <Probe name="page" />
                <BottomSheet
                  id="s"
                  label="Attach"
                  height="tall"
                  isOpen
                  onOpenChange={() => undefined}>
                  <Probe name="sheet" />
                </BottomSheet>
              </ScreenInsetsProvider>
            </SafeAreaInsetsContext.Provider>
          </InsetsProvider>,
        ),
      );
    });
    mounted.push(tree!);
    act(() => jest.runAllTimers());
    expect(seen.page).toEqual({insets: 0, safeArea: 0});
    expect(seen.sheet).toEqual({insets: 84, safeArea: 84});
  });

  it('outside any padded screen nothing changes: the sheet reads the same insets as the page', () => {
    const seen: Record<string, number> = {};
    function Probe({name}: {name: string}) {
      seen[name] = useInsets().right;
      return null;
    }
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        themedElement(
          <InsetsProvider insets={WINDOW}>
            <Probe name="page" />
            <BottomSheet
              id="s2"
              label="Attach"
              height="tall"
              isOpen
              onOpenChange={() => undefined}>
              <Probe name="sheet" />
            </BottomSheet>
          </InsetsProvider>,
        ),
      );
    });
    mounted.push(tree!);
    act(() => jest.runAllTimers());
    expect(seen).toEqual({page: 84, sheet: 84});
  });
});

describe("full-window Modals restore the window's insets inside a natively padded screen", () => {
  function padded(child: React.ReactElement): ReactTestRenderer {
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        themedElement(
          <InsetsProvider insets={WINDOW}>
            <SafeAreaInsetsContext.Provider value={WINDOW}>
              <ScreenInsetsProvider
                base={WINDOW}
                paddedEdges={['left', 'right']}>
                {child}
              </ScreenInsetsProvider>
            </SafeAreaInsetsContext.Provider>
          </InsetsProvider>,
        ),
      );
    });
    mounted.push(tree!);
    act(() => jest.runAllTimers());
    return tree!;
  }
  function Probe({
    onRead,
  }: {
    onRead: (right: {insets: number; safeArea: number}) => void;
  }) {
    onRead({insets: useInsets().right, safeArea: useSafeAreaInsets().right});
    return null;
  }

  it("Dialog (ModalHost): its content reads the window's 84", () => {
    let read: {insets: number; safeArea: number} | null = null;
    padded(
      <Dialog id="d" isOpen onOpenChange={() => undefined}>
        <Probe
          onRead={value => {
            read = value;
          }}
        />
      </Dialog>,
    );
    expect(read).toEqual({insets: 84, safeArea: 84});
  });

  it("Drawer (scrimmed): its content reads the window's 84", () => {
    let read: {insets: number; safeArea: number} | null = null;
    padded(
      <Drawer id="dr" label="Details" isOpen onOpenChange={() => undefined}>
        <Probe
          onRead={value => {
            read = value;
          }}
        />
      </Drawer>,
    );
    expect(read).toEqual({insets: 84, safeArea: 84});
  });

  it("Lightbox: the viewer pads by the window's 84, not the padded screen's 0", () => {
    const tree = padded(
      <Lightbox
        id="l"
        isOpen
        onOpenChange={() => undefined}
        media={[{src: 'https://example.com/a.jpg', alt: 'A'}]}
      />,
    );
    expect(
      StyleSheet.flatten(findByTestID(tree.root, 'l').props.style),
    ).toMatchObject({paddingRight: 84});
  });
});
