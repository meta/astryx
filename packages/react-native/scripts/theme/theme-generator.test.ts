// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Theme generator gates (rn-library.md section 2; proposal B §1.2): the committed generated files equal a
 * fresh run against the installed @astryxdesign packages (drift), the CSS converters behave, and the first
 * generated Neutral is compared against the example app's frozen snapshot src/data/neutral-tokens.json
 * (core 0.7.3, headless CSS resolution). The snapshot is a regression fixture: every member differs from it
 * only where KNOWN_SNAPSHOT_DRIFT says, so a new difference fails here.
 */
import fs from 'fs';
import path from 'path';
import {execFileSync} from 'child_process';
import {defaultTheme as coreDefaults} from '../../src/theme/generated/defaultTheme';
import {neutralTheme} from '../../src/theme/generated/neutralTheme';
import {ASTRYX_THEMES} from '../../src/theme/generated/themes';
import * as library from '../../src/index';
import {deepMerge} from '../../src/theme/internal/state';
import type {Tokens} from '../../src/theme/generated/Tokens';

const packageRoot = path.resolve(__dirname, '../..');
const repoRoot = path.resolve(packageRoot, '../..');
// The repository's example app (the folder its root `.doc-app` file names), when the checkout has one.
const docAppFile = path.join(repoRoot, '.doc-app');
const docApp = fs.existsSync(docAppFile)
  ? path.join(
      repoRoot,
      fs.readFileSync(docAppFile, 'utf8').split('\n')[0]?.trim() ?? '',
    )
  : null;
// The theme packages are build-time devDependencies of the example app (or of the open repository's workspace). They
// resolve as the theme generator resolves them (generate-rn-theme.mjs: Node's require resolution from the example app, else
// from this package), in a Node process, and the checks that read a theme import the resolved file. Where one does not
// resolve (not installed, or installed but not built), the checks that run the theme generator or read the themes skip
// and their names give the reason.
const themeHome = docApp ?? packageRoot;
const THEME_NAMES = ['chocolate', 'y2k', 'gothic', 'neutral'];
const themeFiles = JSON.parse(
  execFileSync(
    process.execPath,
    [
      '-e',
      `const {createRequire} = require('module'); const appRequire = createRequire(${JSON.stringify(path.join(themeHome, 'package.json'))}); const out = {}; for (const name of ${JSON.stringify(THEME_NAMES)}) { const id = '@astryxdesign/theme-' + name; try { out[name] = appRequire.resolve(id); } catch (error) { out[name] = {missing: id + ': ' + (error.code ?? 'not found')}; } } console.log(JSON.stringify(out));`,
    ],
    {encoding: 'utf8'},
  ),
) as Record<string, string | {missing: string}>;
const missingTheme = Object.values(themeFiles).find(
  (file): file is {missing: string} => typeof file !== 'string',
);
const hasThemePackages = missingTheme === undefined;
const themeSkip = missingTheme
  ? ` (skipped: ${missingTheme.missing} from ${path.relative(repoRoot, themeHome) || '.'}; install and build the theme packages)`
  : '';

// The icon sources (the Neutral catalog under experiments/) belong to the repository's workspace.
const hasIconSources = fs.existsSync(
  path.join(repoRoot, 'experiments/neutral-catalog/icon-resources.json'),
);

function node(code: string): unknown {
  const out = execFileSync(
    process.execPath,
    ['--input-type=module', '-e', code],
    {cwd: packageRoot, encoding: 'utf8'},
  );
  return JSON.parse(out);
}

const css = (expression: string) =>
  node(
    `import * as c from './scripts/theme/css-values.mjs'; console.log(JSON.stringify(${expression}));`,
  );

