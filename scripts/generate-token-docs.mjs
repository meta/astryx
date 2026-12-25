#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file generate-token-docs.mjs
 * @description Generates the tokens namespace (tree/tokens.doc.mjs), one child
 *   guide per token category (tree/tokens-<key>.doc.mjs), and a hand-written
 *   usage guide (tree/tokens-usage.doc.mjs), from the sources of truth:
 *   packages/core/src/theme/tokens.stylex.ts, plus the domain tokens in
 *   packages/core/src/theme/domainTokens/dataTokens.ts (data visualization) and
 *   packages/core/src/theme/syntax/tokens.ts (code syntax).
 *
 * The namespace carries the topic's search keywords; a guide adds none of
 * its own, so search indexes each guide by its title, description, and text,
 * as it indexed the topic's sections. Each token's value is written once, in
 * its category's guide; the namespace page names the tokens most code needs,
 * and the generator fails when it names one the sources do not define. A
 * token reference
 * (`{type: 'token-ref', topic: 'tokens', section: 'Color Tokens'}`) resolves
 * through the tokens namespace to the guide that holds the table.
 *
 * Run: node scripts/generate-token-docs.mjs
 * CI:  `node scripts/generate-token-docs.mjs --check` fails on drift, and on a
 *      generated tokens guide (or its translation overlay) that no category
 *      writes any more.
 */

import {readFileSync, readdirSync, unlinkSync, writeFileSync} from 'node:fs';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const TOKENS_SRC = resolve(ROOT, 'packages/core/src/theme/tokens.stylex.ts');
const DATA_TOKENS_SRC = resolve(
  ROOT,
  'packages/core/src/theme/dataTokens.stylex.ts',
);
const SYNTAX_TOKENS_SRC = resolve(
  ROOT,
  'packages/core/src/theme/syntax/tokens.ts',
);
const TREE_DIR = resolve(ROOT, 'packages/cli/assets/docs/tree');

// ---------------------------------------------------------------------------
// 1. Parse token groups from source
// ---------------------------------------------------------------------------

/** Each source file's text, read once. */
const sources = new Map();

/** @param {string} file */
function sourceText(file) {
  if (!sources.has(file)) sources.set(file, readFileSync(file, 'utf-8'));
  return sources.get(file);
}

/**
 * Extract key-value pairs from a `const xxxDefaults = { ... } as const;` block.
 * Returns array of [tokenName, defaultValue].
 * @param {string} name
 * @param {string} [file] the source that exports it (default tokens.stylex.ts)
 */
