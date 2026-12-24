// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentAnatomyElement[]} */
const anatomy = [
  {
    name: 'Base text',
    required: true,
    description: 'The annotated characters, one segment at a time.',
  },
  {
    name: 'Annotation',
    required: false,
    description:
      'Reading (pinyin, zhuyin, furigana) rendered in <rt> above or beside its segment.',
  },
];

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docs = {
  name: 'RubyAnnotation',
  displayName: 'Ruby annotation',
  category: 'Content',
  keywords: [
    'ruby',
    'pinyin',
    'zhuyin',
    'bopomofo',
    'furigana',
    'annotation',
    'reading',
    'hanzi',
    'kanji',
  ],
  props: [
    {
      name: 'segments',
      type: 'RubySegment[]',
      description:
        'Annotated segments: {text, reading?}. Concatenating text reproduces the passage exactly. Chinese is one character per segment; Japanese compounds may carry one reading over several characters.',
      required: true,
    },
    {
      name: 'surface',
      type: 'string',
      description: 'Plain-text fallback when segments is empty.',
    },
    {
      name: 'showRuby',
      type: 'boolean',
      description:
        'Show readings; false renders plain base text. Default true.',
    },
    {
      name: 'annotationLang',
      type: 'string',
      description:
        "BCP-47 language of the annotation, set on <rt> (e.g. 'zh-Latn' pinyin, 'zh-Bopo' zhuyin, 'ja' furigana).",
    },
    {
      name: 'lang',
      type: 'string',
      description: 'BCP-47 language of the base text, set on the root.',
    },
    {
      name: 'position',
      type: "'over' | 'inter-character'",
      description:
        "Annotation placement. 'inter-character' is the Taiwan zhuyin convention. Default 'over'.",
    },
    {
      name: 'annotationRatio',
      type: 'number',
      description:
        'Annotation size as a ratio of base font size — the sizing policy. Overrides the --astryx-ruby-annotation-ratio theme/surface variable. Default 0.55; long readings (pinyin syllables, kana) are wider than one character, so tune down for dense text, up (e.g. 0.65) on dark/explorer surfaces.',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description:
        'StyleX styles for layout customization. Must be a stylex.create() value.',
    },
    {
      name: 'className',
      type: 'string',
      description: 'CSS class name for the root element. Prefer xstyle.',
    },
    {
      name: 'style',
      type: 'CSSProperties',
      description: 'Inline styles for the root element. Prefer xstyle.',
    },
  ],
  theming: {
    targets: [
      {className: 'astryx-ruby-annotation'},
      {className: 'astryx-ruby-annotation-text'},
    ],
  },
  usage: {
    anatomy,
    description:
      'Ruby annotation (the common, non-branded name; also exported as RubyText). Annotation text uses secondary text styling and is themeable via the ruby-annotation / ruby-annotation-text component overrides. Renders ruby annotation — pinyin, zhuyin, or furigana readings aligned to base characters as real <ruby>/<rt> markup. Annotation sizing is a ratio policy (default 0.55em), overridable per surface or theme via --astryx-ruby-annotation-ratio.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Keep segments aligned: one reading per segment, concatenating to the exact base text, so alignment errors are checkable in data.',
      },
      {
        guidance: true,
        description:
          'Set annotationLang so assistive tech and font selection treat readings correctly.',
      },
      {
        guidance: false,
        description:
          'Render readings as a separate flat line under the paragraph; alignment to characters is the point of ruby.',
      },
    ],
  },
};
