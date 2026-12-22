// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Component-override extraction (DECISIONS I13; scripts/theme/component-overrides.mjs): what the generator took from
 * each installed theme package's `components`, per theme — counts as a snapshot, a few exact converted values, the
 * report lists (unsupported, literal, restated, approximated), and the converter's handling of keys, pseudo selectors and
 * values. Data checks only; the runtime merge is covered in src/theme/componentOverrides.test.tsx.
 */
import {execFileSync} from 'child_process';
import path from 'path';
import {ASTRYX_THEMES} from '../../src/theme/generated/themes';
import {COMPONENT_OVERRIDE_TARGETS} from '../../src/theme/generated/componentTargets';
import type {
  ComponentOverrideRule,
  ThemeComponentOverrides,
} from '../../src/theme/componentOverrideTypes';
import type {ThemeDefinition} from '../../src/theme/generated/Tokens';

const packageRoot = path.resolve(__dirname, '../..');
const theme = (name: string): ThemeDefinition =>
  ASTRYX_THEMES.find(entry => entry.name === name)!.theme;
const rules = (
  name: string,
  target: keyof ThemeComponentOverrides,
): readonly ComponentOverrideRule[] => theme(name).components?.[target] ?? [];
const rule = (
  name: string,
  target: keyof ThemeComponentOverrides,
  when: Record<string, string>,
): ComponentOverrideRule | undefined =>
  rules(name, target).find(
    entry =>
      JSON.stringify(entry.when) ===
      JSON.stringify(Object.fromEntries(Object.entries(when).sort())),
  );

function counts(definition: ThemeDefinition) {
  const components = definition.components ?? {};
  let ruleCount = 0;
  let declarations = 0;
  for (const list of Object.values(components) as ComponentOverrideRule[][]) {
    for (const entry of list) {
      ruleCount += 1;
      for (const [slot, value] of Object.entries(entry)) {
        if (slot !== 'when') {
          declarations += Object.keys(value as object).length;
        }
      }
    }
  }
  const report = definition.componentReport;
  return {
    targets: Object.keys(components).sort().join(' '),
    rules: ruleCount,
    declarations,
    unsupported: report?.unsupported.length ?? 0,
    literals: report?.literals.length ?? 0,
    equivalent: report?.equivalent.length ?? 0,
    approximations: report?.approximations.length ?? 0,
  };
}

function convert(components: unknown): {
  components: Record<string, ComponentOverrideRule[]>;
  report: {unsupported: {reason: string; property: string}[]};
} {
  const code = `import {convertComponentOverrides} from './scripts/theme/component-overrides.mjs';
    const resolved = {'--color-text-primary': '#000', '--radius-full': '9999px', '--color-border-success': '#0f0', '--color-text-gray': '#666'};
    const tokenPath = name => ({'--color-text-primary': 'color.textPrimary', '--radius-full': 'radius.full', '--color-text-gray': 'color.textGray'})[name];
    console.log(JSON.stringify(convertComponentOverrides(${JSON.stringify(components)}, {tokenPath, radiusFull: 9999, resolved})));`;
  return JSON.parse(
    execFileSync(process.execPath, ['--input-type=module', '-e', code], {
      cwd: packageRoot,
      encoding: 'utf8',
    }),
  );
}