describe('theme generator', () => {
  (hasThemePackages ? it : it.skip)(
    `generated files are current (theme:check)${themeSkip}`,
    () => {
      const out = execFileSync(
        process.execPath,
        [
          path.join(packageRoot, 'scripts/theme/generate-rn-theme.mjs'),
          '--check',
        ],
        {cwd: packageRoot, encoding: 'utf8'},
      );
      expect(out).toMatch(/theme:check: PASS/);
    },
  );

  it('the icon glyph table is current (icons --check)', () => {
    const out = execFileSync(
      process.execPath,
      [
        path.join(packageRoot, 'scripts/theme/generate-icon-paths.mjs'),
        '--check',
      ],
      {cwd: packageRoot, encoding: 'utf8'},
    );
    expect(out).toMatch(
      hasIconSources ? /icon-paths: current/ : /icon-paths: skipped/,
    );
  });

  it('converts colours, lengths, durations, shadows and stacks exactly', () => {
    expect(
      css(
        `[c.toColor('#fff'), c.toColor('#0000001A'), c.toColor('rgba(188, 224, 187, 0.25)'), c.toColor('transparent'), c.toColor('light-dark(#000, #fff)', 'dark')]`,
      ),
    ).toEqual([
      '#ffffffff',
      '#0000001a',
      '#bce0bb40',
      '#00000000',
      '#ffffffff',
    ]);
    expect(
      css(`[c.toColor('oklch(0 0 0 / 5%)'), c.toColor('oklch(1 0 0 / 8%)')]`),
    ).toEqual(['#0000000d', '#ffffff14']);
    expect(
      css(
        `[c.toPoints('0.875rem'), c.toPoints('28px'), c.toPoints('0'), c.toMilliseconds('0.3s'), c.toLeading('1.4286'), c.toWeight('600')]`,
      ),
    ).toEqual([14, 28, 0, 300, 1.4286, 600]);
    expect(
      css(
        `c.toShadow('0 2px 4px #0000000D, inset 0 0 0 1px light-dark(transparent, #fff)', 'dark')`,
      ),
    ).toEqual([
      {
        offsetX: 0,
        offsetY: 2,
        blurRadius: 4,
        spreadDistance: 0,
        color: '#0000000d',
      },
      {
        offsetX: 0,
        offsetY: 0,
        blurRadius: 0,
        spreadDistance: 1,
        color: '#ffffffff',
        inset: true,
      },
    ]);
    expect(
      css(`c.toFamilies('Figtree, -apple-system, "Segoe UI", sans-serif')`),
    ).toEqual(['Figtree', '-apple-system', 'Segoe UI', 'sans-serif']);
    expect(css(`c.toBezier('cubic-bezier(0.24, 1, 0.4, 1)')`)).toEqual([
      0.24, 1, 0.4, 1,
    ]);
    expect(
      css(
        `(() => { try { c.toPoints('12'); return 'no'; } catch (e) { return 'threw'; } })()`,
      ),
    ).toBe('threw');
    expect(
      css(
        `(() => { try { c.toColor('color-mix(in srgb, red 50%, blue)'); return 'no'; } catch (e) { return 'threw'; } })()`,
      ),
    ).toBe('threw');
  });

  it('lists exactly the configured themes (themes.config.mjs order) and exports each from the root barrel; core defaults stay internal', () => {
    const config = node(
      `import {PUBLISHED_THEMES} from './scripts/theme/themes.config.mjs'; console.log(JSON.stringify(PUBLISHED_THEMES.map(t => t.name)));`,
    ) as string[];
    expect(config).toEqual([
      'neutral',
      'stone',
      'matcha',
      'gothic',
      'chocolate',
      'butter',
      'y2k',
    ]);
    // The published themes, then this library's own (LOCAL_THEMES: iOS Default, iOS-only; Jest runs as iOS).
    expect(ASTRYX_THEMES.map(entry => entry.name)).toEqual([
      ...config,
      'iosDefault',
    ]);
    expect(ASTRYX_THEMES.map(entry => entry.label)).toEqual([
      'Neutral',
      'Stone',
      'Matcha',
      'Gothic',
      'Chocolate',
      'Butter',
      'Y2K',
      'iOS Default',
    ]);
    // Core's token defaults: generated as the internal base layer, never a theme choice or a package export (core
    // publishes no default theme).
    expect(
      fs.existsSync(
        path.join(packageRoot, 'src/theme/generated/defaultTheme.ts'),
      ),
    ).toBe(true);
    expect(
      (library as unknown as Record<string, unknown>).defaultTheme,
    ).toBeUndefined();
    const exportsByName = library as unknown as Record<string, unknown>;
    for (const entry of ASTRYX_THEMES) {
      expect(entry.theme.name).toBe(entry.name);
      // A published theme is generated; the library's own (LOCAL_THEMES) is hand-written under src/themes/<name>/.
      const file =
        entry.platforms === undefined
          ? `src/theme/generated/${entry.name}Theme.ts`
          : `src/themes/${entry.name}/${entry.name}Theme.ts`;
      expect(fs.existsSync(path.join(packageRoot, file))).toBe(true);
      expect(exportsByName[`${entry.name}Theme`]).toBe(entry.theme);
    }
    expect(exportsByName.ASTRYX_THEMES).toBe(ASTRYX_THEMES);
  });

  it("gives every theme and mode the same token paths, and applies an adaptation layer only where upstream declares one (plus Neutral's platform layers)", () => {
    const paths = (tree: unknown, prefix = ''): string[] =>
      typeof tree === 'object' && tree !== null && !Array.isArray(tree)
        ? Object.entries(tree).flatMap(([key, value]) =>
            paths(value, `${prefix}${key}.`),
          )
        : [prefix];
    const reference = paths(neutralTheme.light).sort();
    for (const entry of ASTRYX_THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        expect(paths(entry.theme[mode]).sort()).toEqual(reference);
      }
    }
    const layered = Object.fromEntries(
      ASTRYX_THEMES.map(entry => [
        entry.name,
        entry.theme.adaptations.map(rule => rule.when),
      ]),
    );
    const coarse = [{pointer: 'coarse', widthBelow: 1024}];
    expect(layered).toEqual({
      neutral: [...coarse, {platform: 'ios'}, {platform: 'android'}],
      stone: coarse,
      matcha: [],
      gothic: [],
      chocolate: coarse,
      butter: coarse,
      y2k: [],
      iosDefault: [],
    });
    // Core's token defaults (internal) share the token paths and carry no adaptation layer.
    for (const mode of ['light', 'dark'] as const) {
      expect(paths(coreDefaults[mode]).sort()).toEqual(reference);
    }
    expect(coreDefaults.adaptations).toEqual([]);
  });

  (hasThemePackages ? it : it.skip)(
    `reports the font faces each theme's tokens name (the app bundles them)${themeSkip}`,
    () => {
      const usage = node(
        `import {themeFontUsage} from './scripts/theme/generate-rn-theme.mjs'; console.log(JSON.stringify(await themeFontUsage()));`,
      ) as Array<{
        theme: string;
        role: string;
        family: string;
        weights: number[];
      }>;
      const families = Object.fromEntries(
        [
          'neutral',
          'stone',
          'matcha',
          'gothic',
          'chocolate',
          'butter',
          'y2k',
        ].map(theme => [
          theme,
          usage
            .filter(item => item.theme === theme)
            .map(item => `${item.role}:${item.family}`),
        ]),
      );
      expect(families).toEqual({
        neutral: ['body:Figtree', 'heading:Figtree'],
        stone: ['body:Figtree', 'heading:Montserrat', 'code:JetBrains Mono'],
        matcha: [
          'body:DM Sans',
          'heading:Playwrite US Trad',
          'code:JetBrains Mono',
        ],
        // A display family only a component override names (Text display types; DECISIONS I13) is reported too.
        gothic: [
          'body:Fustat',
          'heading:Fustat',
          'code:JetBrains Mono',
          'override:Text:Manufacturing Consent',
        ],
        chocolate: [
          'body:Albert Sans',
          'heading:Fraunces',
          'code:JetBrains Mono',
        ],
        butter: [
          'body:Outfit',
          'heading:Outfit',
          'code:JetBrains Mono',
          'override:Text:Sarina',
        ],
        y2k: [
          'body:Poppins',
          'heading:Poppins',
          'code:JetBrains Mono',
          'override:Text:Crimson Text',
        ],
      });
      for (const item of usage) {
        expect(item.weights).toEqual([400, 500, 600, 700]);
      }
    },
  );

  it('keeps every theme on the same token set and the coarse-pointer and platform layers as data', () => {
    expect(neutralTheme.adaptations).toHaveLength(3);
    expect(neutralTheme.adaptations[0]?.when).toEqual({
      pointer: 'coarse',
      widthBelow: 1024,
    });
    // The platform rules (scripts/theme/platform-rules.mjs): element heights and type only, the same in both modes.
    for (const [index, platform] of [
      [1, 'ios'],
      [2, 'android'],
    ] as const) {
      const rule = neutralTheme.adaptations[index]!;
      expect(rule.when).toEqual({platform});
      expect(Object.keys(rule.light).sort()).toEqual(['font', 'size']);
      expect(rule.dark).toEqual(rule.light);
      // A platform rule carries the phone rule's type (it holds at every width; the phone rule stops at lg): every leaf
      // the coarse-pointer layer sets is restated, equal unless the platform rule names that role.
      const phone = neutralTheme.adaptations[0]!.light.font!;
      const font = rule.light.font as Record<string, unknown>;
      for (const [role, value] of Object.entries(phone)) {
        expect([platform, role, font[role] !== undefined]).toEqual([
          platform,
          role,
          true,
        ]);
        if (role.startsWith('display') || role === 'size') {
          expect([platform, role, font[role]]).toEqual([platform, role, value]);
        }
      }
    }
    expect(neutralTheme.adaptations[1]?.light.size).toEqual({
      elementSm: 28,
      elementMd: 36,
      elementLg: 44,
    });
    expect(neutralTheme.adaptations[2]?.light.size).toEqual({
      elementSm: 32,
      elementMd: 40,
      elementLg: 48,
    });
    // Every token a platform rule names is in its layer, even one equal to the theme's root (iOS sm 28).
    expect(neutralTheme.adaptations[1]?.light.size?.elementSm).toBe(28);
    expect(neutralTheme.onDark).toEqual({
      color: {
        accent: neutralTheme.dark.color.onDark,
        iconPrimary: neutralTheme.dark.color.onDark,
        textPrimary: neutralTheme.dark.color.onDark,
      },
    });
  });
});

