// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file generateThemeRules.test.ts
 * Tests that shared root, adaptation, and media-surface lowering produces
 * correct, consistently ordered CSS for both runtime and build paths.
 */

import {PRESS_BELIEVED_SELECTOR} from '../privateAttributes/press';
import {describe, it, expect, vi} from 'vitest';
import {
  defineTheme,
  generateAdaptationCSS,
  generateThemeCSS,
  generateOnMediaCSS as generateOnMediaCSSWithInverted,
  generateThemeRules,
  type DefinedTheme,
} from './index';
import {inlinePaddingSides, radiusCorners} from './generateThemeRules';

/**
 * Inverted surfaces that keep one side in both page modes, so a test about
 * other rules sees no dark-page scoping (INV21 has its own tests).
 */
import {stripInvertedAlias} from './__tests__/stripInvertedAlias';

// Most tests here read each side's own selectors.
const generateOnMediaCSS = (
  ...args: Parameters<typeof generateOnMediaCSSWithInverted>
) => stripInvertedAlias(generateOnMediaCSSWithInverted(...args));

const KEEPS_SIDE = {
  '--color-background-inverted': '#0a1317',
  '--color-background-error-inverted': '#a8071e',
};

function topLevelCSSBlocks(css: string): string[] {
  const blocks: string[] = [];
  let depth = 0;
  let start = -1;

  for (let index = 0; index < css.length; index++) {
    const character = css[index];
    if (start === -1) {
      if (/\s/.test(character)) {
        continue;
      }
      start = index;
    }

    if (character === '{') {
      depth++;
    } else if (character === '}') {
      depth--;
      if (depth === 0) {
        blocks.push(css.slice(start, index + 1));
        start = -1;
      }
    }
  }

  return blocks;
}

const defaultInput = {
  name: 'default',
  typography: {scale: {base: 14, ratio: 1.2}},
  tokens: {},
  components: {
    button: {
      'variant:secondary': {
        backgroundColor:
          'light-dark(rgba(5, 54, 89, 0.1), rgba(223, 226, 229, 0.2))',
      },
    },
  },
};

describe('focus outline tokens', () => {
  it('emits a focus ring override into the theme scope', () => {
    const theme = defineTheme({
      name: 'brand',
      tokens: {
        '--focus-outline-color': '#FF00FF',
        '--focus-outline-width': '4px',
      },
    });

    const {component} = generateThemeCSS(theme);

    expect(component).toContain('--focus-outline-color: #FF00FF;');
    expect(component).toContain('--focus-outline-width: 4px;');
  });
});

