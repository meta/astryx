// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Every entry point in scripts/known-props.json reports a name it does not take: each is driven here through its
 * public face (a component render, a hook call or an imperative call) with one unknown name, and must log one
 * `console.error` naming the entry and the name. ENTRIES lists how to call each entry; an entry with no row fails, and
 * so does a `reportUnknownProps` call in the source that names no entry. Jest has no native views or modules, so each
 * entry runs its fallback path (where a report is easiest to skip).
 */
import fs from 'fs';
import path from 'path';
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {Text, View} from 'react-native';
import {BackGestureView} from '../../platform/src/BackGestureView';
import {GestureOwnerView} from '../../platform/src/GestureOwnerView';
import {CameraView} from '../../platform/src/camera/CameraView';
import {DragSnapView} from '../../platform/src/controls/NativeDragSnap';
import {SwipeRowView} from '../../platform/src/controls/NativeSwipeRow';
import {NativeTextField} from '../../platform/src/controls/NativeTextInput';
import {ZoomPagerView} from '../../platform/src/controls/NativeZoomPager';
import {AstryxFilePicker} from '../../platform/src/filePicker/filePicker';
import {KNOWN_PROPS} from '../../platform/src/knownProps.generated';
import {MaterialView} from '../../platform/src/material/MaterialView';
import {AstryxAudio} from '../../platform/src/media/audio';
import {NativeVideoView} from '../../platform/src/media/video';
import {NativeSystemMenu} from '../../platform/src/menu/NativeSystemMenu';
import {PdfView} from '../../platform/src/pdf/PdfView';
import {NativePresentationHost} from '../../platform/src/presentation/NativePresentationHost';
import {SafeAreaProvider} from '../../platform/src/safeArea/SafeAreaProvider';
import {SymbolView} from '../../platform/src/symbols/SymbolView';
import {mockPlatform} from '../../platform/src/testing';
import {
  recordedWarningsForTesting,
  reportUnknownProps,
  resetWarningsForTesting,
  withoutCheck,
} from '../../platform/src/warnings';
import {
  NativeWebView,
  sessionHostProps,
} from '../../platform/src/web/NativeWebView';
import {themedElement} from '../../test/render';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {Calendar} from '../Calendar/Calendar';
import {Carousel} from '../Carousel/Carousel';
import {Item} from '../Item/Item';
import {ResizeHandle} from '../Resizable/ResizeHandle';
import {useResizable} from '../Resizable/useResizable';
import {Slider} from '../Slider/Slider';
import {Toast} from '../Toast/Toast';
import {TokenGroup} from '../Token/TokenGroup';
import {TokenGroupView} from '../Token/internal/tokenGroup';
import {WebView} from '../WebView/WebView';
import {AstryxAppRoot} from '../platform/AppRoot';
import {AstryxCapabilitiesProvider} from '../platform/capabilities/context';
import {PlatformSymbol} from '../platform/capabilities/PlatformSymbol';
import {useFilePicker} from '../platform/capabilities/useFilePicker';
import * as webViewHooks from '../platform/capabilities/useWebView';
import {useDragOwner} from '../platform/dragOwner';
import {NativeGestureOwnerProvider} from '../platform/hosts/NativeGestureOwnerProvider';
import {NativeHostsProvider} from '../platform/hosts/NativeHostsProvider';
import {measureInspectables} from '../platform/inspect/measure';
import {createInspectRegistry} from '../platform/inspect/registry';
import {useAudioPlayer} from '../platform/media/useAudioPlayer';
import {useVideoPlayer} from '../platform/media/useVideoPlayer';

const PACKAGE = path.join(__dirname, '../..');
const CONFIG = JSON.parse(
  fs.readFileSync(path.join(PACKAGE, 'scripts/known-props.json'), 'utf8'),
) as {entries: Record<string, {file: string; types: string[]}>};

/** Untyped props or options: the point is to pass a name the types refuse. */
type Loose = Record<string, unknown>;
/** One entry point, driven with `extra` merged into what it needs to run. */
type Drive = (extra: Loose) => void | Promise<void>;

function mount(element: React.ReactElement): void {
  let tree: renderer.ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(themedElement(element));
  });
  act(() => tree!.unmount());
}

function render(Component: React.ElementType, props: Loose): void {
  mount(React.createElement(Component, props));
}

/** Runs `run` once inside a component. */
function hook(run: () => unknown): void {
  function Probe(): null {
    run();
    return null;
  }
  mount(<Probe />);
}

const ACTION = {type: 'action', id: 'a', title: 'A'};
const SOURCE = {uri: 'https://example.com/a.mp3'};