describe('theme platform condition', () => {
  const run = (expression: string) =>
    node(
      `import {adaptationCondition} from './scripts/theme/generate-rn-theme.mjs'; import {themeRules, PLATFORM_RULES} from './scripts/theme/platform-rules.mjs'; console.log(JSON.stringify((() => { try { return ${expression}; } catch (e) { return 'threw: ' + e.message; } })()));`,
    );

  it("reads `platform` in a rule's `when`, ANDed with the other fields, and refuses anything outside ios, android, web", () => {
    expect(
      run(
        `['ios', 'android', 'web'].map(platform => adaptationCondition({when: {platform}}, {lg: 1024}))`,
      ),
    ).toEqual([{platform: 'ios'}, {platform: 'android'}, {platform: 'web'}]);
    expect(
      run(
        `adaptationCondition({when: {platform: 'ios', pointer: 'coarse', width: {below: 'lg'}}}, {lg: 1024})`,
      ),
    ).toEqual({platform: 'ios', pointer: 'coarse', widthBelow: 1024});
    expect(
      run(`adaptationCondition({when: {platform: 'macos'}}, {lg: 1024})`),
    ).toMatch(/^threw: unknown adaptation platform "macos"/);
    expect(
      run(`adaptationCondition({when: {contrast: 'more'}}, {lg: 1024})`),
    ).toMatch(/^threw: unsupported adaptation condition contrast/);
  });

  it("places the platform rules after the theme's own; a theme that declares a platform rule replaces the listed one", () => {
    const touch = {
      when: {pointer: 'coarse', width: {below: 'lg'}},
      tokens: {'--font-size-base': '1rem'},
    };
    expect(
      run(
        `themeRules('neutral', {__adaptationRules: [${JSON.stringify(touch)}]}).map(rule => rule.when)`,
      ),
    ).toEqual([touch.when, {platform: 'ios'}, {platform: 'android'}]);
    const own = {
      when: {platform: 'ios'},
      tokens: {'--size-element-md': '35px'},
    };
    expect(
      run(
        `themeRules('neutral', {__adaptationRules: [${JSON.stringify(touch)}, ${JSON.stringify(own)}]}).map(rule => [rule.when, rule.tokens['--size-element-md'] ?? null])`,
      ),
    ).toEqual([
      [touch.when, null],
      [{platform: 'ios'}, '35px'],
      [{platform: 'android'}, '40px'],
    ]);
    expect(
      run(
        `themeRules('stone', {__adaptationRules: [${JSON.stringify(touch)}]}).length`,
      ),
    ).toBe(1);
    // The listed rules are theme configuration: custom properties and CSS lengths, as a theme package writes them.
    expect(
      run(
        `PLATFORM_RULES.neutral.map(rule => [rule.when, rule.tokens['--size-element-md'], rule.tokens['--text-body-size'], rule.tokens['--text-body-leading']])`,
      ),
    ).toEqual([
      [{platform: 'ios'}, '36px', '1.0625rem', '1.2941'],
      [{platform: 'android'}, '40px', '1rem', '1.5'],
    ]);
  });
});

