// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Tests for the page's script in a rendered file: every render carries
 * the page's own script, which draws the live page over its markup in a
 * browser, and the file stays one self-describing, reversible file. Also
 * which esbuild builds the script, the CLI's esbuild-wasm included, and how
 * the render refuses when no esbuild can.
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import {JSDOM, VirtualConsole} from 'jsdom';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {parse as parseYaml} from 'yaml';
import {render} from './render.mjs';
import {doctor} from '../doctor/doctor.mjs';
import {
  readSourceBlock,
  renderedMarkupOf,
  SOURCE_TYPE,
} from '../../foundation/render/source-block.mjs';
import {ROOT_ID, scriptSafe} from '../../foundation/render/client-bundle.mjs';
import {CLI_DIR, findEsbuild} from '../../foundation/render/esbuild-dependency.mjs';
import {findInstalledPackage} from '../../foundation/fs/paths.mjs';
import {CARRY_ATTR, RenderError, renderPage} from '../../foundation/render/render-page.mjs';
import {cliVersion} from '../../foundation/integrations/cli-peer-version.mjs';
import {runCli} from '../../test-utils/run-cli.mjs';
import {pageDom, pageDrawn, pageTasks, pageWaitFor} from '../../test-utils/page-dom.mjs';
import {
  makeLinkedFixture,
  removeLinkedFixture,
} from '../../test-utils/linked-fixture.mjs';

/** @type {string} */
let dir;

/** @param {string} name @param {string | Buffer} content */
const put = (name, content) => {
  const file = path.join(dir, name);
  fs.mkdirSync(path.dirname(file), {recursive: true});
  fs.writeFileSync(file, content);
  return file;
};

/** @param {string} name */
const read = name => fs.readFileSync(path.join(dir, name), 'utf8');

/** @param {() => Promise<unknown>} fn */
async function errorOf(fn) {
  try {
    await fn();
  } catch (e) {
    return /** @type {any} */ (e);
  }
  return null;
}

const COUNTER = `import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {label} from './label';

export default function Counter() {
  const [count, setCount] = useState(0);
  return (
    <main>
      <Heading level={1}>Counter</Heading>
      <Text>{label(count)}</Text>
      <Button label="Add one" onClick={() => setCount(c => c + 1)} />
    </main>
  );
}
`;

const LABEL = `export const label = (n: number): string => \`Clicked \${n} times\`;\n`;

/** The page's script: the last script element, after the embedded source. @param {string} file */
const scriptOf = file =>
  file.slice(
    file.lastIndexOf('-->\n<script type="module">') + '-->\n<script type="module">'.length,
    file.lastIndexOf('</script>'),
  );

/** @type {any} */
let result;
/** @type {string} */
let html;

beforeAll(async () => {
  dir = makeLinkedFixture('astryx-render-interactive-', [
    '@astryxdesign',
    '@stylexjs',
    'react',
    'react-dom',
    'recharts',
  ]);
  put('src/counter.tsx', COUNTER);
  put('src/label.ts', LABEL);
  result = await render('src/counter.tsx', {cwd: dir, out: 'counter.html'});
  html = read('counter.html');
}, 120_000);

afterAll(() => {
  removeLinkedFixture(dir);
});