const ENTRIES: Record<string, Drive> = {
  AstryxAppRoot: extra =>
    render(AstryxAppRoot, {children: <Text>x</Text>, ...extra}),
  'AstryxAudio.open': extra => {
    AstryxAudio.open(SOURCE, extra as never);
  },
  'AstryxAppRoot nativeHosts': extra =>
    render(AstryxAppRoot, {children: <Text>x</Text>, nativeHosts: extra}),
  BackGestureView: extra =>
    render(BackGestureView, {children: <View />, ...extra}),
  PlatformSymbol: extra => render(PlatformSymbol, {icon: 'star', ...extra}),
  AstryxCapabilitiesProvider: extra =>
    render(AstryxCapabilitiesProvider, {children: null, ...extra}),
  'AstryxFilePicker.pick': async extra => {
    await AstryxFilePicker.pick({source: 'files', ...extra} as never);
  },
  BottomSheet: extra =>
    render(BottomSheet, {
      isOpen: true,
      onOpenChange: () => {},
      label: 'S',
      children: <Text>x</Text>,
      ...extra,
    }),
  Calendar: extra => render(Calendar, {...extra}),
  CameraView: extra => render(CameraView, {...extra}),
  Carousel: extra => render(Carousel, {children: <Text>x</Text>, ...extra}),
  DragSnapView: extra => render(DragSnapView, {children: <View />, ...extra}),
  GestureOwnerView: extra =>
    render(GestureOwnerView, {owns: {}, children: <View />, ...extra}),
  Item: extra => render(Item, {label: 'I', ...extra}),
  MaterialView: extra => render(MaterialView, {...extra}),
  NativeGestureOwnerProvider: extra =>
    render(NativeGestureOwnerProvider, {children: null, ...extra}),
  NativeHostsProvider: extra =>
    render(NativeHostsProvider, {children: null, ...extra}),
  NativeTextField: extra =>
    render(NativeTextField, {value: '', onChangeText: () => {}, ...extra}),
  NativeVideoView: extra => render(NativeVideoView, {...extra}),
  NativeWebView: extra =>
    render(NativeWebView, {source: {uri: 'https://example.com/'}, ...extra}),
  'NativeWebView session': extra =>
    render(NativeWebView, {
      source: {uri: 'https://example.com/'},
      session: {isEphemeral: true, ...extra},
    }),
  PdfView: extra => render(PdfView, {source: {uri: 'file:///a.pdf'}, ...extra}),
  PresentationHostView: extra =>
    render(NativePresentationHost, {
      kind: 'sheet',
      isPresented: false,
      estimatedSize: {width: 0, height: 0},
      onError: () => {},
      children: null,
      ...extra,
    }),
  'PresentationHostView sheet': extra =>
    render(NativePresentationHost, {
      kind: 'sheet',
      isPresented: false,
      estimatedSize: {width: 0, height: 0},
      onError: () => {},
      children: null,
      sheet: extra,
    }),
  ResizeHandle: extra => {
    // A handle reads the state of the split that owns it.
    function Split(): React.JSX.Element {
      const split = useResizable({});
      return React.createElement(ResizeHandle, {
        id: 'x',
        resizable: split.props,
        ...extra,
      });
    }
    mount(<Split />);
  },
  SafeAreaProvider: extra =>
    render(SafeAreaProvider, {children: null, ...extra}),
  Slider: extra =>
    render(Slider, {label: 'S', value: 0, onChange: () => {}, ...extra}),
  SwipeRowView: extra => render(SwipeRowView, {children: <View />, ...extra}),
  SymbolView: extra => render(SymbolView, {symbolName: 'star', ...extra}),
  'SystemMenuView action': extra =>
    render(NativeSystemMenu, {
      menu: {title: 'M', children: [{...ACTION, ...extra}]},
      children: <View />,
    }),
  'SystemMenuView menu': extra =>
    render(NativeSystemMenu, {
      menu: {
        title: 'M',
        children: [{type: 'menu', title: 'G', children: [ACTION], ...extra}],
      },
      children: <View />,
    }),
  Toast: extra => render(Toast, {body: 'T', ...extra}),
  TokenGroup: extra =>
    render(TokenGroup, {label: 'G', children: null, ...extra}),
  WebView: extra =>
    render(WebView, {url: 'https://example.com/', label: 'P', ...extra}),
  'WebView session': extra =>
    render(WebView, {
      url: 'https://example.com/',
      label: 'P',
      session: {isEphemeral: true, ...extra},
    }),
  ZoomPagerView: extra => render(ZoomPagerView, {children: <View />, ...extra}),
  measureInspectables: async extra => {
    await measureInspectables(
      createInspectRegistry(),
      {width: 100, height: 100},
      extra as never,
    );
  },
  useAudioPlayer: extra =>
    hook(function useProbe() {
      useAudioPlayer(SOURCE, extra as never);
    }),
  useDragOwner: extra =>
    hook(function useProbe() {
      useDragOwner({owns: {}, ...extra} as never);
    }),
  'useFilePicker().pick': async extra => {
    let picker!: ReturnType<typeof useFilePicker>;
    let tree: renderer.ReactTestRenderer | undefined;
    function Probe(): null {
      picker = useFilePicker();
      return null;
    }
    act(() => {
      tree = renderer.create(
        <AstryxCapabilitiesProvider isPlatformEnabled={false}>
          <Probe />
        </AstryxCapabilitiesProvider>,
      );
    });
    await picker.pick({source: 'files', ...extra} as never);
    act(() => tree!.unmount());
  },
  useVideoPlayer: extra =>
    hook(function useProbe() {
      useVideoPlayer({uri: 'https://example.com/a.mp4'}, extra as never);
    }),
};

