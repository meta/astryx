// Copyright (c) Meta Platforms, Inc. and affiliates.
// @vitest-environment jsdom

/**
 * @file readSvg.test.ts
 * @position TopoIcon playground upload; what a file may hold, and what is refused
 */

import {afterEach, describe, expect, it, vi} from 'vitest';
import {LIMITS, readSvg} from './readSvg';

const svg = (body: string, attributes = 'viewBox="0 0 24 24"'): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" ${attributes}>${body}</svg>`;
const SQUARE = 'width="24" height="24"';
const PATH = '<path d="M0 0h9v9z"/>';
const shapeOf = (body: string, attributes?: string) =>
  readSvg(svg(body, attributes)).shapes[0];

afterEach(() => vi.unstubAllGlobals());

describe('readSvg: shapes', () => {
  it.each([
    ['<path d="m2 3h4v5z"/>', 'M2 3L6 3L6 8Z'],
    ['<path d="M1 1a2 2 0 013 3"/>', 'M1 1A2 2 0 0 1 4 4'],
    ['<rect x="1" y="2" width="3" height="4"/>', 'M1 2L4 2L4 6L1 6Z'],
    ['<line x1="1" y1="2" x2="3px" y2="4"/>', 'M1 2L3 4'],
    ['<polyline points="1,2 3,4 5 6"/>', 'M1 2L3 4L5 6'],
    ['<polygon points="1-2 3 4 5 6 7"/>', 'M1 -2L3 4L5 6Z'],
  ])('reads %s', (body, d) => {
    expect(shapeOf(body).d).toBe(d);
  });

  it('draws circles, ellipses and round corners with arcs', () => {
    expect(shapeOf('<circle cx="5" cy="6" r="2"/>').d).toMatch(
      /^M7 6A2 2 0 0 1 5 8A.*Z$/,
    );
    expect(shapeOf('<ellipse cx="5" cy="6" rx="3" ry="2"/>').d).toContain(
      'A3 2 0 0 1',
    );
    // One radius gives the other, and neither passes half of the side.
    expect(shapeOf('<rect width="10" height="4" rx="9"/>').d).toContain(
      'A5 2 0 0 1',
    );
  });

  it('reads paint from groups, attributes and styles, where the style wins', () => {
    const {shapes} = readSvg(
      svg(
        `<g fill="none" stroke-width="3" style="stroke-linecap: round">
          <g stroke-linejoin="bevel" stroke="red">
            <path d="M1 1h2" stroke-width="1" style="stroke-width: 2px"/>
          </g>
          <path d="M1 1h2" stroke="#f00" stroke-linecap="inherit"/>
        </g>`.replace('"red"', '"#ff0000"'),
        'viewBox="0 0 24 24" stroke-miterlimit="7"',
      ),
    );
    expect(shapes[0]).toMatchObject({
      fill: null,
      stroke: {width: 2, cap: 'round', join: 'bevel', miterLimit: 7},
    });
    expect(shapes[1].stroke).toMatchObject({width: 3, cap: 'round'});
  });

  it('reads the fill rule', () => {
    expect(shapeOf('<path d="M0 0h9v9z"/>').fill).toBe('nonzero');
    expect(
      shapeOf('<g fill-rule="evenodd"><path d="M0 0h9v9z"/></g>').fill,
    ).toBe('evenodd');
  });

  it('puts any view box in the middle of the 24 unit frame', () => {
    const {frame, shapes} = readSvg(
      svg('<path d="M0 0h9v9z"/>', 'viewBox="-10 -5 40 20"'),
    );
    expect(frame).toEqual([0, 6, 24, 12]);
    expect(shapes[0].matrix).toEqual([0.6, 0, 0, 0.6, 6, 9]);
    expect(
      shapeOf('<path d="M0 0h9v9z"/>', 'width="48px" height="48"').matrix[0],
    ).toBe(0.5);
  });

  it('joins the transforms of groups and shapes, in order', () => {
    const {matrix} = shapeOf(
      `<g transform="translate(2 3) scale(2)">
        <path transform="rotate(90, 1 1)" d="M0 0h9v9z"/>
      </g>`,
    );
    [0, 2, -2, 0, 6, 3].forEach((v, i) => expect(matrix[i]).toBeCloseTo(v));
    expect(
      shapeOf('<path transform="matrix(1 2 3 4 5 6)" d="M0 0h9v9z"/>').matrix,
    ).toEqual([1, 2, 3, 4, 5, 6]);
    expect(
      shapeOf('<path transform="skewX(45)" d="M0 0h9v9z"/>').matrix[2],
    ).toBeCloseTo(1);
  });

  it('leaves out what paints nothing', () => {
    const {shapes} = readSvg(
      svg(`<title>a</title><defs><path d="M0 0h1v1z"/></defs>
        <mask id="m"><path d="M0 0h1v1z"/></mask>
        <linearGradient id="g"/><symbol><path d="M0 0h1v1z"/></symbol>
        <x:grid xmlns:x="urn:x"><path xmlns="http://www.w3.org/2000/svg" d="M0 0h1v1z"/></x:grid>
        <path d="M0 0h24v24H0z" fill="none"/>
        <g display="none"><path d="M0 0h1v1z"/></g>
        <path d="M0 0h1v1z" visibility="hidden"/>
        <path d="M0 0h1v1z" opacity="0"/>
        <path d="M0 0h1v1z" fill="transparent"/>
        <rect width="0" height="4"/>
        <path d="M0 0h2v2z"/>`),
    );
    expect(shapes.map(({d}) => d)).toEqual(['M0 0L2 0L2 2Z']);
  });

  it('takes a clip path that keeps the whole view box', () => {
    const clipped = (rect: string): string =>
      svg(`<g clip-path="url(#a)"><path d="M0 0h2v2z"/></g>
        <defs><clipPath id="a">${rect}</clipPath></defs>`);
    expect(
      readSvg(clipped('<rect width="24" height="24" fill="white"/>')).shapes,
    ).toHaveLength(1);
    for (const rect of [
      '<rect width="12" height="24"/>',
      '<rect width="24" height="24" rx="4"/>',
      '<rect width="24" height="24" transform="scale(.5)"/>',
      '<circle r="40"/>',
    ]) {
      expect(() => readSvg(clipped(rect)), rect).toThrow('a clip path');
    }
  });

  it('measures a clip path in the units of the element that has it', () => {
    const clipped = (group: string, clip = '', rect = SQUARE): string =>
      svg(`<g transform="translate(12 0)">
          <g clip-path="url(#a)" ${group}><path d="M-12 0h24v24h-24z"/></g>
        </g>
        <clipPath id="a" ${clip}><rect ${rect}/></clipPath>`);
    for (const [group, clip, rect] of [
      ['transform="translate(-12 0)"'],
      ['', 'transform="translate(-12)" clipPathUnits="userSpaceOnUse"'],
      ['', '', `${SQUARE} x="-12"`],
      ['', '', `${SQUARE} transform="translate(12 24) rotate(180)"`],
      ['transform="scale(.5)"', '', 'x="-24" width="48" height="48"'],
    ]) {
      expect(readSvg(clipped(group, clip, rect)).shapes, group).toHaveLength(1);
    }
    for (const [group, clip, rect] of [
      [''],
      ['transform="translate(-12 0) rotate(1)"'],
      ['transform="translate(-12 0) scale(0)"'],
      ['transform="translate(-12 0) scale(.5)"'],
      ['', 'transform="translate(-12)" clipPathUnits="objectBoundingBox"'],
      ['', 'transform="translate(-12)" visibility="hidden"'],
      ['', '', 'x="-12" width="23.9" height="24"'],
    ]) {
      expect(() => readSvg(clipped(group, clip, rect)), group).toThrow(
        'a clip path',
      );
    }
    const whole = `<clipPath id="a"><rect ${SQUARE}/></clipPath>${PATH}`;
    expect(() =>
      readSvg(svg(whole, 'viewBox="0 0 24 24" clip-path="url(#a)"')),
    ).toThrow('a clip path');
    expect(() =>
      readSvg(
        svg(
          `<g visibility="hidden">${whole}</g><g clip-path="url(#a)">${PATH}</g>`,
        ),
      ),
    ).toThrow('a clip path');
  });

  it('takes an empty style sheet and the metadata of other programs', () => {
    const {shapes} = readSvg(
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:i="urn:i" viewBox="0 0 24 24">
        <i:view zoom="2"/><metadata><i:style>a</i:style></metadata>
        <defs><style/><style type="text/css"> /* none */ </style></defs>
        <path d="M4 12h16" style="fill:none;stroke:#000;stroke-width:2;stroke-dasharray:none;marker:none;mix-blend-mode:normal;-inkscape-stroke:none;display:inline"/>
      </svg>`,
    );
    expect(shapes).toMatchObject([{fill: null, stroke: {width: 2}}]);
  });

  it('reads a style as a browser does', () => {
    const ring = {fill: null, stroke: {width: 2}};
    for (const style of [
      '/* a */ fill:none; stroke-width:2',
      'fill:none!important; fill:red; stroke-width:2px',
      'fill:NONE; stroke-width:2; stroke-linecap:; r:8px',
    ]) {
      expect(
        shapeOf(`<circle r="4" stroke="#000" style="${style}"/>`),
        style,
      ).toMatchObject(ring);
    }
    const line = (style: string) =>
      shapeOf(
        `<g stroke-linecap="round"><path d="M0 0h9" stroke="#000" style="stroke-linecap:${style}"/></g>`,
      ).stroke?.cap;
    expect(['SQUARE', 'unset', 'inherit', 'initial'].map(line)).toEqual([
      'square',
      'round',
      'round',
      'butt',
    ]);
    expect(shapeOf('<line x2="9" stroke="#000" style="x2:3"/>').d).toBe(
      'M0 0L9 0',
    );
  });

  it('takes see-through paint only where nothing shows', () => {
    const clear = [
      'rgba(0,0,0,0)',
      'rgb(0 0 0 / 0%)',
      'hsla(0,0%,0%,0)',
      'hsl(0 0% 0% / 0)',
      '#0000',
    ];
    const {shapes} = readSvg(
      svg(clear.map(v => `<path d="M0 0h9v9z" fill="${v}"/>`).join('') + PATH),
    );
    expect(shapes).toHaveLength(1);
  });

  it('takes several spellings of one colour', () => {
    const {shapes} = readSvg(
      svg(`<path d="M0 0h1v1z"/><path d="M0 0h1v1z" fill="currentColor"/>
        <path d="M0 0h1v1z" fill="#000"/><path d="M0 0h1v1z" fill="rgb(0,0,0)"/>`),
    );
    expect(shapes).toHaveLength(4);
    const greens = [
      'lime',
      'LIME',
      '#0f0',
      '#00ff00ff',
      'rgb(0 255 0)',
      'rgb(0% 255 0)',
      'rgba(0%, 100%, 0%, 1)',
      'rgb(0 255 0 / 100%)',
      'hsl(120, 100%, 50%)',
      'hsl(120deg 100% 50% / 1)',
      'hsla(-240,100%,50%,1)',
    ];
    expect(
      readSvg(
        svg(greens.map(v => `<path d="M0 0h9v9z" fill="${v}"/>`).join('')),
      ).shapes,
    ).toHaveLength(greens.length);
  });
});

const RING = '.a{fill:none;stroke:#000;stroke-width:2px}';
const CLASSED = '<circle class="a" cx="12" cy="12" r="8"/>';

describe('readSvg: refused', () => {
  it.each([
    ['text', `${PATH}<text>a</text>`],
    ['bitmap', `${PATH}<image href="a.png"/>`],
    ['<use>', `<defs><path id="a" d="M0 0h1"/></defs><use href="#a"/>`],
    ['style sheet', `<style>path{fill:none}</style>${PATH}`],
    ['style sheet', `<defs><style>${RING}</style></defs>${CLASSED}`],
    ['style sheet', `<symbol><style>${RING}</style></symbol>${CLASSED}`],
    [
      'style sheet',
      `<metadata><style media="print"><![CDATA[${RING}]]></style></metadata>${CLASSED}`,
    ],
    [
      'style sheet',
      `<style xmlns="http://www.w3.org/1999/xhtml">${RING}</style>${CLASSED}`,
    ],
    ['script', `<script>alert(1)</script>${PATH}`],
    ['script', `<defs><script>alert(1)</script></defs>${PATH}`],
    ['bitmap', `<defs><pattern><image/></pattern></defs>${PATH}`],
    ['embedded HTML', `<clipPath><foreignObject/></clipPath>${PATH}`],
    ['animated', `<defs><set href="#a" attributeName="fill"/></defs>${PATH}`],
    ['embedded HTML', `${PATH}<foreignObject/>`],
    ['animated', '<path d="M0 0h9v9z"><animate attributeName="d"/></path>'],
    ['SVG inside', `<svg>${PATH}</svg>`],
    ['<banana>', `${PATH}<banana/>`],
    ['gradient', '<path d="M0 0h9v9z" fill="url(#g)"/>'],
    ['gradient', '<path d="M0 0h9v9z" style="fill: url(https://a.test/#g)"/>'],
    ['mask', '<g mask="url(#m)"><path d="M0 0h9v9z"/></g>'],
    ['filter', '<g style="filter: blur(2px)"><path d="M0 0h9v9z"/></g>'],
    ['clip path', '<g clip-path="url(#none)"><path d="M0 0h9v9z"/></g>'],
    ['see-through', '<path d="M0 0h9v9z" opacity=".5"/>'],
    ['see-through', '<path d="M0 0h9v9z" fill-opacity="20%"/>'],
    ['see-through', '<path d="M0 0h9v9z" fill="#00000080"/>'],
    ...[
      'rgba(0,0,0,.5)',
      'rgba(0, 0, 0, 50%)',
      'rgb(0 0 0 / .5)',
      'rgb(0% 0% 0% / 20%)',
      'hsla(0,0%,0%,.5)',
      'hsl(0 0% 0% / 20%)',
      '#0008',
    ].map(color => ['see-through', `<path d="M0 0h9v9z" fill="${color}"/>`]),
    ['see-through', '<g color="#0008" fill="currentColor"><circle r="4"/></g>'],
    ...[
      'var(--a)',
      'color-mix(in srgb, red, blue)',
      'nnone',
      'rgb(1 2)',
      'rgb(0, 0, 0 / 1)',
      'rgb(100%, 0, 0)',
      'rgba(0, 0%, 0%, 1)',
      'hsl(0 0 0)',
      '#12345',
      'canvastext',
    ].map(color => ['is not known', `<path d="M0 0h9" stroke="${color}"/>`]),
    ['one colour', `${PATH}<path d="M0 0h9v9z" fill="#fff"/>`],
    ['dashed', '<path d="M0 0h9" stroke="#000" stroke-dasharray="2 1"/>'],
    ['markers', '<path d="M0 0h9" stroke="#000" marker-end="url(#a)"/>'],
    [
      'do not scale',
      '<path d="M0 0h9" stroke="#000" vector-effect="non-scaling-stroke"/>',
    ],
    ['CSS transform', '<path d="M0 0h9v9z" style="transform: scale(2)"/>'],
    ['transform is not', '<path d="M0 0h9v9z" transform="spin(3)"/>'],
    ['plain number', '<circle r="50%"/>'],
    ['path data', '<path d="M0 0h"/><path d="M0 0L1"/>'],
    ['path data', '<path d="M0 0X1 1"/>'],
    ['path data', '<path d="L1 1"/>'],
    ['clip path', '<g style="-webkit-clip-path: circle(4px)"><path/></g>'],
    ['mask', '<g style="mask-image: none, url(#a)"><path/></g>'],
    ['blends', '<g style="mix-blend-mode: difference"><path/></g>'],
    ['CSS transform', '<path d="M0 0h9v9z" style="rotate: 45deg"/>'],
    ['CSS transform', '<path d="M0 0h9v9z" style="scale: 2"/>'],
    ['markers', '<path d="M0 0h9" style="marker: url(#a)"/>'],
    ['resets', '<path d="M0 0h9" style="all: initial"/>'],
    ['escaped', '<path d="M0 0h9" style="f\\69ll: none"/>'],
    ['has no unit', '<circle r="4" style="r: 8"/>'],
    ['plain number', '<path d="M0 0h9" stroke="red" stroke-width="1em"/>'],
    ...['.5', '0', '-1', '4px', '400%', '0x10', '0b101', '0o7', '1e999'].map(
      limit => [
        'miterlimit',
        `<path d="M0 0h9" stroke="red" stroke-miterlimit="${limit}"/>`,
      ],
    ),
    ['below zero', '<path d="M0 0h9" stroke="red" stroke-width="-1"/>'],
    [
      'is not known',
      '<path d="M0 0h9" stroke="red" style="stroke-linecap: var(--a)"/>',
    ],
    ['is not known', '<path d="M0 0h9v9z" style="fill-rule: var(--a)"/>'],
    ['is not known', '<circle r="4" style="display: contents"/>'],
    ['some programs', '<path d="M0 0h9v9z" systemLanguage="xx"/>'],
    ['list of numbers', '<polygon points="1,2 x 3,4"/>'],
    ['list of numbers', '<path d="M0 0h9v9z" transform="rotate(45deg)"/>'],
    ['paints nothing', '<path d="M0 0h9v9z" fill="none"/>'],
  ])('says why: %s', (reason, body) => {
    expect(() => readSvg(svg(body))).toThrow(reason);
  });

  it('refuses what works from outside the drawing', () => {
    expect(() =>
      readSvg(`<?xml-stylesheet href="a.css"?>${svg(PATH)}`),
    ).toThrow('style sheet');
    const stretched = 'viewBox="0 0 24 24" width="48" height="24"';
    expect(() =>
      readSvg(svg(PATH, `${stretched} preserveAspectRatio="none"`)),
    ).toThrow('another shape');
    expect(readSvg(svg(PATH, stretched)).shapes).toHaveLength(1);
  });

  it('refuses files that are not SVG', () => {
    expect(() => readSvg('')).toThrow('not a valid SVG');
    expect(() => readSvg('<svg><path')).toThrow('not a valid SVG');
    expect(() => readSvg('<html/>')).toThrow('not a valid SVG');
    expect(() => readSvg('<svg viewBox="0 0 1 1"/>')).toThrow('namespace');
    expect(() => readSvg(svg(PATH, ''))).toThrow('no viewBox');
    expect(() => readSvg(svg(PATH, 'viewBox="0 0 0 24"'))).toThrow('viewBox');
  });

  it('refuses entities before a parser sees them', () => {
    const parser = vi.fn();
    vi.stubGlobal('DOMParser', parser);
    const lines = Array.from(
      {length: 9},
      (_, i) => `<!ENTITY a${i + 1} "${`&a${i};`.repeat(10)}">`,
    );
    const bomb = `<!DOCTYPE svg [<!ENTITY a0 "ha">${lines.join('')}]>${svg('&a9;')}`;
    expect(() => readSvg(bomb)).toThrow('entities');
    expect(() =>
      readSvg(`<!DOCTYPE svg SYSTEM "https://a.test/x.dtd" [ ]>${svg(PATH)}`),
    ).toThrow('entities');
    expect(parser).not.toHaveBeenCalled();
  });

  it('refuses huge numbers, sizes and depths', () => {
    for (const body of [
      '<path d="M0 0h1e999v9z"/>',
      '<path d="M0 0h1e30v9z"/>',
      '<path d="M0 0h9v9z" transform="scale(1e9)"/>',
      '<path d="M0 0h9v9z" transform="translate(1e999)"/>',
      '<circle r="1e300"/>',
      '<path d="M0 0h9" stroke="#000" stroke-width="1e6"/>',
    ]) {
      expect(() => readSvg(svg(body)), body).toThrow(/range|valid|number/);
    }
    expect(() => readSvg(svg(PATH, 'viewBox="0 0 1e-300 1e-300"'))).toThrow();
    const long = `M0 0${'h1'.repeat(LIMITS.pathLength / 2)}`;
    expect(() => readSvg(svg(`<path d="${long}"/>`))).toThrow('too long');
    expect(() => readSvg(svg(PATH.repeat(LIMITS.elements + 1)))).toThrow(
      'too many',
    );
    const deep = LIMITS.depth + 1;
    expect(() =>
      readSvg(svg('<g>'.repeat(deep) + PATH + '</g>'.repeat(deep))),
    ).toThrow('too deep');
    expect(() => readSvg(svg(' '.repeat(LIMITS.fileBytes)))).toThrow('larger');
  });

  it('runs no code and puts nothing in the page', () => {
    const alarm = vi.fn();
    vi.stubGlobal('alarm', alarm);
    const before = document.documentElement.outerHTML;
    readSvg(
      svg(
        `<g onload="alarm()">${PATH}</g>`,
        'viewBox="0 0 24 24" onload="alarm()"',
      ),
    );
    expect(() => readSvg(svg(`<script>alarm()</script>${PATH}`))).toThrow(
      'script',
    );
    expect(alarm).not.toHaveBeenCalled();
    expect(document.documentElement.outerHTML).toBe(before);
  });
});
