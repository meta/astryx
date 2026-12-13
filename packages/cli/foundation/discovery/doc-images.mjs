// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Images in the docs the CLI ships: an `image` block, and the image of a
 *   `do` or `dont` list item (`{text, image}`).
 *
 * @input A doc's sections, or one section's blocks.
 * @output The problems the load check reports for each image; the blocks as a
 *   default read returns them, every image as text; the blocks as an
 *   `{images: true}` read returns them, each path a site path; and every file
 *   path the doc names, for the docsite's build checks.
 * @position foundation/discovery: read by the topic load check
 *   (./docs-discovery.mjs), the compiler's overlay (../doc-compiler/compile.mjs),
 *   and the read lenses (../doc-compiler/lenses.mjs).
 */

/** The file types an image may be: still raster images the docsite measures. */
export const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'];

/**
 * Why a doc outside the CLI fails when it authors an image: the files an
 * image names live in the docsite, which no integration ships.
 */
export const IMAGE_IN_INTEGRATION_DOC =
  'image_in_integration_doc: only the docs the CLI ships author images; an image names a file in the Astryx docsite, which an integration does not ship. Describe the picture in prose instead';

/** Where the docsite serves the files an image names. */
export const IMAGE_SITE_PREFIX = '/docs-images/';

/** The fields of an image block. */
const IMAGE_BLOCK_FIELDS = [
  'type',
  'src',
  'darkSrc',
  'alt',
  'decorative',
  'caption',
];

/** The fields of an item's image: no caption, since the item's text is one. */
const ITEM_IMAGE_FIELDS = ['src', 'darkSrc', 'alt', 'decorative'];