describe('component overrides extracted from each theme package', () => {
  it('counts per theme (snapshot of the generated tables and reports)', () => {
    // Published themes only: a library theme's rules are hand-written (iOS Default: continuous corners), not extracted.
    expect(
      Object.fromEntries(
        ASTRYX_THEMES.filter(entry => entry.platforms === undefined).map(
          entry => [entry.name, counts(entry.theme)],
        ),
      ),
    ).toEqual({
      neutral: {
        targets:
          'Badge Button Card ProgressBar Section SegmentedControl SegmentedControlItem Switch',
        rules: 27,
        declarations: 39,
        unsupported: 10,
        literals: 9,
        equivalent: 57,
        approximations: 0,
      },
      stone: {
        targets:
          'Badge Banner Button Card ComplexSelector DateInput FieldStatus MultiSelector NumberInput ProgressBarFill ProgressBarMark ProgressBarTrack Section Selector Switch TextArea TextInput TimeInput Tokenizer Typeahead',
        rules: 67,
        declarations: 119,
        unsupported: 7,
        literals: 66,
        equivalent: 57,
        approximations: 0,
      },
      matcha: {
        targets: 'Button Card Section',
        rules: 14,
        declarations: 16,
        unsupported: 0,
        literals: 12,
        equivalent: 57,
        approximations: 0,
      },
      gothic: {
        targets:
          'Badge Banner Button Card ComplexSelector Field MultiSelector Section Selector Text',
        rules: 34,
        declarations: 70,
        unsupported: 146,
        literals: 4,
        equivalent: 54,
        approximations: 0,
      },
      chocolate: {
        targets: 'Button Card ComplexSelector MultiSelector Section Selector',
        rules: 13,
        declarations: 21,
        unsupported: 6,
        literals: 6,
        equivalent: 57,
        approximations: 0,
      },
      butter: {
        targets:
          'Badge Banner Button Card ComplexSelector DateInput FieldStatus MultiSelector NumberInput ProgressBarFill ProgressBarMark ProgressBarTrack Section Selector Text TextArea TextInput TimeInput Tokenizer TopNavHeading TopNavItem Typeahead',
        rules: 88,
        declarations: 182,
        unsupported: 163,
        literals: 126,
        equivalent: 54,
        approximations: 1,
      },
      y2k: {
        targets:
          'Badge Banner Button Card ComplexSelector Field MultiSelector Section Selector Text TopNavItem',
        rules: 39,
        declarations: 89,
        unsupported: 160,
        literals: 24,
        equivalent: 54,
        approximations: 0,
      },
    });
  });

  it('every target is one the runtime accepts', () => {
    for (const entry of ASTRYX_THEMES) {
      for (const target of Object.keys(entry.theme.components ?? {})) {
        expect(COMPONENT_OVERRIDE_TARGETS).toContain(target);
      }
    }
  });

  it('Stone: pill buttons, a 1.5 px emphasized secondary border, tinted semantic badges', () => {
    expect(rule('stone', 'Button', {})?.root).toEqual({
      borderRadius: '$radius.full',
    });
    expect(rule('stone', 'Button', {variant: 'secondary'})?.root).toEqual({
      backgroundColor: 'transparent',
      borderColor: '$color.borderEmphasized',
      borderStyle: 'solid',
      borderWidth: 1.5,
    });
    expect(rule('stone', 'Badge', {variant: 'success'})).toEqual({
      when: {variant: 'success'},
      root: {backgroundColor: '$color.backgroundGreen'},
      text: {color: '$color.textGreen'},
    });
    expect(rule('stone', 'Switch', {})?.track).toEqual({
      backgroundColor: '$color.skeleton',
    });
    // Stone's accent mark on the fill is a computed colour (reported, not emitted); its status marks restate the
    // library's on-fill colours.
    expect(
      rule('stone', 'ProgressBarMark', {placement: 'fill', variant: 'accent'}),
    ).toBeUndefined();
    expect(
      rule('stone', 'ProgressBarMark', {placement: 'fill', variant: 'success'})
        ?.root,
    ).toEqual({backgroundColor: '$color.onSuccess'});
    // A selector trigger outside an input group only (`:not(.astryx-input-group *)`).
    expect(
      rule('stone', 'Selector', {variant: 'secondary', inputGroup: 'false'})
        ?.root?.borderWidth,
    ).toBe(1.5);
  });

  it('Y2K: square bordered buttons, an inverted primary, a green secondary, pill badges ringed in their own word colour', () => {
    expect(rule('y2k', 'Button', {})?.root).toEqual({
      borderColor: '$color.border',
      borderRadius: 0,
      borderStyle: 'solid',
      borderWidth: 1,
    });
    // Upstream: primary words in `--color-background-body` on a `--color-text-primary` fill (the inverted pair).
    expect(rule('y2k', 'Button', {variant: 'primary'})).toEqual({
      when: {variant: 'primary'},
      root: {backgroundColor: '$color.textPrimary', borderColor: 'transparent'},
      text: {color: '$color.backgroundBody'},
    });
    expect(
      rule('y2k', 'Button', {variant: 'secondary'})?.root?.backgroundColor,
    ).toBe('$color.backgroundGreen');
    // `9999px`: Y2K's own radius.full is 0, so the literal pill stays (the web draws a pill too).
    expect(rule('y2k', 'Badge', {})?.root).toEqual({
      borderColor: {currentColor: 0.3},
      borderRadius: 9999,
      borderStyle: 'solid',
      borderWidth: 1.5,
    });
    expect(rule('y2k', 'Card', {})?.root).toEqual({
      borderRadius: 0,
      padding: '$space.s3',
    });
    expect(rule('y2k', 'Text', {type: 'display-1'})?.text?.fontFamily).toEqual([
      'Crimson Text',
      'Georgia',
      'Times New Roman',
      'Times',
      'serif',
    ]);
  });

  it('Matcha, Chocolate: pill buttons; Matcha page-radius cards; Chocolate 1 px secondary border', () => {
    expect(rule('matcha', 'Button', {})?.root).toEqual({
      borderRadius: '$radius.full',
    });
    expect(rule('matcha', 'Card', {})?.root).toEqual({
      borderRadius: '$radius.page',
      padding: '$space.s3',
    });
    expect(rule('chocolate', 'Button', {})?.root).toEqual({
      borderRadius: '$radius.full',
    });
    expect(
      rule('chocolate', 'Button', {variant: 'secondary'})?.root?.borderWidth,
    ).toBe(1);
  });

  it('Gothic and Butter: card radius and padding, coloured card words as a token scope, display faces', () => {
    expect(rule('gothic', 'Card', {})?.root).toEqual({
      borderRadius: '$radius.container',
      padding: '$space.s3',
    });
    expect(rule('gothic', 'Card', {variant: 'blue'})?.scope).toEqual({
      'color.textPrimary': '$color.textBlue',
      'color.textSecondary': '$color.textBlue',
    });
    expect(rule('gothic', 'Banner', {})?.root).toEqual({
      borderRadius: '$radius.element',
    });
    expect(
      rule('gothic', 'Text', {type: 'display-2'})?.text?.fontFamily,
    ).toEqual([
      'Manufacturing Consent',
      'UnifrakturMaguntia',
      'Old English Text MT',
      'serif',
    ]);
    expect(rule('butter', 'Card', {})?.root).toEqual({
      borderRadius: '$radius.container',
      padding: '$space.s4',
    });
    expect(
      rule('butter', 'Text', {type: 'display-3'})?.text?.fontFamily,
    ).toEqual(['Sarina', 'Brush Script MT', 'Snell Roundhand', 'cursive']);
    // A literal upstream colour, per appearance, and listed as a literal.
    expect(
      rule('butter', 'Button', {variant: 'secondary'})?.root?.borderColor,
    ).toEqual({light: '#225bffff', dark: '#fdee8cff'});
    expect(theme('butter').componentReport?.literals).toContainEqual({
      target: 'button',
      rule: 'variant:secondary',
      property: 'borderColor',
      value: {light: '#225bffff', dark: '#fdee8cff'},
    });
    // `:active` on the selected top-nav item → the pressed state.
    expect(
      rule('butter', 'TopNavItem', {selected: 'true', pressed: 'true'})?.root,
    ).toEqual({backgroundColor: '$color.overlayPressed'});
    // A fixed height becomes a minimum, reported as an approximation.
    expect(rule('butter', 'Badge', {})?.root?.minHeight).toBe(30);
    expect(theme('butter').componentReport?.approximations).toEqual([
      expect.objectContaining({
        target: 'badge',
        property: 'height',
        value: '30px',
      }),
    ]);
  });

  it('reports what React Native cannot draw, with a reason; restated type-ramp rules are listed, not emitted', () => {
    for (const entry of ASTRYX_THEMES) {
      for (const item of entry.theme.componentReport?.unsupported ?? []) {
        expect(item.reason).not.toBe('');
      }
    }
    const reasons = (name: string) =>
      (theme(name).componentReport?.unsupported ?? []).map(
        item => `${item.target} ${item.rule} ${item.property}`,
      );
    expect(reasons('stone')).toContain(
      'button variant:secondary :hover backgroundColor',
    );
    expect(reasons('stone')).toContain(
      'progress-bar-mark placement:fill+variant:accent backgroundColor',
    );
    // Neutral's contextual text colours (a secondary text colour inside a selected item, tree item, dropzone, number
    // citation or segmented item) are selectors React Native has no state for.
    expect(reasons('neutral')).toEqual([
      'item selected --color-text-secondary',
      'tree-list-item selected --color-text-secondary',
      'file-input mode:dropzone --color-text-secondary',
      'citation variant:number --color-text-secondary',
      'segmented-control-item base --color-text-secondary',
      'segmented-control-item size:sm height',
      'segmented-control-item size:md height',
      'segmented-control-item size:lg height',
      'progress-bar-fill variant:neutral backgroundColor',
      'progress-bar-fill variant:disabled backgroundColor',
    ]);
    expect(theme('neutral').componentReport?.equivalent).toContainEqual({
      target: 'heading',
      rule: 'level:1',
      property: 'fontSize',
      value: 'var(--text-heading-1-size)',
    });
    expect(theme('neutral').components?.Heading).toBeUndefined();
  });

  it('gives every unsupported entry a kind (round T1: hover / computed / unmapped, read by the doc site’s About)', () => {
    const kinds = (name: string) =>
      (theme(name).componentReport?.unsupported ?? []).map(item => item.kind);
    const tally = (name: string) =>
      kinds(name).reduce<Record<string, number>>(
        (out, kind) => ({...out, [kind]: (out[kind] ?? 0) + 1}),
        {},
      );
    expect(kinds('neutral')).toEqual([
      ...Array(5).fill('unmapped'),
      ...Array(5).fill('computed'),
    ]);
    expect(kinds('stone')).toEqual([
      'hover',
      'computed',
      'computed',
      'computed',
      'hover',
      'hover',
      'hover',
    ]);
    expect(tally('gothic')).toEqual({hover: 1, unmapped: 145});
    for (const entry of ASTRYX_THEMES) {
      for (const item of entry.theme.componentReport?.unsupported ?? []) {
        expect([entry.name, item.property, item.kind]).toEqual([
          entry.name,
          item.property,
          // `computed` is a value the converter could not express (a calc()/color-mix()/var() expression); an entry
          // with no React Native state, part or property is `unmapped` whatever its value.
          item.property.startsWith(':hover')
            ? 'hover'
            : item.reason.startsWith('a computed ')
              ? 'computed'
              : 'unmapped',
        ]);
        if (item.kind === 'computed') {
          expect(item.value).toMatch(/calc\(|color-mix\(|var\(|light-dark\(/);
        }
      }
    }
    const out = convert({
      button: {
        base: {
          height: 'calc(var(--size-element-md) - 2px)',
          ':hover': {backgroundColor: 'red'},
          transform: 'none',
        },
      },
    });
    expect(
      (
        out.report.unsupported as unknown as {property: string; kind: string}[]
      ).map(item => [item.property, item.kind]),
    ).toEqual([
      [':hover backgroundColor', 'hover'],
      ['height', 'computed'],
      ['transform', 'unmapped'],
    ]);
  });
});

describe('component-override converter', () => {
  it('turns rule keys and pseudo selectors into selections, ordered by specificity', () => {
    const out = convert({
      button: {
        'variant:primary+size:sm': {color: 'var(--color-text-primary)'},
        base: {
          borderRadius: '9999px',
          ':active': {borderWidth: '2px'},
          ':hover': {borderWidth: '3px'},
        },
        selected: {borderWidth: '1px'},
      },
    });
    // Equal specificity (a state attribute, a pseudo class) keeps source order: base's `:active` comes before `selected`.
    expect(out.components.Button?.map(entry => entry.when)).toEqual([
      {},
      {pressed: 'true'},
      {selected: 'true'},
      {variant: 'primary', size: 'sm'},
    ]);
    expect(out.components.Button?.[0]?.root).toEqual({
      borderRadius: '$radius.full',
    });
    expect(out.report.unsupported).toEqual([
      expect.objectContaining({
        property: ':hover borderWidth',
        reason: expect.stringMatching(/^hover-only/),
      }),
    ]);
  });

  it('reports an unknown target, property, custom property or computed value instead of dropping it', () => {
    const out = convert({
      'no-such-thing': {base: {color: '#fff'}},
      badge: {
        base: {
          letterSpacing: '1px',
          '--color-accent': '#fff',
          borderColor: 'color-mix(in srgb, red 50%, blue)',
          height: 'calc(var(--x) - 8px)',
        },
      },
      'text-input': {
        'status:success': {
          '--color-border-success': 'var(--color-text-gray)',
          '--color-border-error': '#f00',
        },
      },
    });
    expect(
      out.report.unsupported.map(item => [item.property, item.reason]),
    ).toEqual([
      ['color', 'no React Native component draws this target'],
      ['letterSpacing', 'no React Native style property'],
      [
        '--color-accent',
        'no React Native part of this component reads this custom property',
      ],
      ['borderColor', 'a computed colour React Native cannot express'],
      ['height', 'a computed value React Native cannot express'],
      [
        '--color-border-error',
        'not read under this selection (the component reads the status it is drawn with)',
      ],
    ]);
    expect(out.components.TextInput).toEqual([
      {when: {status: 'success'}, root: {borderColor: '$color.textGray'}},
    ]);
  });
});
