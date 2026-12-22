// Copyright (c) Meta Platforms, Inc. and affiliates.

import {render} from '@testing-library/react';
import {describe, it, expect} from 'vitest';
import {defineTheme} from './defineTheme';
import {generateThemeCSS, generateThemeRules} from './generateThemeRules';
import {resolveThemeTokens} from './tokens';
import {Theme} from './Theme';

const DERIVED = '--color-border-control: var(--color-border);';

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
});
