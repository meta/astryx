// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The load check for images in a doc the CLI ships, the reads that
 * show them as text or keep them, and the paths the docsite checks. Expected
 * messages and outputs are written by hand from the image rules.
 */

import {describe, expect, it} from 'vitest';
import {problemsInTopic} from './docs-discovery.mjs';
import {docImageSources, imagesAsText, imagesForSite} from './doc-images.mjs';
import {parseReadableDoc} from '../doc-compiler/parse-readable.mjs';

/**
 * A one-section doc holding `blocks`.
 * @param {any[]} blocks
 */
const doc = blocks => ({
  type: 'generic',
  name: 'pics',
  title: 'Pictures',
  description: 'A doc with pictures.',
  sections: [{id: 'one', title: 'One', content: blocks}],
});

const BLOCK = {type: 'image', src: 'pics/a.png', alt: 'A picture.'};

/**
 * @param {any} block
 * @param {{cli?: boolean}} [options]
 */
const problemsOf = (block, {cli = true} = {}) =>
  problemsInTopic(doc([block]), {cli});

describe('the load check of an image block', () => {
  it('accepts a described image, a decorative one, a caption and a dark file', () => {
    expect(problemsOf(BLOCK)).toEqual([]);
    expect(
      problemsOf({type: 'image', src: 'pics/a@2x.webp', decorative: true}),
    ).toEqual([]);
    expect(
      problemsOf({...BLOCK, caption: 'See it.', darkSrc: 'pics/a.dark.png'}),
    ).toEqual([]);
  });

  const at = 'sections[0].content[0]';
  for (const [name, block, message] of /** @type {const} */ ([
    ['no alt', {type: 'image', src: 'pics/a.png'}, `${at}.alt: required`],
    [
      'an empty alt',
      {...BLOCK, alt: '  '},
      `${at}.alt: expected a non-empty string`,
    ],
    [
      'a link in alt',
      {...BLOCK, alt: 'See {@link command:doctor}.'},
      `${at}.alt: holds a {@link} target or a doc token`,
    ],
    [
      'a token in alt',
      {...BLOCK, alt: 'Run {@command docs}.'},
      `${at}.alt: holds a {@link} target or a doc token`,
    ],
    [
      'alt and decorative',
      {...BLOCK, decorative: true},
      `${at}: sets both alt and decorative`,
    ],
    [
      'decorative: false',
      {...BLOCK, decorative: false},
      `${at}.decorative: expected true`,
    ],
    [
      'an absolute path',
      {...BLOCK, src: '/pics/a.png'},
      `${at}.src: "/pics/a.png" is absolute or a URL`,
    ],
    [
      'a URL',
      {...BLOCK, src: 'https://example.com/a.png'},
      `${at}.src: "https://example.com/a.png" is absolute or a URL`,
    ],
    [
      'a .. segment',
      {...BLOCK, src: 'pics/../a.png'},
      `${at}.src: "pics/../a.png" must be a plain relative path`,
    ],
    [
      'another doc’s folder',
      {...BLOCK, src: 'other/a.png'},
      `${at}.src: "other/a.png" starts with "other"`,
    ],
    [
      'an SVG',
      {...BLOCK, src: 'pics/a.svg'},
      `${at}.src: "pics/a.svg" is not one of .png, .jpg, .jpeg, .webp`,
    ],
    [
      'a GIF dark file',
      {...BLOCK, darkSrc: 'pics/a.gif'},
      `${at}.darkSrc: "pics/a.gif" is not one of`,
    ],
    [
      'an unknown field',
      {...BLOCK, title: 'A'},
      `${at}.title: not a field of an image block`,
    ],
    [
      'an empty caption',
      {...BLOCK, caption: ''},
      `${at}.caption: expected a non-empty string`,
    ],
  ])) {
    it(`fails on ${name}`, () => {
      const problems = problemsOf(block);
      expect(problems.some(problem => problem.startsWith(message))).toBe(true);
    });
  }

  it('fails in a doc outside the CLI, naming why', () => {
    expect(problemsOf(BLOCK, {cli: false})).toEqual([
      expect.stringMatching(
        /^sections\[0\]\.content\[0\]: image_in_integration_doc: /,
      ),
    ]);
  });
});

