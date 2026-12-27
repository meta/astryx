// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The web view's hardening script: the three copies (this package's source, the iOS and the Android embeds) are
 * identical, and in a page (a Node VM stand-in) it removes WebRTC and media capture from the window, also from a
 * frame's window reached through its element, and turns DNS prefetching off. Real WebKit and WebView frames (sandboxed
 * srcdoc, fresh about:blank) and the UDP check are simulator and emulator evidence (README).
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {WEB_HARDENING, WEB_PAGE_STORAGE_OFF} from './hardening';

const root = path.resolve(__dirname, '../..');
function embedded(
  file: string,
  open: RegExp,
  close: string,
  marker = 'ASTRYX WEB HARDENING',
): string {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  const block = text.slice(
    text.indexOf(`// BEGIN ${marker}`),
    text.indexOf(`// END ${marker}`),
  );
  const match = open.exec(block);
  if (!match) {
    throw new Error(`no ${marker} literal in ${file}`);
  }
  const from = match.index + match[0].length;
  return block.slice(from, block.lastIndexOf(close));
}

it('the iOS and Android copies are this script, byte for byte', () => {
  expect(embedded('ios/web/AstryxWebHardening.mm', /R"JS\(/, ')JS"')).toBe(
    WEB_HARDENING,
  );
  expect(
    embedded(
      'android/src/web/java/org/astryx/platform/web/AstryxWebHardening.kt',
      /const val SOURCE = """/,
      '"""',
    ),
  ).toBe(WEB_HARDENING);
});

it('the page-storage-off script (revision 7): the iOS and Android copies are this script, and a page sees no storage objects', () => {
  const marker = 'ASTRYX WEB PAGE STORAGE OFF';
  expect(
    embedded('ios/web/AstryxWebHardening.mm', /R"JSPS\(/, ')JSPS"', marker),
  ).toBe(WEB_PAGE_STORAGE_OFF);
  expect(
    embedded(
      'android/src/web/java/org/astryx/platform/web/AstryxWebHardening.kt',
      /const val PAGE_STORAGE_OFF_SOURCE = """/,
      '"""',
      marker,
    ),
  ).toBe(WEB_PAGE_STORAGE_OFF);
  // A window stand-in with storage getters on its prototypes, as browsers define them.
  const windowProto = {} as Record<string, unknown>;
  Object.defineProperty(windowProto, 'localStorage', {
    get: () => ({getItem: () => 'kept'}),
    configurable: true,
  });
  Object.defineProperty(windowProto, 'caches', {
    get: () => ({}),
    configurable: true,
  });
  const navigatorProto = {} as Record<string, unknown>;
  Object.defineProperty(navigatorProto, 'serviceWorker', {
    get: () => ({register: () => null}),
    configurable: true,
  });
  const navigator = Object.create(navigatorProto) as Record<string, unknown>;
  const win = Object.create(windowProto) as Record<string, unknown>;
  Object.defineProperty(win, 'sessionStorage', {
    get: () => ({}),
    configurable: true,
  });
  win.indexedDB = {open: () => null};
  win.navigator = navigator;
  win.Window = {prototype: windowProto};
  win.Navigator = {prototype: navigatorProto};
  vm.runInNewContext(WEB_PAGE_STORAGE_OFF, {window: win, Object});
  for (const name of [
    'localStorage',
    'sessionStorage',
    'indexedDB',
    'caches',
  ]) {
    expect(win[name]).toBeUndefined();
    expect(Object.getOwnPropertyDescriptor(win, name)?.configurable).toBe(
      false,
    );
    expect(windowProto[name]).toBeUndefined();
  }
  expect(navigator.serviceWorker).toBeUndefined();
  expect(navigatorProto.serviceWorker).toBeUndefined();
  // Idempotent: a second run (the bootstrap re-evaluated at page start on an older WebView) changes nothing and throws nothing.
  expect(() =>
    vm.runInNewContext(WEB_PAGE_STORAGE_OFF, {window: win, Object}),
  ).not.toThrow();
  expect(win.__astryxNoPageStorage).toBe(true);
});

type FakeWindow = Record<string, unknown> & {frames: FakeWindow[]};

/** A window stand-in with WebRTC, media capture, DOM prototypes and a `frames` list the test controls. */
function makeWindow(): FakeWindow {
  class Node {
    appendChild(this: unknown, child: unknown) {
      return child;
    }
  }
  class Element extends Node {}
  Object.defineProperty(Element.prototype, 'innerHTML', {
    configurable: true,
    enumerable: true,
    get: () => '',
    set: () => undefined,
  });
  class HTMLIFrameElement extends Element {}
  const win: FakeWindow = {
    RTCPeerConnection: class {},
    webkitRTCPeerConnection: class {},
    RTCDataChannel: class {},
    navigator: {mediaDevices: {}, getUserMedia: () => undefined} as Record<
      string,
      unknown
    >,
    Node,
    Element,
    HTMLIFrameElement,
    frames: [],
  };
  return win;
}

it('removes WebRTC and media capture, hardens frames reached by insertion, by element and inside frames, and turns DNS prefetching off', () => {
  const win = makeWindow();
  const appended: Array<Record<string, string>> = [];
  win.document = {
    head: {appendChild: (node: Record<string, string>) => appended.push(node)},
    createElement: () => ({}) as Record<string, string>,
  };
  vm.runInNewContext(WEB_HARDENING, {window: win, Object});
  expect(win.RTCPeerConnection).toBeUndefined();
  expect(win.webkitRTCPeerConnection).toBeUndefined();
  expect(win.RTCDataChannel).toBeUndefined();
  expect(
    (win.navigator as Record<string, unknown>).mediaDevices,
  ).toBeUndefined();
  expect(
    Object.getOwnPropertyDescriptor(win, 'RTCPeerConnection'),
  ).toMatchObject({value: undefined, writable: false, configurable: false});
  expect(appended).toEqual([
    {httpEquiv: 'x-dns-prefetch-control', content: 'off'},
  ]);

  // A frame the page inserts (its initial about:blank document gets no platform script): hardened when the insertion
  // returns, and its own prototypes patched, so a frame inside it is too.
  const child = makeWindow();
  win.frames.push(child);
  expect(child.RTCPeerConnection).toBeDefined();
  new (
    win.Node as new () => {appendChild(node: unknown): unknown}
  )().appendChild({});
  expect(child.RTCPeerConnection).toBeUndefined();
  const grandchild = makeWindow();
  child.frames.push(grandchild);
  new (child.Element as new () => {innerHTML: string})().innerHTML =
    '<iframe></iframe>';
  expect(grandchild.RTCPeerConnection).toBeUndefined();

  // A frame reached through its element (contentWindow) before its own copy runs.
  const reached = makeWindow();
  const viaElement = makeWindow();
  Object.defineProperty(
    (viaElement.HTMLIFrameElement as {prototype: object}).prototype,
    'contentWindow',
    {configurable: true, enumerable: true, get: () => reached},
  );
  viaElement.document = win.document;
  vm.runInNewContext(WEB_HARDENING, {window: viaElement, Object});
  expect(reached.RTCPeerConnection).toBeDefined();
  expect(
    new (viaElement.HTMLIFrameElement as new () => {contentWindow: unknown})()
      .contentWindow,
  ).toBe(reached);
  expect(reached.RTCPeerConnection).toBeUndefined();
});

it('scrubs a browsing context reached through an <object> or a <frame> element too', () => {
  const win = makeWindow();
  const viaObject = makeWindow();
  const viaFrame = makeWindow();
  class HTMLObjectElement {}
  Object.defineProperty(HTMLObjectElement.prototype, 'contentDocument', {
    configurable: true,
    enumerable: true,
    get: () => ({defaultView: viaObject}),
  });
  class HTMLFrameElement {}
  Object.defineProperty(HTMLFrameElement.prototype, 'contentWindow', {
    configurable: true,
    enumerable: true,
    get: () => viaFrame,
  });
  win.HTMLObjectElement = HTMLObjectElement;
  win.HTMLFrameElement = HTMLFrameElement;
  const document = {
    head: {appendChild: () => undefined},
    createElement: () => ({}),
  };
  vm.runInNewContext(WEB_HARDENING, {window: win, document, Object});
  expect(viaObject.RTCPeerConnection).toBeDefined();
  expect(
    new (win.HTMLObjectElement as new () => {contentDocument: unknown})()
      .contentDocument,
  ).toEqual({defaultView: viaObject});
  expect(viaObject.RTCPeerConnection).toBeUndefined();
  expect(
    new (win.HTMLFrameElement as new () => {contentWindow: unknown})()
      .contentWindow,
  ).toBe(viaFrame);
  expect(viaFrame.RTCPeerConnection).toBeUndefined();
});

it('takes the preconnect token out of a link before it is inserted, and out of link markup before it is parsed', () => {
  const win = makeWindow();
  const link = {
    nodeType: 1,
    nodeName: 'LINK',
    attributes: {rel: 'dns-prefetch PreConnect'} as Record<string, string>,
    getAttribute(name: string) {
      return this.attributes[name] ?? null;
    },
    setAttribute(name: string, value: string) {
      this.attributes[name] = value;
    },
  };
  let assigned = '';
  Object.defineProperty(
    (win.Element as {prototype: object}).prototype,
    'innerHTML',
    {
      configurable: true,
      enumerable: true,
      get: () => assigned,
      set: (value: string) => (assigned = value),
    },
  );
  vm.runInNewContext(WEB_HARDENING, {window: win, Object});
  new (
    win.Node as new () => {appendChild(node: unknown): unknown}
  )().appendChild(link);
  expect(link.attributes.rel).toBe('dns-prefetch blocked-preconnect');
  new (win.Element as new () => {innerHTML: string})().innerHTML =
    '<p>preconnect stays in text</p><LINK REL="preconnect" href="https://example.com">';
  expect(assigned).toBe(
    '<p>preconnect stays in text</p><LINK REL="blocked-preconnect" href="https://example.com">',
  );
});