describe('generateThemeRules', () => {
  const theme = defineTheme(defaultInput);
  const rules = generateThemeRules(theme);

  it('produces an array of CSS rule strings', () => {
    expect(Array.isArray(rules)).toBe(true);
    expect(rules.length).toBeGreaterThan(0);
    rules.forEach(r => expect(typeof r).toBe('string'));
  });

  // --- Token block ---

  it('includes :scope token block with type scale tokens', () => {
    const scopeRule = rules.find(r => r.includes(':scope'));
    expect(scopeRule).toBeDefined();
    // Raw size tokens are rem values, scaled by the reader's text size where
    // the root Theme gives the page one (spec:AST-102 FR3; 1 elsewhere)
    expect(scopeRule).toContain(
      '--_scaled-font-size-base: min(calc(0.875rem * var(--_dynamic-type-body, 1)), var(--_scaled-font-size-lg))',
    );
    expect(scopeRule).toContain(
      '--font-size-base: var(--_scaled-font-size-base)',
    );
    expect(scopeRule).toContain(
      '--_scaled-font-size-2xl: min(calc(1.5rem * var(--_dynamic-type-title1, 1)), var(--_scaled-font-size-3xl))',
    );
    // Semantic tokens are var() refs
    expect(scopeRule).toContain('--text-heading-1-size: var(--font-size-2xl)');
    expect(scopeRule).toContain('--text-heading-4-size: var(--font-size-base)');
    expect(scopeRule).toContain('--text-body-size: var(--font-size-base)');
    expect(scopeRule).toContain('--text-supporting-size: var(--font-size-sm)');
  });

  it('emits raw size tokens in rem', () => {
    const scopeRule = rules.find(r => r.includes(':scope'))!;
    // Raw tokens (--font-size-4xs through --font-size-4xl) should be in rem
    const rawSizeTokens = [
      '--font-size-4xs',
      '--font-size-3xs',
      '--font-size-2xs',
      '--font-size-xs',
      '--font-size-sm',
      '--font-size-base',
      '--font-size-lg',
      '--font-size-xl',
      '--font-size-2xl',
      '--font-size-3xl',
      '--font-size-4xl',
    ];
    for (const token of rawSizeTokens) {
      const match = scopeRule.match(new RegExp(`\\s${token}: ([^;]+)`));
      expect(match).not.toBeNull();
      // The step reads its private scaled size: the theme's own rem value,
      // times the reader's scale for its step.
      const scaled = `--_scaled-${token.slice(2)}`;
      expect(match![1]).toBe(`var(${scaled})`);
      const own = scopeRule.match(new RegExp(`${scaled}: ([^;]+)`));
      expect(own![1]).toMatch(
        /^min\(calc\([\d.]+rem \* var\(--_dynamic-type-[a-z0-9-]+, 1\)\), var\(--_scaled-font-size-[a-z0-9]+\)\)$/,
      );
    }
  });

  it('emits semantic size tokens as var() refs', () => {
    const scopeRule = rules.find(r => r.includes(':scope'))!;
    const semanticSizeTokens = scopeRule.match(
      /--(?:text-heading-\d|text-(?:body|large|label|code|supporting))-size: [^;]+/g,
    );
    expect(semanticSizeTokens).not.toBeNull();
    semanticSizeTokens!.forEach(m => {
      expect(m).toContain('var(--font-size-');
    });
  });

  it('emits line heights as unitless ratios', () => {
    const scopeRule = rules.find(r => r.includes(':scope'))!;
    const leadingMatches = scopeRule.match(
      /--(?:heading|text)-\w+-leading: [^;]+/g,
    );
    expect(leadingMatches).not.toBeNull();
    leadingMatches!.forEach(m => {
      expect(m).not.toContain('px');
      expect(m).not.toContain('rem');
      const val = parseFloat(m.split(': ')[1]);
      expect(val).toBeGreaterThan(1);
      expect(val).toBeLessThan(2);
    });
  });

  // --- Component overrides ---

  it('includes data-level rules on the stable heading target for all 6 levels', () => {
    for (let level = 1; level <= 6; level++) {
      const rule = rules.find(r =>
        r.includes(`.astryx-heading[data-level="${level}"]`),
      );
      expect(rule).toBeDefined();
      expect(rule).toContain('font-family');
      expect(rule).toContain(`var(--text-heading-${level}-size)`);
      expect(rule).toContain(`var(--text-heading-${level}-weight)`);
      expect(rule).toContain(`var(--text-heading-${level}-leading)`);
    }
  });

  it('includes .astryx-text.* rules for all 5 types', () => {
    for (const type of ['body', 'large', 'label', 'code', 'supporting']) {
      const rule = rules.find(r =>
        r.includes(`.astryx-text[data-type="${type}"]`),
      );
      expect(rule).toBeDefined();
      expect(rule).toContain(`var(--text-${type}-size)`);
    }
  });

  it('writes nothing for a part or surface value left undefined, as for a page token', () => {
    const theme = defineTheme({
      name: 'unset-values',
      tokens: {'--radius-element': undefined},
      components: {
        button: {
          base: {
            '--radius-element': undefined as unknown as string,
            padding: undefined as unknown as string,
            ':hover': {color: undefined as unknown as string},
          },
        },
      },
      onDark: {
        tokens: {'--color-accent': undefined},
        components: {
          button: {base: {padding: undefined as unknown as string}},
          card: undefined as unknown as Record<string, Record<string, string>>,
        },
      },
    });
    const warnings: string[] = [];
    const css = [
      ...generateThemeRules(theme, warnings),
      generateOnMediaCSS(theme, warnings),
    ].join('\n');
    expect(css).not.toMatch(/:\s*undefined;/);
    expect(css).not.toContain('.astryx-card');
    // A block left with no value writes no empty rule.
    expect(css).not.toMatch(/:hover[^{]*\{\s*\}/);
    expect(warnings).toEqual([]);
  });

  it('keeps an inherited part value a child leaves undefined, in a style key and a color-mode block', () => {
    const base = defineTheme({
      name: 'unset-base',
      components: {
        button: {base: {padding: '8px', '@dark': {color: 'white'}}},
      },
    });
    const child = defineTheme({
      extends: base,
      name: 'unset-child',
      components: {
        button: {
          base: {
            padding: undefined as unknown as string,
            '@dark': {color: undefined as unknown as string},
          },
        },
      },
    });
    const merged = child.components?.button?.base as Record<string, unknown>;
    expect(merged.padding).toBe('8px');
    expect(merged['@dark']).toEqual({color: 'white'});
    const css = generateThemeRules(child).join('\n');
    expect(css).toMatch(/padding: 8px;/);
    expect(css).toMatch(/color: white;/);
    expect(css).not.toMatch(/:\s*undefined;/);
  });

  it('writes nothing for a component or style key a rule source leaves undefined', () => {
    const plain = generateThemeRules({
      tokens: {},
      components: {link: {base: {color: 'red'}}},
    });
    const unset = generateThemeRules({
      tokens: {},
      components: {
        link: {base: {color: 'red'}},
        card: {base: undefined as unknown as Record<string, string>},
        text: undefined as unknown as Record<string, Record<string, string>>,
      },
    });
    expect(unset).toEqual(plain);
  });

  it('writes no Text, Heading or Link override for a component whose every value is left undefined', () => {
    const plain = generateThemeRules({tokens: {}});
    expect(
      generateThemeRules({
        tokens: {},
        components: {
          text: {base: undefined as unknown as Record<string, string>},
          link: {
            base: {color: undefined as unknown as string},
          },
        },
      }),
    ).toEqual(plain);
    const defined = defineTheme({
      name: 'unset-text',
      components: {
        text: {base: undefined as unknown as Record<string, string>},
      },
    });
    expect(defined.components?.text).toBeUndefined();
    // A color-mode block whose every value is undefined is not set either,
    // so its component writes no override rules.
    expect(
      generateThemeRules({
        tokens: {},
        components: {
          text: {
            base: {'@dark': {color: undefined as unknown as string}},
          },
          heading: {
            base: {'@dark': {color: undefined as unknown as string}},
          },
          link: {
            base: {'@light': {color: undefined as unknown as string}},
          },
        },
      }),
    ).toEqual(plain);
    // A pseudo-class block whose every value is undefined stays, empty: it
    // is restated, so its component is themed and writes exactly what a
    // component given an empty style key writes (its prop override rules),
    // and the block itself writes nothing.
    const hover = generateThemeRules({
      tokens: {},
      components: {
        text: {base: {':hover': {color: undefined as unknown as string}}},
        heading: {base: {':hover': {color: undefined as unknown as string}}},
        link: {base: {':hover': {color: undefined as unknown as string}}},
      },
    });
    const themed = generateThemeRules({
      tokens: {},
      components: {text: {base: {}}, heading: {base: {}}, link: {base: {}}},
    });
    expect(hover).toEqual(themed);
    expect(themed).not.toEqual(plain);
  });

  it('replaces an inherited pseudo-class block with a restated one whose every value is left undefined', () => {
    const base = defineTheme({
      name: 'hover-base',
      components: {
        button: {base: {':hover': {color: 'red', borderColor: 'blue'}}},
      },
    });
    const child = defineTheme({
      extends: base,
      name: 'hover-child',
      components: {
        button: {base: {':hover': {color: undefined as unknown as string}}},
      },
    });
    expect(child.components?.button?.base?.[':hover']).toStrictEqual({});
    const css = generateThemeRules(child).join('\n');
    expect(css).not.toMatch(/border-color: blue/);
    expect(css).not.toMatch(/:hover[^{]*\{\s*\}/);
  });

  it('keeps null as it was: it replaces an inherited value and is written as it is', () => {
    const base = defineTheme({
      name: 'null-base',
      components: {
        button: {base: {padding: '8px', '@dark': {color: 'white'}}},
      },
    });
    const child = defineTheme({
      extends: base,
      name: 'null-child',
      components: {
        button: {
          base: {
            padding: null as unknown as string,
            '@dark': {color: null as unknown as string},
          },
        },
      },
    });
    const merged = child.components?.button?.base as Record<string, unknown>;
    expect(merged.padding).toBeNull();
    expect(merged['@dark']).toEqual({color: null});
    const css = generateThemeRules(child).join('\n');
    expect(css).toMatch(/padding: null;/);
    expect(css).not.toMatch(/padding: 8px;/);
  });

  it('includes explicit component overrides', () => {
    const buttonRule = rules.find(r =>
      r.includes('.astryx-button[data-variant="secondary"]'),
    );
    expect(buttonRule).toBeDefined();
    expect(buttonRule).toContain('light-dark(rgba(5, 54, 89, 0.1)');
  });

  // A themed press follows the touch press model: `:active` stays for a fine
  // pointer, and under a coarse pointer the press controller's attribute
  // takes its place, so a finger paints the theme's press only when the
  // press is believed, never on the touch or through a scroll.
  it('emits a themed :active as the press model does: :active for a fine pointer, the press attribute under a coarse one', () => {
    const pressTheme = defineTheme({
      name: 'press-dual',
      components: {
        button: {
          base: {
            ':active': {backgroundColor: 'rebeccapurple'},
          },
        },
      },
    });
    const css = generateThemeRules(pressTheme).join('\n');
    const fine = css.match(
      /@media not all and \(pointer: coarse\) \{\s*([^{]+)\{([^}]*)\}/,
    );
    expect(fine?.[1]).toContain('.astryx-button:active');
    expect(fine?.[2]).toContain('background-color: rebeccapurple');
    const coarse = css.match(
      /@media \(pointer: coarse\) \{\s*([^{]+)\{([^}]*)\}/,
    );
    expect(coarse?.[1]).toContain(`.astryx-button${PRESS_BELIEVED_SELECTOR}`);
    expect(coarse?.[1]).not.toContain(':active');
    expect(coarse?.[2]).toContain('background-color: rebeccapurple');
    // No bare :active rule a finger would match on the touch.
    const outsideFineArm = css.replace(
      /@media not all and \(pointer: coarse\) \{[^{}]*\{[^}]*\}\s*\}/g,
      '',
    );
    expect(outsideFineArm).not.toContain('.astryx-button:active');
  });

  // Theme hover follows the device: a theme's `:hover` rules apply only where
  // the primary input can hover, so a tap on a touch screen leaves no hover
  // style behind. Every key that contains `:hover` takes the guard, the way
  // every themed `:active` takes the press model.
  describe('themed :hover applies only where the primary input can hover', () => {
    /** The CSS with every `@media (hover: hover) { … }` block removed. */
    function outsideHoverMedia(css: string): string {
      let out = '';
      let i = 0;
      const open = '@media (hover: hover) {';
      while (i < css.length) {
        const at = css.indexOf(open, i);
        if (at === -1) {
          out += css.slice(i);
          break;
        }
        out += css.slice(i, at);
        let depth = 1;
        let j = at + open.length;
        while (j < css.length && depth > 0) {
          if (css[j] === '{') {
            depth++;
          } else if (css[j] === '}') {
            depth--;
          }
          j++;
        }
        i = j;
      }
      return out;
    }

    function themeCss(pseudo: string, component = 'button'): string {
      return generateThemeRules(
        defineTheme({
          name: `hover-media-${component}`,
          components: {
            [component]: {base: {[pseudo]: {backgroundColor: 'rebeccapurple'}}},
          },
        }),
      ).join('\n');
    }

    it.each([
      [':hover'],
      [':focus-visible:hover'],
      [':hover:where(:not([data-selected="selected"]))'],
      [':hover::before'],
    ])('guards %s with @media (hover: hover)', pseudo => {
      const css = themeCss(pseudo);
      expect(css).toContain('@media (hover: hover)');
      expect(css).toContain('background-color: rebeccapurple');
      expect(outsideHoverMedia(css)).not.toContain(':hover');
    });

    it('nests the press model inside the hover query for a key with both', () => {
      const css = themeCss(':hover:active');
      expect(outsideHoverMedia(css)).not.toContain(':hover');
      expect(css).toMatch(
        /@media \(hover: hover\) \{\s*@media not all and \(pointer: coarse\)/,
      );
    });

    it('leaves keys without :hover unguarded', () => {
      const css = themeCss(':focus-visible');
      expect(css).not.toContain('@media (hover: hover)');
      expect(css).toContain('.astryx-button:focus-visible');
    });

    it('applies to every component target, not a chosen list', () => {
      for (const component of ['button', 'calendar-day', 'card']) {
        const css = themeCss(':hover', component);
        expect(css).toContain(`.astryx-${component}:hover`);
        expect(outsideHoverMedia(css)).not.toContain(':hover');
      }
    });
  });

  // The press controller marks Switch's row, which wraps the themed
  // `astryx-switch`, so the coarse arm reaches a mark around the element.
  it('reaches a press marked on a wrapper or inside the themed element under a coarse pointer', () => {
    const pressTheme = defineTheme({
      name: 'press-dual-switch',
      components: {
        switch: {base: {':active': {backgroundColor: 'rebeccapurple'}}},
      },
    });
    const css = generateThemeRules(pressTheme).join('\n');
    const coarse = css.match(
      /@media \(pointer: coarse\) \{\s*([^{]+)\{([^}]*)\}/,
    );
    expect(coarse?.[1]).toContain(`.astryx-switch${PRESS_BELIEVED_SELECTOR}`);
  });

  it('keeps the rest of a selector around a themed :active in both arms', () => {
    const pressTheme = defineTheme({
      name: 'press-dual-compound',
      components: {
        button: {
          'variant:primary': {
            ':active:not(:focus-visible)': {color: 'white'},
          },
        },
      },
    });
    const css = generateThemeRules(pressTheme).join('\n');
    expect(css).toContain(':active:not(:focus-visible)');
    expect(css).toContain(`${PRESS_BELIEVED_SELECTOR}:not(:focus-visible)`);
  });

  it('applies pseudo-class suffixes to the canonical selector', () => {
    const pseudoTheme = defineTheme({
      name: 'pseudo-canonical',
      components: {
        button: {
          base: {
            ':hover': {color: 'red'},
          },
        },
      },
    });
    const pseudoRules = generateThemeRules(pseudoTheme);
    expect(
      pseudoRules.some(rule => rule.includes('.astryx-button:hover')),
    ).toBe(true);
  });

  // A theme authoring `:hover` is describing the ENABLED control. Without a
  // guard the rule paints a disabled one too, because browsers suppress a
  // disabled control's events, not its hover styling — and a theme override
  // would then reintroduce, on every component at once, the defect the
  // components' own styles were fixed for.
  it('keeps a themed :hover off disabled elements', () => {
    const hoverTheme = defineTheme({
      name: 'hover-guard',
      components: {
        button: {
          base: {
            ':hover': {color: 'red'},
            ':focus-visible': {outline: '2px solid blue'},
          },
        },
      },
    });
    const hoverRules = generateThemeRules(hoverTheme);
    const hoverRule = hoverRules.find(rule => rule.includes(':hover'));
    expect(hoverRule).toBeDefined();
    expect(hoverRule).toMatch(/^\s*@media \(hover: hover\)/);
    expect(hoverRule).toContain(
      '.astryx-button:hover:where(:not(:disabled,[aria-disabled="true"]))',
    );
    // Every selector in a comma-separated list carries its own guard —
    // a trailing pseudo does not distribute over a selector list. (Counted,
    // not split: the guard contains a comma of its own.)
    const selectorText = String(hoverRule)
      .replace(/^\s*@media \(hover: hover\) \{\s*/, '')
      .split('{')[0];
    const hovers = selectorText.match(/:hover/g) || [];
    const guards = selectorText.match(/:where\(:not\(:disabled/g) || [];
    expect(hovers.length).toBeGreaterThan(0);
    expect(guards.length).toBe(hovers.length);
    // Other pseudo-classes are untouched: a disabled control can still be
    // focused (that is the point of aria-disabled), and :focus-visible on it
    // is correct.
    const focusRule = hoverRules.find(rule => rule.includes(':focus-visible'));
    expect(focusRule).toContain('.astryx-button:focus-visible {');
    expect(focusRule).not.toContain('aria-disabled');
  });

  // --- Prose rules ---

  it('includes prose heading rules linked to semantic tokens', () => {
    const h1Rule = rules.find(
      r => r.trimStart().startsWith(':where(h1)') || r.includes(':where(h1)'),
    );
    expect(h1Rule).toBeDefined();
    // Keep prose linked to semantic variables so conditional token writes apply
    // through CSS without duplicating these selectors inside every media rule.
    expect(h1Rule).toContain('var(--text-heading-1-size)');
    expect(h1Rule).toContain('var(--text-heading-1-weight)');
    // Prose defaults intentionally carry NO block margins: reset.css zeroes
    // raw element margins and the Markdown/Heading components own their spacing
    // via StyleX (@layer astryx-base). Emitting margins here would re-introduce
    // the regression where prose defaults fought component spacing.
    expect(h1Rule).not.toContain('margin-block-start');
    expect(h1Rule).not.toContain('margin-block-end');
  });

  it('includes prose p rule linked to semantic tokens', () => {
    const pRule = rules.find(
      r => r.trimStart().startsWith(':where(p)') || r.includes(':where(p)'),
    );
    expect(pRule).toBeDefined();
    expect(pRule).toContain('var(--text-body-size)');
    expect(pRule).toContain('font-family: var(--font-family-body)');
    expect(pRule).toContain('var(--color-text-primary)');
    // No margins on the prose paragraph default (see heading rule note).
    expect(pRule).not.toContain('margin-block-start');
  });

  it('includes prose small, code, hr rules', () => {
    expect(rules.some(r => r.includes(':where(small)'))).toBe(true);
    expect(rules.some(r => r.includes(':where(code, pre)'))).toBe(true);
    expect(rules.some(r => r.includes(':where(hr)'))).toBe(true);
  });

  it('applies the theme body font to the scope root', () => {
    // Components styled with `font-family: inherit` (SideNav items, Buttons)
    // resolve against this; without it they fall back to the browser default
    // serif since nothing else sets a page font.
    const fontTheme = defineTheme({
      name: 'with-body-font',
      typography: {body: {family: 'Figtree', fallbacks: 'sans-serif'}},
      tokens: {},
      components: {},
    });
    const fontRules = generateThemeRules(fontTheme);
    const fontRule = fontRules.find(
      r =>
        r.includes(':scope') &&
        r.includes('font-family: var(--font-family-body)'),
    );
    expect(fontRule).toBeDefined();
    expect(fontRule).toBe(
      '  :scope {\n    font-family: var(--font-family-body);\n  }',
    );
  });

  it('emits no scope font rule when the theme declares no body font', () => {
    // A bare theme contributes no scope rules of its own.
    const fontRule = rules.find(
      r =>
        r.includes(':scope') &&
        r.includes('font-family: var(--font-family-body)'),
    );
    expect(fontRule).toBeUndefined();
  });

  // --- Prop-level color overrides ---

  it('includes color prop overrides for text and heading', () => {
    expect(
      rules.some(r => r.includes('.astryx-text[data-color="primary"]')),
    ).toBe(true);
    expect(
      rules.some(r => r.includes('.astryx-text[data-color="secondary"]')),
    ).toBe(true);
    expect(
      rules.some(r => r.includes('.astryx-heading[data-color="primary"]')),
    ).toBe(true);
    expect(
      rules.some(r => r.includes('.astryx-heading[data-color="disabled"]')),
    ).toBe(true);
    expect(
      rules.some(r => r.includes('.astryx-text[data-color="active"]')),
    ).toBe(false);
    expect(
      rules.some(r => r.includes('.astryx-text[data-color="accent"]')),
    ).toBe(true);
    // A Link's label is a Text with color="inherit": a theme that styles the
    // text target's color must not split it from the link's own color.
    expect(
      rules.some(
        r =>
          r.includes('.astryx-text[data-color="inherit"]') &&
          r.includes('color: inherit'),
      ),
    ).toBe(true);
  });

  it("keeps a link's hover tint of its color prop when a theme styles the link", () => {
    const linkRules = generateThemeRules(
      defineTheme({
        name: 'link-pins',
        components: {link: {base: {textDecoration: 'underline'}}},
      }),
    );
    const pins = linkRules.join('\n');
    // At rest the prop's color; on hover Core's tint of it, for the colors
    // Core tints.
    for (const name of ['primary', 'secondary', 'accent']) {
      expect(pins).toContain(
        `.astryx-link[data-color="${name}"] { color: var(--color-text-${name}); }`,
      );
      expect(pins).toContain(
        `.astryx-link[data-color="${name}"]:where(:hover):where(:not(:disabled,[aria-disabled="true"])) { color: color-mix(in srgb, var(--color-text-${name}), var(--color-tint-hover) 15%); }`,
      );
    }
    expect(pins).not.toContain('[data-color="disabled"]:where(:hover)');
  });

  it("lets a theme's hover color on a link color key win over the hover pin", () => {
    const linkRules = generateThemeRules(
      defineTheme({
        name: 'link-hover',
        components: {link: {'color:accent': {':hover': {color: '#0000ff'}}}},
      }),
    ).join('\n');
    // The theme's rule carries :hover itself; the pin's :hover sits in
    // :where(), so the theme's rule is the heavier one.
    expect(linkRules).toMatch(
      /\.astryx-link\[data-color="accent"\]:hover[^{]*\{\s*color: #0000ff;/,
    );
    expect(linkRules).toContain(
      '.astryx-link[data-color="accent"]:where(:hover):where(:not(:disabled,[aria-disabled="true"])) { color: color-mix(',
    );
  });

  // --- Size-prop overrides (so `size` beats a themed `type`) ---

  it('emits Text size-prop font-size overrides in the same layer as type rules', () => {
    // Digit-leading sizes are prefixed (size-2xs); word sizes stay bare.
    const sizeRule = rules.find(
      r =>
        r.includes('.astryx-text[data-size="2xs"]') && r.includes('font-size'),
    );
    expect(sizeRule).toBeDefined();
    expect(sizeRule).toContain('var(--font-size-2xs)');

    // `xsm` maps to the --font-size-xs token (matches sizeStyles).
    const xsmRule = rules.find(r =>
      r.includes('.astryx-text[data-size="xsm"]'),
    );
    expect(xsmRule).toBeDefined();
    expect(xsmRule).toContain('var(--font-size-xs)');

    // Overrides set only font-size — line-height/family come from `type`.
    expect(xsmRule).not.toContain('line-height');
  });

  it('emits a size override for every TextSize value', () => {
    const sizes = [
      'size-4xs',
      'size-3xs',
      'size-2xs',
      'xsm',
      'sm',
      'base',
      'lg',
      'xl',
      'size-2xl',
      'size-3xl',
      'size-4xl',
    ];
    for (const cls of sizes) {
      expect(
        rules.some(
          r =>
            r.includes(
              `.astryx-text[data-size="${cls.replace(/^size-/, '')}"]`,
            ) && r.includes('font-size'),
        ),
      ).toBe(true);
    }
  });

  it('orders size overrides after the themed type font-size rules', () => {
    // Source order breaks specificity ties within a layer, so the size
    // override must come after the `.astryx-text.<type>` type rule.
    const typeIdx = rules.findIndex(
      r =>
        r.includes('.astryx-text[data-type="supporting"]') &&
        r.includes('font-size'),
    );
    const sizeIdx = rules.findIndex(
      r =>
        r.includes('.astryx-text[data-size="2xs"]') && r.includes('font-size'),
    );
    expect(typeIdx).toBeGreaterThanOrEqual(0);
    expect(sizeIdx).toBeGreaterThan(typeIdx);
  });

  // --- Consistency ---

  it('generateThemeCSS returns prose and component blocks with @scope', () => {
    const {prose, component} = generateThemeCSS(theme);
    const combined = prose + component;
    expect(combined).toContain('@scope ([data-astryx-theme="default"])');
    expect(combined).toContain('to ([data-astryx-theme])');
    // Every rule from generateThemeRules should appear in one of the blocks
    for (const rule of rules) {
      expect(combined).toContain(rule);
    }
  });

  it('routes Text size overrides into the component (astryx-theme) block', () => {
    // The size override only beats a themed type if it lands in the same
    // layer as the type rules (astryx-theme / component block), not the
    // reset-tier prose block.
    const {prose, component} = generateThemeCSS(theme);
    expect(component).toContain('.astryx-text[data-size="2xs"]');
    expect(component).toContain('.astryx-text[data-size="xsm"]');
    expect(prose).not.toContain('.astryx-text[data-size="2xs"]');
  });
});

describe("Text size overrides and a theme's own size rule", () => {
  // The font size of the last rule on `selector` that sets one: within one
  // layer and specificity, the last such rule is the one that applies.
  const lastFontSize = (css: string, selector: string) =>
    [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(
        ([, sel, body]) =>
          (sel.trim().endsWith(selector) ||
            sel.trim().endsWith(`:is(${selector})`)) &&
          body.includes('font-size:'),
      )
      .at(-1)?.[2]
      .match(/font-size:\s*([^;]+);/)?.[1]
      .trim();
  const XSM = '.astryx-text[data-size="xsm"]';
  const SM = '.astryx-text[data-size="sm"]';

  it("keeps a theme's own size rule over Core's size token", () => {
    const css = generateThemeRules(
      defineTheme({
        name: 'size-own',
        components: {
          text: {
            'type:supporting': {fontSize: '20px'},
            'size:xsm': {fontSize: '9px'},
          },
        },
      }),
    ).join('\n');
    expect(lastFontSize(css, XSM)).toBe('9px');
    // A size the theme does not style keeps Core's token.
    expect(lastFontSize(css, SM)).toBe('var(--font-size-sm)');
  });

  it('lets a size rule win over a type rule in whatever order the theme writes them', () => {
    const css = generateThemeRules(
      defineTheme({
        name: 'size-first',
        components: {
          text: {
            'size:xsm': {fontSize: '9px'},
            'type:supporting': {fontSize: '20px'},
          },
        },
      }),
    ).join('\n');
    expect(css.lastIndexOf(XSM)).toBeGreaterThan(
      css.indexOf('.astryx-text[data-type="supporting"]'),
    );
    expect(lastFontSize(css, XSM)).toBe('9px');
  });

  it("falls back to Core's token for a size font size the boundary check refuses", () => {
    const css = generateThemeRules(
      defineTheme({
        name: 'size-refused',
        components: {
          text: {
            'type:supporting': {fontSize: '20px'},
            'size:xsm': {fontSize: '9px; color: red'},
          },
        },
      }),
      [],
    ).join('\n');
    expect(lastFontSize(css, XSM)).toBe('var(--font-size-xs)');
  });

  it("keeps Core's token under a size font size the browser drops", () => {
    const css = generateThemeRules(
      defineTheme({
        name: 'size-not-css',
        components: {
          text: {
            'type:supporting': {fontSize: '20px'},
            'size:xsm': {fontSize: '9xp'},
          },
        },
      }),
    ).join('\n');
    const typeAt = css.indexOf('.astryx-text[data-type="supporting"]');
    // The token rule follows the type rule, so when the browser drops the
    // authored value, the size still beats the type.
    expect(
      css.lastIndexOf(`${XSM} { font-size: var(--font-size-xs); }`),
    ).toBeGreaterThan(typeAt);
    expect(lastFontSize(css, XSM)).toBe('9xp');
  });

  it("re-emits only a size rule's font size, so the type keeps its line height", () => {
    const css = generateThemeRules(
      defineTheme({
        name: 'size-shorthand',
        components: {
          text: {
            'type:supporting': {fontSize: '20px', lineHeight: '30px'},
            'size:xsm': {font: '9px serif'},
          },
        },
      }),
    ).join('\n');
    // The last xsm rule, the override, sets only a font size: no shorthand
    // that would reset the type's line height after the type rule.
    const lastXsm = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, sel]) => sel.trim().endsWith(XSM))
      .at(-1)?.[2];
    expect(lastXsm).not.toMatch(/\bfont:/);
    expect(lastFontSize(css, XSM)).toBe('var(--font-size-xs)');
  });

  it("keeps a size rule's color-mode font size after the type rule", () => {
    const css = generateThemeRules(
      defineTheme({
        name: 'size-modes',
        components: {
          // Size rules first: only the override can place them after the type.
          text: {
            'size:xsm': {fontSize: '9px', '@dark': {fontSize: '11px'}},
            'size:sm': {'@dark': {fontSize: '13px'}},
            'type:supporting': {fontSize: '20px'},
          },
        },
      }),
    ).join('\n');
    const typeAt = css.indexOf('.astryx-text[data-type="supporting"]');
    expect(css.lastIndexOf('font-size: 11px')).toBeGreaterThan(typeAt);
    expect(css.lastIndexOf('font-size: 13px')).toBeGreaterThan(typeAt);
    // A size whose rule sets a font size only in dark keeps Core's token in
    // light, after the type rule.
    expect(lastFontSize(css, SM)).toBe('var(--font-size-sm)');
    expect(css.lastIndexOf(SM)).toBeGreaterThan(typeAt);
  });

  it("keeps the theme's size rule on a media surface that restyles the type", () => {
    const css = generateOnMediaCSS(
      defineTheme({
        name: 'size-surface',
        components: {text: {'size:xsm': {fontSize: '9px'}}},
        onDark: {
          components: {text: {'type:supporting': {fontSize: '22px'}}},
        },
      }),
    );
    expect(lastFontSize(css, XSM)).toBe('9px');
    expect(lastFontSize(css, SM)).toBe('var(--font-size-sm)');
  });

  it("keeps the root theme's size font size in the other mode when an adaptation sets one only in dark", () => {
    const css = generateAdaptationCSS(
      defineTheme({
        name: 'size-adapt-mode',
        components: {text: {'size:xsm': {fontSize: '9px'}}},
        adaptations: {
          rules: [
            {
              when: {motion: 'reduce'},
              value: {
                components: {
                  text: {'size:xsm': {'@dark': {fontSize: '11px'}}},
                },
              },
            },
          ],
        },
      }),
    ).component;
    // The adaptation's base is the root theme's 9px, which follows Core's
    // token, not the token alone.
    expect(css.lastIndexOf('font-size: 9px')).toBeGreaterThan(
      css.lastIndexOf('var(--font-size-xs)'),
    );
    expect(css).toContain('font-size: 11px');
  });

  it("keeps the theme's size rule in an adaptation that restyles the type", () => {
    const css = generateAdaptationCSS(
      defineTheme({
        name: 'size-adapt',
        components: {text: {'size:xsm': {fontSize: '9px'}}},
        adaptations: {
          rules: [
            {
              when: {motion: 'reduce'},
              value: {
                components: {text: {'type:supporting': {fontSize: '22px'}}},
              },
            },
          ],
        },
      }),
    ).component;
    expect(lastFontSize(css, XSM)).toBe('9px');
    expect(lastFontSize(css, SM)).toBe('var(--font-size-sm)');
  });
});

describe('generateThemeRules with weight overrides', () => {
  const theme = defineTheme({
    name: 'custom-weights',
    typography: {
      scale: {base: 14, ratio: 1.2},
      heading: {weights: {3: 'bold'}},
    },
    tokens: {},
    components: {},
  });
  const rules = generateThemeRules(theme);

  it('reflects weight override in tokens', () => {
    const scopeRule = rules.find(r => r.includes(':scope'))!;
    expect(scopeRule).toContain(
      '--text-heading-3-weight: var(--font-weight-bold)',
    );
    // Other levels keep default
    expect(scopeRule).toContain(
      '--text-heading-1-weight: var(--font-weight-semibold)',
    );
  });

  it('keeps prose h3 linked to the semantic weight token', () => {
    const h3Rule = rules.find(
      r => r.trimStart().startsWith(':where(h3)') || r.includes(':where(h3)'),
    );
    expect(h3Rule).toBeDefined();
    expect(h3Rule).toContain('var(--text-heading-3-weight)');
  });
});

describe('generateThemeRules with an explicit Heading weight prop', () => {
  const theme = defineTheme({
    name: 'custom-heading-type',
    components: {
      heading: {
        'type:hero': {
          fontSize: '4rem',
          fontWeight: 'var(--font-weight-normal)',
        },
      },
    },
  });
  const rules = generateThemeRules(theme);

  it('emits named weight rules after the custom type default', () => {
    const typeIndex = rules.findIndex(rule =>
      rule.includes('.astryx-heading[data-type="hero"]'),
    );
    const boldIndex = rules.findIndex(rule =>
      rule.includes('.astryx-heading[data-weight="bold"]'),
    );

    expect(typeIndex).toBeGreaterThanOrEqual(0);
    expect(boldIndex).toBeGreaterThan(typeIndex);
    expect(rules[boldIndex]).toContain('font-weight: var(--font-weight-bold)');
  });

  it('keeps explicit weight rules in the component theme layer', () => {
    const {component, prose} = generateThemeCSS(theme);
    expect(component).toContain('.astryx-heading[data-weight="bold"]');
    expect(prose).not.toContain('.astryx-heading[data-weight="bold"]');
  });

  it('keeps a targeted theme weight rule authoritative', () => {
    const authored = defineTheme({
      name: 'authored-heading-weight',
      components: {
        heading: {
          'weight:bold': {fontWeight: '900'},
          'type:hero': {fontWeight: 'var(--font-weight-normal)'},
        },
      },
    });
    const rules = generateThemeRules(authored);
    const typeIndex = rules.findIndex(rule =>
      rule.includes('.astryx-heading[data-type="hero"]'),
    );
    const boldRules = rules.filter(rule =>
      rule.includes('.astryx-heading[data-weight="bold"]'),
    );
    const lastBoldIndex = rules.lastIndexOf(boldRules.at(-1) ?? '');

    expect(boldRules.at(-1)).toContain('font-weight: 900');
    expect(boldRules.at(-1)).not.toContain('var(--font-weight-bold)');
    expect(lastBoldIndex).toBeGreaterThan(typeIndex);
  });

  it('does not let a combined selector suppress the generic weight override', () => {
    const authored = defineTheme({
      name: 'combined-heading-weight',
      components: {
        heading: {
          'type:hero': {fontWeight: 'var(--font-weight-normal)'},
          'type:hero+weight:bold': {fontWeight: '900'},
        },
      },
    });
    const rules = generateThemeRules(authored);

    expect(
      rules.some(
        rule =>
          rule.includes('.astryx-heading[data-weight="bold"]') &&
          rule.includes('font-weight: var(--font-weight-bold)'),
      ),
    ).toBe(true);
  });

  it('fills in font weight when a standalone weight rule only styles another property', () => {
    const authored = defineTheme({
      name: 'partial-heading-weight',
      components: {
        heading: {
          'type:hero': {fontWeight: 'var(--font-weight-normal)'},
          'weight:bold': {color: 'red'},
        },
      },
    });
    const rules = generateThemeRules(authored);

    expect(
      rules.some(
        rule =>
          rule.includes('.astryx-heading[data-weight="bold"]') &&
          rule.includes('font-weight: var(--font-weight-bold)'),
      ),
    ).toBe(true);
  });

  it('re-emits explicit weight overrides after media-specific type rules', () => {
    const themed = defineTheme({
      name: 'media-heading-weight',
      tokens: KEEPS_SIDE,
      components: {
        heading: {
          'weight:bold': {fontWeight: '900'},
        },
      },
      onDark: {
        components: {
          heading: {
            'weight:bold': {fontWeight: '800'},
            'type:hero': {fontWeight: '350'},
          },
        },
      },
    });
    const css = generateOnMediaCSS(themed);
    const typeIndex = css.indexOf('.astryx-heading[data-type="hero"]');
    const boldIndex = css.lastIndexOf('.astryx-heading[data-weight="bold"]');

    expect(typeIndex).toBeGreaterThanOrEqual(0);
    expect(boldIndex).toBeGreaterThan(typeIndex);
    expect(css.slice(boldIndex)).toContain('font-weight: 800');
  });

  it('carries an authored main weight past a media-specific type rule', () => {
    const themed = defineTheme({
      name: 'inherited-media-heading-weight',
      tokens: KEEPS_SIDE,
      components: {
        heading: {
          'weight:bold': {fontWeight: '900'},
        },
      },
      onDark: {
        components: {
          heading: {
            'type:hero': {fontWeight: '350'},
          },
        },
      },
    });
    const css = generateOnMediaCSS(themed);
    const typeIndex = css.indexOf('.astryx-heading[data-type="hero"]');
    const boldIndex = css.lastIndexOf('.astryx-heading[data-weight="bold"]');

    expect(typeIndex).toBeGreaterThanOrEqual(0);
    expect(boldIndex).toBeGreaterThan(typeIndex);
    expect(css.slice(boldIndex)).toContain('font-weight: 900');
  });

  it('scopes Text color and size guards after each media-surface type rule', () => {
    const themed = defineTheme({
      name: 'media-text-prop-guards',
      tokens: KEEPS_SIDE,
      onDark: {
        components: {
          text: {'type:large': {color: '#fff', fontSize: '4rem'}},
        },
      },
      onLight: {
        components: {
          text: {'type:body': {color: '#000', fontSize: '0.75rem'}},
        },
      },
    });
    const css = generateOnMediaCSS(themed);

    for (const [surface, type] of [
      ['dark', 'large'],
      ['light', 'body'],
    ] as const) {
      const surfacePrefix = `:is([data-astryx-media="${surface}"])`;
      const typeSelector = `${surfacePrefix} :is(.astryx-text[data-type="${type}"])`;
      const colorSelector = `${surfacePrefix} :is(.astryx-text[data-color="primary"])`;
      const sizeSelector = `${surfacePrefix} :is(.astryx-text[data-size="sm"])`;
      const typeIndex = css.indexOf(typeSelector);

      expect(typeIndex).toBeGreaterThanOrEqual(0);
      expect(css).toContain(
        `${colorSelector} { color: var(--color-text-primary); }`,
      );
      expect(css).toContain(
        `${sizeSelector} { font-size: var(--font-size-sm); }`,
      );
      expect(css.indexOf(colorSelector)).toBeGreaterThan(typeIndex);
      expect(css.indexOf(sizeSelector)).toBeGreaterThan(typeIndex);
    }
  });

  it('keeps a coarse-only weight out of a later fine-only level block', () => {
    const themed = defineTheme({
      name: 'exclusive-adapted-heading-weight',
      adaptations: {
        rules: [
          {
            when: {pointer: 'coarse'},
            value: {
              components: {
                heading: {'weight:bold': {fontWeight: '800'}},
              },
            },
          },
          {
            when: {pointer: 'fine'},
            value: {
              components: {
                heading: {'level:2': {fontWeight: '300'}},
              },
            },
          },
        ],
      },
    });
    const blocks = topLevelCSSBlocks(generateAdaptationCSS(themed).component);
    const fineBlock = blocks.find(block =>
      block.startsWith('@media (pointer: fine)'),
    );
    const rootGuard = blocks.find(block => block.startsWith('@scope '));

    expect(fineBlock).toContain('.astryx-heading[data-level="2"]');
    expect(fineBlock).not.toContain('font-weight: 800');
    expect(rootGuard).toContain(
      '.astryx-heading[data-weight="normal"] { font-weight: var(--font-weight-normal); }',
    );
    expect(rootGuard).toContain(
      '.astryx-heading[data-weight="medium"] { font-weight: var(--font-weight-medium); }',
    );
    expect(rootGuard).toContain(
      '.astryx-heading[data-weight="semibold"] { font-weight: var(--font-weight-semibold); }',
    );
    expect(rootGuard).toContain(
      '.astryx-heading[data-weight="bold"] { font-weight: var(--font-weight-bold); }',
    );
    expect(blocks.indexOf(rootGuard!)).toBeGreaterThan(
      blocks.indexOf(fineBlock!),
    );

    const weight800Blocks = blocks.filter(block =>
      block.includes('font-weight: 800'),
    );
    expect(weight800Blocks).toHaveLength(2);
    expect(
      weight800Blocks.every(block =>
        block.startsWith('@media (pointer: coarse)'),
      ),
    ).toBe(true);
  });

  it('keeps a coarse weight above a later broad level only when coarse matches', () => {
    const themed = defineTheme({
      name: 'broad-adapted-heading-level',
      adaptations: {
        rules: [
          {
            when: {pointer: 'coarse'},
            value: {
              components: {
                heading: {'weight:bold': {fontWeight: '800'}},
              },
            },
          },
          {
            when: {contrast: 'more'},
            value: {
              components: {
                heading: {'level:2': {fontWeight: '300'}},
              },
            },
          },
        ],
      },
    });
    const blocks = topLevelCSSBlocks(generateAdaptationCSS(themed).component);
    const broadLevelBlock = blocks.find(
      block =>
        block.startsWith('@media (prefers-contrast: more)') &&
        block.includes('.astryx-heading[data-level="2"]'),
    );
    const rootGuard = blocks.find(block => block.startsWith('@scope '));
    const coarseGuard = blocks
      .filter(block => block.startsWith('@media (pointer: coarse)'))
      .at(-1);

    expect(broadLevelBlock).not.toContain('font-weight: 800');
    expect(rootGuard).toContain(
      '.astryx-heading[data-weight="bold"] { font-weight: var(--font-weight-bold); }',
    );
    expect(coarseGuard).toContain(
      '.astryx-heading[data-weight="bold"] { font-weight: 800; }',
    );
    expect(blocks.indexOf(rootGuard!)).toBeGreaterThan(
      blocks.indexOf(broadLevelBlock!),
    );
    expect(blocks.indexOf(coarseGuard!)).toBeGreaterThan(
      blocks.indexOf(rootGuard!),
    );
  });

  it('keeps authored order for two co-matching weight writes', () => {
    const themed = defineTheme({
      name: 'ordered-adapted-heading-weight',
      adaptations: {
        rules: [
          {
            when: {pointer: 'coarse'},
            value: {
              components: {
                heading: {'weight:bold': {fontWeight: '800'}},
              },
            },
          },
          {
            when: {contrast: 'more'},
            value: {
              components: {
                heading: {'weight:bold': {fontWeight: '700'}},
              },
            },
          },
        ],
      },
    });
    const blocks = topLevelCSSBlocks(generateAdaptationCSS(themed).component);
    const rootGuard = blocks.find(block => block.startsWith('@scope '));
    const coarseGuard = blocks
      .filter(block => block.startsWith('@media (pointer: coarse)'))
      .at(-1);
    const contrastGuard = blocks
      .filter(block => block.startsWith('@media (prefers-contrast: more)'))
      .at(-1);

    expect(coarseGuard).toContain('font-weight: 800');
    expect(contrastGuard).toContain('font-weight: 700');
    expect(blocks.indexOf(coarseGuard!)).toBeGreaterThan(
      blocks.indexOf(rootGuard!),
    );
    expect(blocks.indexOf(contrastGuard!)).toBeGreaterThan(
      blocks.indexOf(coarseGuard!),
    );
  });

  it('uses a root-customized weight as the adaptation fallback', () => {
    const themed = defineTheme({
      name: 'root-customized-adapted-heading-weight',
      components: {
        heading: {'weight:bold': {fontWeight: '900'}},
      },
      adaptations: {
        rules: [
          {
            when: {pointer: 'fine'},
            value: {
              components: {
                heading: {'level:2': {fontWeight: '300'}},
              },
            },
          },
        ],
      },
    });
    const blocks = topLevelCSSBlocks(generateAdaptationCSS(themed).component);
    const fineBlock = blocks.find(block =>
      block.startsWith('@media (pointer: fine)'),
    );
    const rootGuard = blocks.find(block => block.startsWith('@scope '));

    expect(fineBlock).toContain('.astryx-heading[data-level="2"]');
    expect(rootGuard).toContain(
      '.astryx-heading[data-weight="bold"] { font-weight: 900; }',
    );
    expect(blocks.indexOf(rootGuard!)).toBeGreaterThan(
      blocks.indexOf(fineBlock!),
    );
  });

  it('keeps a single rule weight above its own later type write', () => {
    const themed = defineTheme({
      name: 'single-adapted-heading-weight',
      adaptations: {
        rules: [
          {
            when: {pointer: 'coarse'},
            value: {
              components: {
                heading: {
                  'weight:bold': {fontWeight: '800'},
                  'type:hero': {fontWeight: '300'},
                },
              },
            },
          },
        ],
      },
    });
    const blocks = topLevelCSSBlocks(generateAdaptationCSS(themed).component);
    const coarseBlocks = blocks.filter(block =>
      block.startsWith('@media (pointer: coarse)'),
    );
    const rootGuard = blocks.find(block => block.startsWith('@scope '));

    expect(coarseBlocks).toHaveLength(2);
    expect(coarseBlocks[0]).toContain('.astryx-heading[data-type="hero"]');
    expect(rootGuard).toContain(
      '.astryx-heading[data-weight="bold"] { font-weight: var(--font-weight-bold); }',
    );
    expect(coarseBlocks[1]).toContain(
      '.astryx-heading[data-weight="bold"] { font-weight: 800; }',
    );
    expect(blocks.at(-1)).toBe(coarseBlocks[1]);
  });

  it('keeps onDark and onLight weight guards after adaptation guards', () => {
    const themed = defineTheme({
      name: 'surface-adapted-heading-weight',
      tokens: KEEPS_SIDE,
      adaptations: {
        rules: [
          {
            when: {pointer: 'coarse'},
            value: {
              components: {
                heading: {'weight:bold': {fontWeight: '800'}},
              },
            },
          },
        ],
      },
      onDark: {
        components: {
          heading: {'weight:bold': {fontWeight: '700'}},
        },
      },
      onLight: {
        components: {
          heading: {'weight:bold': {fontWeight: '600'}},
        },
      },
    });
    const css = generateThemeCSS(themed).component;

    expect(css.lastIndexOf('font-weight: 800')).toBeLessThan(
      css.lastIndexOf('font-weight: 700'),
    );
    expect(css.lastIndexOf('font-weight: 700')).toBeLessThan(
      css.lastIndexOf('font-weight: 600'),
    );
    expect(css.slice(css.lastIndexOf('font-weight: 700') - 200)).toContain(
      '[data-astryx-media="dark"]',
    );
    expect(css.slice(css.lastIndexOf('font-weight: 600') - 200)).toContain(
      '[data-astryx-media="light"]',
    );
  });
});

// =============================================================================
// Derived var expansion
// =============================================================================

describe('derived var expansion', () => {
  describe('a radius of each corner', () => {
    const rule = (name: string, card: Record<string, string>) =>
      generateThemeRules(
        defineTheme({name, components: {card: {base: card}}}),
      ).find(r => r.includes('.astryx-card')) ?? '';

    it('writes each corner of a card radius to the container corner variables, and no logical corner', () => {
      const css = rule('test-corners', {borderRadius: '12px 12px 0 0'});
      expect(css).toContain('border-radius: 12px 12px 0 0');
      expect(css).toContain('--_container-radius-top-left: 12px');
      expect(css).toContain('--_container-radius-top-right: 12px');
      expect(css).toContain('--_container-radius-bottom-right: 0');
      expect(css).toContain('--_container-radius-bottom-left: 0');
      expect(css).toContain('--_container-radius-start-start: initial');
      expect(css).toContain('--_container-radius-end-end: initial');
    });

    it('writes the same corner everywhere for one radius, so a rule it overrides leaves no corner behind', () => {
      const css = rule('test-corners-one', {borderRadius: '32px'});
      expect(css).toContain('--_card-radius: 32px');
      for (const corner of [
        'top-left',
        'top-right',
        'bottom-right',
        'bottom-left',
      ]) {
        expect(css).toContain(`--_container-radius-${corner}: 32px`);
      }
    });

    it('writes a corner longhand to its own corner variable, after the radius it follows', () => {
      const css = rule('test-corners-longhand', {
        borderRadius: '0',
        borderStartStartRadius: '20px',
        borderBottomRightRadius: '6px',
      });
      expect(css).toContain('--_container-radius-start-start: 20px');
      expect(css).not.toContain('--_container-radius-start-start: initial');
      expect(css).toContain('--_container-radius-bottom-right: 6px');
      expect(css).not.toContain('--_container-radius-bottom-right: 0');
    });

    it('writes a dialog radius to the same container corner variables', () => {
      const css =
        generateThemeRules(
          defineTheme({
            name: 'test-corners-dialog',
            components: {dialog: {base: {borderRadius: '0 0 16px 16px'}}},
          }),
        ).find(r => r.includes('.astryx-dialog')) ?? '';
      expect(css).toContain('--_container-radius-bottom-left: 16px');
      expect(css).not.toContain('--_dialog-radius-');
    });

    it('writes no corner variable for a menu, whose rows keep their own corners', () => {
      const css =
        generateThemeRules(
          defineTheme({
            name: 'test-corners-menu',
            components: {
              'dropdown-menu': {base: {borderRadius: '0 0 12px 12px'}},
            },
          }),
        ).find(r => r.includes('.astryx-dropdown-menu')) ?? '';
      expect(css).toContain('--_dropdown-menu-radius: 0 0 12px 12px');
      expect(css).not.toContain('--_container-radius');
      expect(css).not.toContain('--_dropdown-menu-radius-');
    });

    it('writes no card-specific corner variable', () => {
      const css = rule('test-corners-no-host', {borderRadius: '12px 12px 0 0'});
      expect(css).not.toContain('--_card-radius-');
    });

    it('a radius after a corner longhand replaces that corner', () => {
      const css = rule('test-corners-replaced', {
        borderStartStartRadius: '20px',
        borderRadius: '4px',
      });
      expect(css).not.toContain('--_container-radius-start-start: 20px');
      expect(css).toContain('--_container-radius-start-start: initial');
    });

    it('writes no container corner variable for a component that reads one radius', () => {
      const css =
        generateThemeRules(
          defineTheme({
            name: 'test-corners-button',
            components: {button: {base: {borderRadius: '4px 4px 0 0'}}},
          }),
        ).find(r => r.includes('.astryx-button')) ?? '';
      expect(css).toContain('--_button-radius: 4px 4px 0 0');
      expect(css).not.toContain('--_container-radius');
    });
  });

  describe('each inline side of a tab padding', () => {
    const rule = (name: string, tab: Record<string, string>) =>
      generateThemeRules(
        defineTheme({name, components: {tab: {base: tab}}}),
      ).find(r => r.includes('.astryx-tab')) ?? '';

    it('writes one value to both sides', () => {
      const css = rule('test-tab-sides-one', {paddingInline: '16px'});
      expect(css).toContain('padding-inline: 16px');
      expect(css).toContain('--_tab-inset-inline-start: 16px');
      expect(css).toContain('--_tab-inset-inline-end: 16px');
    });

    it('writes each of two values to its own side, and the pair to neither', () => {
      const css = rule('test-tab-sides-two', {paddingInline: '8px 16px'});
      expect(css).toContain('padding-inline: 8px 16px');
      expect(css).toContain('--_tab-inset-inline-start: 8px;');
      expect(css).toContain('--_tab-inset-inline-end: 16px');
      expect(css).not.toMatch(/--_tab-inset-inline[^:]*: 8px 16px/);
    });

    it('writes a unitless zero side as a length, which a calculation can read', () => {
      const css = rule('test-tab-sides-zero', {paddingInline: '0'});
      expect(css).toContain('padding-inline: 0');
      expect(css).toContain('--_tab-inset-inline-start: 0px');
      expect(css).toContain('--_tab-inset-inline-end: 0px');
      const sided = rule('test-tab-sides-zero-start', {
        paddingInline: '0 16px',
        paddingInlineEnd: '0',
      });
      expect(sided).toContain('--_tab-inset-inline-start: 0px');
      expect(sided).toContain('--_tab-inset-inline-end: 0px');
    });

    it('keeps a calculation as one side', () => {
      const css = rule('test-tab-sides-calc', {
        paddingInline: 'calc(4px + 4px) 16px',
      });
      expect(css).toContain('--_tab-inset-inline-start: calc(4px + 4px)');
      expect(css).toContain('--_tab-inset-inline-end: 16px');
    });

    it('writes a side longhand to its own side, after the padding it follows', () => {
      const css = rule('test-tab-sides-longhand', {
        paddingInline: '12px',
        paddingInlineStart: '20px',
      });
      expect(css).toContain('--_tab-inset-inline-start: 20px');
      expect(css).not.toContain('--_tab-inset-inline-start: 12px');
      expect(css).toContain('--_tab-inset-inline-end: 12px');
    });

    it('gives a TabMenu trigger the same sides', () => {
      const css =
        generateThemeRules(
          defineTheme({
            name: 'test-tab-menu-sides',
            components: {'tab-menu': {base: {paddingInline: '8px 16px'}}},
          }),
        ).find(r => r.includes('.astryx-tab-menu')) ?? '';
      expect(css).toContain('--_tab-inset-inline-start: 8px');
      expect(css).toContain('--_tab-inset-inline-end: 16px');
    });

    const rootRule = (name: string, components: Record<string, unknown>) =>
      generateThemeRules(
        defineTheme({
          name,
          components: components as Parameters<
            typeof defineTheme
          >[0]['components'],
        }),
      ).find(r => r.includes('.astryx-tab-list')) ?? '';

    it('writes the base padding to the TabList root too, so its edge follows the tabs', () => {
      const css = rootRule('test-tab-root-sides', {
        tab: {base: {paddingInline: '8px 16px'}},
      });
      expect(css).toContain('--_tab-list-inset-start: 8px');
      expect(css).toContain('--_tab-list-inset-end: 16px');
      expect(css).not.toContain('padding-inline');
    });

    it('writes a side longhand on the base block to that side of the root', () => {
      const css = rootRule('test-tab-root-longhand', {
        tab: {base: {paddingInlineEnd: '10px'}},
      });
      expect(css).toContain('--_tab-list-inset-end: 10px');
      expect(css).not.toContain('--_tab-list-inset-start');
    });

    it('writes a padding shorthand whose left and right match to both sides, and to the root', () => {
      const tabCss = rule('test-tab-shorthand', {padding: '6px 20px'});
      expect(tabCss).toContain('--_tab-inset-inline-start: 20px');
      expect(tabCss).toContain('--_tab-inset-inline-end: 20px');
      const css = rootRule('test-tab-root-shorthand', {
        tab: {base: {padding: '6px 20px 4px'}},
      });
      expect(css).toContain('--_tab-list-inset-start: 20px');
      expect(css).toContain('--_tab-list-inset-end: 20px');
    });

    it('writes no side for a padding whose left and right differ, which flip with the direction', () => {
      const tabCss = rule('test-tab-shorthand-physical', {
        padding: '4px 10px 4px 30px',
      });
      expect(tabCss).not.toContain('--_tab-inset-inline');
      expect(
        rootRule('test-tab-root-physical', {
          tab: {base: {paddingLeft: '30px'}},
        }),
      ).toBe('');
    });

    it('clears the sides when a later physical side follows, so the stop keeps the default inset', () => {
      const css = rule('test-tab-physical-after', {
        padding: '6px 20px',
        paddingRight: '4px',
      });
      expect(css).toContain('padding-right: 4px');
      expect(css).not.toContain('--_tab-inset-inline');
      expect(
        rootRule('test-tab-root-physical-after', {
          tab: {base: {paddingInline: '20px', padding: '6px 4px 6px 20px'}},
        }),
      ).toBe('');
      const later = rule('test-tab-logical-after-physical', {
        paddingLeft: '30px',
        paddingInline: '10px',
      });
      expect(later).toContain('--_tab-inset-inline-start: 10px');
      expect(later).toContain('--_tab-inset-inline-end: 10px');
    });

    it('writes a color-mode block padding to the TabList root under the same mode', () => {
      const rules = generateThemeRules(
        defineTheme({
          name: 'test-tab-root-mode',
          components: {
            tab: {base: {'@dark': {paddingInline: '8px 20px'}}},
          },
        }),
      );
      const rootModeRules = rules.filter(
        r =>
          r.includes('.astryx-tab-list') &&
          r.includes('--_tab-list-inset-start: 8px'),
      );
      expect(rootModeRules.length).toBeGreaterThan(0);
      for (const css of rootModeRules) {
        expect(css).toContain('--_tab-list-inset-end: 20px');
        // Only under a dark-mode condition, never on the resting root.
        expect(css).toMatch(/dark/);
        expect(css).toMatch(/:where\(/);
      }
      // The tab's own rule in the same mode keeps its sides.
      const tabModeRule =
        rules.find(
          r =>
            r.includes('.astryx-tab') &&
            !r.includes('.astryx-tab-list') &&
            r.includes('--_tab-inset-inline-start: 8px'),
        ) ?? '';
      expect(tabModeRule).toContain('--_tab-inset-inline-end: 20px');
    });

    it('leaves the root to the base block: a state or TabMenu padding sets only its own stop', () => {
      const css = rootRule('test-tab-root-state', {
        tab: {selected: {paddingInline: '20px'}},
        'tab-menu': {base: {paddingInline: '16px'}},
      });
      expect(css).toBe('');
    });
  });

  it('reads the inline sides of a padding declaration', () => {
    expect(inlinePaddingSides('paddingInline', '8px 16px')).toEqual({
      start: '8px',
      end: '16px',
    });
    expect(inlinePaddingSides('paddingInline', '4px')).toEqual({
      start: '4px',
      end: '4px',
    });
    expect(inlinePaddingSides('paddingInlineEnd', '2px')).toEqual({end: '2px'});
    expect(inlinePaddingSides('paddingInline', '0 16px')).toEqual({
      start: '0px',
      end: '16px',
    });
    expect(inlinePaddingSides('paddingInlineStart', '-0.0')).toEqual({
      start: '0px',
    });
    expect(inlinePaddingSides('paddingInline', '0.5px')).toEqual({
      start: '0.5px',
      end: '0.5px',
    });
    expect(inlinePaddingSides('paddingInline', '1px 2px 3px')).toBeNull();
    expect(inlinePaddingSides('padding', '4px')).toEqual({
      start: '4px',
      end: '4px',
    });
    expect(inlinePaddingSides('padding', '4px 0')).toEqual({
      start: '0px',
      end: '0px',
    });
    expect(inlinePaddingSides('padding', '1px 2px 3px 2px')).toEqual({
      start: '2px',
      end: '2px',
    });
    expect(inlinePaddingSides('padding', '1px 2px 3px 4px')).toBeNull();
    expect(inlinePaddingSides('paddingLeft', '4px')).toBeNull();
    expect(inlinePaddingSides('padding', '4px 8px')).toEqual({
      start: '8px',
      end: '8px',
    });
  });

  it('reads the corners of a radius as its longhands take them', () => {
    expect(radiusCorners('0 0 6px 6px')).toEqual(['0', '0', '6px', '6px']);
    expect(radiusCorners('4px 8px')).toEqual(['4px', '8px', '4px', '8px']);
    expect(radiusCorners('1px 2px 3px')).toEqual(['1px', '2px', '3px', '2px']);
    expect(radiusCorners('8px 4px / 2px')).toEqual([
      '8px 2px',
      '4px 2px',
      '8px 2px',
      '4px 2px',
    ]);
    expect(radiusCorners('calc(1rem / 2) var(--radius-inner)')).toEqual([
      'calc(1rem / 2)',
      'var(--radius-inner)',
      'calc(1rem / 2)',
      'var(--radius-inner)',
    ]);
    expect(radiusCorners('1px 2px 3px 4px 5px')).toBeNull();
    expect(radiusCorners('1px / 2px / 3px')).toBeNull();
  });

  /** The rule for one selector text, by its start. */
  const ruleAt = (css: string, start: string) => {
    const at = css.indexOf(start);
    return at < 0 ? undefined : css.slice(at, css.indexOf('}', at));
  };

  it('lowers a pseudo-class block like its resting rule: a normal mapping', () => {
    const css = generateThemeCSS(
      defineTheme({
        name: 'pseudo-class-mapping',
        components: {button: {base: {':hover': {borderRadius: '9px'}}}},
      }),
    ).component;
    const hover = ruleAt(css, '.astryx-button:hover');
    expect(hover).toContain('border-radius: 9px');
    expect(hover).toContain('--_button-radius: 9px');
  });

  it('lowers a pseudo-class block like its resting rule: replaces', () => {
    const css = generateThemeCSS(
      defineTheme({
        name: 'pseudo-class-replaces',
        components: {icon: {base: {':hover': {width: '20px'}}}},
      }),
    ).component;
    const hover = ruleAt(css, '.astryx-icon:hover');
    expect(hover).toContain('--_icon-width: 20px');
    expect(hover).not.toMatch(/(^|[\s;])width: 20px/);
  });

  it('lowers a pseudo-class block like its resting rule: container padding', () => {
    const css = generateThemeCSS(
      defineTheme({
        name: 'pseudo-class-container',
        components: {card: {base: {':hover': {padding: '20px'}}}},
      }),
    ).component;
    const hover = ruleAt(css, '.astryx-card:hover');
    expect(hover).toContain('--astryx-card-padding: 20px');
  });

  it('lowers a pseudo-class block on a media surface too', () => {
    const css = generateOnMediaCSS(
      defineTheme({
        name: 'pseudo-class-media',
        onDark: {
          components: {button: {base: {':hover': {borderRadius: '9px'}}}},
        },
      }),
    );
    expect(css).toMatch(/:hover[^{]*\{[^}]*--_button-radius: 9px/);
  });

  it('reports a rejected pseudo-class declaration once, under the name the theme wrote', () => {
    const warnings: string[] = [];
    const css = generateThemeRules(
      defineTheme({
        name: 'pseudo-class-boundary',
        components: {
          icon: {base: {':hover': {width: '20px} .x { color: red'}}},
          button: {base: {':hover': {borderRadius: '9px} .x { color: red'}}},
        },
      }),
      warnings,
    ).join('\n');
    expect(css).not.toContain('.x {');
    expect(warnings.filter(w => w.includes('"width"'))).toHaveLength(1);
    expect(warnings.filter(w => w.includes('"border-radius"'))).toHaveLength(1);
    // No private name reaches the author.
    expect(warnings.join('\n')).not.toMatch(/--_/);
    expect(warnings).toHaveLength(2);
  });

  it('writes a pseudo-element block as authored', () => {
    const css = generateThemeCSS(
      defineTheme({
        name: 'pseudo-element-as-written',
        components: {
          card: {base: {'::before': {padding: '4px'}}},
          icon: {base: {'::after': {width: '2px'}}},
          section: {base: {':after': {padding: '6px'}}},
          button: {base: {':hover::after': {borderRadius: '3px'}}},
        },
      }),
    ).component;
    const before = ruleAt(css, '.astryx-card::before');
    expect(before).toContain('padding: 4px');
    expect(before).not.toContain('--astryx-card-padding');
    const after = ruleAt(css, '.astryx-icon::after');
    expect(after).toContain('width: 2px');
    expect(after).not.toContain('--_icon-width');
    // (A CSS2 one-colon pseudo-element too.)
    const oneColon = ruleAt(css, '.astryx-section:after');
    expect(oneColon).toContain('padding: 6px');
    expect(oneColon).not.toContain('--astryx-section-padding');
    expect(css).toMatch(/:hover[^{]*::after[^{]*\{[^}]*border-radius: 3px/);
    expect(css).not.toContain('--_button-radius: 3px');
  });

  it('emits borderRadius AND internal var for card', () => {
    const theme = defineTheme({
      name: 'test-derived',
      components: {
        card: {
          base: {borderRadius: '32px'},
        },
      },
    });
    const rules = generateThemeRules(theme);
    const cardRule = rules.find(r => r.includes('.astryx-card'));
    expect(cardRule).toBeDefined();
    expect(cardRule).toContain('border-radius: 32px');
    expect(cardRule).toContain('--_card-radius: 32px');
  });

  it('emits borderRadius AND internal var for dropdown-menu', () => {
    const theme = defineTheme({
      name: 'test-derived-dropdown',
      components: {
        'dropdown-menu': {
          base: {borderRadius: '16px'},
        },
      },
    });
    const rules = generateThemeRules(theme);
    const rule = rules.find(r => r.includes('.astryx-dropdown-menu'));
    expect(rule).toBeDefined();
    expect(rule).toContain('border-radius: 16px');
    expect(rule).toContain('--_dropdown-menu-radius: 16px');
  });

  it('emits padding AND internal var for dropdown-menu', () => {
    const theme = defineTheme({
      name: 'test-derived-dropdown-pad',
      components: {
        'dropdown-menu': {
          base: {padding: '8px'},
        },
      },
    });
    const rules = generateThemeRules(theme);
    const rule = rules.find(r => r.includes('.astryx-dropdown-menu'));
    expect(rule).toBeDefined();
    expect(rule).toContain('--_dropdown-menu-padding: 8px');
  });

  it('emits paddingInline AND internal inset var for item', () => {
    // The inset var is what keeps List's isFullBleed cancel in sync with a
    // themed row padding — the padding override alone would move the text
    // while the cancel keeps the default width.
    const theme = defineTheme({
      name: 'test-derived-item',
      components: {
        item: {
          base: {paddingInline: 'var(--spacing-3)'},
          'density:spacious': {paddingInline: 'var(--spacing-4)'},
        },
      },
    });
    const rules = generateThemeRules(theme);
    const baseRule = rules.find(
      r => r.includes('.astryx-item ') || r.includes('.astryx-item {'),
    );
    expect(baseRule).toBeDefined();
    expect(baseRule).toContain('padding-inline: var(--spacing-3)');
    expect(baseRule).toContain('--_item-inset-inline: var(--spacing-3)');
    const spaciousRule = rules.find(r =>
      r.includes('.astryx-item[data-density="spacious"]'),
    );
    expect(spaciousRule).toBeDefined();
    expect(spaciousRule).toContain('--_item-inset-inline: var(--spacing-4)');
  });

  it('emits internal vars for the chat-composer target', () => {
    const theme = defineTheme({
      name: 'test-derived-chat-composer',
      components: {
        'chat-composer': {
          base: {borderRadius: '24px', padding: '12px'},
        },
      },
    });
    const rules = generateThemeRules(theme);
    const rule = rules.find(r => r.includes('.astryx-chat-composer'));
    expect(rule).toBeDefined();
    expect(rule).toMatch(/^\s*border-radius: 24px;/m);
    expect(rule).toMatch(/^\s*padding: 12px;/m);
    expect(rule).toContain('--_chat-composer-radius: 24px');
    expect(rule).toContain('--_chat-composer-padding: 12px');
  });

  it('emits internal var for button borderRadius', () => {
    const theme = defineTheme({
      name: 'test-derived-button',
      components: {
        button: {
          base: {borderRadius: '8px'},
        },
      },
    });
    const rules = generateThemeRules(theme);
    const rule = rules.find(r => r.includes('.astryx-button'));
    expect(rule).toBeDefined();
    expect(rule).toContain('border-radius: 8px');
    expect(rule).toContain('--_button-radius: 8px');
  });

  it('emits direct rules for avatar fallback background, color, and weight', () => {
    const theme = defineTheme({
      name: 'test-avatar-fallback',
      components: {
        'avatar-fallback': {
          base: {
            backgroundColor: 'var(--color-accent-muted)',
            color: 'var(--color-text-secondary)',
            fontWeight: 'var(--font-weight-normal)',
          },
        },
      },
    });
    const rules = generateThemeRules(theme);
    const rule = rules.find(r => r.includes('.astryx-avatar-fallback'));
    expect(rule).toBeDefined();
    expect(rule).toContain('background-color: var(--color-accent-muted)');
    expect(rule).toContain('color: var(--color-text-secondary)');
    expect(rule).toContain('font-weight: var(--font-weight-normal)');
    // These are direct class targets now, not internal derived vars.
    expect(rule).not.toContain('--_avatar-fallback-background');
    expect(rule).not.toContain('--_avatar-fallback-color');
    expect(rule).not.toContain('--_avatar-fallback-font-weight');
  });

  it('emits a direct per-size font-size rule for the avatar fallback target', () => {
    const theme = defineTheme({
      name: 'test-avatar-fallback-size',
      components: {
        'avatar-fallback': {
          'size:sm': {fontSize: '9px'},
        },
      },
    });
    const rules = generateThemeRules(theme);
    const rule = rules.find(r =>
      r.includes('.astryx-avatar-fallback[data-size="sm"]'),
    );
    expect(rule).toBeDefined();
    expect(rule).toContain('font-size: 9px');
    // Direct class target now — no internal derived var.
    expect(rule).not.toContain('--_avatar-fallback-font-size');
  });

  it('does not emit derived vars for components without registry entries', () => {
    const theme = defineTheme({
      name: 'test-no-derived',
      components: {
        badge: {
          base: {borderRadius: '99px'},
        },
      },
    });
    const rules = generateThemeRules(theme);
    const rule = rules.find(r => r.includes('.astryx-badge'));
    expect(rule).toBeDefined();
    expect(rule).toContain('border-radius: 99px');
    // No internal var — badge has no derived registry entry
    expect(rule).not.toContain('--');
  });

  it('container expansion still works for card padding', () => {
    const theme = defineTheme({
      name: 'test-container',
      components: {
        card: {
          base: {padding: '20px'},
        },
      },
    });
    const rules = generateThemeRules(theme);
    const rule = rules.find(r => r.includes('.astryx-card'));
    expect(rule).toBeDefined();
    // Container expansion emits --astryx-card-padding token
    expect(rule).toContain('--astryx-card-padding: 20px');
  });

  it.each([
    [
      'padding',
      'clamp(8px, 2vw, 16px)',
      ['--astryx-card-padding: clamp(8px, 2vw, 16px);'],
    ],
    ['padding', 'max(8px, 2vw)', ['--astryx-card-padding: max(8px, 2vw);']],
    [
      'padding',
      'calc(1px + 2px) min(4px, 1vw)',
      [
        '--astryx-card-padding-block-start: calc(1px + 2px);',
        '--astryx-card-padding-block-end: calc(1px + 2px);',
        '--astryx-card-padding-inline: min(4px, 1vw);',
      ],
    ],
    [
      'paddingBlock',
      'var(--x, 1px 2px)',
      [
        '--astryx-card-padding-block-start: var(--x, 1px 2px);',
        '--astryx-card-padding-block-end: var(--x, 1px 2px);',
      ],
    ],
    [
      'paddingInline',
      'calc(1px + 2px) 4px',
      [
        '--astryx-card-padding-inline-start: calc(1px + 2px);',
        '--astryx-card-padding-inline-end: 4px;',
      ],
    ],
  ])(
    'keeps each %s component whole when it holds spaces: %s',
    (prop, value, declarations) => {
      const theme = defineTheme({
        name: 'test-padding-functions',
        components: {card: {base: {[prop]: value}}},
      });
      const rule = generateThemeRules(theme).find(r =>
        r.includes('.astryx-card'),
      );
      for (const declaration of declarations) {
        expect(rule).toContain(declaration);
      }
    },
  );

  it.each([
    [
      {paddingInlineStart: '4px', paddingInline: ''},
      '--astryx-card-padding-inline-start: 4px;',
    ],
    [
      {paddingBlockStart: '4px', paddingBlock: ''},
      '--astryx-card-padding-block-start: 4px;',
    ],
    [
      {paddingBlockStart: '4px', padding: ''},
      '--astryx-card-padding-block-start: 4px;',
    ],
  ])(
    'keeps the longhands before an empty shorthand: %j',
    (base, declaration) => {
      const theme = defineTheme({
        name: 'test-padding-empty-shorthand',
        components: {card: {base}},
      });
      const rule = generateThemeRules(theme).find(r =>
        r.includes('.astryx-card'),
      );
      expect(rule).toContain(declaration);
    },
  );

  it('emits no padding token for an empty padding value', () => {
    // An empty value has no components, so there is nothing to emit; a
    // `--astryx-card-padding: ;` declaration would be invalid CSS.
    const theme = defineTheme({
      name: 'test-padding-empty',
      components: {card: {base: {padding: ''}}},
    });
    const rule = generateThemeRules(theme).find(r =>
      r.includes('.astryx-card'),
    );
    expect(rule ?? '').not.toContain('--astryx-card-padding');
  });

  it('handles variant-specific derived vars', () => {
    const theme = defineTheme({
      name: 'test-variant-derived',
      components: {
        card: {
          'variant:muted': {borderRadius: '16px'},
        },
      },
    });
    const rules = generateThemeRules(theme);
    const rule = rules.find(r =>
      r.includes('.astryx-card[data-variant="muted"]'),
    );
    expect(rule).toBeDefined();
    expect(rule).toContain('border-radius: 16px');
    expect(rule).toContain('--_card-radius: 16px');
  });

  it('replaces paddingInline with the var for textarea (no raw property)', () => {
    const theme = defineTheme({
      name: 'test-derived-textarea',
      components: {
        'text-area': {
          base: {paddingInline: 'var(--app-input-padding-x)'},
        },
      },
    });
    const rules = generateThemeRules(theme);
    const rule = rules.find(r => r.includes('.astryx-text-area'));
    expect(rule).toBeDefined();
    // Value flows to the inner <textarea> via the var…
    expect(rule).toContain(
      '--_textarea-inline-padding: var(--app-input-padding-x)',
    );
    // …and must NOT land on the flush wrapper, which would re-inset the
    // full-bleed textarea and push the native resize grip off the corner.
    expect(rule).not.toContain('padding-inline: var(--app-input-padding-x)');
  });

  it('lowers onDark and onLight text-area paddingInline to the adaptation leaf', () => {
    const theme = defineTheme({
      name: 'test-media-derived-text-area',
      adaptations: {
        rules: [
          {
            when: {contrast: 'more'},
            value: {
              components: {
                'text-area': {base: {paddingInline: '12px'}},
              },
            },
          },
        ],
      },
      onDark: {
        components: {
          'text-area': {base: {paddingInline: '24px'}},
        },
      },
      onLight: {
        components: {
          'text-area': {base: {paddingInline: '20px'}},
        },
      },
    });

    const adaptationCss = generateAdaptationCSS(theme).component;
    const surfaceCss = generateOnMediaCSS(theme);
    expect(adaptationCss).toContain('--_textarea-inline-padding: 12px');
    expect(surfaceCss).toContain('--_textarea-inline-padding: 24px');
    expect(surfaceCss).toContain('--_textarea-inline-padding: 20px');
    expect(surfaceCss).not.toContain('padding-inline: 24px');
    expect(surfaceCss).not.toContain('padding-inline: 20px');

    const combinedCss = generateThemeCSS(theme).component;
    expect(
      combinedCss.indexOf('--_textarea-inline-padding: 12px'),
    ).toBeLessThan(combinedCss.lastIndexOf('--_textarea-inline-padding: 24px'));
    expect(
      combinedCss.indexOf('--_textarea-inline-padding: 12px'),
    ).toBeLessThan(combinedCss.lastIndexOf('--_textarea-inline-padding: 20px'));
  });

  it('replaces progressbar-mark width/height with vars (no raw properties)', () => {
    const theme = defineTheme({
      name: 'test-derived-progressbar-mark',
      components: {
        'progress-bar-mark': {
          base: {width: '2px', height: '12px'},
        },
      },
    });
    const rules = generateThemeRules(theme);
    const rule = rules.find(r => r.includes('.astryx-progress-bar-mark'));
    expect(rule).toBeDefined();
    expect(rule).toContain('--_progressbar-mark-width: 2px');
    expect(rule).toContain('--_progressbar-mark-height: 12px');
    // Raw dimensions would be a same-element fight with the mark's StyleX,
    // which an unlayered consumer build wins — the vars have no competitor.
    expect(rule).not.toMatch(/[{;]\s*width: 2px/);
    expect(rule).not.toMatch(/[{;]\s*height: 12px/);
  });
});

describe('the room between a control and its label', () => {
  it.each([
    ['checkbox-input', '--_checkbox-input-gap'],
    ['switch-field', '--_switch-field-gap'],
  ])('routes gap on %s to its row (no raw gap on the field)', (target, v) => {
    const theme = defineTheme({
      name: `test-derived-${target}-gap`,
      components: {[target]: {base: {gap: '3px'}}},
    });
    const rule = generateThemeRules(theme).find(r =>
      r.includes(`.astryx-${target}`),
    );
    expect(rule).toBeDefined();
    expect(rule).toContain(`${v}: 3px`);
    // The field also holds the status message: a raw gap there would space
    // the row from the status instead of the box from its label.
    expect(rule).not.toMatch(/[{;]\s*gap: 3px/);
  });
});

describe('brutalist-style derived expansion', () => {
  it('button borderRadius emits --_button-radius for pill shape', () => {
    const theme = defineTheme({
      name: 'test-brutalist',
      radius: {base: 4, multiplier: 0},
      components: {
        button: {
          base: {borderRadius: '9999px'},
        },
      },
    });
    const rules = generateThemeRules(theme);
    const rule = rules.find(r => r.includes('.astryx-button'));
    expect(rule).toContain('border-radius: 9999px');
    expect(rule).toContain('--_button-radius: 9999px');
  });

  it('card padding emits container tokens via derived expansion', () => {
    const theme = defineTheme({
      name: 'test-brutalist-card',
      components: {
        card: {
          base: {padding: '24px'},
        },
      },
    });
    const rules = generateThemeRules(theme);
    const rule = rules.find(r => r.includes('.astryx-card'));
    expect(rule).toBeDefined();
    expect(rule).toContain('--astryx-card-padding: 24px');
  });

  it('dropdown-menu borderRadius + padding emit both derived vars', () => {
    const theme = defineTheme({
      name: 'test-brutalist-dropdown',
      components: {
        'dropdown-menu': {
          base: {borderRadius: '0px', padding: '4px'},
        },
      },
    });
    const rules = generateThemeRules(theme);
    const rule = rules.find(r => r.includes('.astryx-dropdown-menu'));
    expect(rule).toBeDefined();
    expect(rule).toContain('border-radius: 0px');
    expect(rule).toContain('--_dropdown-menu-radius: 0px');
    expect(rule).toContain('--_dropdown-menu-padding: 4px');
  });
});

describe('physical padding longhands', () => {
  const ruleFor = (
    component: string,
    base: Record<string, string>,
    name = 'test-physical-padding',
  ) =>
    generateThemeRules(
      defineTheme({name, components: {[component]: {base}}}),
    ).find(r => r.includes(`.astryx-${component}`));

  // `padding-top`/`padding-bottom` ARE the block edges in every horizontal
  // writing mode, so the expansion can normalize them with no direction
  // assumption. Without that, the padding lands raw on the element and the
  // component's internals — the NumberInput stepper column, container bleed —
  // read the default instead of what the theme set.
  it.each([
    ['paddingTop', {paddingTop: '14px'}, 'block-start'],
    ['paddingBottom', {paddingBottom: '14px'}, 'block-end'],
  ])('routes %s through the container expansion', (_label, base, edge) => {
    const rule = ruleFor('card', base);
    expect(rule).toContain(`--astryx-card-padding-${edge}: 14px`);
    expect(rule).not.toMatch(/[{;]\s*padding-(top|bottom):/);
  });

  it('normalizes both block edges together, asymmetrically', () => {
    const rule = ruleFor('number-input', {
      paddingTop: '14px',
      paddingBottom: '6px',
    });
    expect(rule).toContain('--astryx-number-input-padding-block-start: 14px');
    expect(rule).toContain('--astryx-number-input-padding-block-end: 6px');
  });

  it.each(['card', 'dialog', 'section', 'number-input'])(
    'reaches %s, which expands its padding',
    component => {
      expect(ruleFor(component, {paddingTop: '14px'})).toContain(
        `--astryx-${component}-padding-block-start: 14px`,
      );
    },
  );

  // THE RTL GUARD. `paddingLeft` is inline-start in LTR and inline-end in RTL,
  // and the tokens are consumed by logical properties, so mapping it would
  // silently move the padding to the other edge in RTL. It stays physical —
  // which is what the author wrote — and does not reach the tokens.
  it('leaves the direction-relative inline pair physical', () => {
    const rule = ruleFor('card', {paddingLeft: '20px', paddingRight: '8px'});
    expect(rule).toContain('padding-left: 20px');
    expect(rule).toContain('padding-right: 8px');
    expect(rule).not.toContain('--astryx-card-padding-inline');
  });

  it('expands the block edges while leaving left physical', () => {
    const rule = ruleFor('card', {paddingTop: '14px', paddingLeft: '20px'});
    expect(rule).toContain('--astryx-card-padding-block-start: 14px');
    expect(rule).toContain('padding-left: 20px');
  });

  // The shorthand-plus-override case was the worst one: the tokens carried
  // 10px while the element painted 14px on top, so every internal compensated
  // by the wrong amount.
  it('lets a physical longhand override the shorthand per edge', () => {
    const rule = ruleFor('card', {padding: '10px', paddingTop: '14px'});
    expect(rule).toContain('--astryx-card-padding-block-start: 14px');
    expect(rule).toContain('--astryx-card-padding-block-end: 10px');
    expect(rule).toContain('--astryx-card-padding-inline: 10px');
    expect(rule).not.toMatch(/[{;]\s*padding(-top)?:/);
  });

  // A `vars` entry carries one value for the whole box, so a single physical
  // edge must not feed it — only the container expansion takes these.
  it('does not feed a single edge to a whole-box derived var', () => {
    const rule = ruleFor('dropdown-menu', {paddingTop: '14px'});
    expect(rule).toContain('padding-top: 14px');
    expect(rule).not.toContain('--_dropdown-menu-padding');
  });
});

describe('canonical theme targets', () => {
  // Removed aliases still pass through the generic CSS generator, but they no
  // longer receive canonical derived-variable expansion.
  it('expands derived vars only for canonical target keys', () => {
    const rules = (component: string, styles: Record<string, string>) =>
      generateThemeRules(
        defineTheme({
          name: `test-target-${component}`,
          components: {[component]: {base: styles}},
        }),
      ).join('\n');

    const hoverCard = rules('hover-card', {borderRadius: '9px'});
    expect(hoverCard).toContain('.astryx-hover-card');
    expect(hoverCard).toContain('--_hovercard-radius: 9px');
    expect(rules('hovercard', {borderRadius: '9px'})).not.toContain(
      '--_hovercard-radius: 9px',
    );

    const textArea = rules('text-area', {paddingInline: '11px'});
    expect(textArea).toContain('.astryx-text-area');
    expect(textArea).toContain('--_textarea-inline-padding: 11px');
    expect(rules('textarea', {paddingInline: '11px'})).not.toContain(
      '--_textarea-inline-padding: 11px',
    );

    const mark = rules('progress-bar-mark', {width: '3px'});
    expect(mark).toContain('.astryx-progress-bar-mark');
    expect(mark).toContain('--_progressbar-mark-width: 3px');
    expect(rules('progressbar-mark', {width: '3px'})).not.toContain(
      '--_progressbar-mark-width: 3px',
    );
  });
});

describe('data visualization tokens', () => {
  const scopeBlock = (theme: Parameters<typeof generateThemeRules>[0]) =>
    generateThemeRules(theme).find(r => r.includes(':scope'));

  it('leaves canonical defaults out of a theme scope block', () => {
    // A scope block that re-declared them would shadow a parent theme's
    // override in every nested <Theme>, which no other token family does.
    expect(scopeBlock(defineTheme({name: 'data-bare'}))).toBeUndefined();
  });

  it("puts only the theme's own data token in its scope block", () => {
    const block = scopeBlock(
      defineTheme({
        name: 'data-override',
        tokens: {'--color-data-categorical-blue': ['#123456', '#654321']},
      }),
    )!;

    expect(block).toContain(
      '--color-data-categorical-blue: light-dark(#123456, #654321);',
    );
    expect(block.match(/--color-data-/g)).toHaveLength(1);
    expect(block).not.toContain('--color-data-categorical-orange');
  });

  it('keeps canonical defaults out of the theme stylesheet', () => {
    // The public StyleX dataVars group owns canonical CSS defaults; this
    // generator serializes only values explicitly authored by the theme.
    const {component, prose} = generateThemeCSS(
      defineTheme({name: 'data-css'}),
    );

    expect(component).not.toContain('--color-data-');
    expect(prose).not.toContain('--color-data-');
  });

  it('keeps generateThemeCSS to its two scoped blocks', () => {
    // Canonical defaults come from public StyleX output, not a third theme
    // generator block.
    expect(
      Object.keys(generateThemeCSS(defineTheme({name: 'data-shape'}))).sort(),
    ).toEqual(['component', 'prose']);
  });
});

describe('declaration assembly keeps values as values', () => {
  /** Run the full runtime generator, collecting every dropped declaration. */
  function generate(theme: DefinedTheme) {
    const diagnostics: string[] = [];
    const {component, prose} = generateThemeCSS(theme, diagnostics);
    return {css: component + prose, component, prose, diagnostics};
  }

  /**
   * Every path a consumer-supplied declaration can take into the stylesheet.
   * `build` places `value` on that path; `emitted` is the exact declaration
   * text the path writes for it; `property`/`location` are what a diagnostic
   * for it must carry.
   */
  const paths: {
    label: string;
    property: string;
    location: string;
    build: (value: string) => DefinedTheme;
    emitted: (value: string) => string;
  }[] = [
    {
      label: 'root tokens',
      property: '--color-accent',
      location: 'tokens',
      build: value =>
        defineTheme({name: 'brand', tokens: {'--color-accent': value}}),
      emitted: value => `--color-accent: ${value};`,
    },
    {
      label: 'theme-local tokens',
      property: '--brand-accent',
      location: 'localTokens',
      build: value =>
        defineTheme({name: 'brand', localTokens: {'--brand-accent': value}}),
      emitted: value => `--brand-accent: ${value};`,
    },
    {
      label: 'tokens inherited from a base theme',
      property: '--color-accent',
      location: 'tokens',
      build: value =>
        defineTheme({
          name: 'child',
          extends: defineTheme({
            name: 'base',
            tokens: {'--color-accent': value},
          }),
        }),
      emitted: value => `--color-accent: ${value};`,
    },
    {
      label: 'component variant',
      property: 'background-color',
      location: 'components.button["variant:secondary"]',
      build: value =>
        defineTheme({
          name: 'brand',
          components: {
            button: {'variant:secondary': {backgroundColor: value}},
          },
        }),
      emitted: value => `background-color: ${value};`,
    },
    {
      label: 'component variant inherited from a base theme',
      property: 'background-color',
      location: 'components.button["variant:secondary"]',
      build: value =>
        defineTheme({
          name: 'child',
          extends: defineTheme({
            name: 'base',
            components: {
              button: {'variant:secondary': {backgroundColor: value}},
            },
          }),
        }),
      emitted: value => `background-color: ${value};`,
    },
    {
      label: 'component pseudo block',
      property: 'background-color',
      location: 'components.button["variant:secondary"][":hover"]',
      build: value =>
        defineTheme({
          name: 'brand',
          components: {
            button: {'variant:secondary': {':hover': {backgroundColor: value}}},
          },
        }),
      emitted: value => `background-color: ${value};`,
    },
    {
      label: 'onDark tokens',
      property: '--color-accent',
      location: 'onDark.tokens',
      build: value =>
        defineTheme({
          name: 'brand',
          onDark: {tokens: {'--color-accent': value}},
        }),
      emitted: value => `--color-accent: ${value};`,
    },
    {
      label: 'onLight component variant',
      property: 'background-color',
      location: 'onLight.components.button["variant:secondary"]',
      build: value =>
        defineTheme({
          name: 'brand',
          onLight: {
            components: {
              button: {'variant:secondary': {backgroundColor: value}},
            },
          },
        }),
      emitted: value => `background-color: ${value};`,
    },
    {
      label: 'onDark component pseudo block',
      property: 'background-color',
      location: 'onDark.components.button["variant:secondary"][":hover"]',
      build: value =>
        defineTheme({
          name: 'brand',
          onDark: {
            components: {
              button: {
                'variant:secondary': {':hover': {backgroundColor: value}},
              },
            },
          },
        }),
      emitted: value => `background-color: ${value};`,
    },
    {
      label: 'adaptation tokens',
      property: '--color-accent',
      location: 'adaptations[0].tokens',
      build: value =>
        defineTheme({
          name: 'brand',
          adaptations: {
            rules: [
              {
                when: {pointer: 'coarse'},
                value: {tokens: {'--color-accent': value}},
              },
            ],
          },
        }),
      emitted: value => `--color-accent: ${value};`,
    },
    {
      label: 'adaptation component variant',
      property: 'background-color',
      location: 'adaptations[1].components.button["variant:secondary"]',
      build: value =>
        defineTheme({
          name: 'brand',
          adaptations: {
            rules: [
              {
                when: {pointer: 'fine'},
                value: {tokens: {'--spacing-4': '12px'}},
              },
              {
                when: {pointer: 'coarse'},
                value: {
                  components: {
                    button: {'variant:secondary': {backgroundColor: value}},
                  },
                },
              },
            ],
          },
        }),
      emitted: value => `background-color: ${value};`,
    },
  ];

  /** Valid CSS a browser keeps inside one declaration. */
  const preserved: [string, string][] = [
    ['a color-mix()', 'color-mix(in oklch, #FF00FF 80%, white)'],
    ['a gradient', 'linear-gradient(135deg, #FF00FF 0%, #00FFFF 100%)'],
    ['calc()', 'calc(100% - 24px)'],
    ['light-dark()', 'light-dark(#fff, #111)'],
    ['a quoted font stack', "'Inter Var', ui-sans-serif, system-ui"],
    [
      'a data: URI (semicolon inside url())',
      'url(data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==)',
    ],
    ['an uppercase URL()', 'URL(data:image/svg+xml;base64,PHN2Zz4=)'],
    [
      'a quoted url() carrying a semicolon',
      'url("data:image/svg+xml;utf8,<svg/>")',
    ],
    ['an escaped identifier', 'Gill\\ Sans, serif'],
    ['a closed comment with a semicolon inside', 'red /* ; } */'],
    ['a semicolon inside a string', '"a;b"'],
    ['an escaped quote inside a string', '"a\\" ; b"'],
    ['quoted braces', '"} body { color: red }"'],
    ['important', 'red !important'],
    ['nested functions', 'var(--fallback, calc(1px + 2px))'],
    ['CRLF string continuation', '"a\\\r\nb"'],
    ['closed comment with a control character', 'red /* \u0001 ; } */'],
    [
      'balanced brackets and parentheses',
      '[full-start] minmax(0, 1fr) [full-end]',
    ],
  ];

  /** Values a browser reads as the end of the declaration or rule. */
  const rejected: [string, string, string][] = [
    [
      'an unquoted semicolon adds a declaration',
      'red; background-image: url(https://example.com/leak)',
      ';',
    ],
    [
      'an unquoted brace closes the rule',
      'red } input[value^="a"] { background: url(https://example.com/leak?a) ',
      '}',
    ],
    [
      'an unquoted brace opens a block',
      'red { background: url(https://example.com/leak) }',
      '{',
    ],
    [
      'an escaped quote is not a string opener',
      '\\"; background: url(https://example.com/leak); "',
      ';',
    ],
    [
      'an unclosed comment swallows the rule',
      'red /* https://example.com/leak',
      'comment',
    ],
    [
      'an unclosed string swallows the rule',
      '"https://example.com/leak',
      'string',
    ],
    [
      'an unclosed url() swallows the rule',
      'url(https://example.com/leak',
      'url(',
    ],
    [
      'an unclosed paren swallows the rule',
      'calc(1px + var(--example.com/leak)',
      '(',
    ],
    [
      'an unbalanced closer',
      'red) ; background: url(https://example.com/leak)',
      ')',
    ],
    ['a bad url', 'url(https://example.com/leak a)', 'bad url'],
    [
      'a trailing backslash escapes the terminator',
      'https://example.com/leak\\',
      'backslash',
    ],
  ];

  describe.each(paths)('$label', path => {
    it.each(preserved)('emits %s byte-identically', (_label, value) => {
      const {css, diagnostics} = generate(path.build(value));
      expect(css).toContain(path.emitted(value));
      expect(diagnostics).toEqual([]);
    });

    it.each(rejected)('drops a value where %s', (_label, value, reason) => {
      const {css, diagnostics} = generate(path.build(value));
      expect(css).not.toContain('example.com');
      expect(css).not.toContain('leak');
      expect(diagnostics).toHaveLength(1);
      expect(diagnostics[0]).toContain(`"${path.property}"`);
      expect(diagnostics[0]).toContain(path.location);
      expect(diagnostics[0]).toContain(reason);
    });
  });

  it('keeps a vendor-prefixed property name', () => {
    const {css, diagnostics} = generate(
      defineTheme({
        name: 'brand',
        components: {
          button: {
            'variant:secondary': {
              WebkitLineClamp: '2',
              MozOsxFontSmoothing: 'grayscale',
            },
          },
        },
      }),
    );
    expect(css).toContain('-webkit-line-clamp: 2;');
    expect(css).toContain('-moz-osx-font-smoothing: grayscale;');
    expect(diagnostics).toEqual([]);
  });

  it('drops a property name that is not a property name', () => {
    const {css, diagnostics} = generate(
      defineTheme({
        name: 'brand',
        tokens: {
          '--x:red} body{color:blue': 'red',
        } as Record<string, string>,
      }),
    );
    expect(css).not.toContain('body{color:blue');
    expect(css).not.toContain('body {');
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toContain('"--x:red} body{color:blue" in tokens');
    expect(diagnostics[0]).toContain('identifier');
  });

  it('keeps prose rules intact when a typed token carries a payload', () => {
    // Prose rules reference the token through var(), so the payload never
    // reaches them; the token block drops it and the :where(p) rule stays.
    const {css, prose, diagnostics} = generate(
      defineTheme({
        name: 'brand',
        tokens: {
          '--text-body-size': '1rem; } body { background: url(x) ',
        },
      }),
    );
    expect(css).not.toContain('background: url(x)');
    expect(css).not.toContain('body {');
    expect(prose).toContain('font-size: var(--text-body-size);');
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toContain('"--text-body-size" in tokens');
  });

  it('falls back to the token weight when an authored Heading weight cannot stay a declaration', () => {
    const payload = '700; } body { background: url(https://example.com/leak) ';
    const {css, diagnostics} = generate(
      defineTheme({
        name: 'brand',
        components: {heading: {'weight:bold': {fontWeight: payload}}},
      }),
    );
    expect(css).not.toContain('example.com');
    expect(css).toContain(
      '.astryx-heading[data-weight="bold"] { font-weight: var(--font-weight-bold); }',
    );
    // Reported once, where the authored rule's own declarations are emitted.
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toContain(
      '"font-weight" in components.heading["weight:bold"]',
    );
  });

  it('falls back to the token weight when an inherited Heading weight cannot stay a declaration', () => {
    const payload = '700; } body { background: url(https://example.com/leak) ';
    const {css} = generate(
      defineTheme({
        name: 'brand',
        tokens: KEEPS_SIDE,
        components: {heading: {'weight:bold': {fontWeight: payload}}},
        onDark: {components: {heading: {'level:1': {fontSize: '2rem'}}}},
      }),
    );
    expect(css).not.toContain('example.com');
    expect(css).toContain(
      ':is(:is([data-astryx-media="dark"], [data-astryx-media="inverted"])) :is(.astryx-heading[data-weight="bold"]) { font-weight: var(--font-weight-bold); }',
    );
  });

  it('a dropped container padding still leaves the rest of the rule intact', () => {
    const {css, diagnostics} = generate(
      defineTheme({
        name: 'brand',
        components: {
          card: {
            base: {
              padding:
                '16px; } body { background: url(https://example.com/leak) ',
              borderRadius: '8px',
            },
          },
        },
      }),
    );
    expect(css).not.toContain('example.com');
    expect(css).toContain('border-radius: 8px;');
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toContain('"padding" in components.card["base"]');
    expect(css).not.toContain('--astryx-card-padding');
  });

  it('warns on the console only when no warning collector is given', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const theme = defineTheme({
      name: 'brand',
      tokens: {
        '--color-accent': 'red; background: url(https://example.com/leak)',
      },
    });

    const plainCSS = generateThemeCSS(theme);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        '[astryx theme] dropped "--color-accent" in tokens',
      ),
    );

    warn.mockClear();
    const diagnostics: string[] = ['earlier build warning'];
    const before = JSON.stringify(theme);
    expect(generateThemeCSS(theme, diagnostics)).toEqual(plainCSS);
    expect(JSON.stringify(theme)).toBe(before);
    expect(warn).not.toHaveBeenCalled();
    expect(diagnostics).toHaveLength(2);
    expect(diagnostics[0]).toBe('earlier build warning');
    expect(diagnostics[1]).toContain('dropped "--color-accent" in tokens');
    warn.mockRestore();
  });

  it('every shipped generator entry point appends to the warning collector', () => {
    const theme = defineTheme({
      name: 'brand',
      tokens: {
        '--color-accent': 'red; background: url(https://example.com/leak)',
      },
      onDark: {
        tokens: {
          '--color-accent': 'red; background: url(https://example.com/dark)',
        },
      },
      adaptations: {
        rules: [
          {
            when: {pointer: 'coarse'},
            value: {
              tokens: {
                '--color-accent':
                  'red; background: url(https://example.com/coarse)',
              },
            },
          },
        ],
      },
    });
    const seen: string[] = [];
    expect(generateThemeRules(theme, seen).join('')).not.toContain(
      'example.com',
    );
    expect(generateOnMediaCSS(theme, seen)).not.toContain('example.com');
    expect(generateAdaptationCSS(theme, seen).component).not.toContain(
      'example.com',
    );
    expect(seen).toEqual([
      expect.stringContaining('in tokens:'),
      expect.stringContaining('in onDark.tokens:'),
      expect.stringContaining('in adaptations[0].tokens:'),
    ]);
  });
});

describe('a media surface that flips with the page', () => {
  const surfaces = (tokens: Record<string, [string, string]>) =>
    generateOnMediaCSS(defineTheme({name: 'flip', tokens}));

  it("writes the light side's rules for a dark page when an inverted surface flips", () => {
    const css = surfaces({
      '--color-background-inverted': ['#0a1317', '#f4f0e8'],
      '--color-on-dark': ['#ffffff', '#ffffff'],
      '--color-on-light': ['#111111', '#111111'],
    });
    expect(css).toContain(
      ':where(:scope[data-theme="dark"]) [data-astryx-media-dark-page="light"]',
    );
    expect(css).toMatch(
      /@media \(prefers-color-scheme: dark\) \{\n {2}[^{]*\[data-astryx-media-dark-page="light"\]/,
    );
  });

  it("marks a surface inverted with the side the theme's inverted fill takes in each page mode", () => {
    const flips = generateThemeCSS(
      defineTheme({
        name: 'inverted-flips',
        tokens: {
          '--color-background-inverted': ['#0a1317', '#f4f0e8'],
          '--color-on-dark': ['#ffffff', '#ffffff'],
          '--color-on-light': ['#111111', '#111111'],
        },
      }),
    ).component;
    // Dark on a light page, outside a dark surface...
    expect(flips).toContain(
      '[data-astryx-media="inverted"]:where(:not([data-astryx-media="dark"] *))',
    );
    // ...and light on a dark page, outside a light surface.
    expect(flips).toContain(
      ':is([data-astryx-media-dark-page="light"], [data-astryx-media="inverted"]:where(:not([data-astryx-media="light"] *)))',
    );
    const keeps = generateThemeCSS(
      defineTheme({name: 'inverted-keeps', tokens: KEEPS_SIDE}),
    ).component;
    expect(keeps).toContain(
      ':is([data-astryx-media="dark"], [data-astryx-media="inverted"])',
    );
    const unread = generateThemeCSS(
      defineTheme({
        name: 'inverted-unread',
        tokens: {'--color-background-inverted': 'var(--app-fill)'},
      }),
    ).component;
    expect(unread).not.toContain('[data-astryx-media="inverted"]');
    // A flipping theme with its own dark-side component rules writes them for
    // the marked surface too, on a light page, where the fill is dark.
    const flipsWithRules = generateThemeCSS(
      defineTheme({
        name: 'inverted-flips-rules',
        tokens: {
          '--color-background-inverted': ['#0a1317', '#f4f0e8'],
          '--color-on-dark': ['#ffffff', '#ffffff'],
          '--color-on-light': ['#111111', '#111111'],
        },
        onDark: {components: {button: {base: {backgroundColor: '#123456'}}}},
      }),
    ).component;
    const darkRules = flipsWithRules
      .split('}')
      .filter(rule => rule.includes('background-color: #123456'));
    expect(darkRules.length).toBeGreaterThan(0);
    // Every form of the dark side's rule, the unflipped one included, names
    // the marked surface beside the dark one.
    expect(
      darkRules.every(rule =>
        rule.includes(
          ':is([data-astryx-media="dark"], [data-astryx-media="inverted"]',
        ),
      ),
    ).toBe(true);
    // A theme that colors the tooltip itself keeps its colors: a fill...
    const ownFill = generateThemeCSS(
      defineTheme({
        name: 'inverted-own-tooltip-fill',
        tokens: KEEPS_SIDE,
        components: {
          tooltip: {base: {backgroundColor: '#f9bc43', color: '#183508'}},
        },
      }),
    ).component;
    expect(ownFill).not.toContain('[data-astryx-media="inverted"]');
    // So does one that sets only the tooltip's text color, or a text role.
    for (const base of [
      {color: '#1d1d1f'},
      {'--color-text-primary': 'currentColor'},
    ] as Record<string, string>[]) {
      const ownText = generateThemeCSS(
        defineTheme({
          name: 'inverted-own-tooltip-text',
          tokens: KEEPS_SIDE,
          components: {tooltip: {base}},
        }),
      ).component;
      expect(ownText).not.toContain('[data-astryx-media="inverted"]');
    }
    // Where no side rule matches the marked surface, a color-mode block reaches
    // inside it.
    const ownWithBlock = generateThemeCSS(
      defineTheme({
        name: 'inverted-own-tooltip-block',
        tokens: KEEPS_SIDE,
        components: {
          tooltip: {base: {color: '#ffd166'}},
          text: {base: {'@dark': {fontSize: '22px'}}},
        },
      }),
    ).component;
    expect(ownWithBlock).toContain(
      ':where(:not(:scope [data-astryx-media]:not([data-astryx-media="inverted"]) *))',
    );
    expect(ownWithBlock).not.toContain(
      ':where(:not(:scope [data-astryx-media] *))',
    );
    // A tooltip rule that colors nothing keeps the match.
    const sizeOnly = generateThemeCSS(
      defineTheme({
        name: 'inverted-tooltip-size',
        tokens: KEEPS_SIDE,
        components: {tooltip: {base: {borderRadius: '4px'}}},
      }),
    ).component;
    expect(sizeOnly).toContain('[data-astryx-media="inverted"]');
  });

  it('draws a root color-mode block by the side a flipped surface takes on a dark page', () => {
    const css = generateThemeCSS(
      defineTheme({
        name: 'flip-modes',
        tokens: {
          '--color-background-inverted': ['#0a1317', '#f4f0e8'],
          '--color-on-dark': ['#ffffff', '#ffffff'],
          '--color-on-light': ['#111111', '#111111'],
        },
        components: {
          button: {
            base: {
              '@dark': {color: '#fafafa'},
              '@light': {color: '#121212'},
            },
          },
        },
      }),
    ).component;
    const rules = css.split('}').map(rule => rule.trim());
    const flipped =
      ':scope[data-theme="dark"] :is([data-astryx-media-dark-page="light"], [data-astryx-media="inverted"]:where(:not([data-astryx-media="light"] *))) *';
    // Inside the flipped surface on a dark page the light block applies...
    expect(
      rules.some(
        rule =>
          rule.includes(`:where(${flipped}`) && rule.includes('color: #121212'),
      ),
    ).toBe(true);
    // ...and the dark block's nearest-surface rule leaves it out there.
    expect(
      rules.some(
        rule =>
          rule.includes(`:where(:not(${flipped}`) &&
          rule.includes('color: #fafafa'),
      ),
    ).toBe(true);
  });

  it("leaves the light-page side's overrides out of a surface a dark page flips", () => {
    const css = generateOnMediaCSS(
      defineTheme({
        name: 'flip-scope',
        tokens: {
          '--color-background-inverted': ['#0a1317', '#f4f0e8'],
          '--color-on-dark': ['#ffffff', '#ffffff'],
          '--color-on-light': ['#111111', '#111111'],
        },
        onDark: {
          components: {button: {base: {backgroundColor: '#000000'}}},
        },
      }),
    );
    const rules = css.split('}').map(rule => rule.trim());
    const fill = rules.filter(rule =>
      rule.includes('background-color: #000000'),
    );
    expect(fill.length).toBeGreaterThan(0);
    // Each dark-side fill rule leaves out a surface a dark page flips light.
    for (const rule of fill) {
      expect(rule).toContain(
        ':where(:not(:scope[data-theme="dark"] [data-astryx-media-dark-page="light"]',
      );
    }
  });

  it('writes no dark-page rules when every inverted surface keeps its side', () => {
    const css = surfaces({
      '--color-background-inverted': ['#0a1317', '#0a1317'],
      '--color-background-error-inverted': ['#a8071e', '#a8071e'],
      '--color-on-dark': ['#ffffff', '#ffffff'],
      '--color-on-light': ['#111111', '#111111'],
    });
    expect(css).not.toContain('data-astryx-media-dark-page');
  });
});

describe('Text size font sizes in later adaptation and media-surface blocks', () => {
  const REDUCE = '(prefers-reduced-motion: reduce)';
  const MORE = '(prefers-contrast: more)';

  /**
   * The font size the cascade gives `<Text type size>` in a model of the
   * theme's component CSS: the media queries that match, and whether the text
   * sits in a dark media surface, on a light page. A media-surface rule
   * outweighs a rule without one; between equal weights the later rule wins.
   * Color-mode blocks and dark-page copies are out of the model.
   */
  function textFontSize(
    css: string,
    {
      type,
      size,
      media,
      inDarkSurface = false,
    }: {type: string; size: string; media: string[]; inDarkSurface?: boolean},
  ): string | undefined {
    const active = new Set([
      'not all and (prefers-color-scheme: dark)',
      ...media,
    ]);
    const heads: string[] = [];
    let best: {weight: number; value: string} | undefined;
    let i = 0;
    while (i < css.length) {
      const open = css.indexOf('{', i);
      const close = css.indexOf('}', i);
      if (close !== -1 && (open === -1 || close < open)) {
        heads.pop();
        i = close + 1;
        continue;
      }
      if (open === -1) {
        break;
      }
      const head = css.slice(i, open).trim();
      if (head.startsWith('@')) {
        heads.push(head);
        i = open + 1;
        continue;
      }
      const end = css.indexOf('}', open);
      const body = css.slice(open + 1, end);
      i = end + 1;
      const applies = heads
        .filter(h => h.startsWith('@media '))
        .every(h => active.has(h.slice('@media '.length).trim()));
      const value = [...body.matchAll(/font-size:\s*([^;]+);/g)].at(-1)?.[1];
      if (!applies || value === undefined) {
        continue;
      }
      for (const selector of splitSelectorList(head)) {
        // A dark surface's rule on a light page starts with that surface (its
        // dark-page guard sits in a :where). Any other selector that names a
        // surface, a color mode or the scheme is out of the model.
        const inSurface = selector.startsWith(':is([data-astryx-media="dark"]');
        if (
          !inSurface &&
          /data-astryx-media|data-theme|scheme/.test(selector)
        ) {
          continue;
        }
        if (inSurface && !inDarkSurface) {
          continue;
        }
        const target = [`[data-size="${size}"]`, `[data-type="${type}"]`];
        const tail = selector.replace(/\)+$/, '');
        if (
          !selector.includes('.astryx-text') ||
          !target.some(t => tail.endsWith(t))
        ) {
          continue;
        }
        const weight = inSurface ? 1 : 0;
        if (best === undefined || weight >= best.weight) {
          best = {weight, value: value.trim()};
        }
      }
    }
    return best?.value;
  }

  function splitSelectorList(list: string): string[] {
    const out: string[] = [];
    let depth = 0;
    let start = 0;
    for (let k = 0; k < list.length; k += 1) {
      const c = list[k];
      if (c === '(') {
        depth += 1;
      } else if (c === ')') {
        depth -= 1;
      } else if (c === ',' && depth === 0) {
        out.push(list.slice(start, k).trim());
        start = k + 1;
      }
    }
    out.push(list.slice(start).trim());
    return out;
  }

  // Reads a side's own selectors.
  const supportingXsm = (css: string, media: string[], inDarkSurface = false) =>
    textFontSize(stripInvertedAlias(css), {
      type: 'supporting',
      size: 'xsm',
      media,
      inDarkSurface,
    });

  it("keeps an adaptation's size font size when a later adaptation restyles the type", () => {
    const css = generateThemeCSS(
      defineTheme({
        name: 'size-later-adapt',
        components: {text: {'size:xsm': {fontSize: '9px'}}},
        adaptations: {
          rules: [
            {
              when: {motion: 'reduce'},
              value: {components: {text: {'size:xsm': {fontSize: '11px'}}}},
            },
            {
              when: {contrast: 'more'},
              value: {
                components: {text: {'type:supporting': {fontSize: '20px'}}},
              },
            },
          ],
        },
      }),
    ).component;
    expect(supportingXsm(css, [REDUCE, MORE])).toBe('11px');
    expect(supportingXsm(css, [MORE])).toBe('9px');
    expect(supportingXsm(css, [REDUCE])).toBe('11px');
    expect(supportingXsm(css, [])).toBe('9px');
  });

  it('lets the later of two adaptations that set a size font size win', () => {
    const css = generateThemeCSS(
      defineTheme({
        name: 'size-two-adapt',
        components: {text: {'type:supporting': {fontSize: '20px'}}},
        adaptations: {
          rules: [
            {
              when: {motion: 'reduce'},
              value: {components: {text: {'size:xsm': {fontSize: '11px'}}}},
            },
            {
              when: {contrast: 'more'},
              value: {components: {text: {'size:xsm': {fontSize: '13px'}}}},
            },
          ],
        },
      }),
    ).component;
    expect(supportingXsm(css, [REDUCE, MORE])).toBe('13px');
    expect(supportingXsm(css, [REDUCE])).toBe('11px');
    expect(supportingXsm(css, [MORE])).toBe('13px');
    expect(supportingXsm(css, [])).toBe('var(--font-size-xs)');
  });

  it("keeps an adaptation's size font size inside a media surface that restyles the type", () => {
    const css = generateThemeCSS(
      defineTheme({
        name: 'size-surface-adapt',
        components: {text: {'size:xsm': {fontSize: '9px'}}},
        onDark: {
          components: {text: {'type:supporting': {fontSize: '20px'}}},
        },
        adaptations: {
          rules: [
            {
              when: {motion: 'reduce'},
              value: {components: {text: {'size:xsm': {fontSize: '11px'}}}},
            },
          ],
        },
      }),
    ).component;
    expect(supportingXsm(css, [REDUCE], true)).toBe('11px');
    expect(supportingXsm(css, [], true)).toBe('9px');
    expect(supportingXsm(css, [REDUCE])).toBe('11px');
  });

  it("keeps an adaptation's dark-only size font size inside a dark surface that restyles the type", () => {
    const css = generateThemeCSS(
      defineTheme({
        name: 'size-surface-adapt-mode',
        components: {text: {'size:xsm': {fontSize: '9px'}}},
        onDark: {
          components: {text: {'type:supporting': {fontSize: '20px'}}},
        },
        adaptations: {
          rules: [
            {
              when: {motion: 'reduce'},
              value: {
                components: {
                  text: {'size:xsm': {'@dark': {fontSize: '13px'}}},
                },
              },
            },
          ],
        },
      }),
    ).component;
    // A dark surface fixes the mode, so the adaptation's dark size applies.
    expect(supportingXsm(css, [REDUCE], true)).toBe('13px');
    expect(supportingXsm(css, [], true)).toBe('9px');
  });

  it("keeps an adaptation's size font size inside a dark surface whose size rule sets only a light size", () => {
    const css = generateThemeCSS(
      defineTheme({
        name: 'size-surface-other-mode',
        components: {text: {'size:xsm': {fontSize: '9px'}}},
        onDark: {
          components: {
            text: {
              'type:supporting': {fontSize: '20px'},
              // A dark surface never writes its @light block.
              'size:xsm': {'@light': {fontSize: '15px'}},
            },
          },
        },
        adaptations: {
          rules: [
            {
              when: {motion: 'reduce'},
              value: {components: {text: {'size:xsm': {fontSize: '11px'}}}},
            },
          ],
        },
      }),
    ).component;
    expect(supportingXsm(css, [REDUCE], true)).toBe('11px');
  });

  it("lets a media surface's own size font size win over an adaptation's", () => {
    const css = generateThemeCSS(
      defineTheme({
        name: 'size-surface-own',
        components: {text: {'size:xsm': {fontSize: '9px'}}},
        onDark: {
          components: {
            text: {
              'type:supporting': {fontSize: '20px'},
              'size:xsm': {fontSize: '15px'},
            },
          },
        },
        adaptations: {
          rules: [
            {
              when: {motion: 'reduce'},
              value: {components: {text: {'size:xsm': {fontSize: '11px'}}}},
            },
          ],
        },
      }),
    ).component;
    expect(supportingXsm(css, [REDUCE], true)).toBe('15px');
    expect(supportingXsm(css, [], true)).toBe('15px');
  });

  it("gives a size no layer styles Core's token over an adaptation that restyles the type", () => {
    const css = generateThemeCSS(
      defineTheme({
        name: 'size-token-adapt',
        adaptations: {
          rules: [
            {
              when: {motion: 'reduce'},
              value: {
                components: {text: {'type:supporting': {fontSize: '20px'}}},
              },
            },
          ],
        },
      }),
    ).component;
    expect(supportingXsm(css, [REDUCE])).toBe('var(--font-size-xs)');
  });
});
