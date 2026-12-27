// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `onDismissed`: once per close, after the surface has fully left the screen
 * (its window gone), whatever closed it; never on unmount, never while hidden or retained. Paths: BottomSheet's sibling
 * windows (the native modal host's stand-in reports the window gone), its shared window and Android's Modal (gone as the
 * exit ends), the native sheet (the presentation host's report); Dialog, AlertDialog and Drawer through the presentation
 * host and Android's Modal. Render facts with the platform's stand-ins, not device evidence.
 */
import React, {useEffect, useRef} from 'react';
import {Text, View} from 'react-native';
import renderer, {act, type ReactTestRenderer} from 'react-test-renderer';
import {selectingPlatform} from '../../test/platform';
import {themedElement} from '../../test/render';
import {mockPresentationHost} from '../../platform/src/testing';
import type {PresentationHostMock} from '../../platform/src/testing';
import {
  PresentationHostProvider,
  type PresentationHost,
  type PresentationHostProps,
} from '../platform/presentationHost';
import {setModalWindowForTesting} from '../../platform/src/overrides/presentationHost';
import type {ModalWindowProps} from '../../platform/src/modal/ModalWindow';
import {AlertDialog} from '../AlertDialog/AlertDialog';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {Dialog} from '../Dialog/Dialog';
import {Drawer} from '../Drawer/Drawer';

jest.mock('./nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

const noop = () => undefined;

type Surface = {
  name: string;
  render: (
    isOpen: boolean,
    onDismissed: () => void,
    isHidden?: boolean,
  ) => React.ReactElement;
};

const SHEET: Surface = {
  name: 'BottomSheet',
  render: (isOpen, onDismissed, isHidden) => (
    <BottomSheet
      id="s"
      label="Save"
      isOpen={isOpen}
      onOpenChange={noop}
      onDismissed={onDismissed}
      {...(isHidden !== undefined ? {isHidden} : null)}>
      <Text>Saved</Text>
    </BottomSheet>
  ),
};
const NATIVE_SHEET: Surface = {
  name: 'BottomSheet (native sheet)',
  render: (isOpen, onDismissed) => (
    <BottomSheet
      id="s"
      label="Save"
      isOpen={isOpen}
      onOpenChange={noop}
      onDismissed={onDismissed}>
      <Text>Saved</Text>
    </BottomSheet>
  ),
};
const DIALOG: Surface = {
  name: 'Dialog',
  render: (isOpen, onDismissed, isHidden) => (
    <Dialog
      id="d"
      isOpen={isOpen}
      onOpenChange={noop}
      onDismissed={onDismissed}
      {...(isHidden !== undefined ? {isHidden} : null)}>
      <Text>Body</Text>
    </Dialog>
  ),
};
const ALERT: Surface = {
  name: 'AlertDialog',
  render: (isOpen, onDismissed) => (
    <AlertDialog
      id="a"
      isOpen={isOpen}
      onOpenChange={noop}
      onAction={noop}
      title="Delete item?"
      description="Gone for good."
      actionLabel="Delete"
      onDismissed={onDismissed}
    />
  ),
};
const DRAWER: Surface = {
  name: 'Drawer',
  render: (isOpen, onDismissed, isHidden) => (
    <Drawer
      id="r"
      label="Details"
      isOpen={isOpen}
      onOpenChange={noop}
      onDismissed={onDismissed}
      {...(isHidden !== undefined ? {isHidden} : null)}>
      <Text>Body</Text>
    </Drawer>
  ),
};

/** A presentation host that reports presented / gone at once, as the native host does after UIKit's transition. */
function ReportingHost(props: PresentationHostProps): React.JSX.Element | null {
  const was = useRef(false);
  const {isPresented, onPresented, onDismissed} = props;
  useEffect(() => {
    if (isPresented && !was.current) {
      onPresented?.({});
    }
    if (!isPresented && was.current) {
      onDismissed({});
    }
    was.current = isPresented;
  }, [isPresented, onPresented, onDismissed]);
  return isPresented ? (
    <View testID="reporting-host">{props.children}</View>
  ) : null;
}
const REPORTING_HOST: PresentationHost = {
  isAvailable: () => true,
  supports: kind => kind === 'sheet' || kind === 'overFullScreen',
  component: ReportingHost,
};

/** Gone reports held back (a dismissal still running natively), released by the test in order. */
const lateGone: Array<() => void> = [];
const releaseGone = () => act(() => lateGone.shift()?.());

/** A presentation host whose gone report comes only when the test releases it (onPresented at once). */
function LateHost(props: PresentationHostProps): React.JSX.Element {
  const was = useRef(false);
  const dismissed = useRef(props.onDismissed);
  dismissed.current = props.onDismissed;
  const {isPresented, onPresented} = props;
  useEffect(() => {
    if (isPresented && !was.current) {
      onPresented?.({});
    }
    if (!isPresented && was.current) {
      lateGone.push(() => dismissed.current({}));
    }
    was.current = isPresented;
  }, [isPresented, onPresented]);
  return <View testID="late-host">{props.children}</View>;
}
const LATE_HOST: PresentationHost = {
  isAvailable: () => true,
  supports: kind => kind === 'sheet' || kind === 'overFullScreen',
  component: LateHost,
};

/** A sibling window (the native modal host's stand-in) whose gone report comes only when the test releases it. */
function LateWindow(props: ModalWindowProps): React.JSX.Element | null {
  const was = useRef(props.visible);
  const dismiss = useRef(props.onDismiss);
  dismiss.current = props.onDismiss;
  useEffect(() => {
    if (was.current && !props.visible) {
      lateGone.push(() => dismiss.current?.());
    }
    was.current = props.visible;
  }, [props.visible]);
  return props.visible ? (
    <View testID="late-window">{props.children}</View>
  ) : null;
}

let presentation: PresentationHostMock | undefined;
let provided: PresentationHost | null = null;
let tree: ReactTestRenderer | undefined;
afterEach(() => {
  act(() => tree?.unmount());
  tree = undefined;
  presentation?.restore();
  presentation = undefined;
  provided = null;
  setModalWindowForTesting(undefined);
  lateGone.length = 0;
});

function render(
  surface: Surface,
  owner: {mounted: boolean; isOpen: boolean; isHidden?: boolean},
  onDismissed: () => void,
) {
  const element = themedElement(
    <PresentationHostProvider host={provided}>
      {owner.mounted
        ? surface.render(owner.isOpen, onDismissed, owner.isHidden)
        : null}
    </PresentationHostProvider>,
  );
  act(() => {
    if (tree) {
      tree.update(element);
    } else {
      tree = renderer.create(element);
    }
  });
  act(() => jest.runAllTimers());
}

/** The cases every path shares: once per close, never on unmount, never while hidden. */
function shared(
  surface: Surface,
  setup: () => void,
  run: (body: () => void) => void = body => body(),
  hides = true,
) {
  it('fires once after a close, and again after the next close', () => {
    run(() => {
      setup();
      const onDismissed = jest.fn();
      render(surface, {mounted: true, isOpen: true}, onDismissed);
      expect(onDismissed).not.toHaveBeenCalled();
      render(surface, {mounted: true, isOpen: false}, onDismissed);
      expect(onDismissed).toHaveBeenCalledTimes(1);
      render(surface, {mounted: true, isOpen: false}, onDismissed);
      expect(onDismissed).toHaveBeenCalledTimes(1);
      render(surface, {mounted: true, isOpen: true}, onDismissed);
      render(surface, {mounted: true, isOpen: false}, onDismissed);
      expect(onDismissed).toHaveBeenCalledTimes(2);
    });
  });

  it('never fires on unmount', () => {
    run(() => {
      setup();
      const onDismissed = jest.fn();
      render(surface, {mounted: true, isOpen: true}, onDismissed);
      render(surface, {mounted: false, isOpen: true}, onDismissed);
      expect(onDismissed).not.toHaveBeenCalled();
    });
  });

  if (hides) {
    it('never fires while it is hidden', () => {
      run(() => {
        setup();
        const onDismissed = jest.fn();
        render(surface, {mounted: true, isOpen: true}, onDismissed);
        render(
          surface,
          {mounted: true, isOpen: true, isHidden: true},
          onDismissed,
        );
        render(
          surface,
          {mounted: true, isOpen: true, isHidden: false},
          onDismissed,
        );
        expect(onDismissed).not.toHaveBeenCalled();
      });
    });
  }
}

describe('BottomSheet, iOS sibling windows (the window reports it is gone)', () => {
  shared(SHEET, () => {
    presentation = mockPresentationHost({kinds: [], siblingWindows: true});
  });
});

describe('BottomSheet, iOS one shared window (gone as the exit ends)', () => {
  shared(SHEET, () => undefined);
});

describe('BottomSheet, Android Modal (gone as the exit ends)', () => {
  shared(
    SHEET,
    () => undefined,
    body => selectingPlatform('android', body),
  );
});

describe('BottomSheet, the native sheet (the presentation host reports it gone)', () => {
  shared(
    NATIVE_SHEET,
    () => {
      provided = REPORTING_HOST;
    },
    undefined,
    false,
  );
});

describe.each(
  [DIALOG, ALERT, DRAWER].map(surface => [surface.name, surface] as const),
)('%s', (_name, surface) => {
  describe('through the presentation host (its report)', () => {
    shared(
      surface,
      () => {
        provided = REPORTING_HOST;
      },
      undefined,
      surface !== ALERT,
    );
  });
  describe('Android Modal (gone as it drops its dialog)', () => {
    shared(
      surface,
      () => undefined,
      body => selectingPlatform('android', body),
      false,
    );
  });
});

describe('BottomSheet replace handoff: the replaced sheet fires only once it leaves with its replacer', () => {
  it('not while retained beneath its replacer; once when the flow closes', () => {
    presentation = mockPresentationHost({kinds: [], siblingWindows: true});
    const first = jest.fn();
    const second = jest.fn();
    const flow = (stage: 'a' | 'b' | 'closed') =>
      themedElement(
        <>
          <BottomSheet
            id="a"
            label="Create"
            isOpen={stage === 'a'}
            onOpenChange={noop}
            onDismissed={first}>
            <Text>Create</Text>
          </BottomSheet>
          <BottomSheet
            id="b"
            label="Save"
            isOpen={stage === 'b'}
            onOpenChange={noop}
            onDismissed={second}>
            <Text>Save</Text>
          </BottomSheet>
        </>,
      );
    act(() => {
      tree = renderer.create(flow('a'));
    });
    act(() => jest.runAllTimers());
    act(() => tree!.update(flow('b')));
    act(() => jest.runAllTimers());
    expect(first).not.toHaveBeenCalled();
    act(() => tree!.update(flow('closed')));
    act(() => jest.runAllTimers());
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });
});

/**
 * A quick reopen: the previous presentation's gone report arrives after the
 * surface is open again. It settles that presentation, never the one on screen, and no report is given while the
 * surface is open or still leaving: after close → reopen → close both presentations are reported, each once, once the
 * last one has gone.
 */
describe.each([
  [
    'BottomSheet (sibling windows)',
    SHEET,
    () => setModalWindowForTesting(LateWindow),
  ],
  ['BottomSheet (native sheet)', NATIVE_SHEET, () => (provided = LATE_HOST)],
  ['Dialog', DIALOG, () => (provided = LATE_HOST)],
  ['AlertDialog', ALERT, () => (provided = LATE_HOST)],
  ['Drawer', DRAWER, () => (provided = LATE_HOST)],
] as const)('%s: quick reopen', (_name, surface, setup) => {
  it('a late gone report from the previous presentation never reports the open one; both closes report, once each', () => {
    setup();
    const onDismissed = jest.fn();
    render(surface, {mounted: true, isOpen: true}, onDismissed);
    render(surface, {mounted: true, isOpen: false}, onDismissed);
    expect(lateGone).toHaveLength(1);
    render(surface, {mounted: true, isOpen: true}, onDismissed);
    releaseGone();
    expect(onDismissed).not.toHaveBeenCalled();
    render(surface, {mounted: true, isOpen: false}, onDismissed);
    expect(onDismissed).not.toHaveBeenCalled();
    releaseGone();
    expect(onDismissed).toHaveBeenCalledTimes(2);
    render(surface, {mounted: true, isOpen: false}, onDismissed);
    expect(onDismissed).toHaveBeenCalledTimes(2);
  });
});

describe('BottomSheet: reopened during its exit (it never left the screen)', () => {
  it('reports only the close that left', () => {
    setModalWindowForTesting(LateWindow);
    const onDismissed = jest.fn();
    render(SHEET, {mounted: true, isOpen: true}, onDismissed);
    const element = (isOpen: boolean) =>
      themedElement(
        <PresentationHostProvider host={null}>
          {SHEET.render(isOpen, onDismissed)}
        </PresentationHostProvider>,
      );
    act(() => tree!.update(element(false)));
    act(() => jest.advanceTimersByTime(16));
    act(() => tree!.update(element(true)));
    act(() => jest.runAllTimers());
    expect(lateGone).toHaveLength(0);
    render(SHEET, {mounted: true, isOpen: false}, onDismissed);
    expect(onDismissed).not.toHaveBeenCalled();
    releaseGone();
    expect(onDismissed).toHaveBeenCalledTimes(1);
  });
});