/** The entries `reportUnknownProps` is called with in the package source (a literal or a two-way choice). */
function calledEntries(): Set<string> {
  const names = new Set<string>();
  const visit = (dir: string): void => {
    for (const item of fs.readdirSync(dir, {withFileTypes: true})) {
      const file = path.join(dir, item.name);
      if (item.isDirectory()) {
        if (item.name !== 'node_modules' && item.name !== '__tests__') {
          visit(file);
        }
      } else if (
        /\.tsx?$/.test(item.name) &&
        !/\.test\.tsx?$/.test(item.name)
      ) {
        const text = fs.readFileSync(file, 'utf8');
        for (const call of text.matchAll(
          /reportUnknownProps(?:HandedOn)?\(([^;]*?)\);/g,
        )) {
          // A literal compared with `===` picks the entry; it is not one.
          const argument = call[1]!.replace(/===\s*'[^']*'/g, '');
          for (const literal of argument.matchAll(/'([^']+)'/g)) {
            names.add(literal[1]!);
          }
        }
      }
    }
  };
  visit(path.join(PACKAGE, 'src'));
  visit(path.join(PACKAGE, 'platform/src'));
  return names;
}

let error: jest.SpyInstance;
/** Every console.error message so far. */
const messages = (): string[] => error.mock.calls.map(call => String(call[0]));
let warn: jest.SpyInstance;
beforeEach(() => {
  resetWarningsForTesting();
  error = jest.spyOn(console, 'error').mockImplementation(() => {});
  warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  error.mockRestore();
  warn.mockRestore();
});

test('every entry has a way to call it, and the source calls the reporter with exactly the entries', () => {
  const entries = Object.keys(CONFIG.entries).sort();
  expect(Object.keys(ENTRIES).sort()).toEqual(entries);
  expect(Object.keys(KNOWN_PROPS).sort()).toEqual(entries);
  expect([...calledEntries()].sort()).toEqual(entries);
});

test.each(Object.keys(CONFIG.entries))(
  '%s reports a name it does not take, once',
  async entry => {
    await ENTRIES[entry]!({notAProp: true});
    await ENTRIES[entry]!({notAProp: true});
    // The only error is the one report: the fixture passes nothing else the entry does not take.
    expect(error.mock.calls.map(call => String(call[0]))).toEqual([
      `Astryx: ${entry} takes no \`notAProp\`; it is ignored.`,
    ]);
  },
);

test('a name an entry overrides itself reports: hasVideo on the video player, isStandalone on the calendar', () => {
  ENTRIES.useVideoPlayer!({hasVideo: false});
  ENTRIES.Calendar!({isStandalone: false});
  expect(error.mock.calls.map(call => String(call[0]))).toEqual([
    'Astryx: useVideoPlayer takes no `hasVideo`; it is ignored.',
    'Astryx: Calendar takes no `isStandalone`; it is ignored.',
  ]);
});

test('a report goes through the development-warning seam: recorded once, under its entry and key', () => {
  reportUnknownProps('AstryxAppRoot', {notAProp: true});
  reportUnknownProps('AstryxAppRoot', {notAProp: true});
  expect(recordedWarningsForTesting()).toEqual([
    {
      key: 'unknown-prop:AstryxAppRoot:notAProp',
      message: 'Astryx: AstryxAppRoot takes no `notAProp`; it is ignored.',
    },
  ]);
});

