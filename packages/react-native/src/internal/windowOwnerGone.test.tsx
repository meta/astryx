// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * No window outlives its owner, the render side: every drawn surface that opens a window of its own
 * (BottomSheet's drawn sheet with sibling windows and in the shared window, Dialog, AlertDialog, CommandPalette, Drawer)
 * unmounted while its window is up — at rest, while it enters, while it leaves — leaves no window element behind in the
 * app (no RN Modal, no modal-host window, no presentation host), and a press on the page still reaches the page. The
 * native half (a window UIKit keeps after its host left the tree) is ios/HostedTests/AstryxModalOwnerGoneTests.mm.
 */
import React from 'react';
import {Modal, Pressable, Text} from 'react-native';
import renderer, {act, type ReactTestRenderer} from 'react-test-renderer';
import {themedElement} from '../../test/render';
import {mockPresentationHost} from '../../platform/src/testing';
import type {PresentationHostMock} from '../../platform/src/testing';
import {AlertDialog} from '../AlertDialog/AlertDialog';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {CommandPalette} from '../CommandPalette/CommandPalette';
import {commandSource} from '../CommandPalette/internal/samples';
import {Dialog} from '../Dialog/Dialog';
import {Drawer} from '../Drawer/Drawer';

jest.mock('./nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const noop = () => undefined;

type Surface = {
  name: string;
  siblingWindows?: boolean;
  render: (isOpen: boolean) => React.ReactElement;
};

const SURFACES: Surface[] = [
  {
    name: 'BottomSheet (sibling windows)',
    siblingWindows: true,
    render: isOpen => (
      <BottomSheet id="s" label="Save" isOpen={isOpen} onOpenChange={noop}>
        <Text>Saved</Text>
      </BottomSheet>
    ),
  },
  {
    name: 'BottomSheet (one shared window)',
    render: isOpen => (
      <BottomSheet id="s" label="Save" isOpen={isOpen} onOpenChange={noop}>
        <Text>Saved</Text>
      </BottomSheet>
    ),
  },
  {
    name: 'Dialog',
    render: isOpen => (
      <Dialog id="d" isOpen={isOpen} onOpenChange={noop}>
        <Text>Body</Text>
      </Dialog>
    ),
  },
  {
    name: 'AlertDialog',
    render: isOpen => (
      <AlertDialog
        id="a"
        isOpen={isOpen}
        onOpenChange={noop}
        onAction={noop}
        title="Delete item?"
        description="Gone for good."
        actionLabel="Delete"
      />
    ),
  },
  {
    name: 'CommandPalette',
    render: isOpen => (
      <CommandPalette
        id="p"
        isOpen={isOpen}
        onOpenChange={noop}
        searchSource={commandSource}
      />
    ),
  },
  {
    name: 'Drawer',
    render: isOpen => (
      <Drawer id="r" label="Details" isOpen={isOpen} onOpenChange={noop}>
        <Text>Body</Text>
      </Drawer>
    ),
  },
];

let presentation: PresentationHostMock | undefined;
let tree: ReactTestRenderer | undefined;
const pagePresses = jest.fn();

afterEach(() => {
  act(() => tree?.unmount());
  tree = undefined;
  presentation?.restore();
  presentation = undefined;
  pagePresses.mockReset();
});

/** The app: a page with a button, and the surface while its owner is mounted. */
function app(surface: Surface, owner: {mounted: boolean; isOpen: boolean}) {
  return themedElement(
    <>
      <Pressable
        testID="page-button"
        accessibilityRole="button"
        onPress={pagePresses}>
        <Text>New</Text>
      </Pressable>
      {owner.mounted ? surface.render(owner.isOpen) : null}
    </>,
  );
}

function render(surface: Surface, owner: {mounted: boolean; isOpen: boolean}) {
  act(() => {
    if (tree) {
      tree.update(app(surface, owner));
    } else {
      tree = renderer.create(app(surface, owner));
    }
  });
}

/** Every window element left in the app: RN Modals, modal-host windows and presentation hosts. */
function windowsLeft(): number {
  const root = tree!.root;
  const modals = root.findAllByType(Modal);
  const hosts = root.findAll(
    node =>
      typeof node.type === 'string' &&
      (node.props.testID === 'astryx-modal-window' ||
        /AstryxModalHost|AstryxPresentationHost/.test(node.type)),
  );
  return modals.length + hosts.length;
}

function expectPageUncovered() {
  expect(windowsLeft()).toBe(0);
  const button = tree!.root.findAll(
    node =>
      node.props.testID === 'page-button' &&
      typeof node.props.onPress === 'function',
  )[0]!;
  act(() => button.props.onPress({nativeEvent: {}}));
  expect(pagePresses).toHaveBeenCalledTimes(1);
}

describe.each(SURFACES.map(surface => [surface.name, surface] as const))(
  '%s',
  (_name, surface) => {
    beforeEach(() => {
      if (surface.siblingWindows) {
        presentation = mockPresentationHost({kinds: [], siblingWindows: true});
      }
    });

    it('unmounted while open (at rest): no window left, the page takes presses', () => {
      render(surface, {mounted: true, isOpen: true});
      act(() => jest.runAllTimers());
      expect(windowsLeft()).toBeGreaterThan(0);
      render(surface, {mounted: false, isOpen: true});
      act(() => jest.runAllTimers());
      expectPageUncovered();
    });

    it('unmounted while entering: no window left, the page takes presses', () => {
      render(surface, {mounted: true, isOpen: false});
      render(surface, {mounted: true, isOpen: true});
      expect(windowsLeft()).toBeGreaterThan(0);
      render(surface, {mounted: false, isOpen: true});
      act(() => jest.runAllTimers());
      expectPageUncovered();
    });

    it('unmounted while leaving: no window left, the page takes presses', () => {
      render(surface, {mounted: true, isOpen: true});
      act(() => jest.runAllTimers());
      render(surface, {mounted: true, isOpen: false});
      expect(windowsLeft()).toBeGreaterThan(0);
      render(surface, {mounted: false, isOpen: false});
      act(() => jest.runAllTimers());
      expectPageUncovered();
    });
  },
);

describe('the shared window (no sibling windows): a sheet whose owner unmounts leaves the window of another', () => {
  function two(owner: {aMounted: boolean; bMounted: boolean; b: boolean}) {
    return themedElement(
      <>
        {owner.aMounted ? (
          <BottomSheet id="a" label="A" isOpen onOpenChange={noop}>
            <Text testID="a-body">A</Text>
          </BottomSheet>
        ) : null}
        {owner.bMounted ? (
          <BottomSheet id="b" label="B" isOpen={owner.b} onOpenChange={noop}>
            <Text testID="b-body">B</Text>
          </BottomSheet>
        ) : null}
      </>,
    );
  }
  const bodies = (id: string) =>
    tree!.root.findAll(
      node => node.props.testID === id && typeof node.type === 'string',
    ).length;
  const visibleModals = () =>
    tree!.root.findAllByType(Modal).filter(modal => modal.props.visible);

  it('the hosting sheet unmounts while the other is up: the other keeps one window, with its content alone', () => {
    act(() => {
      tree = renderer.create(two({aMounted: true, bMounted: true, b: true}));
    });
    act(() => jest.runAllTimers());
    expect(visibleModals()).toHaveLength(1);
    act(() => tree!.update(two({aMounted: false, bMounted: true, b: true})));
    act(() => jest.runAllTimers());
    expect(bodies('a-body')).toBe(0);
    expect(bodies('b-body')).toBe(1);
    expect(visibleModals()).toHaveLength(1);
  });

  it('a published sheet’s owner unmounts while the host is up: its content leaves the host’s window', () => {
    act(() => {
      tree = renderer.create(two({aMounted: true, bMounted: true, b: false}));
    });
    act(() => jest.runAllTimers());
    // B opens after A: A hosts the window, B is published into it.
    act(() => tree!.update(two({aMounted: true, bMounted: true, b: true})));
    act(() => jest.runAllTimers());
    expect(bodies('b-body')).toBe(1);
    act(() => tree!.update(two({aMounted: true, bMounted: false, b: true})));
    act(() => jest.runAllTimers());
    expect(bodies('b-body')).toBe(0);
    expect(bodies('a-body')).toBe(1);
    expect(visibleModals()).toHaveLength(1);
  });
});