describe("a render, which carries the page's script", () => {
  it('reports the script it carried, and which esbuild built it', () => {
    expect(result.type).toBe('render.page');
    expect(result.data.scriptBytes).toBeGreaterThan(10_000);
    expect(result.data.scriptModules).toBeGreaterThan(3);
    expect(result.data.bytes).toBe(Buffer.byteLength(html));
    expect(result.data.esbuild).toEqual({
      build: expect.stringMatching(/^esbuild(-wasm)?$/),
      version: expect.stringMatching(/^0\.28\.\d+$/),
      reason: expect.any(String),
    });
  });

  it('puts the markup in the element the script draws into, and the script after the embedded source', () => {
    expect(html).toContain(`<body><div id="${ROOT_ID}">`);
    expect(html).toContain(`#${ROOT_ID}{display:contents}`);
    const block = html.indexOf(`<script type="${SOURCE_TYPE}">`);
    const script = html.lastIndexOf('-->\n<script type="module">');
    expect(block).toBeGreaterThan(0);
    expect(script).toBeGreaterThan(block);
    expect(html.endsWith('</script>\n</body></html>\n')).toBe(true);
    // The markup a reverse compares is the element and the page in it.
    expect(renderedMarkupOf(html)?.startsWith(`<div id="${ROOT_ID}">`)).toBe(
      true,
    );
  });

  it("says in its note that it runs the page's own script, and how to render it again", () => {
    const note = html.slice(html.indexOf('<!--'), html.indexOf('-->') + 3);
    expect(note).toContain(
      "The page's own script, at the end of the file, draws the page when it",
    );
    expect(note).not.toContain('It runs no script');
    expect(note).toMatch(
      /experimental export counter-restored\/counter\.tsx --out counter\.html\n/,
    );
    expect(note).toContain("before the page's script");
  });

  it('holds no path from this machine and nothing that ends its script early', () => {
    expect(html).not.toContain(dir);
    expect(html).not.toContain(os.homedir());
    const script = scriptOf(html);
    expect(script).not.toMatch(/<\/script/i);
    expect(script).not.toContain('<!--');
    expect(script).not.toContain('x-astryx-source');
    expect(scriptSafe('"</script><!--x-astryx-source"')).toBe(
      '"\\x3C/script>\\x3C!--x-astryx\\x2dsource"',
    );
  });

  it('writes the same bytes when rendered again', async () => {
    await render('src/counter.tsx', {cwd: dir, out: 'counter.html'});
    expect(read('counter.html')).toBe(html);
  }, 120_000);

  it('gives the page back exactly, with the command to render it again', async () => {
    const back = /** @type {any} */ (
      await render('counter.html', {
        cwd: dir,
        reverse: true,
        out: 'back/counter.tsx',
      })
    );
    expect(back.data).toMatchObject({
      mode: 'embedded',
      exact: true,
      edited: false,
    });
    expect(back.data.interactive).toBeUndefined();
    expect(read('back/counter.tsx')).toBe(COUNTER);
    expect(read('back/label.ts')).toBe(LABEL);
    const {stdout, status} = await runCli(
      [
        'experimental',
        'export',
        '--reverse',
        'counter.html',
        '--out',
        'back-2/counter.tsx',
      ],
      dir,
    );
    expect(status).toBe(0);
    expect(stdout).not.toMatch(/^interactive:/m);
    expect(stdout).toMatch(/^Export it again: .* --out counter\.html$/m);
  }, 120_000);

  it('keeps a classic script for a page that bundles a CommonJS module that does not ask for strict mode, and the page still works', async () => {
    put(
      'src/sloppy/count.js',
      `// Written for sloppy mode: it assigns a name it never declares.
module.exports = function next(n) {
  counted = n + 1;
  return counted;
};
`,
    );
    put(
      'src/sloppy/page.tsx',
      `import {useState} from 'react';
import next from './count.js';
export default function Page() {
  const [n, setN] = useState(0);
  return <button type="button" onClick={() => setN(next(n))}>Count {n}</button>;
}
import '@astryxdesign/core/astryx.css';
`,
    );
    await render('src/sloppy/page.tsx', {cwd: dir, out: 'sloppy.html'});
    const file = read('sloppy.html');
    // A module script would run the module in strict mode, where the write throws.
    expect(file).not.toContain('<script type="module">');
    expect(file.slice(file.lastIndexOf('-->\n<script>'))).toMatch(/^-->\n<script>[^<]/);
    const dom = await pageDom(file);
    await pageDrawn(dom);
    const button = /** @type {HTMLButtonElement} */ (dom.window.document.querySelector(`#${ROOT_ID} button`));
    button.click();
    await pageWaitFor(() => expect(button.textContent).toBe('Count 1'));
    dom.window.close();
  }, 120_000);

  it('keeps a classic script for a page that bundles a package written for sloppy mode, or one that reads document.currentScript', async () => {
    put('node_modules/sloppy-count/package.json', JSON.stringify({name: 'sloppy-count', main: 'index.js'}));
    put('node_modules/sloppy-count/index.js', 'module.exports = function next(n) { counted = n + 1; return counted; };\n');
    put('node_modules/script-base/package.json', JSON.stringify({name: 'script-base', type: 'module', exports: './index.js'}));
    put(
      'node_modules/script-base/index.js',
      "'use strict';\nexport const base = () => globalThis.document?.currentScript?.getAttribute('data-base') ?? 'none';\n",
    );
    for (const [name, page] of /** @type {const} */ ([
      ['pkg-sloppy', `import next from 'sloppy-count';
export default function Page() { return <button type="button" onClick={() => next(1)}>Go</button>; }
import '@astryxdesign/core/astryx.css';
`],
      ['pkg-current', `import {base} from 'script-base';
const at = base();
export default function Page() { return <p>{at}</p>; }
import '@astryxdesign/core/astryx.css';
`],
    ])) {
      put(`src/${name}/page.tsx`, page);
      await render(`src/${name}/page.tsx`, {cwd: dir, out: `${name}.html`});
      const file = read(`${name}.html`);
      expect(file, name).not.toContain('<script type="module">');
      expect(file.slice(file.lastIndexOf('-->\n<script>')), name).toMatch(/^-->\n<script>[^<]/);
    }
  }, 120_000);

  it('writes a module script for a page whose modules all run in strict mode', async () => {
    put(
      'src/strict/page.tsx',
      `export default function Page() {
  return <main>strict</main>;
}
import '@astryxdesign/core/astryx.css';
`,
    );
    await render('src/strict/page.tsx', {cwd: dir, out: 'strict.html'});
    expect(read('strict.html')).toContain('-->\n<script type="module">');
  }, 120_000);

  it('runs in a browser: the page draws itself over its markup and its button works', async () => {
    const errors = /** @type {string[]} */ ([]);
    const dom = await pageDom(html);
    dom.window.addEventListener('error', e =>
      errors.push(String(/** @type {any} */ (e).message)),
    );
    await pageDrawn(dom);
    const doc = dom.window.document;
    const root = /** @type {HTMLElement} */ (doc.getElementById(ROOT_ID));
    expect(root.textContent).toContain('Clicked 0 times');
    const button = /** @type {HTMLButtonElement} */ (
      doc.querySelector('button')
    );
    button.click();
    await pageWaitFor(() => expect(root.textContent).toContain('Clicked 1 times'));
    button.click();
    await pageWaitFor(() => expect(root.textContent).toContain('Clicked 2 times'));
    expect(errors).toEqual([]);
    dom.window.close();
  });

  it('moves to a place when a viewer that listens once the document has loaded cancels the click', async () => {
    put(
      'src/viewer-cancel.tsx',
      `import {useState} from 'react';
export default function Page() {
  const [n, setN] = useState(0);
  return (
    <main>
      <span id="members" />
      <button onClick={() => setN(n + 1)}>Count {n}</button>
      <a href="#members">Members</a>
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    await render('src/viewer-cancel.tsx', {cwd: dir, out: 'viewer-cancel.html'});
    // The viewer adds its document listener from DOMContentLoaded and scrolls
    // to the place itself, cancelling the browser's own move.
    const viewer = `<script>document.addEventListener('DOMContentLoaded', () => document.addEventListener('click', e => { if (e.target.closest('a[href^="#"]')) e.preventDefault(); }, true));</script>`;
    const file = read('viewer-cancel.html').replace('<head>', `<head><base href="https://viewer.test/board">${viewer}`);
    const dom = await pageDom(file, {url: 'about:srcdoc'});
    await pageDrawn(dom);
    const link = [...dom.window.document.querySelectorAll('a')].find(a => a.textContent === 'Members');
    link?.dispatchEvent(new dom.window.MouseEvent('click', {bubbles: true, cancelable: true, button: 0}));
    await pageWaitFor(() => expect(dom.window.location.hash).toBe('#members'));
    dom.window.close();
  }, 120_000);

  it('keeps a link to a place in the page inside the file, in a frame whose address is the viewer\u2019s', async () => {
    put(
      'src/places.tsx',
      `import {useEffect, useState} from 'react';
export default function Page() {
  const [hash, setHash] = useState('none');
  useEffect(() => {
    const onHash = () => setHash(window.location.hash || 'top');
    window.addEventListener('hashchange', onHash);
    setHash('listening');
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return (
    <main>
      <span id="big" />
      <span id="café" />
      <span id="100%" />
      <button id="opener" onClick={() => setHash('opened')}>Opener</button>
      <a href="#big">Big only</a>
      <div onClick={() => setHash('card')}>
        <a href="#big" onClick={e => e.stopPropagation()}>Stopped</a>
      </div>
      <div id="plain-card" />
      <a href="#café" onClick={() => document.getElementById('opener')?.click()}>Open then go</a>
      <a href="#café">Café</a>
      <a href="#100%">Hundred</a>
      <a href="#">All</a>
      <a href="#own" onClick={e => { e.preventDefault(); setHash('handled'); }}>Own</a>
      <p id="hash">{hash}</p>
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    await render('src/places.tsx', {cwd: dir, out: 'places.html'});
    // A frame given its document inline (srcdoc) has the viewer's address as
    // its base, so a bare "#big" would navigate the frame to the viewer.
    const file = read('places.html').replace(
      '<head>',
      '<head><base href="https://viewer.test/board">',
    );
    const dom = await pageDom(file, {url: 'about:srcdoc'});
    const doc = dom.window.document;
    // The page hears hashchange once its effect has run.
    await pageWaitFor(() => expect(doc.getElementById('hash')?.textContent).toBe('listening'));
    const click = (/** @type {string} */ text) => {
      const link = [...doc.querySelectorAll('a')].find(
        a => a.textContent === text,
      );
      // A mouse press focuses a link before its click, as in a browser.
      /** @type {any} */ (link)?.focus();
      const event = new dom.window.MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        button: 0,
      });
      link?.dispatchEvent(event);
      return event;
    };
    // A first click on "#", while the address has no fragment yet, is a move
    // to the top inside the same document, never a load of the file again.
    /** @type {any} */ (dom.window).stillHere = true;
    const entries = dom.window.history.length;
    expect(click('All').defaultPrevented).toBe(true);
    await pageTasks(dom);
    expect(dom.window.location.href).toBe('about:srcdoc#');
    expect(/** @type {any} */ (dom.window).stillHere).toBe(true);
    // A new place adds a history entry, as in a tab, so Back stays in the file.
    expect(dom.window.history.length).toBe(entries + 1);
    // A link whose handler stops the click on its way still moves inside the
    // file, and the card around it never hears the click.
    expect(click('Stopped').defaultPrevented).toBe(true);
    await pageTasks(dom);
    expect(dom.window.location.href).toBe('about:srcdoc#big');
    await pageWaitFor(() => expect(doc.getElementById('hash')?.textContent).toBe('#big'));
    expect(click('Big only').defaultPrevented).toBe(true);
    await pageTasks(dom);
    expect(dom.window.location.href).toBe('about:srcdoc#big');
    expect(doc.getElementById('hash')?.textContent).toBe('#big');
    // A link whose handler stops the click and cancels it without
    // preventDefault (\`return false\`, \`returnValue = false\`) stays put.
    const card = /** @type {HTMLElement} */ (doc.getElementById('plain-card'));
    card.innerHTML =
      '<a id="falsy" href="#café" onclick="event.stopPropagation(); return false">False</a>' +
      '<a id="rv" href="#café" onclick="event.stopPropagation(); event.returnValue = false">Return value</a>';
    click('False');
    click('Return value');
    await pageTasks(dom);
    expect(dom.window.location.href).toBe('about:srcdoc#big');
    // The same link again is a move to the same place, still inside the file.
    expect(click('Big only').defaultPrevented).toBe(true);
    await pageTasks(dom);
    expect(dom.window.location.href).toBe('about:srcdoc#big');
    // An id the address encodes, and one that is not encoded text.
    click('Café');
    await pageTasks(dom);
    expect(dom.window.location.hash).toBe('#caf%C3%A9');
    expect(click('Café').defaultPrevented).toBe(true);
    click('Hundred');
    await pageTasks(dom);
    expect(dom.window.location.href).toBe('about:srcdoc#100%');
    click('Big only');
    await pageTasks(dom);
    expect(dom.window.location.hash).toBe('#big');
    // A link whose own handler clicks another element first still moves
    // inside the file once its own click reaches the window.
    click('Big only');
    await pageTasks(dom);
    expect(click('Open then go').defaultPrevented).toBe(true);
    await pageTasks(dom);
    expect(dom.window.location.href).toBe('about:srcdoc#caf%C3%A9');
    click('Big only');
    await pageTasks(dom);
    // A listener the page adds on the window after the file's script still
    // cancels the move.
    const cancel = (/** @type {Event} */ e) => e.preventDefault();
    dom.window.addEventListener('click', cancel);
    click('All');
    await pageTasks(dom);
    expect(dom.window.location.hash).toBe('#big');
    dom.window.removeEventListener('click', cancel);
    // A handler the page adds on the document after the file's script still
    // cancels the move.
    const stop = (/** @type {Event} */ e) => e.preventDefault();
    doc.addEventListener('click', stop);
    click('All');
    await pageTasks(dom);
    expect(dom.window.location.hash).toBe('#big');
    doc.removeEventListener('click', stop);
    click('All');
    await pageTasks(dom);
    expect(dom.window.location.href.startsWith('about:srcdoc')).toBe(true);
    expect(dom.window.location.hash).toBe('');
    // A link the page handles itself keeps its own way.
    click('Own');
    await pageWaitFor(() => expect(doc.getElementById('hash')?.textContent).toBe('handled'));
    expect(dom.window.location.hash).toBe('');
    dom.window.close();
  }, 120_000);

  it('asks for no focus in its first paint, and the drawn page focuses as the app does', async () => {
    put(
      'src/focus.tsx',
      `export default function Page() {
  return (
    <main>
      <input aria-label="Search" autoFocus data-note="no autofocus here" />
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    await render('src/focus.tsx', {cwd: dir, out: 'focus.html'});
    const file = read('focus.html');
    const markup = renderedMarkupOf(file) ?? '';
    expect(markup).toContain('aria-label="Search"');
    expect(markup).toContain('data-note="no autofocus here"');
    // Raw HTML can quote a value with single quotes or none: its text stays.
    const {withoutAutofocus} =
      await import('../../foundation/render/render-page.mjs');
    expect(
      withoutAutofocus(
        `<span title='press autofocus now' data-x=autofocus autofocus>x</span>`,
      ),
    ).toBe(`<span title='press autofocus now' data-x=autofocus>x</span>`);
    // It reads tags as the render's HTML reader does: spaces around `=` and a
    // `>` inside a quoted value are part of the attribute.
    expect(
      withoutAutofocus(
        `<span title = "press autofocus now" autofocus>x</span>`,
      ),
    ).toBe(`<span title = "press autofocus now">x</span>`);
    expect(withoutAutofocus(`<input title="a>b" autofocus>`)).toBe(
      `<input title="a>b">`,
    );
    // An unquoted value keeps a space before a `/` that follows the cut, so
    // it never reads as part of the value.
    expect(withoutAutofocus(`<input title=x autofocus/>`)).toBe(
      `<input title=x />`,
    );
    const painted = new JSDOM(markup).window.document.querySelector('input');
    expect(painted?.hasAttribute('autofocus')).toBe(false);
    const dom = await pageDom(file);
    await pageDrawn(dom);
    const input = dom.window.document.querySelector(
      'input[aria-label="Search"]',
    );
    await pageWaitFor(() => expect(dom.window.document.activeElement).toBe(input));
    dom.window.close();
  });

  it('opens a link out of the file in a new tab, and submits a form itself, also on Enter', async () => {
    put(
      'src/form.tsx',
      `import {useState} from 'react';
export default function Page() {
  const [sent, setSent] = useState('nothing');
  const [name, setName] = useState('');
  return (
    <main>
      <a href="https://example.com/docs">Docs</a>
      <a href="#top">Top</a>
      <a href="https://example.com/self" target="_self">Self</a>
      <form onSubmit={e => { e.preventDefault(); setSent(name || 'empty'); }}>
        <input aria-label="Name" value={name} onChange={e => setName(e.target.value)} />
        <button type="submit">Send</button>
      </form>
      <form onSubmit={e => { e.preventDefault(); setSent('searched'); }}>
        <input aria-label="Search" />
      </form>
      <p id="sent">{sent}</p>
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    await render('src/form.tsx', {cwd: dir, out: 'form.html'});
    const file = read('form.html');
    // The first paint opens it in a new tab too, before the script runs.
    const markup = renderedMarkupOf(file) ?? '';
    expect(markup).toContain(
      '<a href="https://example.com/docs" target="_blank" rel="noopener noreferrer">Docs</a>',
    );
    expect(markup).toContain('<a href="#top">Top</a>');
    expect(markup).toContain(
      '<a href="https://example.com/self" target="_self">Self</a>',
    );
    const dom = await pageDom(file);
    await pageDrawn(dom);
    const doc = dom.window.document;
    const sent = () => doc.getElementById('sent')?.textContent;
    const docs = /** @type {HTMLAnchorElement} */ (
      doc.querySelector('a[href="https://example.com/docs"]')
    );
    // The link the script drew has no target until it is clicked.
    expect(docs.hasAttribute('target')).toBe(false);
    docs.dispatchEvent(
      new dom.window.MouseEvent('click', {bubbles: true, cancelable: true}),
    );
    expect(docs.getAttribute('target')).toBe('_blank');
    expect(docs.getAttribute('rel')).toBe('noopener noreferrer');
    /** @type {HTMLButtonElement} */ (doc.querySelector('button')).click();
    await pageWaitFor(() => expect(sent()).toBe('empty'));
    doc.querySelector('input[aria-label="Search"]')?.dispatchEvent(
      new dom.window.KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
      }),
    );
    await pageWaitFor(() => expect(sent()).toBe('searched'));
    dom.window.close();
  }, 120_000);

  it('reads each imported image the embedded source carries from it, so the script holds no copy, and keeps a copy of one the source leaves out', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    );
    put('src/shot.png', png);
    // Under a dot-folder, which the embedded source never carries.
    const other = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
      'base64',
    );
    put('src/.art/hidden.png', other);
    put(
      'src/shots.tsx',
      `import {useEffect, useState} from 'react';
import shot from './shot.png';
import hidden from './.art/hidden.png';
export default function Page() {
  const [drawn, setDrawn] = useState('no');
  useEffect(() => setDrawn('yes'), []);
  return (
    <main data-drawn={drawn}>
      <img src={shot} alt="One" />
      <img src={shot} alt="Two" />
      <img src={hidden} alt="Hidden" />
      {/* A page that shows a rendered file's source block in its markup. */}
      <script type="application/x-astryx-source" dangerouslySetInnerHTML={{__html: '{"files":[]}'}} />
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    await render('src/shots.tsx', {cwd: dir, out: 'shots.html'});
    const file = read('shots.html');
    const script = file.slice(file.lastIndexOf('<script type="module">'));
    const data = png.toString('base64');
    // The carried image is in the markup per image shown and once in the
    // embedded source; the one the source leaves out keeps its own copy.
    expect(script).not.toContain(data);
    expect(script.split(other.toString('base64')).length - 1).toBe(1);
    const dom = await pageDom(file);
    // The script drew the page: only its effect sets the marker.
    await pageWaitFor(() =>
      expect(
        dom.window.document
          .querySelector(`#${ROOT_ID} main`)
          ?.getAttribute('data-drawn'),
      ).toBe('yes'),
    );
    const shown = [
      ...dom.window.document.querySelectorAll(`#${ROOT_ID} img`),
    ].map(img => img.getAttribute('src'));
    expect(shown).toEqual([
      `data:image/png;base64,${data}`,
      `data:image/png;base64,${data}`,
      `data:image/png;base64,${other.toString('base64')}`,
    ]);
    dom.window.close();
  }, 120_000);

  it('keeps showing an image the page names by a string path once the script draws the page', async () => {
    // A 1x1 PNG beside the page, named by a string, not imported.
    put(
      'src/photo.png',
      Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
        'base64',
      ),
    );
    put(
      'src/pictured.tsx',
      `export default function Page() {
  return (
    <main>
      <img src="./photo.png" alt="Photo" />
      <img srcSet="./photo.png 1x, ./photo.png 2x" alt="Sharp" />
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    await render('src/pictured.tsx', {cwd: dir, out: 'pictured.html'});
    // The script reads the image from the first paint: the file holds its
    // data: URI only where the markup shows it; the embedded source keeps
    // its own copy for --reverse.
    const html = read('pictured.html');
    const pageScript = html.slice(html.lastIndexOf('<script type="module">'));
    expect(pageScript).not.toContain('data:image/png');
    expect(html.split('data:image/png;base64,').length - 1).toBe(3);
    const dom = await pageDom(html);
    await pageDrawn(dom);
    const doc = dom.window.document;
    const photo = doc.querySelector(`#${ROOT_ID} img[alt="Photo"]`);
    const sharp = doc.querySelector(`#${ROOT_ID} img[alt="Sharp"]`);
    expect(photo?.getAttribute('src')).toMatch(/^data:image\/png;base64,/);
    expect(sharp?.getAttribute('srcset')).toMatch(
      /^data:image\/png;base64,\S+ 1x, data:image\/png;base64,\S+ 2x$/,
    );
    // The script drew them: they are not the first paint's elements.
    expect(doc.getElementById(ROOT_ID)?.innerHTML).not.toContain('./photo.png');
    expect(doc.getElementById(ROOT_ID)?.innerHTML).not.toContain(CARRY_ATTR);
    dom.window.close();
    // The first paint's own attribute is the render's: the page comes back
    // exactly, with no change reported.
    const back = /** @type {any} */ (await render('pictured.html', {cwd: dir, reverse: true, out: 'pictured-back/pictured.tsx'}));
    expect(back.data).toMatchObject({mode: 'embedded', exact: true, edited: false});
    expect(read('pictured-back/pictured.tsx')).not.toContain(CARRY_ATTR);
  }, 120_000);

  it('reads each local image of a srcset the code builds from the first paint, so the file holds it once', async () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
    put('src/pair/a.png', Buffer.concat([png, Buffer.from([1])]));
    put('src/pair/b.png', Buffer.concat([png, Buffer.from([2])]));
    put(
      'src/pair/page.tsx',
      `const a = './a.png';
const b = './b.png';
export default function Page() {
  return (
    <main>
      <img srcSet={\`\${a} 1x, \${b} 2x\`} alt="Pair" />
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    await render('src/pair/page.tsx', {cwd: dir, out: 'pair.html'});
    const file = read('pair.html');
    const dataOf = (/** @type {number} */ n) => `data:image/png;base64,${Buffer.concat([png, Buffer.from([n])]).toString('base64')}`;
    // Each image's data: URI is in the file once, in the first paint's
    // srcset; the embedded source keeps its own copy for --reverse.
    for (const n of [1, 2]) expect(file.split(dataOf(n)).length - 1, String(n)).toBe(1);
    const dom = await pageDom(file);
    await pageDrawn(dom);
    const drawn = dom.window.document.querySelector(`#${ROOT_ID} img[alt="Pair"]`)?.getAttribute('srcset');
    expect(drawn).toBe(`${dataOf(1)} 1x, ${dataOf(2)} 2x`);
    dom.window.close();
  }, 120_000);

  it('reads no candidate from a whole src that holds a comma and a space, so a later image of a name inside it keeps its own data', async () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
    put('src/comma/Logo, dark.png', Buffer.concat([png, Buffer.from([1])]));
    put('src/comma/dark.png', Buffer.concat([png, Buffer.from([2])]));
    put(
      'src/comma/page.tsx',
      `import {useState} from 'react';
const DARK = 'dark.png';
export default function Page() {
  const [open, setOpen] = useState(false);
  return (
    <main>
      <img src="./Logo, dark.png" alt="Logo" />
      <noscript><img src="dark.png" alt="Fallback" /></noscript>
      <button onClick={() => setOpen(true)}>Show</button>
      {open && <img src={DARK} alt="Later" />}
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    await render('src/comma/page.tsx', {cwd: dir, out: 'comma.html'});
    const file = read('comma.html');
    expect(file).not.toContain('__astryxCandidate');
    const dataOf = (/** @type {number} */ n) => `data:image/png;base64,${Buffer.concat([png, Buffer.from([n])]).toString('base64')}`;
    const dom = await pageDom(file);
    await pageDrawn(dom);
    const doc = dom.window.document;
    expect(doc.querySelector(`#${ROOT_ID} img[alt="Logo"]`)?.getAttribute('src')).toBe(dataOf(1));
    /** @type {HTMLButtonElement} */ (doc.querySelector(`#${ROOT_ID} button`)).click();
    await pageWaitFor(() => expect(doc.querySelector(`#${ROOT_ID} img[alt="Later"]`)?.getAttribute('src')).toBe(dataOf(2)));
    dom.window.close();
  }, 120_000);

  it('reads the last rewrite of a name that a srcSet names first and a src names after, as the page without marks does', async () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
    put('src/order/Logo, dark.png', png);
    // With `dark.png` there too, the srcSet rewrites to `./Logo, data:…`
    // first, and the src's later rewrite must win.
    put('src/order/dark.png', Buffer.concat([png, Buffer.from([7])]));
    put(
      'src/order/page.tsx',
      `import {useState} from 'react';
const LOGO = './Logo, dark.png';
export default function Page() {
  const [n, setN] = useState(0);
  return (
    <main>
      <img srcSet={LOGO} alt="Set" />
      <img src={LOGO} alt="Logo" />
      <button onClick={() => setN(n + 1)}>Again {n}</button>
      {n > 0 && <img src={LOGO} alt="Later" />}
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    await render('src/order/page.tsx', {cwd: dir, out: 'order.html'});
    const data = `data:image/png;base64,${png.toString('base64')}`;
    const dom = await pageDom(read('order.html'));
    await pageDrawn(dom);
    const doc = dom.window.document;
    expect(doc.querySelector(`#${ROOT_ID} img[alt="Logo"]`)?.getAttribute('src')).toBe(data);
    /** @type {HTMLButtonElement} */ (doc.querySelector(`#${ROOT_ID} button`)).click();
    await pageWaitFor(() => expect(doc.querySelector(`#${ROOT_ID} img[alt="Later"]`)?.getAttribute('src')).toBe(data));
    dom.window.close();
  }, 120_000);

  it('marks nothing after markup a serializer never writes, so every later image keeps its own copy', async () => {
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64');
    put('src/gate/before.png', png);
    put('src/gate/after.png', Buffer.concat([png, Buffer.from([1])]));
    const shapes = {
      // An end tag for an element open below an svg root, and
      // </foreignObject> with a <span> open.
      'svg-unclosed': '<svg><rect width="1" height="1"/>',
      'span-in-foreign': '<svg><foreignObject><span></foreignObject></span></foreignObject></svg>',
      'stray-end': '<b>bold</i></b>',
      cdata: '<svg><![CDATA[ a ]]></svg>',
      'bogus-comment': '<?x ?>',
      'self-closing-html': '<span/>text',
      frameset: '<frameset></frameset>',
      plaintext: '<plaintext>',
      // A comment a browser ends at --!>, and a start tag inside a select
      // that Firefox reads its own way.
      'comment-bang': '<!-- note --!><textarea> --><img src="./after.png"><!-- </textarea> -->',
      'select-xmp': '<select><xmp><textarea></xmp></select><img src="./after.png"></textarea>',
      // A browser running scripts reads a noscript's content as text up to
      // the first </noscript, here inside the style the scanner reads.
      'noscript-end-in-style': '<noscript><style></noscript><textarea></style></noscript><img src="./after.png"><textarea></textarea>',
    };
    for (const [name, html] of Object.entries(shapes)) {
      put(
        `src/gate/${name}.tsx`,
        `export default function Page() {
  return (
    <main>
      <img src="./before.png" alt="Before" />
      <div dangerouslySetInnerHTML={{__html: ${JSON.stringify(html)}}} />
      <img src="./after.png" alt="After" />
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
      );
      await render(`src/gate/${name}.tsx`, {cwd: dir, out: `gate-${name}.html`});
      const file = read(`gate-${name}.html`);
      const tag = (/** @type {string} */ alt) => file.match(new RegExp(`<img[^>]*alt="${alt}"[^>]*>`))?.[0] ?? '';
      // The inner HTML's own image of after.png carries no mark either.
      expect(file.match(new RegExp(`<img[^>]*${CARRY_ATTR}="[^"]*src:1`)), name).toBeNull();
      // Before the shape the scanner and a browser agree: the mark stays.
      expect(tag('Before'), name).toContain(CARRY_ATTR);
      // After it nothing is marked.
      if (name !== 'plaintext') expect(tag('After'), name).not.toContain(CARRY_ATTR);
    }
  }, 240_000);

  it('keeps an image that a longer string or a <noscript> names, once the script draws the page', async () => {
    put(
      'src/shapes/photo.png',
      Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=', 'base64'),
    );
    put(
      'src/shapes/page.tsx',
      `export default function Page() {
  return (
    <main>
      <img src="./photo.png" alt="Plain" />
      <div data-k="inner" dangerouslySetInnerHTML={{__html: '<img src="./photo.png" alt="Inner">'}} />
      <div data-k="css" style={{backgroundImage: 'url("./photo.png")', width: 4, height: 4}} />
      <div data-k="bare" style={{backgroundImage: 'url(./photo.png)', width: 4, height: 4}} />
      <noscript><img src="./photo.png" alt="Fallback" /></noscript>
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    put(
      'src/shapes/nested-template.tsx',
      `const PATH = './photo.png';
export default function Page() {
  return (
    <main>
      <div dangerouslySetInnerHTML={{__html: '<template><template><i>inner</i></template><img src="./photo.png" alt="Kept"></template>'}} />
      <p>{typeof document === 'undefined' ? '' : <img src={PATH} alt="Drawn" />}</p>
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    put(
      'src/shapes/comment-textarea.tsx',
      `const PATH = './photo.png';
export default function Page() {
  return (
    <main>
      <div dangerouslySetInnerHTML={{__html: '<!-- <img src="./photo.png" alt="Old"> -->'}} />
      <div dangerouslySetInnerHTML={{__html: '<textarea><img src="./photo.png" alt="Text"></textarea>'}} />
      <p>{typeof document === 'undefined' ? '' : <img src={PATH} alt="Drawn" />}</p>
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    put(
      'src/shapes/raw-elements.tsx',
      `const PATH = './photo.png';
const IMG = '<img src="./photo.png" alt="Quoted">';
const SHAPES = [
  \`<iframe>\${IMG}</iframe>\`,
  \`<xmp>\${IMG}</xmp>\`,
  \`<noembed>\${IMG}</noembed>\`,
  \`<noframes>\${IMG}</noframes>\`,
  \`<?php \${IMG} ?>\`,
  \`<!bogus \${IMG}>\`,
  \`</ \${IMG}>\`,
  \`<textarea></textareas>\${IMG}</textarea>\`,
  \`<title></titles>\${IMG}</title>\`,
  \`<iframe></iframes>\${IMG}</iframe>\`,
  \`<script><!--<script>\${IMG}</script>x</script>\`,
  \`<span data-tip='\${IMG}'>tip</span>\`,
  \`<svg><![CDATA[ a > b \${IMG} ]]></svg>\`,
  \`<x.y title='\${IMG}'>name</x.y>\`,
  \`<math></svg><![CDATA[ a > \${IMG} ]]></math>\`,
  '<frame src="./photo.png">',
  \`<select><option>Photo \${IMG}</option></select>\`,
  \`<textarea/>\${IMG}</textarea>\`,
  \`<iframe/>\${IMG}</iframe>\`,
  \`<title/>\${IMG}</title>\`,
  \`<noscript/>\${IMG}</noscript>\`,
  \`<template/>\${IMG}</template>\`,
  \`<svg><foreignObject><div></svg><![CDATA[ a > \${IMG} ]]></div></foreignObject></svg>\`,
  \`<svg><foreignObject><textarea/>\${IMG}</textarea></foreignObject></svg>\`,
  \`<svg><desc><noscript/>\${IMG}</noscript></desc></svg>\`,
  \`<svg><title><template/>\${IMG}</template></title></svg>\`,
  \`<math><mi><iframe/>\${IMG}</iframe></mi></math>\`,
  \`<math><mtext><style/>\${IMG}</style></mtext></math>\`,
  \`<svg><p><title/>\${IMG}</title></svg>\`,
  \`<svg><foreignObject><div></foreignObject><textarea/>\${IMG}</textarea></div></foreignObject></svg>\`,
  \`<svg><desc></svg></desc><textarea/>\${IMG}</textarea>\`,
  \`<math><mi><svg></math><textarea/>\${IMG}</textarea>\`,
  \`<math><annotation-xml encoding="text/html"><textarea/>\${IMG}</textarea></annotation-xml></math>\`,
];
export default function Page() {
  return (
    <main>
      {SHAPES.map(html => <div key={html} dangerouslySetInnerHTML={{__html: html}} />)}
      <p>{typeof document === 'undefined' ? '' : <img src={PATH} alt="Drawn" />}</p>
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    // Other bytes, so other.png's data differs from photo.png's.
    put('src/shapes/other.png', Buffer.concat([fs.readFileSync(path.join(dir, 'src/shapes/photo.png')), Buffer.from([0])]));
    put(
      'src/shapes/two-src.tsx',
      `const OTHER = './other.png';
export default function Page() {
  return (
    <main>
      <div dangerouslySetInnerHTML={{__html: '<img src="./photo.png" src="./other.png" alt="Two">'}} />
      <p>{typeof document === 'undefined' ? '' : <img src={OTHER} alt="Drawn" />}</p>
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    put(
      'src/shapes/alt-gt.tsx',
      `const PHOTO = './photo.png';
export default function Page() {
  return (
    <main>
      <div dangerouslySetInnerHTML={{__html: '<img src="./photo.png" srcset="./photo.png 2x" alt="Step 1 > Step 2" width="72">'}} />
      <p>{typeof document === 'undefined' ? '' : <img src={PHOTO} alt="Drawn" />}</p>
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    put(
      'src/shapes/only-noscript.tsx',
      `const PATH = './photo.png';
export default function Page() {
  return (
    <main>
      <noscript><img src={PATH} alt="Fallback" /></noscript>
      <p>{typeof document === 'undefined' ? '' : <img src={PATH} alt="Drawn" />}</p>
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    for (const [page, out] of [['src/shapes/page.tsx', 'shapes.html'], ['src/shapes/only-noscript.tsx', 'only-noscript.html'], ['src/shapes/nested-template.tsx', 'nested-template.html'], ['src/shapes/comment-textarea.tsx', 'comment-textarea.html'], ['src/shapes/raw-elements.tsx', 'raw-elements.html'], ['src/shapes/two-src.tsx', 'two-src.html'], ['src/shapes/alt-gt.tsx', 'alt-gt.html']]) {
      await render(page, {cwd: dir, out});
    }
    /** @param {string} file */
    const drawn = async file => {
      const dom = await pageDom(read(file));
      await pageDrawn(dom);
      const root = /** @type {Element} */ (dom.window.document.getElementById(ROOT_ID));
      const out = {
        plain: root.querySelector('img[alt="Plain"]')?.getAttribute('src'),
        inner: root.querySelector('[data-k="inner"] img')?.getAttribute('src'),
        css: root.querySelector('[data-k="css"]')?.getAttribute('style'),
        bare: root.querySelector('[data-k="bare"]')?.getAttribute('style'),
        drawn: root.querySelector('img[alt="Drawn"]')?.getAttribute('src'),
      };
      dom.window.close();
      return out;
    };
    const shapes = await drawn('shapes.html');
    expect(shapes.plain).toMatch(/^data:image\/png;base64,/);
    expect(shapes.inner).toMatch(/^data:image\/png;base64,/);
    expect(shapes.css).toMatch(/url\("?data:image\/png;base64,/);
    expect(shapes.bare).toMatch(/url\("?data:image\/png;base64,/);
    // Only the whole string "./photo.png" is read from the first paint.
    const script = read('shapes.html').slice(read('shapes.html').lastIndexOf('-->\n<script type="module">'));
    expect(script).not.toMatch(/["'(]__astryxCarried\[/);
    expect(script).toContain('__astryxCarried[0]');
    const onlyNoscript = await drawn('only-noscript.html');
    expect(onlyNoscript.drawn).toMatch(/^data:image\/png;base64,/);
    // An image inside a <template> that holds another <template> carries
    // nothing the script can read either.
    const nested = await drawn('nested-template.html');
    expect(nested.drawn).toMatch(/^data:image\/png;base64,/);
    // Nor does one inside a comment or a <textarea>'s text.
    const quoted = await drawn('comment-textarea.html');
    expect(quoted.drawn).toMatch(/^data:image\/png;base64,/);
    // Nor inside <iframe>, <xmp>, <noembed> or <noframes> text, past a longer
    // end tag (</textareas>), in a script's escaped text, inside another
    // attribute's value, in a bogus comment (<?…>, <!…>, </ …>), inside a
    // <select>, after a self-closing raw-text or template tag a browser
    // opens anyway, or in CDATA a browser still reads as such.
    expect(read('raw-elements.html')).not.toContain(CARRY_ATTR);
    const raw = await drawn('raw-elements.html');
    expect(raw.drawn).toMatch(/^data:image\/png;base64,/);
    // With two src attributes, only the first, the one a browser keeps, is
    // carried: the script's ./other.png keeps its own data.
    expect(read('two-src.html')).toContain(`${CARRY_ATTR}="src:0"`);
    expect(read('two-src.html')).not.toContain('src:1');
    const two = await drawn('two-src.html');
    expect(two.drawn).toMatch(/^data:image\/png;base64,/);
    // An element's marks come once, after its last attribute, even when a
    // value before them holds a '>'.
    expect(read('alt-gt.html')).toMatch(new RegExp(`alt="Step 1 > Step 2" width="72" ${CARRY_ATTR}="src:0 srcset:1"`));
    const altGt = await drawn('alt-gt.html');
    expect(altGt.drawn).toMatch(/^data:image\/png;base64,/);
  }, 120_000);

  it("keeps a theme's rules for a part Core draws only after a click, and the part shows them", async () => {
    // Core names a part's class at run time (`banner-icon` becomes
    // `astryx-banner-icon`), so the script holds only the part's name.
    put(
      'src/notice.css',
      '.astryx-banner-icon{outline-style:dotted}.astryx-never-a-part{outline-style:dashed}\n',
    );
    put(
      'src/notice.tsx',
      `import {useState} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import './notice.css';

export default function Notice() {
  const [shown, setShown] = useState(false);
  return (
    <main>
      <Button label="Show notice" onClick={() => setShown(true)} />
      {shown && <Banner status="warning" title="Saved for later" />}
    </main>
  );
}
`,
    );
    await render('src/notice.tsx', {cwd: dir, out: 'notice.html'});
    const file = read('notice.html');
    expect(renderedMarkupOf(file)).not.toContain('astryx-banner-icon');
    expect(file).toContain('.astryx-banner-icon{outline-style:dotted}');
    expect(file).not.toContain('.astryx-never-a-part');
    const dom = await pageDom(file);
    await pageDrawn(dom);
    const doc = dom.window.document;
    /** @type {HTMLButtonElement} */ (doc.querySelector('button')).click();
    await pageWaitFor(() => expect(doc.querySelector(`#${ROOT_ID} .astryx-banner-icon`)).not.toBeNull());
    const icon = doc.querySelector(`#${ROOT_ID} .astryx-banner-icon`);
    expect(
      dom.window.getComputedStyle(/** @type {Element} */ (icon)).outlineStyle,
    ).toBe('dotted');
    dom.window.close();
  }, 120_000);

  it('keeps showing an image the page names by a path from the site root once the script draws the page', async () => {
    put(
      'site/public/pics/shoe.png',
      Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
        'base64',
      ),
    );
    put(
      'site/src/shoe.tsx',
      `const shoe = {src: '/pics/shoe.png'};
export default function Page() {
  return <main><img src={shoe.src} alt="Shoe" /></main>;
}
import '@astryxdesign/core/astryx.css';
`,
    );
    await render('site/src/shoe.tsx', {cwd: dir, out: 'shoe.html'});
    const dom = await pageDom(read('shoe.html'));
    await pageDrawn(dom);
    const doc = dom.window.document;
    expect(doc.querySelector(`#${ROOT_ID} img[alt="Shoe"]`)?.getAttribute('src')).toMatch(/^data:image\/png;base64,/);
    expect(doc.getElementById(ROOT_ID)?.innerHTML).not.toContain('/pics/shoe.png');
    dom.window.close();
  }, 120_000);

  it('carries an image the page draws only after a click, and shows it then from the carried data', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
      'base64',
    );
    put('drawn-later/public/pics/later.png', png);
    put('drawn-later/src/near.png', png);
    put(
      'drawn-later/src/later.tsx',
      `import {useState} from 'react';
const photos = ['/pics/later.png', './near.png'];
export default function Page() {
  const [open, setOpen] = useState(false);
  return (
    <main>
      <button type="button" onClick={() => setOpen(true)}>Show</button>
      {open && photos.map(src => <img key={src} src={src} alt={src} />)}
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    const rendered = /** @type {any} */ (
      await render('drawn-later/src/later.tsx', {cwd: dir, out: 'drawn-later.html'})
    );
    expect(rendered.data.files).toEqual(
      expect.arrayContaining(['public/pics/later.png', 'src/near.png']),
    );
    const dom = await pageDom(read('drawn-later.html'));
    await pageDrawn(dom);
    const doc = dom.window.document;
    expect(doc.querySelectorAll(`#${ROOT_ID} img`)).toHaveLength(0);
    /** @type {HTMLButtonElement} */ (doc.querySelector(`#${ROOT_ID} button`)).click();
    await pageWaitFor(() => expect(doc.querySelectorAll(`#${ROOT_ID} img`)).toHaveLength(2));
    const srcs = [...doc.querySelectorAll(`#${ROOT_ID} img`)].map(img => img.getAttribute('src'));
    for (const src of srcs) expect(src).toMatch(/^data:image\/png;base64,/);
    dom.window.close();
    const back = /** @type {any} */ (
      await render('drawn-later.html', {cwd: dir, reverse: true, out: 'drawn-later-back/src/later.tsx'})
    );
    expect(back.data.exact).toBe(true);
    expect(fs.readFileSync(path.join(dir, 'drawn-later-back/public/pics/later.png'))).toEqual(png);
    expect(fs.readFileSync(path.join(dir, 'drawn-later-back/src/near.png'))).toEqual(png);
  }, 120_000);

  it('shows an image named with percent-escapes that the page draws only after a click', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
      'base64',
    );
    put('escaped-later/c d.png', png);
    put(
      'escaped-later/page.tsx',
      `import {useState} from 'react';
export default function Page() {
  const [open, setOpen] = useState(false);
  return <main><button type="button" onClick={() => setOpen(true)}>Show</button>{open && <img src="./c%20d.png" alt="Later" />}</main>;
}
import '@astryxdesign/core/astryx.css';
`,
    );
    await render('escaped-later/page.tsx', {cwd: dir, out: 'escaped-later.html'});
    const dom = await pageDom(read('escaped-later.html'));
    await pageDrawn(dom);
    const doc = dom.window.document;
    /** @type {HTMLButtonElement} */ (doc.querySelector(`#${ROOT_ID} button`)).click();
    await pageWaitFor(() =>
      expect(doc.querySelector(`#${ROOT_ID} img[alt="Later"]`)?.getAttribute('src')).toBe(
        `data:image/png;base64,${png.toString('base64')}`,
      ),
    );
    dom.window.close();
    const back = /** @type {any} */ (await render('escaped-later.html', {cwd: dir, reverse: true, out: 'escaped-later-back/page.tsx'}));
    expect(back.data.exact).toBe(true);
  }, 120_000);

  it('shows the file a relative string names from the page, also when modules in two folders each name one', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
      'base64',
    );
    // Three different files with the same name: the same image bytes, each with its own trailing byte.
    const own = (/** @type {number} */ n) => Buffer.concat([png, Buffer.from([n])]);
    put('two-folders/a/photo.png', own(1));
    put('two-folders/b/photo.png', own(2));
    put('two-folders/photo.png', own(3));
    const card = (/** @type {string} */ name) => `export function ${name}() {\n  return <img src="./photo.png" alt="${name}" />;\n}\n`;
    put('two-folders/a/CardA.tsx', card('CardA'));
    put('two-folders/b/CardB.tsx', card('CardB'));
    put(
      'two-folders/page.tsx',
      `import {useState} from 'react';
import {CardA} from './a/CardA';
import {CardB} from './b/CardB';
export default function Page() {
  const [open, setOpen] = useState(false);
  return <main><button type="button" onClick={() => setOpen(true)}>Show</button>{open && <><CardA /><CardB /></>}</main>;
}
import '@astryxdesign/core/astryx.css';
`,
    );
    await render('two-folders/page.tsx', {cwd: dir, out: 'two-folders.html'});
    const dom = await pageDom(read('two-folders.html'));
    await pageDrawn(dom);
    const doc = dom.window.document;
    /** @type {HTMLButtonElement} */ (doc.querySelector(`#${ROOT_ID} button`)).click();
    // In a browser both strings name the page folder's photo.png, so both show it.
    const page = `data:image/png;base64,${own(3).toString('base64')}`;
    await pageWaitFor(() => {
      for (const alt of ['CardA', 'CardB']) {
        expect(doc.querySelector(`#${ROOT_ID} img[alt="${alt}"]`)?.getAttribute('src')).toBe(page);
      }
    });
    dom.window.close();
    // Each module's own photo.png is still carried, so a restore lays it out beside the module.
    const back = /** @type {any} */ (await render('two-folders.html', {cwd: dir, reverse: true, out: 'two-folders-back/page.tsx'}));
    expect(back.data.exact).toBe(true);
    expect(fs.readFileSync(path.join(dir, 'two-folders-back/a/photo.png'))).toEqual(own(1));
    expect(fs.readFileSync(path.join(dir, 'two-folders-back/b/photo.png'))).toEqual(own(2));
  }, 120_000);

  it('keeps every class as written and adds no alias rule with keepClassNames, which reverse refuses', async () => {
    put(
      'src/plain/page.tsx',
      `import {Button} from '@astryxdesign/core/Button';
export default function Page() {
  return <main>{Array.from({length: 400}, (_, i) => <Button key={i} label={\`Row \${i}\`} />)}</main>;
}
`,
    );
    await render('src/plain/page.tsx', {cwd: dir, out: 'plain.html', keepClassNames: true});
    const html = read('plain.html');
    const style = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
    expect(style).not.toMatch(/\._a[0-9a-z]+/);
    const root = html.slice(html.indexOf(`<div id="${ROOT_ID}">`), html.indexOf('<script type="application/x-astryx-source"'));
    const lists = [...root.matchAll(/<button[^>]*\sclass="([^"]*)"/g)].map(m => m[1]);
    expect(lists).toHaveLength(400);
    for (const list of lists) {
      expect(list).toMatch(/^astryx-button(\s\S+)* x[0-9a-z]{5,}/);
      expect(list).not.toMatch(/(^|\s)_a[0-9a-z]+(\s|$)/);
    }
    await expect(render('plain.html', {cwd: dir, reverse: true, keepClassNames: true})).rejects.toMatchObject({
      code: 'ERR_INVALID_ARGUMENT',
      message: expect.stringContaining('keepClassNames applies only to rendering'),
    });
  }, 120_000);

  it('names a repeated StyleX class list by one alias in the first paint only, and still gives the page back', async () => {
    const PAGE_SRC = `import {Button} from '@astryxdesign/core/Button';
export default function Page() {
  return (
    <main>
      {Array.from({length: 400}, (_, i) => (
        <Button key={i} label={\`Row \${i}\`} />
      ))}
    </main>
  );
}
`;
    put('src/many.tsx', PAGE_SRC);
    await render('src/many.tsx', {cwd: dir, out: 'many.html'});
    const html = read('many.html');
    const root = html.slice(html.indexOf(`<div id="${ROOT_ID}">`), html.indexOf('<script type="application/x-astryx-source"'));
    // Every button keeps its Astryx name; its StyleX classes are one alias.
    const lists = [...root.matchAll(/<button[^>]*\sclass="([^"]*)"/g)].map(m => m[1]);
    expect(lists).toHaveLength(400);
    expect(new Set(lists).size).toBe(1);
    expect(lists[0]).toMatch(/^astryx-button(\s\S+)* _a[0-9a-z]+$/);
    expect(lists[0]).not.toMatch(/\sx[0-9a-z]{5,}/);
    const alias = /** @type {string} */ (lists[0].split(' ').at(-1));
    expect(html).toContain(`.${alias}`);
    // The script draws its own buttons with StyleX's classes.
    const dom = await pageDom(html);
    await pageDrawn(dom);
    const drawn = dom.window.document.querySelector(`#${ROOT_ID} button`)?.getAttribute('class') ?? '';
    expect(drawn).not.toContain(alias);
    expect(drawn).toMatch(/\sx[0-9a-z]{5,}/);
    dom.window.close();
    // The page comes back exactly, with no change reported.
    const back = /** @type {any} */ (await render('many.html', {cwd: dir, reverse: true, out: 'many-back/many.tsx'}));
    expect(back.data).toMatchObject({mode: 'embedded', exact: true, edited: false});
    expect(read('many-back/many.tsx')).toBe(PAGE_SRC);
    // Without its embedded source, the rebuild still finds the buttons.
    put('many-stripped.html', html.replace(/<script type="application\/x-astryx-source">[\s\S]*?<\/script>/, ''));
    const rebuilt = /** @type {any} */ (await render('many-stripped.html', {cwd: dir, reverse: true}));
    expect(rebuilt.data.mode).toBe('rebuilt');
    expect(rebuilt.data.components).toContain('Button');
  }, 120_000);

  it("keeps the first paint when the page's script throws", async () => {
    put(
      'src/throws.tsx',
      `import {useEffect} from 'react';
export default function Page() {
  useEffect(() => {
    throw new Error('the page broke after its first paint');
  }, []);
  return (
    <main>
      <h1>Saved notes</h1>
      <p>Kept on screen</p>
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    await render('src/throws.tsx', {cwd: dir, out: 'throws.html'});
    // React reports the error its boundary caught on the console.
    let thrown = false;
    const virtualConsole = new VirtualConsole();
    virtualConsole.on('error', () => {
      thrown = true;
    });
    const dom = await pageDom(read('throws.html'), {virtualConsole});
    // The effect throws after React draws: read the page once it has.
    await pageWaitFor(() => expect(thrown).toBe(true));
    const root = dom.window.document.getElementById(ROOT_ID);
    expect(root?.textContent).toContain('Saved notes');
    expect(root?.textContent).toContain('Kept on screen');
  }, 120_000);

  it('copies through the copy command in a frame without the Clipboard API, so the page\u2019s own success and error paths run', async () => {
    put(
      'src/copy.tsx',
      `import {useState} from 'react';
export default function Page() {
  const [status, setStatus] = useState('idle');
  const [read, setRead] = useState('');
  return (
    <main>
      <button type="button" onClick={() => navigator.clipboard.writeText('a,b\\n1,2').then(() => setStatus('copied'), e => setStatus(e.name))}>Copy CSV</button>
      <button type="button" onClick={() => navigator.clipboard.readText().then(setRead, e => setRead(e.name))}>Paste</button>
      <p id="status">{status}</p>
      <p id="read">{read}</p>
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    await render('src/copy.tsx', {cwd: dir, out: 'copy.html'});
    /**
     * @param {boolean} works
     * @param {(window: any) => void} [frame] what the frame gives the page
     */
    const open = async (works, frame) => {
      /** @type {string[]} */
      const copied = [];
      const dom = await pageDom(read('copy.html'), {
        beforeParse(window) {
          frame?.(window);
          // JSDOM has no copy command: this one fires the copy event, as a browser does.
          window.document.execCommand = () => {
            const event = new window.Event('copy', {cancelable: true});
            Object.defineProperty(event, 'clipboardData', {
              value: {
                setData: (
                  /** @type {string} */ _type,
                  /** @type {string} */ text,
                ) => copied.push(text),
              },
            });
            window.dispatchEvent(event);
            return works;
          };
        },
      });
      return {dom, copied};
    };
    const working = await open(true);
    await pageDrawn(working.dom);
    const [copyButton, pasteButton] =
      working.dom.window.document.querySelectorAll('button');
    copyButton.click();
    pasteButton.click();
    await pageWaitFor(() => {
      expect(working.copied).toEqual(['a,b\n1,2']);
      expect(
        working.dom.window.document.getElementById('status')?.textContent,
      ).toBe('copied');
      expect(
        working.dom.window.document.getElementById('read')?.textContent,
      ).toBe('NotAllowedError');
    });
    working.dom.window.close();
    const refused = await open(false);
    await pageDrawn(refused.dom);
    refused.dom.window.document.querySelector('button')?.click();
    await pageWaitFor(() =>
      expect(
        refused.dom.window.document.getElementById('status')?.textContent,
      ).toBe('NotAllowedError'),
    );
    refused.dom.window.close();
    // Where the Clipboard API is there but refuses the write, or the frame's
    // policy refuses clipboard-write, the copy command copies, as Core's hook does.
    /** @type {string[]} */
    const asked = [];
    for (const frame of [
      (/** @type {any} */ window) => {
        Object.defineProperty(window.navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: (/** @type {string} */ text) => {
              asked.push(text);
              return Promise.reject(
                new window.DOMException('Write refused.', 'NotAllowedError'),
              );
            },
          },
        });
      },
      (/** @type {any} */ window) => {
        Object.defineProperty(window.navigator, 'clipboard', {
          configurable: true,
          value: {
            writeText: (/** @type {string} */ text) =>
              asked.push(`policy ${text}`),
          },
        });
        window.document.permissionsPolicy = {
          allowsFeature: (/** @type {string} */ f) => f !== 'clipboard-write',
        };
      },
    ]) {
      const page = await open(true, frame);
      await pageDrawn(page.dom);
      page.dom.window.document.querySelector('button')?.click();
      await pageWaitFor(() => {
        expect(page.copied).toEqual(['a,b\n1,2']);
        expect(
          page.dom.window.document.getElementById('status')?.textContent,
        ).toBe('copied');
      });
      page.dom.window.close();
    }
    expect(asked).toEqual(['a,b\n1,2']);
  }, 120_000);

  it('gives a page storage that lasts until it closes in a frame that blocks storage, and keeps real storage elsewhere', async () => {
    put(
      'src/filter.tsx',
      `import {useEffect, useState} from 'react';
const inBrowser = typeof window !== 'undefined';
export default function Page() {
  const [filter, setFilter] = useState(() => (inBrowser ? window.localStorage.getItem('filter') : null) ?? 'all');
  useEffect(() => {
    window.localStorage.setItem('filter', filter);
    window.sessionStorage.setItem('seen', '1');
  }, [filter]);
  return (
    <main>
      <p id="filter">{filter}</p>
      <button type="button" onClick={() => setFilter('open')}>Open only</button>
    </main>
  );
}
import '@astryxdesign/core/astryx.css';
`,
    );
    await render('src/filter.tsx', {cwd: dir, out: 'filter.html'});
    // An opaque origin, as in a frame without allow-same-origin: storage throws.
    const blocked = await pageDom(read('filter.html'));
    await pageDrawn(blocked);
    const doc = blocked.window.document;
    expect(doc.getElementById('filter')?.textContent).toBe('all');
    /** @type {HTMLButtonElement} */ (doc.querySelector('button')).click();
    // The page writes storage in an effect after it draws the new filter.
    await pageWaitFor(() => {
      expect(doc.getElementById('filter')?.textContent).toBe('open');
      expect(blocked.window.localStorage.getItem('filter')).toBe('open');
      expect(blocked.window.sessionStorage.getItem('seen')).toBe('1');
    });
    // Items read, write, list and delete as properties, as in the browser's storage.
    const stored = /** @type {any} */ (blocked.window.localStorage);
    stored.theme = 'dark';
    expect(stored.getItem('theme')).toBe('dark');
    expect(stored.filter).toBe('open');
    expect(Object.keys(stored).sort()).toEqual(['filter', 'theme']);
    expect('theme' in stored).toBe(true);
    delete stored.theme;
    expect(stored.getItem('theme')).toBeNull();
    expect(stored.length).toBe(1);
    blocked.window.close();
    // A real origin keeps the browser's own storage.
    const open = await pageDom(read('filter.html'), {
      url: 'https://example.test/',
    });
    const real = open.window.localStorage;
    await pageDrawn(open);
    expect(open.window.localStorage).toBe(real);
    await pageWaitFor(() => expect(real.getItem('filter')).toBe('all'));
    open.window.close();
  }, 120_000);

  describe('refuses a named import its module does not export, as a build does, naming the file and line', () => {
    it("names a local module's missing export", async () => {
      put('src/lib-x.ts', 'export const a = 1;\n');
      put(
        'src/no-export.tsx',
        "import {a, b} from './lib-x';\nexport default function Page() { return <p>{a}{String(b)}</p>; }\nimport '@astryxdesign/core/astryx.css';\n",
      );
      const local = await errorOf(() =>
        render('src/no-export.tsx', {cwd: dir, out: 'no-export.html'}),
      );
      expect(local?.code).toBe('ERR_RENDER_COMPILE');
      expect(local?.message).toContain('(src/no-export.tsx, line 1): ./lib-x has no export b');
    });

    it('names a missing token of a Core StyleX subpath, with no installed path, and writes nothing', async () => {
      put(
        'src/no-token.tsx',
        "import * as stylex from '@stylexjs/stylex';\nimport {colors} from '@astryxdesign/core/theme/tokens.stylex';\nconst styles = stylex.create({p: {color: colors.text}});\nexport default function Page() { return <p {...stylex.props(styles.p)}>x</p>; }\n",
      );
      const token = await errorOf(() =>
        render('src/no-token.tsx', {cwd: dir, out: 'no-token.html'}),
      );
      expect(token?.code).toBe('ERR_RENDER_COMPILE');
      expect(token?.message).toContain(
        '(src/no-token.tsx, line 2): @astryxdesign/core/theme/tokens.stylex has no export colors',
      );
      expect(token?.message).not.toMatch(/\/home\/|\/tmp\//);
      expect(fs.existsSync(path.join(dir, 'no-token.html'))).toBe(false);
    });

    it('names a missing Core component next to type-only imports', async () => {
      put(
        'src/no-component.tsx',
        "import {Button, Chart, type ButtonProps} from '@astryxdesign/core';\nimport {helper, type Shape} from './lib-y';\nconst props: ButtonProps = {label: 'Go'};\nconst shape: Shape = {n: helper()};\nexport default function Page() { return <main><Button {...props} /><Chart data={[shape]} /></main>; }\n",
      );
      put(
        'src/lib-y.ts',
        'export type Shape = {n: number};\nexport const helper = () => 1;\nexport default function Y() { return null; }\nimport "@astryxdesign/core/astryx.css";\n',
      );
      const component = await errorOf(() =>
        render('src/no-component.tsx', {cwd: dir, out: 'no-component.html'}),
      );
      expect(component?.code).toBe('ERR_RENDER_COMPILE');
      expect(component?.message).toContain(
        '(src/no-component.tsx, line 1): @astryxdesign/core has no export Chart',
      );
    });

    it('names a member read from a component that has none', async () => {
      put(
        'src/no-member.tsx',
        "import {Button} from '@astryxdesign/core/Button';\nexport default function Page() {\n  return <main><Button.Icon /></main>;\n}\n",
      );
      const member = await errorOf(() =>
        render('src/no-member.tsx', {cwd: dir, out: 'no-member.html'}),
      );
      expect(member?.code).toBe('ERR_RENDER_COMPILE');
      expect(member?.message).toContain(
        '(src/no-member.tsx, line 3): @astryxdesign/core/Button has no export Button.Icon',
      );
    });

    it('renders a page whose names are types, shadowed bindings, type re-exports or raw text', async () => {
      put(
        'src/lib-y.ts',
        'export type Shape = {n: number};\nexport const helper = () => 1;\nexport default function Y() { return null; }\nimport "@astryxdesign/core/astryx.css";\n',
      );
      put(
        'src/types-only.tsx',
        "import {Button, ButtonProps} from '@astryxdesign/core/Button';\nimport Y, {helper} from './lib-y';\nconst props: ButtonProps = {label: String(helper())};\nexport default function Page() { return <main><Button {...props} /><Y /></main>; }\n",
      );
      await render('src/types-only.tsx', {cwd: dir, out: 'types-only.html'});
      expect(fs.existsSync(path.join(dir, 'types-only.html'))).toBe(true);
      // A parameter or a local binding named like an import is not the import.
      put(
        'src/shadowed.tsx',
        [
          "import {Button} from '@astryxdesign/core/Button';",
          "import {Card} from '@astryxdesign/core/Card';",
          'const Icon = () => <i>icon</i>;',
          'function Row({Button}: {Button: any}) { return <Button.Icon />; }',
          'const rows = [{Button: {Icon}}];',
          'function Lede() { const Card = {Lede: () => <b>lede</b>}; return <Card.Lede />; }',
          'export default function Page() {',
          '  return <Card><Button label="Go" /><Row Button={{Icon}} />{rows.map(({Button}, i) => <Button.Icon key={i} />)}<Lede /></Card>;',
          '}',
          '',
        ].join('\n'),
      );
      await render('src/shadowed.tsx', {cwd: dir, out: 'shadowed.html'});
      expect(fs.existsSync(path.join(dir, 'shadowed.html'))).toBe(true);
      // A type re-exported as a type or plainly, and a file the page reads as
      // text, are no value uses.
      put(
        'src/types-re.ts',
        "import {ButtonProps} from '@astryxdesign/core/Button';\nexport type {ButtonProps};\nexport {type ButtonProps as Props};\nexport {ButtonProps as Plain};\nexport const label = 'Go';\n",
      );
      put(
        'src/snippet.tsx',
        "import {Nope} from '@astryxdesign/core';\nexport const shown = <Nope />;\n",
      );
      put(
        'src/re-and-raw.tsx',
        "import {label, type ButtonProps} from './types-re';\nimport snippet from './snippet.tsx?raw';\nconst props: ButtonProps = {label};\nexport default function Page() { return <main><pre>{snippet}</pre><p>{props.label}</p></main>; }\nimport '@astryxdesign/core/astryx.css';\n",
      );
      await render('src/re-and-raw.tsx', {cwd: dir, out: 're-and-raw.html'});
      expect(fs.existsSync(path.join(dir, 're-and-raw.html'))).toBe(true);
    });

    it("reads a CommonJS module's exports by interop", async () => {
      // A CommonJS module's exports are read by interop, as a bundler reads them.
      put('src/lib-cjs.js', 'module.exports = {a: 1};\n');
      put(
        'src/from-cjs.tsx',
        "import {a, b} from './lib-cjs.js';\nexport default function Page() { return <main>{a}{String(b)}</main>; }\nimport '@astryxdesign/core/astryx.css';\n",
      );
      await render('src/from-cjs.tsx', {cwd: dir, out: 'from-cjs.html'});
      expect(fs.existsSync(path.join(dir, 'from-cjs.html'))).toBe(true);
    });

    it('refuses a missing name a JavaScript module re-exports', async () => {
      // In JavaScript a plain re-export names a value, so a missing one is refused.
      put(
        'src/lib-js.js',
        "import {Nope} from '@astryxdesign/core';\nexport {Nope};\nexport const ok = 'ok';\n",
      );
      put(
        'src/js-re.tsx',
        "import {ok} from './lib-js.js';\nexport default function Page() { return <main>{ok}</main>; }\nimport '@astryxdesign/core/astryx.css';\n",
      );
      const jsRe = await errorOf(() =>
        render('src/js-re.tsx', {cwd: dir, out: 'js-re.html'}),
      );
      expect(jsRe?.code).toBe('ERR_RENDER_COMPILE');
      expect(jsRe?.message).toContain(
        '(src/lib-js.js, line 1): @astryxdesign/core has no export Nope',
      );
    });

    it('refuses a package subpath the package does not export, with no installed path', async () => {
      // A package subpath the package does not export is refused as a build
      // refuses it, with no installed path in the message.
      put(
        'src/no-subpath.tsx',
        "import {Chart} from '@astryxdesign/core/Chart';\nexport default function Page() { return <main><Chart /></main>; }\n",
      );
      const subpath = await errorOf(() =>
        render('src/no-subpath.tsx', {cwd: dir, out: 'no-subpath.html'}),
      );
      expect(subpath?.code).toBe('ERR_RENDER_COMPILE');
      expect(subpath?.message).toBe(
        'The page does not compile (src/no-subpath.tsx, line 1): @astryxdesign/core has no export ./Chart',
      );
      put(
        'src/no-stylex-subpath.tsx',
        "import * as stylex from '@stylexjs/stylex';\nimport {spacing} from '@astryxdesign/core/tokens/spacing.stylex';\nconst styles = stylex.create({p: {padding: spacing.md}});\nexport default function Page() { return <p {...stylex.props(styles.p)}>x</p>; }\n",
      );
      const stylexSubpath = await errorOf(() =>
        render('src/no-stylex-subpath.tsx', {cwd: dir, out: 'no-stylex-subpath.html'}),
      );
      expect(stylexSubpath?.code).toBe('ERR_RENDER_COMPILE');
      expect(stylexSubpath?.message).toBe(
        'The page does not compile (src/no-stylex-subpath.tsx, line 2): @astryxdesign/core has no export ./tokens/spacing.stylex',
      );
    });

    it('names a missing export the page calls as it loads', async () => {
      // A missing name the page calls as it loads is named as a build names it.
      put('src/lib-load.ts', 'export const other = 1;\n');
      put(
        'src/load-call.tsx',
        "import {other, makeLabel} from './lib-load';\nconst label = makeLabel(other);\nexport default function Page() { return <main>{label}</main>; }\nimport '@astryxdesign/core/astryx.css';\n",
      );
      const atLoad = await errorOf(() =>
        render('src/load-call.tsx', {cwd: dir, out: 'load-call.html'}),
      );
      expect(atLoad?.code).toBe('ERR_RENDER_COMPILE');
      expect(atLoad?.message).toContain(
        '(src/load-call.tsx, line 1): ./lib-load has no export makeLabel',
      );
    });

    it("names a multi-line import's module in the script's build", async () => {
      // The script's build names a multi-line import's module, as the server does.
      put(
        'node_modules/esm-only/package.json',
        JSON.stringify({name: 'esm-only', type: 'module', exports: './index.js'}),
      );
      put(
        'node_modules/esm-only/index.js',
        'export const shout = s => s.toUpperCase();\n',
      );
      put(
        'src/script-only.tsx',
        "import {\n  shout,\n  whisper,\n} from 'esm-only';\nexport default function Page() { return <button onClick={() => whisper(shout('a'))}>Go</button>; }\nimport '@astryxdesign/core/astryx.css';\n",
      );
      const scripted = await errorOf(() =>
        render('src/script-only.tsx', {cwd: dir, out: 'script-only.html'}),
      );
      expect(scripted?.code).toBe('ERR_RENDER_COMPILE');
      expect(scripted?.message).toContain(
        '(src/script-only.tsx, line 3): esm-only has no export whisper',
      );
    });
  });

  it('refuses a page file the page loads lazily that does not compile, as a static import is refused', async () => {
    put(
      'src/later.tsx',
      `import {useState} from 'react';
export default function Page() {
  const [panel, setPanel] = useState('closed');
  return <button onClick={() => import('./panel').then(m => setPanel(m.default()))}>{panel}</button>;
}
import '@astryxdesign/core/astryx.css';
`,
    );
    put(
      'src/panel.tsx',
      'export default function Panel() {\n  return "open";\n}\nconst broken = (;\nimport "@astryxdesign/core/astryx.css";\n',
    );
    let error;
    try {
      await render('src/later.tsx', {cwd: dir, out: 'later.html'});
    } catch (e) {
      error = /** @type {any} */ (e);
    }
    expect(error?.code).toBe('ERR_RENDER_COMPILE');
    expect(error?.message).toContain('panel.tsx, line 4');
    expect(error?.message).not.toContain(dir);
    // eslint-disable-next-line no-control-regex
    expect(error?.message).not.toMatch(/\u001b\[/);
    expect(fs.existsSync(path.join(dir, 'later.html'))).toBe(false);
  }, 120_000);

  it("prints one esbuild line in the text that says what the JSON's esbuild says", async () => {
    const text = await runCli(
      ['experimental', 'export', 'src/counter.tsx', '--out', 'esbuild-text.html'],
      dir,
    );
    const json = await runCli(
      ['--json', 'experimental', 'export', 'src/counter.tsx', '--out', 'esbuild-json.html'],
      dir,
    );
    expect(text.status).toBe(0);
    expect(json.status).toBe(0);
    const {esbuild} = JSON.parse(json.stdout).data;
    const lines = text.stdout.split('\n').filter(line => /^build:/.test(line));
    expect(lines).toHaveLength(1);
    const parts = /^build:\s+(\S+)(?: (\S+))? \((.*)\)$/.exec(lines[0]);
    expect(parts && {build: parts[1], version: parts[2] ?? null, reason: parts[3]}).toEqual(esbuild);
  }, 120_000);

  it('shows the script in the CLI output, and has no option to leave it out', async () => {
    const page = await runCli(
      ['experimental', 'export', 'src/counter.tsx', '--out', 'cli.html'],
      dir,
    );
    expect(page.status).toBe(0);
    expect(page.stdout).toMatch(/^bytes:\s+[\d.]+ KB( \(most is the script: the page as a live app, with React and the packages it imports\))?$/m);
    for (const key of ['scriptBytes', 'cssBytes', 'markupBytes', 'sourceBytes'])
      expect(page.stdout).toMatch(new RegExp(`^${key}:\\s+[\\d.]+ (?:KB|B)$`, 'm'));
    expect(page.stdout).toMatch(/^scriptModules:\s+\d+$/m);
    for (const flag of ['--static', '--interactive']) {
      const refused = await runCli(
        ['--json', 'experimental', 'export', 'src/counter.tsx', flag],
        dir,
      );
      expect(refused.status, flag).toBe(1);
      const error = JSON.parse(refused.stdout);
      expect(error.code, flag).toBe('ERR_INVALID_OPTION');
      expect(error.error, flag).toBe(
        `${flag} is no longer an option: every render carries the page's script now. Drop the flag and run the command again.`,
      );
      const help = await runCli(['experimental', 'export', '--help'], dir);
      expect(help.stdout).not.toContain(flag);
    }
  }, 120_000);

  it('refuses a page whose script needs Node, naming the module, and writes nothing', async () => {
    put(
      'src/node-page.tsx',
      `import {readFileSync} from 'node:fs';\nexport default function Page() {\n  return <button onClick={() => readFileSync('x')}>Read</button>;\n}\nimport '@astryxdesign/core/astryx.css';\n`,
    );
    const error = await errorOf(() =>
      render('src/node-page.tsx', {cwd: dir, out: 'node-page.html'}),
    );
    expect(error?.code).toBe('ERR_RENDER_SCRIPT');
    expect(error?.message).toContain(
      "The page's script cannot be built for the browser: node-page.tsx:1: node-page.tsx loads node:fs, which is part of Node and not of a browser",
    );
    // Named as the page names it: no machine path, no build namespace.
    expect(error?.message).not.toContain(dir);
    expect(error?.message).not.toMatch(/astryx-(page|mount)/);
    expect(fs.existsSync(path.join(dir, 'node-page.html'))).toBe(false);
  }, 120_000);

  it('refuses a page whose lazily loaded module is missing, naming the page file as the page names it', async () => {
    put(
      'src/lazy-missing.tsx',
      "import {lazy, Suspense} from 'react';\nconst Panel = lazy(() => import('./gone'));\nexport default function Page() {\n  return (\n    <Suspense fallback={<p>Loading</p>}>\n      <Panel />\n    </Suspense>\n  );\n}\nimport '@astryxdesign/core/astryx.css';\n",
    );
    const error = await errorOf(() =>
      render('src/lazy-missing.tsx', {cwd: dir, out: 'lazy-missing.html'}),
    );
    expect(error?.code).toBe('ERR_RENDER_SCRIPT');
    expect(error?.message).toContain(
      "The page's script cannot be built for the browser: lazy-missing.tsx:2: ",
    );
    expect(error?.message).toContain('./gone');
    expect(error?.message).not.toContain(dir);
    expect(error?.message).not.toMatch(/astryx-(page|mount)/);
    expect(fs.existsSync(path.join(dir, 'lazy-missing.html'))).toBe(false);
  }, 120_000);

  it('composes with --title: the note, the record and the reverse keep it', async () => {
    const title = "Ops' counter";
    await render('src/counter.tsx', {
      cwd: dir,
      out: 'titled.html',
      title,
    });
    const titled = read('titled.html');
    const note = titled.slice(
      titled.indexOf('<!--'),
      titled.indexOf('-->') + 3,
    );
    expect(note).toContain(
      "--out titled.html --title 'Ops'\\''' counter'".replace(
        "'\\''' ",
        "'\\'' ",
      ),
    );
    expect(readSourceBlock(titled)).toMatchObject({
      found: true,
      source: {title},
    });
    const {stdout} = await runCli(
      [
        'experimental',
        'export',
        '--reverse',
        'titled.html',
        '--out',
        'titled-back/counter.tsx',
      ],
      dir,
    );
    expect(stdout).toMatch(/^title:\s+Ops' counter$/m);
    expect(stdout).toMatch(/--out titled\.html --title 'Ops'\\'' counter'$/m);
  }, 120_000);

  it('lets a package map a Node module away for the browser, and an installed package stand in for one', async () => {
    put(
      'node_modules/browser-ready/package.json',
      JSON.stringify({
        name: 'browser-ready',
        version: '1.0.0',
        main: 'index.js',
        browser: {fs: false},
      }),
    );
    put(
      'node_modules/browser-ready/index.js',
      "const fs = require('fs');\nmodule.exports = {hasFs: Boolean(fs && fs.readFileSync)};\n",
    );
    put(
      'node_modules/events/package.json',
      JSON.stringify({name: 'events', version: '3.3.0', main: 'events.js'}),
    );
    put(
      'node_modules/events/events.js',
      "function EventEmitter() {}\nEventEmitter.prototype.marker = 'events-polyfill-in-the-browser';\nmodule.exports = {EventEmitter};\n",
    );
    put(
      'src/ready.tsx',
      "import {hasFs} from 'browser-ready';\nimport {EventEmitter} from 'events';\nexport default function Page() {\n  return <p>{String(hasFs)} {typeof EventEmitter}</p>;\n}\nimport '@astryxdesign/core/astryx.css';\n",
    );
    const ready = /** @type {any} */ (
      await render('src/ready.tsx', {
        cwd: dir,
        out: 'ready.html',
      })
    );
    expect(ready.data.scriptBytes).toBeGreaterThan(0);
    expect(scriptOf(read('ready.html'))).toContain(
      'events-polyfill-in-the-browser',
    );
  }, 120_000);

  it('styles a module the page loads lazily, which the server render never imports', async () => {
    put(
      'src/panel.tsx',
      "import * as stylex from '@stylexjs/stylex';\nconst styles = stylex.create({panel: {color: 'rgb(1, 2, 3)'}});\nexport default function Panel() {\n  return <p {...stylex.props(styles.panel)}>Panel</p>;\n}\nimport '@astryxdesign/core/astryx.css';\n",
    );
    put(
      'src/lazy.tsx',
      "import {lazy, Suspense} from 'react';\nconst Panel = lazy(() => import('./panel'));\nexport default function Page() {\n  return (\n    <main>\n      <Suspense fallback={<p>Loading</p>}>\n        <Panel />\n      </Suspense>\n    </main>\n  );\n}\nimport '@astryxdesign/core/astryx.css';\n",
    );
    await render('src/lazy.tsx', {
      cwd: dir,
      out: 'lazy.html',
    });
    expect(read('lazy.html')).toMatch(/color:\s*rgb\(1,\s*2,\s*3\)/);
    const back = /** @type {any} */ (
      await render('lazy.html', {
        cwd: dir,
        reverse: true,
        out: 'lazy-back/lazy.tsx',
      })
    );
    expect(back.data.exact).toBe(true);
    expect(read('lazy-back/panel.tsx')).toContain("color: 'rgb(1, 2, 3)'");
  }, 120_000);

  it('says a media query asked in JavaScript is asked again when the script runs', async () => {
    put(
      'src/narrow.tsx',
      "import {useMediaQuery} from '@astryxdesign/core/hooks';\nexport default function Page() {\n  const narrow = useMediaQuery('(max-width: 768px)');\n  return <main>{narrow ? 'One column' : 'Two columns'}</main>;\n}\n",
    );
    const narrow = /** @type {any} */ (
      await render('src/narrow.tsx', {
        cwd: dir,
        out: 'narrow.html',
      })
    );
    const warning = narrow.data.warnings.find(
      (/** @type {any} */ w) => w.code === 'screen-query',
    );
    expect(warning?.message).toBe(
      "The page asks useMediaQuery('(max-width: 768px)') in JavaScript: this file paints the server answer first and asks again when its script runs, and a viewer that blocks scripts keeps the server answer. To fit every screen from the first paint, fold the layout with CSS: Grid columns={{minWidth}}, or a StyleX @media or @container style.",
    );
  }, 120_000);

  it('warns when text inside a drawing that scales shrinks on a phone', async () => {
    put(
      'src/svg-chart.tsx',
      'export default function Page() {\n  return (\n    <svg viewBox="0 0 960 300" width="100%" role="img" aria-label="Sales">\n      <text x="0" y="20" fontSize="13">January</text>\n    </svg>\n  );\n}\nimport \'@astryxdesign/core/astryx.css\';\n',
    );
    const result = /** @type {any} */ (
      await render('src/svg-chart.tsx', {cwd: dir, out: 'svg-chart.html'})
    );
    expect(
      result.data.warnings.find((/** @type {any} */ w) => w.code === 'chart-size')
        ?.message,
    ).toBe(
      'An SVG drawing scales to fit its box with text inside, so on a 375 px phone that text shows at about 5 px. Put the labels in HTML beside the drawing, or draw the chart with recharts in a ResponsiveContainer, which keeps its text size.',
    );
  }, 120_000);

  it('says a chart the render could not draw is drawn by the script', async () => {
    put(
      'src/blank-chart.tsx',
      'import * as R from \'recharts\';\nconst data = [{v: 1}, {v: 2}];\nexport default function Page() {\n  return (\n    <R.ResponsiveContainer width="100%" height={150}>\n      <R.LineChart data={data}>\n        <R.Line dataKey="v" />\n      </R.LineChart>\n    </R.ResponsiveContainer>\n  );\n}\nimport "@astryxdesign/core/astryx.css";\n',
    );
    const live = /** @type {any} */ (
      await render('src/blank-chart.tsx', {
        cwd: dir,
        out: 'blank-live.html',
      })
    );
    expect(
      live.data.warnings.find((/** @type {any} */ w) => w.code === 'chart-size')
        ?.message,
    ).toMatch(
      /^A chart could not be drawn without a browser, so the file paints it empty and its script draws it when it runs; a viewer that blocks scripts keeps it empty\./,
    );
  }, 120_000);
});

describe('esbuild, which builds the script', () => {
  it('ships as esbuild-wasm, a dependency pinned from the catalog, and never pulls the native esbuild in', () => {
    const pkg = JSON.parse(
      fs.readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
    );
    expect(pkg.dependencies['esbuild-wasm']).toBe('catalog:');
    expect(pkg.dependencies.esbuild).toBeUndefined();
    expect(pkg.optionalDependencies?.esbuild).toBeUndefined();
    expect(pkg.peerDependencies?.esbuild).toBeUndefined();
    const entry = findEsbuild();
    expect(entry).not.toBeNull();
    expect(fs.existsSync(/** @type {string} */ (entry))).toBe(true);
  });

  it("pins the CLI's esbuild-wasm to the same range as the repository's own esbuild", () => {
    const {catalog} = parseYaml(
      fs.readFileSync(
        new URL('../../../../pnpm-workspace.yaml', import.meta.url),
        'utf8',
      ),
    );
    expect(catalog['esbuild-wasm']).toBe(catalog.esbuild);
  });

  it('refuses before it runs the page when the install left esbuild out', async () => {
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-no-esbuild-'));
    try {
      expect(findEsbuild(empty)).toBeNull();
      const error = await errorOf(() =>
        renderPage(path.join(dir, 'src/counter.tsx'), {
          esbuildFrom: empty,
          output: path.join(dir, 'never.html'),
          cwd: dir,
        }),
      );
      expect(error).toBeInstanceOf(RenderError);
      expect(error.code).toBe('ERR_RENDER_MISSING_DEPENDENCY');
      expect(error.message).toBe(
        "The render builds the page's script, but the CLI\u2019s install is missing its esbuild-wasm; install the CLI again; nothing was written.",
      );
      expect(fs.existsSync(path.join(dir, 'never.html'))).toBe(false);
    } finally {
      fs.rmSync(empty, {recursive: true, force: true});
    }
  });

  it("names both fixes when the CLI's install lost its esbuild-wasm and its manifest gives the range", async () => {
    const cliDir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-no-wasm-'));
    try {
      fs.writeFileSync(
        path.join(cliDir, 'package.json'),
        JSON.stringify({dependencies: {'esbuild-wasm': '^0.28.2'}}),
      );
      expect(findEsbuild(cliDir)).toBeNull();
      const error = await errorOf(() =>
        renderPage(path.join(dir, 'src/counter.tsx'), {
          esbuildFrom: cliDir,
          output: path.join(dir, 'never.html'),
          cwd: dir,
        }),
      );
      expect(error).toBeInstanceOf(RenderError);
      expect(error.code).toBe('ERR_RENDER_MISSING_DEPENDENCY');
      expect(error.message).toBe(
        "The render builds the page's script, but the CLI\u2019s install is missing its esbuild-wasm; install the CLI again, or add or upgrade esbuild to ^0.28.2 in your project\u2019s dev dependencies; nothing was written.",
      );
      expect(fs.existsSync(path.join(dir, 'never.html'))).toBe(false);
    } finally {
      fs.rmSync(cliDir, {recursive: true, force: true});
    }
  });

  it("names the esbuild it passed over when the CLI's install lost its esbuild-wasm", async () => {
    const cliDir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-no-wasm-'));
    try {
      fs.writeFileSync(
        path.join(cliDir, 'package.json'),
        JSON.stringify({dependencies: {'esbuild-wasm': '^0.28.2'}}),
      );
      const native = path.join(cliDir, 'node_modules', 'esbuild');
      fs.mkdirSync(path.join(native, 'lib'), {recursive: true});
      fs.writeFileSync(
        path.join(native, 'package.json'),
        JSON.stringify({name: 'esbuild', version: '0.25.12', main: 'lib/main.js'}),
      );
      fs.writeFileSync(path.join(native, 'lib', 'main.js'), '');
      const error = await errorOf(() =>
        renderPage(path.join(dir, 'src/counter.tsx'), {
          esbuildFrom: cliDir,
          output: path.join(dir, 'never.html'),
          cwd: dir,
        }),
      );
      expect(error.code).toBe('ERR_RENDER_MISSING_DEPENDENCY');
      expect(error.message).toBe(
        "The render builds the page's script, but the CLI\u2019s install is missing its esbuild-wasm, and the esbuild beside the CLI 0.25.12 is outside ^0.28.2; install the CLI again, or add or upgrade esbuild to ^0.28.2 in your project\u2019s dev dependencies; nothing was written.",
      );
    } finally {
      fs.rmSync(cliDir, {recursive: true, force: true});
    }
  });

  it("builds the page's script with the CLI's esbuild-wasm when no native esbuild is in range", async () => {
    // A CLI folder that holds only the real esbuild-wasm, as an install
    // without a native esbuild does; the fixture project has none either.
    const cliDir = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-wasm-only-'));
    try {
      fs.writeFileSync(
        path.join(cliDir, 'package.json'),
        JSON.stringify({dependencies: {'esbuild-wasm': '^0.28.2'}}),
      );
      fs.mkdirSync(path.join(cliDir, 'node_modules'));
      fs.symlinkSync(
        /** @type {string} */ (findInstalledPackage(CLI_DIR, 'esbuild-wasm')),
        path.join(cliDir, 'node_modules', 'esbuild-wasm'),
        process.platform === 'win32' ? 'junction' : 'dir',
      );
      const page = await renderPage(path.join(dir, 'src/counter.tsx'), {
        esbuildFrom: cliDir,
        output: path.join(dir, 'wasm.html'),
        cwd: dir,
      });
      expect(page.esbuild).toMatchObject({
        build: 'esbuild-wasm',
        version: expect.stringMatching(/^0\.28\.\d+$/),
        reason:
          "no native esbuild satisfying ^0.28.2 resolves from the project or the CLI's folder",
      });
      expect(page.scriptBytes).toBeGreaterThan(10_000);
      expect(page.scriptModules).toBeGreaterThan(3);
    } finally {
      fs.rmSync(cliDir, {recursive: true, force: true});
    }
  }, 120_000);

  it('never comes up in doctor, installed or not', async () => {
    put(
      'package.json',
      JSON.stringify({
        name: 'interactive-fixture',
        private: true,
        dependencies: {'@astryxdesign/core': '*'},
      }),
    );
    const report = await doctor({cwd: dir});
    expect(JSON.stringify(report)).not.toContain('esbuild');
  });

  it('is never looked for by a markup-only render, which writes no file', async () => {
    const empty = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-no-esbuild-'));
    try {
      const page = await renderPage(path.join(dir, 'src/counter.tsx'), {
        markupOnly: true,
        esbuildFrom: empty,
        cwd: dir,
        version: cliVersion(),
      });
      expect(page.scriptBytes).toBeUndefined();
      expect(page.html).not.toContain(ROOT_ID);
    } finally {
      fs.rmSync(empty, {recursive: true, force: true});
    }
  });
});