test("only a component takes React keys and the ContextMenu action: a hook's or call's options report them", () => {
  reportUnknownProps('useAudioPlayer', {key: 'k', accessibilityActions: []});
  reportUnknownProps('Carousel', {key: 'k', accessibilityActions: []});
  expect(error.mock.calls.map(call => String(call[0]))).toEqual([
    'Astryx: useAudioPlayer takes no `key`; it is ignored.',
    'Astryx: useAudioPlayer takes no `accessibilityActions`; it is ignored.',
  ]);
});

test('Calendar takes what its view applies: isAutoFocus reports nothing', () => {
  ENTRIES.Calendar!({isAutoFocus: true});
  expect(error).not.toHaveBeenCalled();
});

test('TokenGroup keeps its inspector name over an untyped inspectName', () => {
  let tree: renderer.ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      themedElement(
        <TokenGroup label="G" {...({inspectName: 'Other'} as object)}>
          {null}
        </TokenGroup>,
      ),
    );
  });
  expect(tree!.root.findByType(TokenGroupView).props.inspectName).toBe(
    'TokenGroup',
  );
  act(() => tree!.unmount());
});

test('a session handle is a session: {sessionId} reports nothing on either web view', () => {
  ENTRIES['WebView session']!({sessionId: 's1'});
  ENTRIES['NativeWebView session']!({sessionId: 's1'});
  expect(error).not.toHaveBeenCalled();
});

test('mockPlatform throws on a key it has no module for, and says nothing is ignored', () => {
  expect(() => mockPlatform({notAProp: {}} as never)).toThrow();
  expect(error).not.toHaveBeenCalled();
});

test('one value passed to two unrelated entries reports at each, and again after resetWarnings()', () => {
  const options = {isLooping: true, hasVideo: false, notAProp: true};
  reportUnknownProps('useAudioPlayer', options);
  reportUnknownProps('useVideoPlayer', options);
  resetWarningsForTesting();
  reportUnknownProps('useAudioPlayer', options);
  expect(messages()).toEqual([
    'Astryx: useAudioPlayer takes no `notAProp`; it is ignored.',
    'Astryx: useVideoPlayer takes no `hasVideo`; it is ignored.',
    'Astryx: useVideoPlayer takes no `notAProp`; it is ignored.',
    'Astryx: useAudioPlayer takes no `notAProp`; it is ignored.',
  ]);
});

test("the app's own session is checked by the platform web view it passes it to directly", () => {
  const session = {isEphemeral: true, notAProp: true};
  withPlatformWebView(() =>
    render(WebView, {url: 'https://example.com/', label: 'P', session}),
  );
  render(NativeWebView, {source: {uri: 'https://example.com/'}, session});
  expect(messages()).toEqual([
    'Astryx: WebView session takes no `notAProp`; it is ignored.',
    'Astryx: NativeWebView session takes no `notAProp`; it is ignored.',
  ]);
});

test('withoutCheck skips the inner entry for the synchronous call only', () => {
  const request = {source: 'files', notAProp: true};
  withoutCheck('AstryxFilePicker.pick', () =>
    reportUnknownProps('AstryxFilePicker.pick', request),
  );
  withoutCheck('AstryxFilePicker.pick', () =>
    reportUnknownProps('AstryxAudio.open', {notAProp: true}),
  );
  reportUnknownProps('AstryxFilePicker.pick', request);
  expect(messages()).toEqual([
    'Astryx: AstryxAudio.open takes no `notAProp`; it is ignored.',
    'Astryx: AstryxFilePicker.pick takes no `notAProp`; it is ignored.',
  ]);
});

/**
 * Every place a library entry hands an app's value on to another reported entry (the PR description lists the same):
 * each reports once, under the entry the app called.
 */
const HAND_OFFS: ReadonlyArray<{
  readonly from: string;
  readonly to: string;
  readonly run: (extra: Loose) => void | Promise<void>;
}> = [
  {
    from: 'AstryxAppRoot nativeHosts',
    to: 'NativeHostsProvider',
    run: extra => ENTRIES['AstryxAppRoot nativeHosts']!(extra),
  },
  {
    from: 'BackGestureView',
    to: 'GestureOwnerView',
    run: extra => ENTRIES.BackGestureView!(extra),
  },
  {
    from: 'PlatformSymbol',
    to: 'SymbolView',
    run: extra => ENTRIES.PlatformSymbol!(extra),
  },
  {
    from: 'useFilePicker().pick',
    to: 'AstryxFilePicker.pick',
    run: async extra => {
      // The platform on: the hook hands the request to the picker.
      let picker!: ReturnType<typeof useFilePicker>;
      let tree: renderer.ReactTestRenderer | undefined;
      function Probe(): null {
        picker = useFilePicker();
        return null;
      }
      act(() => {
        tree = renderer.create(<Probe />);
      });
      await picker.pick({source: 'files', ...extra} as never);
      act(() => tree!.unmount());
    },
  },
  {
    from: 'WebView session',
    to: 'NativeWebView session',
    run: extra => {
      // WebView over the platform web view (as where the view is linked): it hands its session on.
      withPlatformWebView(() =>
        render(WebView, {
          url: 'https://example.com/',
          label: 'P',
          session: {isEphemeral: true, ...extra},
        }),
      );
    },
  },
];