/**
 * Members whose generated value differs from the 0.7.3 snapshot, by snapshot section and CSS name, recorded
 * from the first generator run:
 * - `--color-success|error|warning`: core 0.7.7 resolves the status roles to the vivid fills
 *   (light #198100 / #c9303a / #ffce2f) where 0.7.3 resolved the dark on-muted shades (#00490b / #76000c /
 *   #4b3900): an upstream change between the pins.
 * - `--color-syntax-added|removed`: 0.7.7's resolver returns `rgba(188, 224, 187, 0.25)` (exactly
 *   success-muted at 25 %); the snapshot's headless CSS `color-mix()` rounded each channel one step lower
 *   (#bbdfbb40). Within one 8-bit step per channel.
 * Every other compared member (typography, spacing, radii, sizes, durations and the other colours, in both
 * modes, base and coarse-pointer layer) is equal.
 */
const DRIFTED = [
  '--color-success',
  '--color-error',
  '--color-warning',
  '--color-syntax-added',
  '--color-syntax-removed',
];
const KNOWN_SNAPSHOT_DRIFT: Readonly<Record<string, readonly string[]>> = {
  'modes.dark': DRIFTED,
  'modes.light': DRIFTED,
  'touchNarrowModes.dark': DRIFTED,
  'touchNarrowModes.light': DRIFTED,
};

