// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ModalWindow (internal/modalWindow): the modal drawn surfaces take the presentation host's over-full-screen container
 * where a host builds it, else an RN `Modal` as before; the window carries its own layer host. Render-model facts (what
 * the views are given), not what UIKit draws; the presentation itself is the simulator capture's.
 */
import React from 'react';
import {Modal, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {themedElement} from '../../test/render';
import {AlertDialog} from '../AlertDialog/AlertDialog';
import {Dialog} from '../Dialog/Dialog';
import {Drawer} from '../Drawer/Drawer';
import {LayerProvider} from '../Layer/LayerProvider';
import {
  PresentationHostProvider,
  type PresentationHost,
  type PresentationHostProps,
  type PresentationKind,
} from '../platform/presentationHost';
import {Toast} from '../Toast/Toast';
import {hostAnimation} from './modalWindow';

jest.mock('./nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const seen: PresentationHostProps[] = [];
function MockHost(props: PresentationHostProps): React.JSX.Element {
  seen.push(props);
  return <View testID="mock-window-host">{props.children}</View>;
}
const host = (
  kinds: ReadonlyArray<PresentationKind> = ['sheet', 'overFullScreen'],
): PresentationHost => ({
  isAvailable: () => true,
  version: () => null,
  supports: kind => kinds.includes(kind),
  component: MockHost,
});
const last = () => seen[seen.length - 1]!;

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  seen.length = 0;
});

function mount(
  element: React.ReactElement,
  provided: PresentationHost | null = host(),
): ReactTestRenderer {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      themedElement(
        <PresentationHostProvider host={provided}>
          {element}
        </PresentationHostProvider>,
      ),
    );
  });
  mounted.push(tree);
  return tree;
}
const hostNode = (tree: ReactTestRenderer): ReactTestInstance | undefined =>
  tree.root.findAll(
    node =>
      node.props.testID === 'mock-window-host' && typeof node.type === 'string',
  )[0];
const modals = (tree: ReactTestRenderer) => tree.root.findAllByType(Modal);

