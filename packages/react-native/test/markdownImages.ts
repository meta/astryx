// Copyright (c) Meta Platforms, Inc. and affiliates.

/** Every image shape the parser knows, in every container (the unsafe-sink rule): all must stay requests-free under `images: 'alt'`. */
export const IMAGE_HEAVY_SOURCE = [
  '![Block image](https://example.com/block.png)',
  '',
  'Words with an ![inline image](https://example.com/inline.png) inside, a ![reference image][ref] and a relative ![relative image](images/local.png).',
  '',
  '[![linked image](https://example.com/linked.png)](https://example.com/page)',
  '',
  '| Col |',
  '| --- |',
  '| ![table image](https://example.com/table.png) |',
  '',
  '- ![list image](https://example.com/list.png)',
  '- item with ![list inline image](data:image/png;base64,AAAA)',
  '',
  '![second block](https://example.com/second.png) ![third block](https://example.com/third.png)',
  '',
  '![](https://example.com/titled.png "Titled only")',
  '',
  '[ref]: https://example.com/ref.png',
].join('\n');
export const IMAGE_ALTS = [
  'Block image',
  'inline image',
  'reference image',
  'relative image',
  'linked image',
  'table image',
  'list image',
  'list inline image',
  'second block',
  'third block',
  'Titled only',
];
