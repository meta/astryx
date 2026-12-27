// Copyright (c) Meta Platforms, Inc. and affiliates.

import {render} from '@testing-library/react';
import {describe, it, expect} from 'vitest';
import {defineTheme} from './defineTheme';
import {generateThemeCSS, generateThemeRules} from './generateThemeRules';
import {resolveThemeTokens} from './tokens';
import {Theme} from './Theme';
import type {ThemeAdaptationRule} from './themeAdaptations';

const DERIVED = '--color-border-control: var(--color-border);';
const SELF_BORDER =
  'color-mix(in srgb, var(--color-border-control) 50%, transparent)';

const css = (config: Parameters<typeof defineTheme>[0]) =>
  generateThemeRules(defineTheme(config)).join('\n');

/** Runtime CSS, media surfaces and adaptation rules included. */
const componentCss = (config: Parameters<typeof defineTheme>[0]): string => {
  const out = generateThemeCSS(defineTheme(config)) as unknown;
  return typeof out === 'string' ? out : (out as {component: string}).component;
};

// A theme that sets its border but not its control edge gets a control edge
// that matches its border; a control edge it sets, or inherits, always wins.
describe('the control edge follows the theme border', () => {
  it('derives the control edge from a border the theme sets', () => {
    const theme = defineTheme({
      name: 'BorderOnly',
      tokens: {'--color-border': ['#D0D4D9', '#3A3D42']},
    });
    expect(
      css({
        name: 'BorderOnly',
        tokens: {'--color-border': ['#D0D4D9', '#3A3D42']},
      }),
    ).toContain(DERIVED);
    expect(
      resolveThemeTokens(theme, {mode: 'light'})['--color-border-control'],
    ).toBe('#D0D4D9');
    expect(
      resolveThemeTokens(theme, {mode: 'dark'})['--color-border-control'],
    ).toBe('#3A3D42');
  });

  it('keeps a control edge the theme sets, with or without a border', () => {
    const controlOnly = {
      name: 'ControlOnly',
      tokens: {'--color-border-control': '#111111'},
    };
    expect(css(controlOnly)).not.toContain(DERIVED);
    expect(css(controlOnly)).toContain('--color-border-control: #111111;');

    const both = {
      name: 'BothBorders',
      tokens: {
        '--color-border': '#D0D4D9',
        '--color-border-control': '#111111',
      },
    };
    expect(css(both)).not.toContain(DERIVED);
    expect(
      resolveThemeTokens(defineTheme(both), {mode: 'light'})[
        '--color-border-control'
      ],
    ).toBe('#111111');
  });

  it("leaves Core's control edge when the theme sets neither", () => {
    expect(css({name: 'NeitherBorder'})).not.toContain(
      '--color-border-control',
    );
    const core = resolveThemeTokens(defineTheme({name: 'NeitherBorder'}), {
      mode: 'light',
    });
    const coreBorder = resolveThemeTokens(
      defineTheme({name: 'NeitherBorder'}),
      {mode: 'light'},
    )['--color-border'];
    expect(core['--color-border-control']).not.toBe(coreBorder);
  });

  it('keeps a control edge inherited through extends', () => {
    const base = defineTheme({
      name: 'ControlBase',
      tokens: {'--color-border-control': '#222222'},
    });
    const child = defineTheme({
      name: 'ControlChild',
      extends: base,
      tokens: {'--color-border': '#D0D4D9'},
    });
    const out = generateThemeRules(child).join('\n');
    expect(out).not.toContain(DERIVED);
    expect(
      resolveThemeTokens(child, {mode: 'light'})['--color-border-control'],
    ).toBe('#222222');
  });

  it("lets a border the author sets win over a seed theme's computed control edge", () => {
    const seeded = defineTheme({
      name: 'SeedBorder',
      color: {accent: '#0064E0'},
      tokens: {'--color-border': '#D0D4D9'},
    });
    expect(generateThemeRules(seeded).join('\n')).toContain(DERIVED);
    expect(
      resolveThemeTokens(seeded, {mode: 'light'})['--color-border-control'],
    ).toBe('#D0D4D9');

    // A seed theme without an authored border keeps its computed edge.
    const seedOnly = defineTheme({
      name: 'SeedOnly',
      color: {accent: '#0064E0'},
    });
    expect(generateThemeRules(seedOnly).join('\n')).not.toContain(DERIVED);
  });

  it('derives inside the scope that sets the border: an adaptation rule and a media surface', () => {
    const ruleOnly = componentCss({
      name: 'BorderRuleOnly',
      adaptations: {
        rules: [
          {
            when: {contrast: 'more'},
            value: {tokens: {'--color-border': '#6A6F75'}},
          },
        ],
      },
    });
    const [beforeRule, rule] = ruleOnly.split(
      '@media (prefers-contrast: more)',
    );
    expect(beforeRule).not.toContain(DERIVED);
    expect(rule.split('[data-astryx-media')[0]).toContain(DERIVED);

    // Only the dark media surface sets a border, so only it derives; the
    // theme root and the light surface keep Core's control edge.
    const media = componentCss({
      name: 'BorderOnDark',
      onDark: {tokens: {'--color-border': '#55595F'}},
    });
    const blocks = media.split(
      /\n(?=\s*(?:@media|\[data-astryx-media|:scope|:where))/,
    );
    const deriving = blocks.filter(block => block.includes(DERIVED));
    expect(deriving.length).toBeGreaterThan(0);
    for (const block of deriving) {
      expect(block).toContain('[data-astryx-media="dark"]');
    }
  });

  // A theme rendered inside another declares the derived control edge in its
  // own scope, next to its own border, so var(--color-border) there resolves
  // to the inner theme's border.
  it('derives from its own border inside a nested theme', () => {
    const outer = defineTheme({
      name: 'OuterBorder',
      tokens: {'--color-border': '#111111'},
    });
    const inner = defineTheme({
      name: 'InnerBorder',
      tokens: {'--color-border': '#abcdef'},
    });
    const {container} = render(
      <Theme theme={outer}>
        <Theme theme={inner}>
          <span>inside</span>
        </Theme>
      </Theme>,
    );
    const innerRoot = container.querySelector(
      '[data-astryx-theme="InnerBorder"]',
    );
    expect(
      innerRoot?.parentElement?.closest('[data-astryx-theme="OuterBorder"]'),
    ).toBeTruthy();
    const css = Array.from(document.querySelectorAll('style'))
      .map(tag => tag.textContent ?? '')
      .join('\n');
    const scopeOf = (name: string) => {
      const at = css.indexOf(`@scope ([data-astryx-theme="${name}"])`);
      expect(at).toBeGreaterThan(-1);
      const block = css.slice(at).split(':scope {')[1]?.split('}')[0] ?? '';
      return block;
    };
    const innerScope = scopeOf('InnerBorder');
    expect(innerScope).toContain('--color-border: #abcdef;');
    expect(innerScope).toContain(DERIVED);
    expect(scopeOf('OuterBorder')).toContain('--color-border: #111111;');
  });

  // A border built from the control edge would make the alias a cycle, so the
  // theme keeps its own or Core's control edge.
  it('does not derive the control edge from a border that refers to it', () => {
    const out = css({
      name: 'BorderFromControl',
      tokens: {
        '--color-border':
          'color-mix(in srgb, var(--color-border-control) 50%, transparent)',
      },
    });
    expect(out).not.toContain(DERIVED);
  });

  describe('a theme generated from a color seed', () => {
    const SEED = {accent: '#0064E0'} as const;
    const seedEdge = (mode: 'light' | 'dark') =>
      resolveThemeTokens(defineTheme({name: 'SeedEdge', color: SEED}), {mode})[
        '--color-border-control'
      ];
    const coreEdge = (mode: 'light' | 'dark') =>
      resolveThemeTokens(defineTheme({name: 'CoreEdge'}), {mode})[
        '--color-border-control'
      ];

    it("keeps the seed's computed edge when it sets neither token", () => {
      expect(seedEdge('light')).not.toBe(coreEdge('light'));
      const out = css({name: 'SeedNeither', color: SEED});
      expect(out).not.toContain(DERIVED);
      expect(out.toLowerCase()).toContain(
        `--color-border-control: light-dark(${seedEdge('light')}`.toLowerCase(),
      );
    });

    it("keeps the seed's edge when its border refers to the control edge", () => {
      const theme = defineTheme({
        name: 'SeedSelfBorder',
        color: SEED,
        tokens: {'--color-border': SELF_BORDER},
      });
      expect(generateThemeRules(theme).join('\n')).not.toContain(DERIVED);
      for (const mode of ['light', 'dark'] as const) {
        expect(
          resolveThemeTokens(theme, {mode})['--color-border-control'],
        ).toBe(seedEdge(mode));
      }
    });

    it('derives the edge on an onDark surface that sets the border', () => {
      const media = componentCss({
        name: 'SeedBorderOnDark',
        color: SEED,
        onDark: {tokens: {'--color-border': '#55595F'}},
      });
      const blocks = media.split(
        /\n(?=\s*(?:@media|\[data-astryx-media|:scope|:where))/,
      );
      const deriving = blocks.filter(block => block.includes(DERIVED));
      expect(deriving.length).toBeGreaterThan(0);
      for (const block of deriving) {
        expect(block).toContain('[data-astryx-media="dark"]');
      }
    });

    it('derives the edge in an adaptation rule that sets the border', () => {
      const out = componentCss({
        name: 'SeedBorderRule',
        color: SEED,
        adaptations: {
          rules: [
            {
              when: {contrast: 'more'},
              value: {tokens: {'--color-border': '#6A6F75'}},
            },
          ],
        },
      });
      const [beforeRule, rule] = out.split('@media (prefers-contrast: more)');
      expect(beforeRule).not.toContain(DERIVED);
      expect(rule.split('[data-astryx-media')[0]).toContain(DERIVED);
    });

    it('derives nothing in a rule whose border refers to the control edge', () => {
      const out = componentCss({
        name: 'SeedSelfBorderRule',
        color: SEED,
        adaptations: {
          rules: [
            {
              when: {contrast: 'more'},
              value: {tokens: {'--color-border': SELF_BORDER}},
            },
          ],
        },
      });
      expect(out).not.toContain(DERIVED);
    });

    it('derives the edge for a theme that extends a seed theme and sets the border', () => {
      const base = defineTheme({name: 'SeedBase', color: SEED});
      const child = defineTheme({
        name: 'SeedChild',
        extends: base,
        tokens: {'--color-border': '#D0D4D9'},
      });
      expect(generateThemeRules(child).join('\n')).toContain(DERIVED);
      expect(
        resolveThemeTokens(child, {mode: 'light'})['--color-border-control'],
      ).toBe('#D0D4D9');
    });
  });

  // A rule whose border refers to the control edge keeps the edge the root
  // derives, written as the root border's value; otherwise the root's alias
  // and the rule's border would form a cycle and the root would derive
  // nothing.
  it("keeps the root's derived edge in a rule whose border refers to it", () => {
    const out = componentCss({
      name: 'RootBorderSelfRule',
      tokens: {'--color-border': '#D0D4D9'},
      adaptations: {
        rules: [
          {
            when: {contrast: 'more'},
            value: {tokens: {'--color-border': SELF_BORDER}},
          },
        ],
      },
    });
    const [root, rule] = out.split('@media (prefers-contrast: more)');
    expect(root.split(':scope {')[1]?.split('}')[0]).toContain(DERIVED);
    const ruleBlock = rule.split('[data-astryx-media')[0];
    expect(ruleBlock).not.toContain(DERIVED);
    expect(ruleBlock).toContain('--color-border-control: #D0D4D9;');
  });
});

describe('a border that reaches the control edge through other tokens', () => {
  const SEED = {accent: '#0064E0'} as const;
  const seedEdge = (mode: 'light' | 'dark') =>
    resolveThemeTokens(defineTheme({name: 'IndirectSeedEdge', color: SEED}), {
      mode,
    })['--color-border-control'];

  it("keeps a seed's edge when the border reads it through another token", () => {
    const theme = defineTheme({
      name: 'SeedIndirectBorder',
      color: SEED,
      tokens: {
        '--color-border': 'var(--color-border-emphasized)',
        '--color-border-emphasized': SELF_BORDER,
      },
    });
    expect(generateThemeRules(theme).join('\n')).not.toContain(DERIVED);
    for (const mode of ['light', 'dark'] as const) {
      expect(resolveThemeTokens(theme, {mode})['--color-border-control']).toBe(
        seedEdge(mode),
      );
    }
  });

  it("keeps a seed's edge when the border reads it through a local token", () => {
    const theme = defineTheme({
      name: 'SeedLocalBorder',
      color: SEED,
      tokens: {'--color-border': 'var(--local-border-mix)'},
      localTokens: {'--local-border-mix': SELF_BORDER},
    });
    expect(generateThemeRules(theme).join('\n')).not.toContain(DERIVED);
    expect(
      resolveThemeTokens(theme, {mode: 'light'})['--color-border-control'],
    ).toBe(seedEdge('light'));
  });

  it("keeps the root's derived edge in a rule whose border reads it through another token", () => {
    const out = componentCss({
      name: 'RootBorderIndirectRule',
      tokens: {'--color-border': '#D0D4D9'},
      adaptations: {
        rules: [
          {
            when: {contrast: 'more'},
            value: {
              tokens: {
                '--color-border': 'var(--color-border-emphasized)',
                '--color-border-emphasized': SELF_BORDER,
              },
            },
          },
        ],
      },
    });
    const [root, rule] = out.split('@media (prefers-contrast: more)');
    expect(root.split(':scope {')[1]?.split('}')[0]).toContain(DERIVED);
    const ruleBlock = rule.split('[data-astryx-media')[0];
    expect(ruleBlock).not.toContain(DERIVED);
    expect(ruleBlock).toContain('--color-border-control: #D0D4D9;');
  });

  it('derives from the border of a theme extending a seed theme whose own base sets the edge', () => {
    const base = defineTheme({
      name: 'EdgeBase',
      tokens: {'--color-border-control': '#111111'},
    });
    const seeded = defineTheme({
      name: 'EdgeSeeded',
      extends: base,
      color: SEED,
    });
    const child = defineTheme({
      name: 'EdgeSeededChild',
      extends: seeded,
      tokens: {'--color-border': '#D0D4D9'},
    });
    expect(generateThemeRules(child).join('\n')).toContain(DERIVED);
    expect(
      resolveThemeTokens(child, {mode: 'light'})['--color-border-control'],
    ).toBe('#D0D4D9');
  });
});

// Non-CSS resolution drops a replaced input token only for the control edge.
// Another token a base theme set still resolves to the base's value, as it
// did before.
it('keeps resolving other base-authored tokens as before', () => {
  const base = defineTheme({
    name: 'ScopeBase',
    tokens: {'--color-accent': '#123456'},
  });
  const child = defineTheme({
    name: 'ScopeChild',
    extends: base,
    color: {accent: '#0064E0'},
  });
  for (const mode of ['light', 'dark'] as const) {
    expect(resolveThemeTokens(child, {mode})['--color-accent']).toBe('#123456');
  }
});

describe('adaptation rules that can match together', () => {
  const ruleBlock = (out: string, query: string) =>
    out.split(query)[1]?.split('[data-astryx-media')[0].split('@media')[0] ??
    '';
  const CONTRAST = '@media (prefers-contrast: more)';
  const WIDE = '@media (width >= 768px)';

  it('lets a later plain-border rule derive after a rule whose border reads the edge', () => {
    const out = componentCss({
      name: 'OverlapPinThenPlain',
      tokens: {'--color-border': '#D0D4D9'},
      adaptations: {
        rules: [
          {
            when: {contrast: 'more'},
            value: {tokens: {'--color-border': SELF_BORDER}},
          },
          {
            when: {width: {from: 'md'}},
            value: {tokens: {'--color-border': '#FF0000'}},
          },
        ],
      },
    });
    expect(ruleBlock(out, CONTRAST)).toContain(
      '--color-border-control: #D0D4D9;',
    );
    // The later rule wins where both match, so its edge follows its border.
    expect(ruleBlock(out, WIDE)).toContain(DERIVED);
  });

  // Rules that make the border refer to the control edge only together: the
  // rule whose border could reach it keeps the root's edge, even alone, so
  // no combination loops.
  it("keeps the root's edge in a rule whose border reads the edge only with another rule", () => {
    const out = componentCss({
      name: 'OverlapCombinedCycle',
      tokens: {'--color-border': '#D0D4D9'},
      adaptations: {
        rules: [
          {
            when: {contrast: 'more'},
            value: {tokens: {'--color-border-emphasized': SELF_BORDER}},
          },
          {
            when: {width: {from: 'md'}},
            value: {
              tokens: {'--color-border': 'var(--color-border-emphasized)'},
            },
          },
        ],
      },
    });
    expect(out.split(':scope {')[1]?.split('}')[0]).toContain(DERIVED);
    expect(ruleBlock(out, CONTRAST)).not.toContain('--color-border-control:');
    expect(ruleBlock(out, WIDE)).toContain('--color-border-control: #D0D4D9;');
    expect(ruleBlock(out, WIDE)).not.toContain(DERIVED);
  });

  it("keeps the root's edge in a rule that changes a token the border reads when another rule's border reads the edge", () => {
    const tokens = {
      '--color-border': 'var(--color-border-emphasized)',
      '--color-border-emphasized': '#D0D4D9',
    };
    const tokenRule: ThemeAdaptationRule = {
      when: {width: {from: 'md'}},
      value: {tokens: {'--color-border-emphasized': '#FF0000'}},
    };
    const out = componentCss({
      name: 'OverlapTokenThenSelf',
      tokens,
      adaptations: {
        rules: [
          {
            when: {contrast: 'more'},
            value: {tokens: {'--color-border': SELF_BORDER}},
          },
          tokenRule,
        ],
      },
    });
    expect(ruleBlock(out, CONTRAST)).toContain(
      '--color-border-control: #D0D4D9;',
    );
    expect(ruleBlock(out, WIDE)).toContain('--color-border-control: #D0D4D9;');
    expect(ruleBlock(out, WIDE)).not.toContain(DERIVED);
    const alone = componentCss({
      name: 'TokenRuleAlone',
      tokens,
      adaptations: {rules: [tokenRule]},
    });
    expect(ruleBlock(alone, WIDE)).toContain(DERIVED);
  });

  it("keeps the root's edge in a border rule that reads a token an edge-reaching rule sets", () => {
    const out = componentCss({
      name: 'OverlapBorderReadsToken',
      tokens: {
        '--color-border': 'var(--color-border-emphasized)',
        '--color-border-emphasized': '#D0D4D9',
      },
      adaptations: {
        rules: [
          {
            when: {contrast: 'more'},
            value: {tokens: {'--color-border-emphasized': SELF_BORDER}},
          },
          {
            when: {width: {from: 'md'}},
            value: {
              tokens: {
                '--color-border':
                  'color-mix(in srgb, var(--color-border-emphasized) 80%, black)',
              },
            },
          },
        ],
      },
    });
    expect(ruleBlock(out, CONTRAST)).toContain(
      '--color-border-control: #D0D4D9;',
    );
    expect(ruleBlock(out, WIDE)).toContain('--color-border-control: #D0D4D9;');
    expect(ruleBlock(out, WIDE)).not.toContain(DERIVED);
  });

  it('derives in a rule before a later rule whose border reads the edge (seed and plain themes)', () => {
    const rules: ThemeAdaptationRule[] = [
      {
        when: {width: {from: 'md'}},
        value: {tokens: {'--color-border': '#FF0000'}},
      },
      {
        when: {contrast: 'more'},
        value: {tokens: {'--color-border': SELF_BORDER}},
      },
    ];
    const seeded = defineTheme({
      name: 'OverlapSeed',
      color: {accent: '#0064E0'},
    });
    const seedEdge = seeded.tokens['--color-border-control'];
    const seedOut = componentCss({
      name: 'OverlapSeedRules',
      color: {accent: '#0064E0'},
      adaptations: {rules},
    });
    expect(ruleBlock(seedOut, WIDE)).toContain(DERIVED);
    expect(ruleBlock(seedOut, CONTRAST)).toContain(
      `--color-border-control: ${seedEdge};`,
    );
    const plainOut = componentCss({
      name: 'OverlapNoRoot',
      adaptations: {rules},
    });
    expect(ruleBlock(plainOut, WIDE)).toContain(DERIVED);
    expect(ruleBlock(plainOut, CONTRAST)).toContain(
      '--color-border-control: inherit;',
    );
  });
});
