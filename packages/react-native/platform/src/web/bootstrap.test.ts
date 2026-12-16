// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The web view's one script: the three copies (this package's source, the iOS and the Android embeds) are identical,
 * and in a page it gives `window.astryx.postMessage`, reports the body's height, takes the app's messages as `message`
 * events and applies the colour scheme and text size — run here against a small stand-in page (a Node VM), on both
 * native bridges (iOS's message handler, Android's bridge object).
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {WEB_BOOTSTRAP} from './bootstrap';

const root = path.resolve(__dirname, '../..');
function embedded(file: string, open: RegExp, close: string): string {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  const start = text.indexOf('// BEGIN ASTRYX WEB BOOTSTRAP');
  const end = text.indexOf('// END ASTRYX WEB BOOTSTRAP');
  const block = text.slice(start, end);
  const match = open.exec(block);
  if (!match) {
    throw new Error(`no bootstrap literal in ${file}`);
  }
  const from = match.index + match[0].length;
  return block.slice(from, block.lastIndexOf(close));
}

it('the iOS and Android copies are this script, byte for byte', () => {
  expect(embedded('ios/web/AstryxWebBootstrap.mm', /R"JS\(/, ')JS"')).toBe(
    WEB_BOOTSTRAP,
  );
  expect(
    embedded(
      'android/src/web/java/org/astryx/platform/web/AstryxWebBootstrap.kt',
      /const val SOURCE = """/,
      '"""',
    ),
  ).toBe(WEB_BOOTSTRAP);
});

function page(bridge: 'ios' | 'android') {
  const sent: Array<{kind: string; data: string}> = [];
  const listeners: Record<string, Array<(event: unknown) => void>> = {};
  const rootStyle: Record<string, string> = {};
  const head = {
    children: [] as unknown[],
    appendChild: (node: unknown) => head.children.push(node),
  };
  const window: Record<string, unknown> = {
    scrollY: 0,
    addEventListener: (type: string, listener: (event: unknown) => void) =>
      (listeners[type] ??= []).push(listener),
    dispatchEvent: (event: {type: string}) =>
      (listeners[event.type] ?? []).forEach(listener => listener(event)),
    getComputedStyle: () => ({marginBottom: '8px'}),
  };
  if (bridge === 'ios') {
    window.webkit = {
      messageHandlers: {
        astryx: {
          postMessage: (body: {kind: string; data: string}) => sent.push(body),
        },
      },
    };
  } else {
    window.AstryxBridge = {
      postMessage: (json: string) => sent.push(JSON.parse(json)),
    };
  }
  const document = {
    readyState: 'complete',
    head,
    body: {getBoundingClientRect: () => ({bottom: 312.4})},
    documentElement: {
      style: Object.assign(rootStyle, {
        removeProperty: (name: string) =>
          delete rootStyle[name === 'color-scheme' ? 'colorScheme' : name],
      }),
    },
    querySelector: () => null,
    createElement: () => ({}),
    addEventListener: () => undefined,
  };
  class MessageEvent {
    type: string;
    data: string;
    constructor(type: string, init: {data: string}) {
      this.type = type;
      this.data = init.data;
    }
  }
  const context = vm.createContext({
    window,
    document,
    MessageEvent,
    Object,
    JSON,
    Math,
    String,
    parseFloat,
  });
  vm.runInContext(WEB_BOOTSTRAP, context);
  return {window, document, sent, rootStyle, head};
}

it.each(['ios', 'android'] as const)(
  'in a page (%s): postMessage, the height report, the app’s messages, and the settings',
  bridge => {
    const {window, sent, rootStyle, head} = page(bridge);
    // A viewport was added (pages without one lay out at device width) and the first height went out: 312.4 + 8 margin.
    expect(head.children).toHaveLength(1);
    expect(sent).toEqual([{kind: 'height', data: '321'}]);
    (window.astryx as {postMessage(data: unknown): void}).postMessage(42);
    expect(sent[1]).toEqual({kind: 'message', data: '42'});
    // window.astryx cannot be replaced by the page.
    expect(() => {
      'use strict';
      (window as {astryx: unknown}).astryx = null;
    }).toThrow();
    const heard: string[] = [];
    (
      window.addEventListener as (
        type: string,
        listener: (event: {data: string}) => void,
      ) => void
    )('message', event => heard.push(event.data));
    (window.__astryxDeliver as (data: string) => void)('hello');
    expect(heard).toEqual(['hello']);
    (window.__astryxApply as (settings: object) => void)({
      colorScheme: 'dark',
      textAdjust: '135%',
    });
    expect(rootStyle).toMatchObject({
      colorScheme: 'dark',
      webkitTextSizeAdjust: '135%',
    });
    (window.__astryxApply as (settings: object) => void)({
      colorScheme: 'system',
    });
    expect(rootStyle.colorScheme).toBeUndefined();
  },
);

it('Android: layerTypeAndroid — software by default, hardware (no layer: the GPU path) as an opt-in — re-applied after every props update (gap G65)', () => {
  const kotlin = fs.readFileSync(
    path.join(
      root,
      'android/src/web/java/org/astryx/platform/web/AstryxWebViewManager.kt',
    ),
    'utf8',
  );
  expect(kotlin).toMatch(/var layerTypeAndroid: String = "software"/);
  expect(kotlin).toMatch(
    /val wanted = if \(layerTypeAndroid == "hardware"\) LAYER_TYPE_NONE else LAYER_TYPE_SOFTWARE/,
  );
  const apply = kotlin.slice(
    kotlin.indexOf('fun apply()'),
    kotlin.indexOf('private fun applySettings()'),
  );
  expect(apply).toMatch(/syncLayer\(\)/);
});