function extractDefaults(name, file = TOKENS_SRC) {
  const src = sourceText(file);
  // Match: `[export] const <name> = {` ... `} as const;`
  const re = new RegExp(
    `(?:export\\s+)?const ${name}\\s*=\\s*\\{([^}]+(?:\\{[^}]*\\}[^}]*)*)\\}\\s*as const`,
    's',
  );
  const m = src.match(re);
  if (!m) return [];

  const body = m[1];
  const pairs = [];
  // Match quoted values from each defaults entry.
  const entryRe = /'(--[^']+)':\s*'([^']*)'/g;
  let em;
  while ((em = entryRe.exec(body)) !== null) {
    pairs.push([em[1], em[2]]);
  }
  return pairs;
}

/**
 * A `light-dark(<light>, <dark>)` value as its two halves. Splits at the
 * comma at nesting depth 0, so a half that holds its own commas, such as
 * `rgba(0, 0, 0, 0.1)`, stays whole. Anything else is the same in both modes.
 * @param {string} name
 * @param {string} value
 * @returns {[string, string, string]}
 */
function lightDarkRow(name, value) {
  const inner = value.match(/^light-dark\((.*)\)$/s)?.[1];
  let depth = 0;
  for (let i = 0; inner != null && i < inner.length; i++) {
    const c = inner[i];
    if (c === '(') depth++;
    else if (c === ')') depth--;
    else if (c === ',' && depth === 0) {
      return [name, inner.slice(0, i).trim(), inner.slice(i + 1).trim()];
    }
  }
  return [name, value, value];
}

/**
 * Convert a camelCase key to a kebab-case file-safe slug.
 * @param {string} key
 * @returns {string}
 */
function keyToSlug(key) {
  return key.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
}

// Every table lists Core's defaults. A theme replaces them, so the headers
// say whose values they are.
const VALUE_HEADERS = ['Token', 'Core default'];
const LIGHT_DARK_HEADERS = [
  'Token',
  'Core default (light)',
  'Core default (dark)',
];

/** Map of group name → { exportName, file?, title, description, headers } */
const groups = [
  {
    key: 'color',
    previewType: 'swatch',
    exportName: 'colorDefaults',
    title: 'Color Tokens',
    description:
      'Semantic colors for consistent theming. All colors use light-dark() for automatic mode switching.',
    headers: LIGHT_DARK_HEADERS,
    formatRow: lightDarkRow,
    // One line per status role (architecture:theme-tokens INV11), so a reader
    // picks the token by the surface it sits on.
    extraContent: [
      {
        type: 'prose',
        text: 'Status roles: pick the token by the surface. `<status>` is info, success, warning, or error.',
      },
      {
        type: 'table',
        headers: ['Status role', 'Use it for', 'Pairs with'],
        rows: [
          [
            '--color-text-<status>',
            'Status text on the page or a card (4.5:1 or more).',
            '—',
          ],
          [
            '--color-icon-<status>',
            'Status icons and marks on the page or a card, such as a `StatusDot`. Defaults to the text colour.',
            '—',
          ],
          [
            '--color-border-<status>',
            'Status borders on the page or a card, such as an invalid field. Defaults to the text colour.',
            '—',
          ],
          [
            '--color-<status>',
            'Strong status fill, such as a `Badge`.',
            '--color-on-<status>',
          ],
          [
            '--color-on-<status>',
            'Text and icons on the strong fill (4.5:1 or more).',
            '--color-<status>',
          ],
          [
            '--color-<status>-muted',
            'Pale status fill, such as a `Banner`.',
            '--color-on-<status>-muted',
          ],
          [
            '--color-on-<status>-muted',
            'Text and icons on the pale fill (4.5:1 or more).',
            '--color-<status>-muted',
          ],
        ],
      },
    ],
  },
  {
    key: 'data',
    previewType: 'swatch',
    exportName: 'dataTokenDefaults',
    file: DATA_TOKENS_SRC,
    title: 'Data Visualization Tokens',
    description:
      'Colors for charts and graphs: one categorical accent per series, a neutral for labels and reference lines, and sequential ramps from 5 (darkest) to 1 (lightest) for ordered scales and heatmaps. One opacity, --opacity-data-dimmed, is the emphasis of a series that recedes while a reader highlights another series. Import dataVars from @astryxdesign/core/theme/dataTokens.stylex for CSS-capable code. Source compilation emits the complete 57-variable group when any member is retained and none for an unused graph. Prebuilt CSS consumers load @astryxdesign/core/astryx.css, which defines the complete group for the already-compiled dataVars entry.',
    headers: LIGHT_DARK_HEADERS,
    formatRow: lightDarkRow,
  },
  {
    key: 'syntax',
    previewType: 'swatch',
    exportName: 'syntaxTokenDefaults',
    file: SYNTAX_TOKENS_SRC,
    title: 'Syntax Tokens',
    description:
      'Code highlighting colors used by `CodeBlock`. Each defaults to a palette token, so syntax colors follow the theme; defineTheme({syntax}) sets a syntax theme instead.',
    headers: VALUE_HEADERS,
    formatRow: (name, value) => [name, value],
  },
  {
    key: 'spacing',
    previewType: 'spacing-bar',
    exportName: 'spacingDefaults',
    title: 'Spacing Tokens',
    description:
      'Spacing scale used for padding, gap, and margin. Component gap props map spacing steps to these tokens.',
    headers: VALUE_HEADERS,
    formatRow: (name, value) => [name, value],
  },
  {
    key: 'size',
    previewType: 'size-bar',
    exportName: 'sizeDefaults',
    title: 'Size Tokens',
    description:
      'Control heights for consistent sizing across buttons, inputs, and selectors.',
    headers: VALUE_HEADERS,
    formatRow: (name, value) => [name, value],
  },
  {
    key: 'border',
    previewType: 'border-line',
    exportName: 'borderDefaults',
    title: 'Border Tokens',
    description: 'Border width for card and input borders.',
    headers: VALUE_HEADERS,
    formatRow: (name, value) => [name, value],
  },
  {
    key: 'focus',
    exportName: 'focusDefaults',
    title: 'Focus Tokens',
    description:
      'The keyboard focus ring, shared by every component that draws one. Override these to restyle focus across the system.',
    headers: VALUE_HEADERS,
    formatRow: (name, value) => [name, value],
  },
  {
    key: 'radius',
    previewType: 'radius-box',
    exportName: 'radiusDefaults',
    title: 'Radius Tokens',
    description:
      "Numeric scale based on a 4dp base unit. Tokens scale with the theme's radius multiplier; --radius-none, --radius-full and --radius-data-key are fixed.",
    headers: VALUE_HEADERS,
    formatRow: (name, value) => [name, value],
  },
  {
    key: 'shadow',
    previewType: 'shadow-box',
    exportName: 'shadowDefaults',
    title: 'Shadow Tokens',
    description:
      'Elevation shadows (low to med to high) and inset shadows for input state rings.',
    headers: VALUE_HEADERS,
    formatRow: (name, value) => [name, value],
  },
  {
    key: 'duration',
    previewType: 'duration-bar',
    exportName: 'durationDefaults',
    title: 'Duration Tokens',
    description:
      "Motion duration primitives. Three bands: fast (micro-interactions), medium (entrance/exit), slow (continuous). Min/max variants derive from base × ratio. Of a theme's two `motion` knobs, `tempo` (0.75–1.5) scales every duration here; `character` leaves durations alone. A duration scale beats `tempo` for the bands it sets, and explicit `tokens` beat both. `tempo` leaves these unscaled: finger tracking, momentum, the rubber band, the on-screen keyboard, the press's onset delay, cancel distance and tap flash, hover-intent delays, gesture thresholds, `Spinner`'s and `Skeleton`'s loops, and the 200 ms Reduce Motion cap.",
    headers: VALUE_HEADERS,
    formatRow: (name, value) => [name, value],
  },
  {
    key: 'ease',
    previewType: 'easing-curve',
    exportName: 'easeDefaults',
    title: 'Easing Tokens',
    description:
      "Easing curves for animations and transitions. Of a theme's two `motion` knobs, `character` sets `--ease-entrance` and `--ease-move`: `crisp` decelerates without overshoot, `expressive` overshoots slightly, and at `standard` both equal `--ease-standard`; `--ease-exit` keeps its own curve at every character. `tempo` leaves curves alone. A duration scale's own fields win over the knobs, and explicit `tokens` win over everything. No curve here shapes motion that follows a finger or the system (dragging, momentum, the rubber band, the on-screen keyboard), and the press's clocks, hover-intent delays and gesture thresholds keep their timing whatever the character.",
    headers: VALUE_HEADERS,
    formatRow: (name, value) => [name, value],
  },
  {
    key: 'typography',
    previewType: 'font-sample',
    exportName: 'typographyDefaults',
    title: 'Font Family Tokens',
    description: 'Font family stacks for body, code, and heading text.',
    headers: VALUE_HEADERS,
    formatRow: (name, value) => [name, value],
  },
  {
    key: 'textSize',
    previewType: 'font-sample',
    exportName: 'textSizeDefaults',
    title: 'Font Size Tokens',
    description:
      'Geometric type scale: round(14 × 1.2^step). Base is 14px (--font-size-base).',
    headers: VALUE_HEADERS,
    formatRow: (name, value) => [name, value],
  },
  {
    key: 'fontWeight',
    previewType: 'font-sample',
    exportName: 'fontWeightDefaults',
    title: 'Font Weight Tokens',
    description: 'Font weight values for body, emphasis, and headings.',
    headers: VALUE_HEADERS,
    formatRow: (name, value) => [name, value],
  },
  {
    key: 'typeScale',
    previewType: 'font-sample',
    exportName: 'typeScaleDefaults',
    title: 'Type Scale Tokens',
    description:
      'Semantic tokens for headings, body, labels, code, supporting text, and display text. References font size and weight tokens. Override via typography.scale in defineTheme.',
    headers: VALUE_HEADERS,
    formatRow: (name, value) => [name, value],
  },
];

// ---------------------------------------------------------------------------
// 2. Build per-category child docs and collect sections for overview
// ---------------------------------------------------------------------------

const totalTokens = groups.reduce(
  (sum, g) => sum + extractDefaults(g.exportName, g.file).length,
  0,
);

/** @type {Array<{slug: string, output: string, path: string, tokenCount: number}>} */
const childFiles = [];

let order = 10;
for (const group of groups) {
  const pairs = extractDefaults(group.exportName, group.file);
  if (pairs.length === 0) continue;

  const rows = pairs.map(([name, value]) => group.formatRow(name, value));
  const slug = `tokens-${keyToSlug(group.key)}`;

  /** @type {import('@astryxdesign/cli/authoring').ReferenceContentBlock[]} */
  const content = [
    {type: 'prose', text: group.description},
    ...(group.extraContent ?? []),
    {type: 'table', headers: group.headers, rows},
  ];

  const section = {title: group.title, content};
  if (group.previewType) section.previewType = group.previewType;

  const childDoc = {
    type: 'generic',
    name: slug,
    title: group.title,
    placement: {parent: 'namespace:tokens', slot: 'guides', order},
    category: 'foundations',
    description: group.description,
    sections: [section],
  };

  const childOutput = `\
// Copyright (c) Meta Platforms, Inc. and affiliates.

// AUTO-GENERATED — do not edit manually.
// Source: packages/core/src/theme/tokens.stylex.ts,
//   dataTokens.stylex.ts, and syntax/tokens.ts
// Run: node scripts/generate-token-docs.mjs

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */

export const docs = ${JSON.stringify(childDoc, null, 2)};
`;

  childFiles.push({
    slug,
    output: childOutput,
    path: resolve(TREE_DIR, `${slug}.doc.mjs`),
    tokenCount: pairs.length,
  });

  order += 10;
}

// ---------------------------------------------------------------------------
// 3. Build the namespace doc
// ---------------------------------------------------------------------------

// The tokens most code reaches for, named on the namespace page itself, so a
// read of `astryx docs tokens` alone is enough to write styles. A family
// placeholder (`<status>`, `<color>`) stands for each name of its family, read
// from the sources, and the page lists those names; every named token, with
// each placeholder expanded, must exist in the sources, so the page changes
// with a token family or the generator fails.
const tokenNames = new Set(
  groups.flatMap(g =>
    extractDefaults(g.exportName, g.file).map(([name]) => name),
  ),
);
/** @param {RegExp} pattern a token name pattern with one capture group */
function familyOf(pattern) {
  return [...tokenNames].flatMap(name => {
    const found = name.match(pattern);
    return found ? [found[1]] : [];
  });
}
/** @param {string[]} names */
function listed(names) {
  return names.length < 2
    ? names.join('')
    : `${names.slice(0, -1).join(', ')}, or ${names[names.length - 1]}`;
}
const FAMILIES = {
  status: familyOf(/^--color-on-([a-z]+)-muted$/),
  color: familyOf(/^--color-data-categorical-([a-z]+)$/),
  ramp: familyOf(/^--color-data-([a-z]+)-5$/),
};

const CORE_TOKEN_LINES = [
  [
    'Spacing',
    '--spacing-0 to --spacing-12, plus --spacing-0-5 and --spacing-1-5',
  ],
  [
    'Text color',
    '--color-text-primary, --color-text-secondary, --color-text-accent; status text --color-text-<status>',
  ],
  [
    'Surfaces',
    '--color-background-body, --color-background-surface, --color-background-card, --color-background-muted',
  ],
  [
    'Borders',
    '--color-border, --color-border-emphasized, --color-border-control (the edge of fields and checkbox and radio boxes), --border-width',
  ],
  [
    'Accent and status fills',
    `--color-accent with --color-on-accent; --color-<status> with --color-on-<status>, where <status> is ${listed(FAMILIES.status)}`,
  ],
  [
    'Radius',
    '--radius-inner, --radius-element, --radius-container, --radius-page, --radius-full',
  ],
  [
    'Control heights',
    '--size-element-sm, --size-element-md, --size-element-lg',
  ],
  ['Shadow', '--shadow-low, --shadow-med, --shadow-high'],
  [
    'Type',
    '--text-heading-1-size to --text-heading-6-size, --text-body-size, --font-weight-semibold',
  ],
  [
    'Charts',
    `--color-data-categorical-<color> for each series, where <color> is ${listed(FAMILIES.color)}, from dataVars in @astryxdesign/core/theme/dataTokens.stylex; --color-data-neutral for labels and reference lines; --opacity-data-dimmed for a series that recedes while another is highlighted`,
  ],
  [
    'Ordered scales and heatmaps',
    `--color-data-<ramp>-1 (lightest) to --color-data-<ramp>-5 (darkest), where <ramp> is ${listed(FAMILIES.ramp)}`,
  ],
];

for (const [label, line] of CORE_TOKEN_LINES) {
  for (const named of line.match(/--[a-z0-9<>-]+/g) ?? []) {
    const placeholder = named.match(/<([a-z]+)>/)?.[1];
    const family = placeholder ? FAMILIES[placeholder] : [''];
    if (!family || family.length === 0) {
      throw new Error(
        `generate-token-docs: "${label}" names ${named}, and no token family <${placeholder}> exists.`,
      );
    }
    for (const member of family) {
      const name = placeholder
        ? named.replace(`<${placeholder}>`, member)
        : named;
      if (!tokenNames.has(name)) {
        throw new Error(
          `generate-token-docs: "${label}" names ${name}, which no token source defines.`,
        );
      }
    }
  }
}

// The StyleX example, shown on the namespace page and in the usage guide.
const USAGE_EXAMPLE = `import * as stylex from '@stylexjs/stylex';
import {colorVars, spacingVars, sizeVars, radiusVars} from '@astryxdesign/core/theme/tokens.stylex';
import {dataVars} from '@astryxdesign/core/theme/dataTokens.stylex';

const styles = stylex.create({
  card: {
    padding: spacingVars['--spacing-4'],
    backgroundColor: colorVars['--color-background-surface'],
    borderRadius: radiusVars['--radius-container'],
  },
  series: {
    color: dataVars['--color-data-categorical-blue'],
  },
  button: {
    height: sizeVars['--size-element-md'],
  },
});`;

const namespaceDoc = {
  type: 'namespace',
  name: 'tokens',
  title: 'All Tokens',
  summary:
    'Complete reference for color, data visualization, syntax, spacing, size, border, focus, radius, shadow, motion, and typography tokens.',
  keywords: ['design tokens', 'css variables', 'custom properties'],
  blocks: [
    {
      type: 'prose',
      text: 'Use tokens in StyleX code by importing their vars; component props take spacing steps instead (`gap={4}` is `--spacing-4`). Never hard-code a color, size, radius, or shadow that a token names.',
    },
    {
      type: 'code',
      lang: 'tsx',
      label: 'Token vars in StyleX',
      code: USAGE_EXAMPLE,
    },
    {
      type: 'list',
      style: 'unordered',
      items: CORE_TOKEN_LINES.map(([label, line]) => `${label}: ${line}`),
    },
    {
      type: 'prose',
      text: 'Each category below has every token with its default value.',
    },
  ],
  slots: {
    guides: {title: 'Token Categories', accepts: {kinds: ['generic']}},
  },
};

const namespaceOutput = `\
// Copyright (c) Meta Platforms, Inc. and affiliates.

// AUTO-GENERATED — do not edit manually.
// Run: node scripts/generate-token-docs.mjs
// Total: ${totalTokens} tokens across ${groups.length} categories.

/** @type {import('@astryxdesign/cli/authoring').NamespaceDoc} */
export const docs = ${JSON.stringify(namespaceDoc, null, 2)};
`;

const namespacePath = resolve(TREE_DIR, 'tokens.doc.mjs');

// ---------------------------------------------------------------------------
// 4. Build a usage child (hand-written content, generated file)
// ---------------------------------------------------------------------------

const usageSlug = 'tokens-usage';
const usageDoc = {
  type: 'generic',
  name: usageSlug,
  title: 'Usage in StyleX',
  placement: {parent: 'namespace:tokens', slot: 'guides', order},
  category: 'foundations',
  description: 'How to import and use token variables in StyleX styles.',
  sections: [
    {
      title: 'Usage in StyleX',
      content: [
        {
          type: 'code',
          lang: 'tsx',
          label: 'Using token imports',
          code: USAGE_EXAMPLE,
        },
        {
          type: 'prose',
          text: 'Use `dataVars` for StyleX, DOM styles, and SVG presentation attributes. Canvas and other APIs that require concrete mode-resolved values use `resolveThemeToken()` or `useTheme().token()` instead. Raw CSS may use the stable custom-property names only when compiled dataVars output is guaranteed or the declaration carries an explicit fallback. See {@link namespace:styling} for xstyle, className, and compound component patterns, and {@link generic:author-a-theme} for overriding tokens with defineTheme.',
        },
      ],
    },
  ],
};

const usageOutput = `\
// Copyright (c) Meta Platforms, Inc. and affiliates.

// AUTO-GENERATED — do not edit manually.
// Run: node scripts/generate-token-docs.mjs

/** @type {import('@astryxdesign/cli/authoring').ReferenceDoc} */

export const docs = ${JSON.stringify(usageDoc, null, 2)};
`;

const usagePath = resolve(TREE_DIR, `${usageSlug}.doc.mjs`);

// ---------------------------------------------------------------------------
// 5. Write output (or check for drift)
// ---------------------------------------------------------------------------

const isCheck = process.argv.includes('--check');

/** @type {Array<{path: string, output: string, label: string}>} */
const allFiles = [
  {
    path: namespacePath,
    output: namespaceOutput,
    label: 'tree/tokens.doc.mjs (namespace)',
  },
  ...childFiles.map(f => ({
    path: f.path,
    output: f.output,
    label: `tree/${f.slug}.doc.mjs (${f.tokenCount} tokens)`,
  })),
  {
    path: usagePath,
    output: usageOutput,
    label: `tree/${usageSlug}.doc.mjs (usage)`,
  },
];

// A generated tokens guide no category writes any more (a renamed or removed
// category), or a translation overlay whose guide is gone: a reader would
// still find it, so check mode fails on it and a write removes it.
const written = new Set(allFiles.map(f => f.path));
const treeFiles = readdirSync(TREE_DIR).filter(file =>
  /^tokens(?:-[\w-]+)?\.doc(?:\.(?:dense|zh))?\.mjs$/.test(file),
);
const orphanGuides = treeFiles
  .filter(file => /\.doc\.mjs$/.test(file))
  .map(file => resolve(TREE_DIR, file))
  .filter(
    filePath =>
      !written.has(filePath) &&
      readFileSync(filePath, 'utf-8').includes('AUTO-GENERATED'),
  );
const orphans = [
  ...orphanGuides,
  ...treeFiles
    .filter(file => /\.doc\.(?:dense|zh)\.mjs$/.test(file))
    .map(file => resolve(TREE_DIR, file))
    .filter(filePath => {
      const base = filePath.replace(/\.doc\.(?:dense|zh)\.mjs$/, '.doc.mjs');
      return (
        orphanGuides.includes(base) ||
        !treeFiles.includes(base.slice(TREE_DIR.length + 1))
      );
    }),
];

if (isCheck) {
  let failed = false;
  for (const filePath of orphans) {
    console.error(
      `✗ ${filePath.slice(ROOT.length + 1)} is not written by any token category. Run: node scripts/generate-token-docs.mjs`,
    );
    failed = true;
  }
  for (const {path: filePath, output, label} of allFiles) {
    let existing = '';
    try {
      existing = readFileSync(filePath, 'utf-8');
    } catch {
      console.error(
        `✗ ${label} does not exist. Run: node scripts/generate-token-docs.mjs`,
      );
      failed = true;
      continue;
    }
    if (existing !== output) {
      console.error(
        `✗ ${label} is out of date. Run: node scripts/generate-token-docs.mjs`,
      );
      failed = true;
    }
  }
  if (failed) process.exit(1);
  console.log(
    `✓ All token docs are up to date (${totalTokens} tokens, ${allFiles.length} files)`,
  );
} else {
  for (const {path: filePath, output} of allFiles) {
    writeFileSync(filePath, output);
  }
  for (const filePath of orphans) {
    unlinkSync(filePath);
    console.log(`  removed ${filePath.slice(ROOT.length + 1)}`);
  }
  console.log(
    `✓ Generated ${allFiles.length} token doc files (${totalTokens} tokens)`,
  );
  for (const {label} of allFiles) {
    console.log(`  ${label}`);
  }
}