type Snapshot = {
  modes: Record<'light' | 'dark', Record<string, string>>;
  touchNarrowModes: Record<'light' | 'dark', Record<string, string>>;
};

/** Snapshot CSS name → generated value path, for the members both carry. */
function generatedValue(tokens: Tokens, name: string): unknown {
  const camel = (text: string) =>
    text.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase());
  let m: RegExpMatchArray | null;
  if ((m = name.match(/^--color-(.+)$/))) {
    return (tokens.color as unknown as Record<string, unknown>)[camel(m[1]!)];
  }
  if ((m = name.match(/^--spacing-(.+)$/))) {
    return (tokens.space as unknown as Record<string, unknown>)[
      `s${m[1]!.replace(/-/g, '_')}`
    ];
  }
  if ((m = name.match(/^--radius-(.+)$/))) {
    return (tokens.radius as unknown as Record<string, unknown>)[camel(m[1]!)];
  }
  if ((m = name.match(/^--size-(.+)$/))) {
    return (tokens.size as unknown as Record<string, unknown>)[camel(m[1]!)];
  }
  if ((m = name.match(/^--font-size-(.+)$/))) {
    return (tokens.font.size as unknown as Record<string, unknown>)[
      /^\d/.test(m[1]!) ? `s${m[1]}` : m[1]!
    ];
  }
  if ((m = name.match(/^--text-(.+)-(size|weight|leading)$/))) {
    return (tokens.font as unknown as Record<string, Record<string, unknown>>)[
      camel(m[1]!)
    ]?.[m[2]!];
  }
  if ((m = name.match(/^--duration-(.+)$/))) {
    return (tokens.motion as unknown as Record<string, unknown>)[camel(m[1]!)];
  }
  return undefined;
}

