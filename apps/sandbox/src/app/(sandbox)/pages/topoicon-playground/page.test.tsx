// Copyright (c) Meta Platforms, Inc. and affiliates.
// @vitest-environment jsdom

/**
 * @file page.test.tsx
 * @output Fails when uploaded icons do not show, move or go away on the page
 * @position TopoIcon playground; the page with the converter in this thread
 */

import {File} from 'node:buffer';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import initPathKit from 'pathkit-wasm';
import {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {convertIcon, type IconJob} from './upload/convertIcon';
import TopoIconPlaygroundPage from './page';

// This test project does not compile StyleX, and the test reads no style.
vi.mock('@stylexjs/stylex', async importOriginal => ({
  ...(await importOriginal<object>()),
  create: (styles: Record<string, unknown>) =>
    Object.fromEntries(Object.keys(styles).map(key => [key, {$$css: true}])),
}));

const here = path.dirname(fileURLToPath(import.meta.url));
const wasm = createRequire(import.meta.url).resolve(
  'pathkit-wasm/bin/pathkit.wasm',
);
const kit = initPathKit({wasmBinary: new Uint8Array(fs.readFileSync(wasm))});

/** Runs the converter without a thread. */
class LocalWorker {
  static made = 0;
  onmessage: ((event: {data: unknown}) => void) | null = null;
  isRunning = true;
  constructor() {
    LocalWorker.made++;
    void kit.then(() => this.answer('ready'));
  }
  answer(data: unknown) {
    if (this.isRunning) {
      act(() => this.onmessage?.({data}));
    }
  }
  postMessage(job: IconJob) {
    const copy = structuredClone(job);
    // A new task for each job, so the page can answer between them.
    setTimeout(async () => this.answer(convertIcon(await kit, copy)), 0);
  }
  terminate() {
    this.isRunning = false;
  }
}

const LINE = 'fill="none" stroke="currentColor" stroke-width="1.5"';
const file = (name: string, body: string) =>
  new File(
    [
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${body}</svg>`,
    ],
    name,
  );
const FILES = [
  file('ring.svg', `<circle cx="12" cy="12" r="8" ${LINE}/>`),
  file('box.svg', `<path d="M4 4h16v16H4z" ${LINE}/>`),
  file('box-fill.svg', '<path d="M3.25 3.25h17.5v17.5H3.25z"/>'),
  file('words.svg', '<text>no</text>'),
];

const requests: string[] = [];

let root: Root;
const text = (): string => document.body.textContent ?? '';

/** The one element of `selector` with this accessible name. */
function find<T extends Element = HTMLElement>(selector: string, name: string) {
  const found = Array.from(document.querySelectorAll<T & Element>(selector));
  const labelOf = (element: Element): string =>
    element.getAttribute('aria-label') ??
    document.getElementById(element.getAttribute('aria-labelledby') ?? '')
      ?.textContent ??
    element.textContent ??
    '';
  const element = found.find(item => labelOf(item).trim() === name);
  if (!element) {
    throw new Error(
      `No ${selector} "${name}" in ${found.map(labelOf).slice(0, 40).join(', ')}`,
    );
  }
  return element;
}

const settle = (test: () => void): Promise<void> =>
  vi.waitFor(
    async () => {
      await act(() => new Promise(done => setTimeout(done, 5)));
      test();
    },
    {timeout: 8000, interval: 10},
  );

const press = (selector: string, name: string): Promise<void> =>
  act(async () => find(selector, name).click());

const largeIcon = (name: string): string =>
  find('svg[role="img"]', name).innerHTML;

// jsdom's own File has no text().
async function choose(files: File[]) {
  await act(async () => root.render(<TopoIconPlaygroundPage />));
  await settle(() => find('input', 'SVG files'));
  expect(LocalWorker.made).toBe(0);
  const input = find<HTMLInputElement>('input', 'SVG files');
  Object.defineProperty(input, 'files', {value: files, configurable: true});
  await act(async () => {
    input.dispatchEvent(new Event('change', {bubbles: true}));
  });
}

beforeEach(() => {
  LocalWorker.made = 0;
  requests.length = 0;
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('Worker', LocalWorker);
  vi.stubGlobal('fetch', async (url: string, options?: RequestInit) => {
    requests.push(`${options?.method ?? 'GET'} ${url}`);
    const name = path.basename(url.split('?')[0]);
    const folder = name.startsWith('lucide')
      ? '../../../../../../../packages/lab/src/topoicon/__fixtures__'
      : 'data';
    return new Response(fs.readFileSync(path.join(here, folder, name)));
  });
  root = createRoot(document.body.appendChild(document.createElement('div')));
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it('shows uploaded icons, moves their sliders and goes back to a library', async () => {
  await choose(FILES);
  await settle(() => expect(text()).toContain('2 icons ready.'));
  expect(text()).toContain('1 file not converted');
  expect(text()).toContain('words.svg: it has text, which needs a font');
  // The model of the first library is all that the page asked a server for.
  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatch(/^GET .*lucide-tests\.bin/);

  await press('button', 'ring');
  expect(text()).toContain('Stroke 1.50 on the 24 unit grid');
  const drawn = largeIcon('ring');
  const slider = find('[role="slider"]', 'Weight');
  await act(async () => {
    slider.focus();
    slider.dispatchEvent(
      new KeyboardEvent('keydown', {key: 'End', bubbles: true}),
    );
  });
  expect(text()).toContain('Stroke 2.25 on the 24 unit grid');
  const bold = largeIcon('ring');
  expect(bold).not.toBe(drawn);
  await press('button', 'Pixel');
  expect(largeIcon('ring')).toMatch(/d="M/);
  expect(largeIcon('ring')).not.toBe(bold);

  await press('[role="radio"]', 'Heroicons');
  await settle(() => expect(text()).toMatch(/Licence of the Heroicons icons/));
  await press('[role="radio"]', 'Yours');
  expect(text()).toContain('2 icons at 32px');
});

it('stops when the person cancels, and keeps the icons that are ready', async () => {
  const many = Array.from({length: 60}, (_, i) =>
    file(`ring ${i}.svg`, `<circle cx="12" cy="12" r="8" ${LINE}/>`),
  );
  await choose(many);
  await settle(() => find('[role="radio"]', 'Yours'));
  await press('button', 'Cancel');
  await settle(() => expect(text()).toMatch(/Cancelled\. \d+ icons? ready/));
  const ready = /Cancelled\. (\d+)/.exec(text())?.[1];
  expect(Number(ready)).toBeGreaterThan(0);
  expect(Number(ready)).toBeLessThan(60);
});