/** A doc token or a `{@link}` target; `{@@…}` is an escaped brace, not one. */
const TOKEN = /\{@(?!@)/;

/**
 * @param {unknown} value
 * @returns {value is Record<string, any>}
 */
const isRecord = value =>
  value != null && typeof value === 'object' && !Array.isArray(value);

/**
 * Whether a list item carries its own image: an object whose `image` is one.
 * Any other object item (an integration translation may write `{text}`) is
 * read as it always was.
 * @param {unknown} item
 * @returns {item is {text: string, image: any}}
 */
export function isImageItem(item) {
  return isRecord(item) && isRecord(item.image);
}

/**
 * The text a list item says, whether or not it carries an image.
 * @param {unknown} item
 * @returns {string}
 */
export function itemText(item) {
  if (typeof item === 'string') return item;
  if (isRecord(item) && typeof item.text === 'string') return item.text;
  return '';
}

/**
 * Problems with the file and text alternative of one image.
 * @param {any} image
 * @param {string} at where the image is, for messages
 * @param {string | undefined} docName the `name` of the doc that holds it
 * @returns {string[]}
 */
function sourceProblems(image, at, docName) {
  /** @type {string[]} */
  const problems = [];
  const hasAlt = image.alt !== undefined;
  if (image.decorative !== undefined && image.decorative !== true) {
    problems.push(
      `${at}.decorative: expected true, or leave it out and set alt`,
    );
  }
  if (hasAlt && image.decorative === true) {
    problems.push(
      `${at}: sets both alt and decorative; describe the picture in alt, or mark it decorative: true with no alt`,
    );
  } else if (!hasAlt && image.decorative !== true) {
    problems.push(
      `${at}.alt: required; describe what the picture shows that a reader needs, or set decorative: true when it adds nothing to the text around it`,
    );
  }
  if (hasAlt) {
    if (typeof image.alt !== 'string' || image.alt.trim() === '') {
      problems.push(`${at}.alt: expected a non-empty string`);
    } else if (TOKEN.test(image.alt)) {
      problems.push(
        `${at}.alt: holds a {@link} target or a doc token; alt is plain text every surface shows as written, so write the words instead`,
      );
    }
  }
  for (const field of ['src', 'darkSrc']) {
    const value = image[field];
    if (value === undefined && field === 'darkSrc') continue;
    problems.push(...pathProblems(value, `${at}.${field}`, docName));
  }
  return problems;
}

/**
 * Problems with one image path.
 * @param {unknown} value
 * @param {string} at
 * @param {string | undefined} docName
 * @returns {string[]}
 */
function pathProblems(value, at, docName) {
  if (typeof value !== 'string' || value.trim() === '') {
    return [`${at}: expected a path below the docsite's public/docs-images/`];
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('/')) {
    return [
      `${at}: "${value}" is absolute or a URL; name the file by its path below public/docs-images/, starting with the doc's name`,
    ];
  }
  const segments = value.split('/');
  if (
    segments.includes('..') ||
    segments.includes('.') ||
    segments.includes('')
  ) {
    return [
      `${at}: "${value}" must be a plain relative path, with no "..", "." or empty segment`,
    ];
  }
  /** @type {string[]} */
  const problems = [];
  if (docName != null && segments[0] !== docName) {
    problems.push(
      `${at}: "${value}" starts with "${segments[0]}"; an image's path starts with the name of the doc that holds it, "${docName}/"`,
    );
  }
  const dot = value.lastIndexOf('.');
  const extension = dot === -1 ? '' : value.slice(dot).toLowerCase();
  if (!IMAGE_EXTENSIONS.includes(extension)) {
    problems.push(
      `${at}: "${value}" is not one of ${IMAGE_EXTENSIONS.join(', ')}; an image is a still raster file`,
    );
  }
  return problems;
}

/**
 * Problems with an image block.
 * @param {any} block
 * @param {string} at
 * @param {string | undefined} docName
 * @returns {string[]}
 */
export function imageBlockProblems(block, at, docName) {
  /** @type {string[]} */
  const problems = [];
  for (const key of Object.keys(block)) {
    if (!IMAGE_BLOCK_FIELDS.includes(key)) {
      problems.push(`${at}.${key}: not a field of an image block`);
    }
  }
  if (
    block.caption !== undefined &&
    (typeof block.caption !== 'string' || block.caption.trim() === '')
  ) {
    problems.push(`${at}.caption: expected a non-empty string`);
  }
  problems.push(...sourceProblems(block, at, docName));
  return problems;
}

/**
 * Problems with the items of a list in a doc the CLI ships.
 * @param {any} block a list block
 * @param {string} at
 * @param {string | undefined} docName
 * @returns {string[]}
 */
export function listItemProblems(block, at, docName) {
  /** @type {string[]} */
  const problems = [];
  if (!Array.isArray(block.items)) return problems;
  const guidance = block.style === 'do' || block.style === 'dont';
  block.items.forEach(
    (/** @type {unknown} */ item, /** @type {number} */ i) => {
      const itemAt = `${at}.items[${i}]`;
      if (typeof item === 'string') {
        if (item.trim() === '')
          problems.push(`${itemAt}: expected a non-empty string`);
        return;
      }
      if (!isRecord(item)) {
        problems.push(`${itemAt}: expected a string`);
        return;
      }
      if (!guidance) {
        problems.push(
          `${itemAt}: only an item of a do or dont list may carry an image; an item of an ${block.style} list is a string`,
        );
        return;
      }
      for (const key of Object.keys(item)) {
        if (key !== 'text' && key !== 'image') {
          problems.push(
            `${itemAt}.${key}: not a field of an item with an image`,
          );
        }
      }
      if (typeof item.text !== 'string' || item.text.trim() === '') {
        problems.push(`${itemAt}.text: expected a non-empty string`);
      }
      const image = item.image;
      if (image == null || typeof image !== 'object' || Array.isArray(image)) {
        problems.push(
          `${itemAt}.image: expected {src, alt} or {src, decorative: true}`,
        );
        return;
      }
      for (const key of Object.keys(image)) {
        if (key === 'caption') {
          problems.push(
            `${itemAt}.image.caption: an item's image has no caption; the item's text is its caption`,
          );
        } else if (!ITEM_IMAGE_FIELDS.includes(key)) {
          problems.push(
            `${itemAt}.image.${key}: not a field of an item's image`,
          );
        }
      }
      problems.push(...sourceProblems(image, `${itemAt}.image`, docName));
    },
  );
  return problems;
}

/**
 * Problems with every image in a doc's sections, as a read in one language
 * shows them: run on the base doc and on each translated doc.
 * @param {any} doc
 * @returns {string[]}
 */
export function docImageProblems(doc) {
  /** @type {string[]} */
  const problems = [];
  (doc?.sections ?? []).forEach(
    (/** @type {any} */ section, /** @type {number} */ s) => {
      (section?.content ?? []).forEach(
        (/** @type {any} */ block, /** @type {number} */ b) => {
          const at = `sections[${s}].content[${b}]`;
          if (block?.type === 'image')
            problems.push(...imageBlockProblems(block, at, doc.name));
          if (block?.type === 'list')
            problems.push(...listItemProblems(block, at, doc.name));
        },
      );
    },
  );
  return problems;
}

/**
 * Whether a doc's sections hold an image of either form.
 * @param {any} doc
 * @returns {boolean}
 */
export function docHasImages(doc) {
  return (doc?.sections ?? []).some((/** @type {any} */ section) =>
    (section?.content ?? []).some(
      (/** @type {any} */ block) =>
        block?.type === 'image' ||
        (block?.type === 'list' && (block.items ?? []).some(isImageItem)),
    ),
  );
}

/**
 * A section's blocks as a default read returns them: an image block becomes a
 * `prose` line `Image: <alt>`, then its caption; a decorative one becomes its
 * caption alone, or nothing. An item with an image becomes the string
 * `<text> (Image: <alt>)`, or its text alone when the image is decorative.
 * @param {any[]} blocks
 * @returns {any[]}
 */
export function imagesAsText(blocks) {
  /** @type {any[]} */
  const out = [];
  for (const block of blocks) {
    if (block?.type === 'image') {
      if (block.decorative !== true)
        out.push({type: 'prose', text: `Image: ${block.alt}`});
      if (block.caption != null) out.push({type: 'prose', text: block.caption});
      continue;
    }
    if (block?.type === 'list' && (block.items ?? []).some(isImageItem)) {
      out.push({...block, items: block.items.map(itemAsText)});
      continue;
    }
    out.push(block);
  }
  return out;
}

/**
 * @param {unknown} item
 * @returns {string}
 */
function itemAsText(item) {
  if (!isImageItem(item)) return /** @type {string} */ (item);
  return item.image?.decorative === true
    ? item.text
    : `${item.text} (Image: ${item.image.alt})`;
}

/**
 * A section's blocks as an `{images: true}` read returns them: every image
 * kept, each path a site path.
 * @param {any[]} blocks
 * @returns {any[]}
 */
export function imagesForSite(blocks) {
  return blocks.map(block => {
    if (block?.type === 'image') return withSitePaths(block);
    if (block?.type === 'list' && (block.items ?? []).some(isImageItem)) {
      return {
        ...block,
        items: block.items.map((/** @type {unknown} */ item) =>
          isImageItem(item)
            ? {...item, image: withSitePaths(item.image)}
            : item,
        ),
      };
    }
    return block;
  });
}

/**
 * @template {{src: string, darkSrc?: string}} T
 * @param {T} image
 * @returns {T}
 */
function withSitePaths(image) {
  return {
    ...image,
    src: IMAGE_SITE_PREFIX + image.src,
    ...(image.darkSrc != null
      ? {darkSrc: IMAGE_SITE_PREFIX + image.darkSrc}
      : {}),
  };
}

/**
 * Every image a doc's sections show, in order: the image blocks and the
 * images of do and dont items, each with its files and the title of the
 * section that shows it. The docsite's build checks each file it names.
 * @param {any} doc
 * @returns {Array<{src: string, darkSrc?: string, section: string}>}
 */
export function docImageSources(doc) {
  /** @type {Array<{src: string, darkSrc?: string, section: string}>} */
  const sources = [];
  for (const section of doc?.sections ?? []) {
    /** @param {any} image */
    const add = image => {
      if (typeof image?.src !== 'string') return;
      sources.push({
        src: image.src,
        ...(typeof image.darkSrc === 'string' ? {darkSrc: image.darkSrc} : {}),
        section: section?.title ?? '',
      });
    };
    for (const block of section?.content ?? []) {
      if (block?.type === 'image') add(block);
      if (block?.type === 'list') {
        for (const item of block.items ?? [])
          if (isImageItem(item)) add(item.image);
      }
    }
  }
  return sources;
}