describe('the modal window: the presentation host where it builds overFullScreen', () => {
  it("Dialog presents its scrim and panel in the host's over-full-screen container, modal, dismissable, fading", () => {
    const onOpenChange = jest.fn();
    const tree = mount(
      <Dialog id="d" isOpen onOpenChange={onOpenChange}>
        <Text>Body</Text>
      </Dialog>,
    );
    expect(modals(tree)).toHaveLength(0);
    expect(last()).toMatchObject({
      kind: 'overFullScreen',
      isPresented: true,
      isModal: true,
      canDismiss: true,
      animation: 'fade',
    });
    expect(
      hostNode(tree)!.findAll(node => node.props.testID === 'd-modal-scrim')
        .length,
    ).toBeGreaterThan(0);
    // The host's escape (one the content did not handle) closes it.
    act(() => last().onUserDismiss({reason: 'escape'}));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('a required Dialog cannot be dismissed through the host', () => {
    mount(
      <Dialog isOpen purpose="required" onOpenChange={() => undefined}>
        <Text>Body</Text>
      </Dialog>,
    );
    expect(last().canDismiss).toBe(false);
  });

  it('stays mounted after it closes until the host reports it left (the fade-out keeps its content)', () => {
    const dialog = (isOpen: boolean) => (
      <PresentationHostProvider host={host()}>
        <Dialog isOpen={isOpen} onOpenChange={() => undefined}>
          <Text>Body</Text>
        </Dialog>
      </PresentationHostProvider>
    );
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(themedElement(dialog(true)));
    });
    mounted.push(tree);
    act(() => tree.update(themedElement(dialog(false))));
    expect(hostNode(tree)).toBeDefined();
    expect(last().isPresented).toBe(false);
    act(() => last().onDismissed({}));
    expect(hostNode(tree)).toBeUndefined();
  });

  it('AlertDialog and the modal Drawer take it too (the Drawer animates itself: no window animation)', () => {
    const alert = mount(
      <AlertDialog
        isOpen
        onOpenChange={() => undefined}
        title="Delete?"
        description="It cannot be undone."
        actionLabel="Delete"
        onAction={() => undefined}
      />,
    );
    expect(modals(alert)).toHaveLength(0);
    expect(last()).toMatchObject({kind: 'overFullScreen', animation: 'fade'});
    seen.length = 0;
    const drawer = mount(
      <Drawer isOpen onOpenChange={() => undefined} label="Filters">
        <Text>Body</Text>
      </Drawer>,
    );
    expect(modals(drawer)).toHaveLength(0);
    expect(last()).toMatchObject({
      kind: 'overFullScreen',
      animation: 'none',
      canDismiss: true,
    });
  });

  it("a non-modal Drawer stays in the page's layer host (no window)", () => {
    mount(
      <LayerProvider>
        <Drawer
          isOpen
          hasScrim={false}
          onOpenChange={() => undefined}
          label="Filters">
          <Text>Body</Text>
        </Drawer>
      </LayerProvider>,
    );
    expect(seen).toHaveLength(0);
  });

  it('a host that does not build overFullScreen, or no host: an RN Modal, as before', () => {
    const sheetOnly = mount(
      <Dialog isOpen onOpenChange={() => undefined}>
        <Text>Body</Text>
      </Dialog>,
      host(['sheet']),
    );
    expect(modals(sheetOnly)).toHaveLength(1);
    expect(seen).toHaveLength(0);
    const none = mount(
      <Dialog isOpen onOpenChange={() => undefined}>
        <Text>Body</Text>
      </Dialog>,
      null,
    );
    expect(modals(none)[0]!.props).toMatchObject({
      visible: true,
      transparent: true,
      animationType: 'fade',
    });
  });

  it("the window has its own layer host: a toast raised in the dialog floats in it, not in the page's layer host beneath", () => {
    for (const provided of [host(), null]) {
      const tree = mount(
        <LayerProvider>
          <View testID="page" />
          <Dialog isOpen onOpenChange={() => undefined}>
            <Toast
              id="t"
              body="Saved"
              onDismiss={() => undefined}
              isAutoHide={false}
            />
          </Dialog>
        </LayerProvider>,
        provided,
      );
      const window = provided ? hostNode(tree)! : modals(tree)[0]!;
      expect(
        window.findAll(
          node =>
            node.props.testID === 'astryx-toast-region' &&
            typeof node.type === 'string',
        ),
      ).toHaveLength(1);
      expect(
        tree.root.findAll(
          node =>
            node.props.testID === 'astryx-toast-region' &&
            typeof node.type === 'string',
        ),
      ).toHaveLength(1);
    }
  });

  it('a host that reports it could not present leaves no invisible window, and on iOS never falls back to the RN Modal: the host is asked again a little later', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    try {
      const dialog = (isOpen: boolean) => (
        <PresentationHostProvider host={host()}>
          <Dialog isOpen={isOpen} onOpenChange={() => undefined}>
            <Text>Body</Text>
          </Dialog>
        </PresentationHostProvider>
      );
      let tree!: ReactTestRenderer;
      act(() => {
        tree = renderer.create(themedElement(dialog(true)));
      });
      mounted.push(tree);
      jest.useFakeTimers();
      act(() =>
        last().onError?.({
          ok: false,
          reason: 'unsupported',
          message: 'refused',
        } as never),
      );
      expect(hostNode(tree)).toBeUndefined();
      expect(modals(tree)).toHaveLength(0);
      expect(String(warn.mock.calls[0]?.[0])).toContain('could not present');
      seen.length = 0;
      act(() => jest.advanceTimersByTime(300));
      expect(hostNode(tree)).toBeDefined();
      expect(last().isPresented).toBe(true);
      expect(modals(tree)).toHaveLength(0);
      jest.useRealTimers();
    } finally {
      warn.mockRestore();
    }
  });

  it("the window's layer host takes the app's whole toast placement, its toast-only inset included", () => {
    const tree = mount(
      <LayerProvider
        toast={{position: 'topEnd', maxVisible: 2, inset: {top: 30}}}>
        <Dialog isOpen onOpenChange={() => undefined}>
          <Toast
            id="t"
            body="Saved"
            onDismiss={() => undefined}
            isAutoHide={false}
          />
        </Dialog>
      </LayerProvider>,
    );
    const region = hostNode(tree)!.findAll(
      node =>
        node.props.testID === 'astryx-toast-region' &&
        typeof node.type === 'string',
    )[0]!;
    const style = Object.assign(
      {},
      ...[region.props.style].flat(Infinity).filter(Boolean),
    ) as {top?: number};
    expect(style.top).toBeGreaterThanOrEqual(30);
  });

  it('animation: fade fades, slide is the platform slide (a fade under Reduce Motion), none is none', () => {
    expect(hostAnimation('fade', false)).toBe('fade');
    expect(hostAnimation('slide', false)).toBe('default');
    expect(hostAnimation('slide', true)).toBe('fade');
    expect(hostAnimation('none', true)).toBe('none');
  });
});
