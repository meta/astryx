// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The absent-view contract's `not-linked` half: with core's native code present and a capability left out of the
 * app's opt-in (`AstryxPlatformInfo`'s `capabilities` list without it), each capability view reports `not-linked` once —
 * the message naming the opt-in — instead of `no-native-view`; with the capability linked but its view class missing, or
 * with no native code at all, `no-native-view` as usual. The camera keeps its simulated viewfinder and reports
 * `not-linked` once. Render-model facts with the handles scripted.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {LINKED_WITH_CORE, absentViewFailure} from './absentView';
import {
  resetPlatformForTesting,
  setPlatformInfoModuleForTesting,
  setViewRegisteredForTesting,
} from './testing/index';
import {setNativeForTesting} from './nativeHandles';
import type {Spec as PlatformInfoSpec} from './specs/NativeAstryxPlatformInfo';
import {NativeButton} from './controls/NativeButton';
import {NativeTextField} from './controls/NativeTextInput';
import {NativeVideoView} from './media/video';
import {NativeWebView} from './web/NativeWebView';
import {PdfView} from './pdf/PdfView';
import {CameraView} from './camera/CameraView';
import {
  CAMERA_VIEW_COMPONENT_NAME,
  NATIVE_WEB_VIEW_NAME,
  NATIVE_VIDEO_VIEW_NAME,
  PDF_VIEW_COMPONENT_NAME,
  NATIVE_BUTTON_NAME,
  NATIVE_TEXT_FIELD_NAME,
} from './host';

/** Core present; `linked` is what the binary reports as opted in. */
const binary = (linked: string[]) =>
  ({
    getConstants: () => ({
      version: 2,
      app: {version: '1', build: '1', identifier: 'org.example'},
      capabilities: linked.join(','),
    }),
    getInfo: async () => ({
      status: 'ok',
      platform: 'ios',
      namespace: 'app',
      components: [],
      features: [],
      compat: [],
      reason: '',
      message: '',
    }),
  }) as unknown as PlatformInfoSpec;

const mounted: renderer.ReactTestRenderer[] = [];
beforeEach(() => {
  setNativeForTesting({
    NativeButton: null,
    NativeTextField: null,
    NativeTextFieldCommands: null,
    WebView: null,
    WebViewCommands: null,
    VideoView: null,
    VideoViewCommands: null,
  });
  for (const name of [
    NATIVE_BUTTON_NAME,
    NATIVE_TEXT_FIELD_NAME,
    NATIVE_WEB_VIEW_NAME,
    NATIVE_VIDEO_VIEW_NAME,
    PDF_VIEW_COMPONENT_NAME,
    CAMERA_VIEW_COMPONENT_NAME,
  ]) {
    setViewRegisteredForTesting(name, false);
  }
});
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  resetPlatformForTesting();
});
function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  mounted.push(tree);
  return tree;
}

test('absentViewFailure: not-linked (naming the opt-in) when core is present and the capability is not opted in; no-native-view otherwise', () => {
  setPlatformInfoModuleForTesting(binary(['pdf']));
  expect(absentViewFailure('web view', 'web')).toEqual({
    ok: false,
    reason: 'not-linked',
    message: expect.stringContaining('capabilities: ["web"]'),
  });
  expect(absentViewFailure('PDF view', 'pdf')).toEqual({
    ok: false,
    reason: 'no-native-view',
    message: expect.any(String),
  });
  expect(absentViewFailure('symbol view')).toMatchObject({
    reason: 'no-native-view',
  });
  setPlatformInfoModuleForTesting(null);
  expect(absentViewFailure('web view', 'web')).toMatchObject({
    reason: 'no-native-view',
  });
});

test.each([
  [
    'NativeButton',
    'controls',
    (onError: jest.Mock) => (
      <NativeButton
        label="Go"
        onPress={() => undefined}
        onError={onError}
        fallback={<Text>fallback</Text>}
      />
    ),
  ],
  [
    'NativeTextField',
    'controls',
    (onError: jest.Mock) => (
      <NativeTextField
        value=""
        onChangeText={() => undefined}
        onError={onError}
        fallback={<Text>fallback</Text>}
      />
    ),
  ],
  [
    'NativeWebView',
    'web',
    (onError: jest.Mock) => (
      <NativeWebView
        source={{uri: 'https://a.example/'}}
        onError={onError}
        fallback={<Text>fallback</Text>}
      />
    ),
  ],
  [
    'NativeVideoView',
    'media',
    (onError: jest.Mock) => (
      <NativeVideoView
        playerId="audio-1"
        onError={onError}
        fallback={<Text>fallback</Text>}
      />
    ),
  ],
  [
    'PdfView',
    'pdf',
    (onError: jest.Mock) => (
      <PdfView
        source={{uri: 'file:///a.pdf'}}
        onError={onError}
        fallback={<Text>fallback</Text>}
      />
    ),
  ],
])(
  '%s reports not-linked once when the %s capability is not opted in, and draws its fallback',
  (_name, capability, render) => {
    setPlatformInfoModuleForTesting(binary(['camera']));
    const onError = jest.fn();
    const tree = mount(render(onError));
    expect(tree.root.findByType(Text).props.children).toBe('fallback');
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenCalledWith(
      expect.objectContaining({
        ok: false,
        reason: 'not-linked',
        message: expect.stringContaining(`capabilities: ["${capability}"]`),
      }),
    );
    // Linked but the view class is missing: no-native-view.
    const linked = jest.fn();
    setPlatformInfoModuleForTesting(binary([capability]));
    mount(render(linked));
    expect(linked).toHaveBeenCalledWith(
      expect.objectContaining({reason: 'no-native-view'}),
    );
  },
);

test('CameraView keeps the simulated viewfinder when the camera capability is not opted in, and reports not-linked once per mount', () => {
  setPlatformInfoModuleForTesting(binary(['pdf']));
  const onError = jest.fn();
  const onStatusChange = jest.fn();
  const tree = mount(
    <CameraView onError={onError} onStatusChange={onStatusChange} />,
  );
  expect(onError).toHaveBeenCalledTimes(1);
  expect(onError).toHaveBeenCalledWith({
    ok: false,
    reason: 'not-linked',
    message: expect.stringContaining('capabilities: ["camera"]'),
  });
  expect(onStatusChange).toHaveBeenCalledWith({status: 'simulated'});
  act(() =>
    tree.update(
      <CameraView
        onError={onError}
        onStatusChange={onStatusChange}
        facing="front"
      />,
    ),
  );
  expect(onError).toHaveBeenCalledTimes(1);
  // Linked (the simulator without a camera, Jest): no report — the simulated camera is the designed fallback.
  const linked = jest.fn();
  setPlatformInfoModuleForTesting(binary(['camera']));
  mount(<CameraView onError={linked} />);
  expect(linked).not.toHaveBeenCalled();
});

test('the core-linked list is the declarations with status "core"', () => {
  const fs = require('node:fs') as typeof import('node:fs');
  const path = require('node:path') as typeof import('node:path');
  const dir = path.join(__dirname, '..', 'declarations');
  const core = fs
    .readdirSync(dir)
    .filter(
      name =>
        name.endsWith('.json') &&
        !['schema.json', 'index.json', 'core.json'].includes(name),
    )
    .filter(
      name =>
        JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')).status ===
        'core',
    )
    .map(name => name.slice(0, -'.json'.length))
    .sort();
  expect([...LINKED_WITH_CORE].sort()).toEqual(core);
  expect(core.length).toBeGreaterThan(0);
});