/** Runs `run` with WebView drawing the platform's NativeWebView (Jest has no native view, so WebView draws its fallback). */
function withPlatformWebView(run: () => void): void {
  const spy = jest
    .spyOn(webViewHooks, 'useNativeWebView')
    .mockReturnValue(NativeWebView as never);
  try {
    run();
  } finally {
    spy.mockRestore();
  }
}

test('a mounted WebView reports a session name under its own name, also after resetWarnings()', () => {
  const session = {isEphemeral: true, notAProp: true};
  withPlatformWebView(() => {
    let tree: renderer.ReactTestRenderer | undefined;
    const element = (): React.ReactElement =>
      themedElement(
        <WebView
          url="https://example.com/"
          label="P"
          session={session as never}
        />,
      );
    act(() => {
      tree = renderer.create(element());
    });
    resetWarningsForTesting();
    act(() => tree!.update(element()));
    act(() => tree!.unmount());
  });
  expect(messages()).toEqual([
    'Astryx: WebView session takes no `notAProp`; it is ignored.',
    'Astryx: WebView session takes no `notAProp`; it is ignored.',
  ]);
});

test("the value handed on is the app's own: a session with a private field and a request reach the inner entry as they are", async () => {
  class SessionHandle {
    readonly #id: string;
    constructor(id: string) {
      this.#id = id;
    }
    get sessionId(): string {
      return this.#id;
    }
  }
  const session = Object.freeze(new SessionHandle('s1'));
  let received: unknown;
  function Recording(props: {session?: unknown}): React.JSX.Element {
    received = props.session;
    return React.createElement(NativeWebView, props as never);
  }
  const web = jest
    .spyOn(webViewHooks, 'useNativeWebView')
    .mockReturnValue(Recording as never);
  try {
    render(WebView, {url: 'https://example.com/', label: 'P', session});
  } finally {
    web.mockRestore();
  }
  expect(received).toBe(session);
  expect(sessionHostProps(received as never)).toEqual({sessionId: 's1'});
  const pick = jest
    .spyOn(AstryxFilePicker, 'pick')
    .mockResolvedValue({ok: false, reason: 'cancelled'} as never);
  const request = {source: 'files'};
  try {
    let picker!: ReturnType<typeof useFilePicker>;
    let tree: renderer.ReactTestRenderer | undefined;
    function Probe(): null {
      picker = useFilePicker();
      return null;
    }
    act(() => {
      tree = renderer.create(<Probe />);
    });
    await picker.pick(request as never);
    act(() => tree!.unmount());
    expect(pick.mock.lastCall?.[0]).toBe(request);
  } finally {
    pick.mockRestore();
  }
  expect(messages()).toEqual([]);
});

test.each(HAND_OFFS)(
  '$from hands on to $to: one report, under $from',
  async ({from, run}) => {
    await run({notAProp: true});
    expect(messages()).toEqual([
      `Astryx: ${from} takes no \`notAProp\`; it is ignored.`,
    ]);
  },
);

test('a ContextMenu child keeps the screen-reader action, and an entry child reports nothing for it', () => {
  reportUnknownProps('Item', {
    accessibilityActions: [{name: 'showMenu'}],
    onAccessibilityAction: () => {},
  });
  expect(error).not.toHaveBeenCalled();
});

test('a name the entry takes, an undefined value and React keys report nothing', () => {
  reportUnknownProps('AstryxAppRoot', {
    children: null,
    notAProp: undefined,
    key: 'k',
    ref: null,
  });
  expect(error).not.toHaveBeenCalled();
});

test('each entry checks against the names its types take today', () => {
  for (const names of Object.values(KNOWN_PROPS)) {
    if (names === null) {
      continue;
    }
    expect([...names].sort()).toEqual(names);
    expect(names.length).toBeGreaterThan(0);
    expect(names).not.toContain('notAProp');
  }
});