function snapshotValue(name: string, value: string): unknown {
  const v = value.trim();
  if (name.startsWith('--color-')) {
    const hex = v.toLowerCase().match(/^#([0-9a-f]{6})([0-9a-f]{2})?$/);
    return hex ? `#${hex[1]}${hex[2] ?? 'ff'}` : v;
  }
  if (/ms$/.test(v)) {
    return Number(v.slice(0, -2));
  }
  if (/px$/.test(v)) {
    return Number(v.slice(0, -2));
  }
  if (/rem$/.test(v)) {
    return Number(v.slice(0, -3)) * 16;
  }
  return Number(v);
}

(hasThemePackages ? describe : describe.skip)(
  `status badge tokens per theme (round T1)${themeSkip}`,
  () => {
    // Core Badge draws warning/success/error as a solid --color-<status> fill with --color-on-<status> words; a theme's
    // Badge override may restate them (Y2K, Gothic: the tinted background-<hue>/text-<hue> pair). The T1 review asked
    // whether Chocolate's saturated warning came from Neutral's fallback: it is Chocolate's own token.
    const STATUS = [
      'warning',
      'on-warning',
      'success',
      'on-success',
      'error',
      'on-error',
      'background-yellow',
      'text-yellow',
      'background-green',
      'text-green',
      'background-red',
      'text-red',
    ];
    const upstream = (
      hasThemePackages
        ? JSON.parse(
            execFileSync(
              process.execPath,
              [
                '--input-type=module',
                '-e',
                `import {pathToFileURL} from 'node:url'; const files = ${JSON.stringify(themeFiles)}; const out = {}; for (const n of ${JSON.stringify(THEME_NAMES)}) { const t = (await import(pathToFileURL(files[n]).href))[n + 'Theme']; out[n] = Object.fromEntries(${JSON.stringify(STATUS)}.map(k => [k, t.tokens['--color-' + k]])); } console.log(JSON.stringify(out));`,
              ],
              {cwd: themeHome, encoding: 'utf8'},
            ),
          )
        : {}
    ) as Record<string, Record<string, string>>;
    const camel = (name: string) =>
      name.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());
    const hex8 = (value: string) =>
      (value.length === 7 ? `${value}ff` : value).toLowerCase();
    const modes = (value: string): {light: string; dark: string} => {
      const pair = /^light-dark\((#[0-9a-fA-F]+),\s*(#[0-9a-fA-F]+)\)$/.exec(
        value,
      );
      return pair
        ? {light: hex8(pair[1] as string), dark: hex8(pair[2] as string)}
        : {light: hex8(value), dark: hex8(value)};
    };
    const generated = (name: string) =>
      (
        ASTRYX_THEMES.find(
          entry => entry.name === name,
        ) as (typeof ASTRYX_THEMES)[number]
      ).theme;

    it.each(['chocolate', 'y2k', 'gothic'])(
      '%s: every status fill, on-colour and tint is the theme package’s own value in both modes',
      name => {
        const theme = generated(name);
        for (const key of STATUS) {
          const want = modes(upstream[name]?.[key] as string);
          const color = (mode: 'light' | 'dark') =>
            (theme[mode].color as unknown as Record<string, string>)[
              camel(key)
            ];
          expect([name, key, color('light'), color('dark')]).toEqual([
            name,
            key,
            want.light,
            want.dark,
          ]);
        }
      },
    );

    it('none of them inherits Neutral’s status colours', () => {
      const neutral = generated('neutral');
      for (const name of ['chocolate', 'y2k', 'gothic']) {
        for (const key of ['warning', 'success', 'error']) {
          expect([
            name,
            key,
            (generated(name).light.color as unknown as Record<string, string>)[
              key
            ] ===
              (neutral.light.color as unknown as Record<string, string>)[key],
          ]).toEqual([name, key, false]);
        }
      }
    });

    it('Chocolate’s saturated warning badge is the upstream value (#FFB600 light, #ffc940 dark) under core’s solid pairing (no Badge rule)', () => {
      const chocolate = generated('chocolate');
      expect([
        chocolate.light.color.warning,
        chocolate.dark.color.warning,
        chocolate.light.color.onWarning,
      ]).toEqual(['#ffb600ff', '#ffc940ff', '#4a3520ff']);
      expect(chocolate.components?.Badge).toBeUndefined();
    });

    it('Y2K and Gothic draw status badges with their tinted background/text pairs (their Badge rules)', () => {
      for (const name of ['y2k', 'gothic']) {
        const rules = generated(name).components?.Badge ?? [];
        for (const [variant, hue] of [
          ['warning', 'Yellow'],
          ['success', 'Green'],
          ['error', 'Red'],
        ] as const) {
          const rule = rules.find(entry => entry.when?.variant === variant);
          expect([
            name,
            variant,
            rule?.root?.backgroundColor,
            rule?.text?.color,
          ]).toEqual([
            name,
            variant,
            `$color.background${hue}`,
            `$color.text${hue}`,
          ]);
        }
      }
    });
  },
);

(docApp ? describe : describe.skip)(
  'first-run comparison with neutral-tokens.json (core 0.7.3 snapshot)',
  () => {
    const snapshot = (
      docApp
        ? JSON.parse(
            fs.readFileSync(
              path.join(docApp, 'src/data/neutral-tokens.json'),
              'utf8',
            ),
          )
        : {}
    ) as Snapshot;
    const sections = [
      ['modes', (mode: 'light' | 'dark') => neutralTheme[mode]],
      [
        'touchNarrowModes',
        (mode: 'light' | 'dark') =>
          deepMerge(neutralTheme[mode], neutralTheme.adaptations[0]?.[mode]),
      ],
    ] as const;

    it('matches every comparable member except the recorded 0.7.3 → 0.7.7 drift', () => {
      const drift: Record<string, string[]> = {};
      let compared = 0;
      for (const [section, tokensOf] of sections) {
        for (const mode of ['light', 'dark'] as const) {
          const tokens = tokensOf(mode);
          for (const [name, value] of Object.entries(snapshot[section][mode])) {
            const generated = generatedValue(tokens, name);
            if (generated === undefined) {
              continue;
            }
            compared += 1;
            const expected = snapshotValue(name, value);
            const equal =
              typeof generated === 'number' && typeof expected === 'number'
                ? Math.abs(generated - expected) < 0.001
                : generated === expected;
            if (!equal) {
              (drift[`${section}.${mode}`] ??= []).push(name);
            }
          }
        }
      }
      expect(compared).toBeGreaterThan(400);
      expect(drift).toEqual(KNOWN_SNAPSHOT_DRIFT);
    });
  },
);