describe('the load check of an item image', () => {
  const list = (/** @type {string} */ style, /** @type {any[]} */ items) => ({
    type: 'list',
    style,
    items,
  });
  const item = {
    text: 'Label each bar.',
    image: {src: 'pics/do.png', alt: 'Bars with labels.'},
  };
  const at = 'sections[0].content[0].items[1]';

  it('accepts one in a do and a dont list, beside string items', () => {
    expect(problemsOf(list('do', ['Start at zero.', item]))).toEqual([]);
    expect(
      problemsOf(
        list('dont', [
          'Rely on color.',
          {text: 'Frame it.', image: {src: 'pics/f.png', decorative: true}},
        ]),
      ),
    ).toEqual([]);
  });

  for (const [name, block, message] of /** @type {const} */ ([
    [
      'one in an ordered list',
      list('ordered', ['One.', item]),
      `${at}: only an item of a do or dont list may carry an image`,
    ],
    [
      'one in an unordered list',
      list('unordered', ['One.', item]),
      `${at}: only an item of a do or dont list may carry an image`,
    ],
    [
      'a caption',
      list('do', ['One.', {...item, image: {...item.image, caption: 'C.'}}]),
      `${at}.image.caption: an item's image has no caption`,
    ],
    [
      'no alt',
      list('do', ['One.', {text: 'T.', image: {src: 'pics/do.png'}}]),
      `${at}.image.alt: required`,
    ],
    [
      'no text',
      list('do', ['One.', {image: item.image}]),
      `${at}.text: expected a non-empty string`,
    ],
    [
      'another field',
      list('do', ['One.', {...item, label: 'x'}]),
      `${at}.label: not a field of an item with an image`,
    ],
    [
      'a path outside the doc',
      list('do', ['One.', {...item, image: {...item.image, src: 'x/do.png'}}]),
      `${at}.image.src: "x/do.png" starts with "x"`,
    ],
  ])) {
    it(`fails on ${name}`, () => {
      const problems = problemsOf(block);
      expect(problems.some(problem => problem.startsWith(message))).toBe(true);
    });
  }

  it('fails in a doc outside the CLI, naming why', () => {
    expect(problemsOf(list('do', ['One.', item]), {cli: false})).toEqual([
      expect.stringMatching(/image_in_integration_doc: /),
    ]);
  });
});

describe('the parse of a doc with images', () => {
  const pictures = doc([
    BLOCK,
    {
      type: 'list',
      style: 'do',
      items: ['One.', {text: 'Two.', image: {src: 'pics/b.png', alt: 'B.'}}],
    },
  ]);

  it('accepts images in a doc the CLI ships', () => {
    expect(
      parseReadableDoc(structuredClone(pictures), 'pics.doc.mjs', {cli: true})
        .sections[0].content,
    ).toEqual(pictures.sections[0].content);
  });

  it('refuses them elsewhere, naming why', () => {
    expect(() =>
      parseReadableDoc(structuredClone(pictures), 'pics.doc.mjs'),
    ).toThrow(/^pics\.doc\.mjs: image_in_integration_doc: /);
  });
});

describe('a read of images', () => {
  const blocks = [
    {type: 'prose', text: 'Before.'},
    {...BLOCK, caption: 'The caption.', darkSrc: 'pics/a.dark.png'},
    {type: 'image', src: 'pics/rule.png', decorative: true},
    {
      type: 'image',
      src: 'pics/rule.png',
      decorative: true,
      caption: 'Only a caption.',
    },
    {
      type: 'list',
      style: 'dont',
      items: [
        'Plain.',
        {text: 'Pictured.', image: {src: 'pics/p.png', alt: 'P.'}},
        {text: 'Decorated.', image: {src: 'pics/d.png', decorative: true}},
      ],
    },
    {type: 'list', style: 'ordered', items: ['Left alone.']},
  ];

  it('shows every image as its text by default', () => {
    expect(imagesAsText(blocks)).toEqual([
      {type: 'prose', text: 'Before.'},
      {type: 'prose', text: 'Image: A picture.'},
      {type: 'prose', text: 'The caption.'},
      {type: 'prose', text: 'Only a caption.'},
      {
        type: 'list',
        style: 'dont',
        items: ['Plain.', 'Pictured. (Image: P.)', 'Decorated.'],
      },
      {type: 'list', style: 'ordered', items: ['Left alone.']},
    ]);
  });

  it('keeps every image with site paths for the docsite', () => {
    const kept = imagesForSite(blocks);
    expect(kept[1]).toEqual({
      ...BLOCK,
      caption: 'The caption.',
      src: '/docs-images/pics/a.png',
      darkSrc: '/docs-images/pics/a.dark.png',
    });
    expect(kept[4].items[1]).toEqual({
      text: 'Pictured.',
      image: {src: '/docs-images/pics/p.png', alt: 'P.'},
    });
    expect(kept[5]).toBe(blocks[5]);
  });

  it('names every image the doc shows, with its files and its section', () => {
    expect(docImageSources(doc(blocks))).toEqual([
      {src: 'pics/a.png', darkSrc: 'pics/a.dark.png', section: 'One'},
      {src: 'pics/rule.png', section: 'One'},
      {src: 'pics/rule.png', section: 'One'},
      {src: 'pics/p.png', section: 'One'},
      {src: 'pics/d.png', section: 'One'},
    ]);
  });
});
