// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The parity tooling's own tests: the core stylex reader, the fingerprint decoder, and the comparison (expansion to
 * logical longhands, unset equivalence, deliberate marks, collapsed doc rows). The gate itself is parity.test.ts.
 */
import {
  collapseRows,
  compareEntry,
  normalizeCore,
  resolveVars,
  type ParityEntry,
} from './compare';
import {coreVersion, parseCoreStyles, tokenPathOfVar} from './coreStyles';
import {
  createFingerprint,
  decodeTree,
  type RnStyle,
  type RnStyleIndex,
} from './rnStyles';

const index = (styles: Record<string, RnStyle>): RnStyleIndex => ({
  styles: new Map(Object.entries(styles)),
  skipped: [],
});
const W = 'Field/inputStyles.stylex.ts#inputWrapperStyles';
// The comparison cases below read core's own Field styles: they hold for the core version this package pins its parity
// to (its devDependency). A checkout whose workspace carries another core (the open repository) skips the two that name
// core's tokens; the parity gate (parity.test.ts) skips there as well.
const PINNED_CORE = (
  require('../../package.json') as {devDependencies?: Record<string, string>}
).devDependencies?.['@astryxdesign/core'];
const itPinnedCore = coreVersion() === PINNED_CORE ? it : it.skip;

describe('core stylex reader', () => {
  it('maps core custom properties to React Native token paths', () => {
    expect(tokenPathOfVar('--color-background-surface')).toBe(
      'color.backgroundSurface',
    );
    expect(tokenPathOfVar('--spacing-1-5')).toBe('space.s1_5');
    expect(tokenPathOfVar('--radius-element')).toBe('radius.element');
    expect(tokenPathOfVar('--border-width')).toBe('size.borderWidth');
    expect(tokenPathOfVar('--size-element-md')).toBe('size.elementMd');
    expect(tokenPathOfVar('--shadow-inset-hover')).toBe('shadow.insetHover');
    expect(tokenPathOfVar('--focus-outline-width')).toBe('focus.outlineWidth');
    expect(tokenPathOfVar('--font-size-2xl')).toBe('font.size.s2xl');
    expect(tokenPathOfVar('--font-weight-medium')).toBe('font.weight.medium');
    expect(tokenPathOfVar('--text-heading-3-leading')).toBe(
      'font.heading3.leading',
    );
    expect(tokenPathOfVar('--text-supporting-size')).toBe(
      'font.supporting.size',
    );
    expect(tokenPathOfVar('--duration-fast')).toBeUndefined();
  });

  it('reads namespaces, conditions, templates, local custom properties, pseudo blocks and constants', () => {
    const parsed = parseCoreStyles(`
      const RING = 'inset 0 0 0 1px';
      const HOVER = ':hover';
      const styles = stylex.create({
        box: {
          '--_r': radiusVars['--radius-element'],
          borderRadius: 'var(--_r)',
          backgroundColor: colorVars['--color-background-surface'],
          borderColor: {default: colorVars['--color-border'], ':focus-within': {default: colorVars['--color-accent'], '@media (forced-colors: active)': 'Highlight'}},
          boxShadow: {default: 'none', [HOVER]: \`\${RING} \${colorVars['--color-accent-muted']}\`},
          paddingInline: spacingVars['--spacing-2'],
          '::placeholder': {color: colorVars['--color-text-secondary']},
          marginTop: -1,
        },
        sized: (width) => ({width}),
      });
    `);
    const box = parsed.styles!.box as Exclude<
      (typeof parsed)['styles']['box'],
      'dynamic'
    >;
    expect(box.borderRadius).toEqual({default: 'var(--_r)', states: {}});
    expect(box.backgroundColor!.default).toBe('$color.backgroundSurface');
    expect(box.borderColor).toEqual({
      default: '$color.border',
      states: {
        ':focus-within': '$color.accent',
        ':focus-within @media (forced-colors: active)': 'Highlight',
      },
    });
    expect(box.boxShadow!.states[':hover']).toBe(
      'inset 0 0 0 1px {$color.accentMuted}',
    );
    expect(box['::placeholder.color']!.default).toBe('$color.textSecondary');
    expect(box.marginTop!.default).toBe(-1);
    expect(box['--_r']!.default).toBe('$radius.element');
    expect(parsed.styles!.sized).toBe('dynamic');
  });

  it('normalizes core literals to React Native terms', () => {
    expect(normalizeCore('8px')).toBe(8);
    expect(normalizeCore('1.25rem')).toBe(20);
    expect(normalizeCore('0')).toBe(0);
    expect(normalizeCore('{$space.s2}')).toBe('$space.s2');
    expect(normalizeCore('inset 0px 0px 0px 2px {$color.accentMuted}')).toBe(
      'inset 0 0 0 2 {$color.accentMuted}',
    );
    expect(normalizeCore(null)).toBeNull();
    expect(normalizeCore('0 0 transparent, {$shadow.low}')).toBe('$shadow.low');
    expect(normalizeCore('0 0 transparent, 0 0 transparent')).toBe('none');
    expect(
      normalizeCore(
        'var(--astryx-region-padding, var(--astryx-padding, {$space.s4}))',
      ),
    ).toBe('$space.s4');
  });
});

describe('fingerprint decoder', () => {
  const fingerprint = createFingerprint();
  const t = fingerprint.theme.light;

  it('gives every token a unique value and reads it back by name', () => {
    const decode = (property: string, value: unknown) =>
      fingerprint.decode(property, value);
    expect(decode('backgroundColor', t.color.backgroundSurface)).toBe(
      '$color.backgroundSurface',
    );
    expect(decode('backgroundColor', `${t.color.accent.slice(0, 7)}80`)).toBe(
      '$color.accent@80',
    );
    expect(decode('paddingTop', t.space.s2)).toBe('$space.s2');
    expect(decode('marginEnd', -t.space.s1)).toBe('-$space.s1');
    expect(decode('height', t.size.elementMd * 2)).toMatch(/^computed:/);
    expect(decode('borderWidth', 0)).toBe(0);
    expect(decode('color', 'transparent')).toBe('transparent');
    expect(decode('outlineColor', t.focus.outlineColor)).toBe(
      '$focus.outlineColor',
    );
    expect(decode('fontWeight', `${t.font.weight.medium}`)).toBe(
      '$font.weight.medium',
    );
    expect(decode('fontWeight', `${t.font.label.weight}`)).toBe(
      '$font.label.weight',
    );
    expect(
      decode(
        'lineHeight',
        Math.round(t.font.body.size * t.font.body.leading * 100) / 100,
      ),
    ).toBe('$font.body.leading');
    expect(decode('boxShadow', t.shadow.low)).toBe('$shadow.low');
    expect(
      decode('boxShadow', [
        {
          offsetX: 0,
          offsetY: 0,
          blurRadius: 0,
          spreadDistance: 2,
          color: t.color.accentMuted,
          inset: true,
        },
      ]),
    ).toBe('inset 0 0 0 2 {$color.accentMuted}');
    expect(decode('boxShadow', [])).toBe('none');
  });

  it('walks a style tree into leaves, keeping lookup tables as paths', () => {
    const leaves = decodeTree(
      {
        box: {backgroundColor: t.color.backgroundSurface},
        size: {
          sm: {minHeight: t.size.elementSm},
          md: {minHeight: t.size.elementMd},
        },
      },
      fingerprint,
    );
    expect(leaves).toEqual({
      box: {backgroundColor: '$color.backgroundSurface'},
      'size.sm': {minHeight: '$size.elementSm'},
      'size.md': {minHeight: '$size.elementMd'},
    });
  });
});

describe('comparison', () => {
  const entry = (
    rn: RnStyle,
    extra: Partial<ParityEntry> = {},
  ): [ParityEntry, RnStyleIndex] => [
    {
      component: 'Probe',
      part: 'box',
      variant: 'rest',
      core: [`${W}.base`],
      rn: ['P#useP.box'],
      ...extra,
    },
    index({'P#useP.box': rn}),
  ];
  // Core's field box (inputWrapperStyles.base, core 0.7.25) spelled in React Native terms.
  const surface = {
    backgroundColor: '$color.backgroundSurface',
    borderColor: '$color.borderControl',
    borderWidth: '$size.borderWidth',
    borderRadius: '$radius.element',
    paddingHorizontal: '$space.s2',
    paddingVertical: '$space.s1',
    gap: '$space.s2',
  };

  itPinnedCore(
    'matches token for token across shorthand and logical spellings',
    () => {
      const rows = compareEntry(...entry(surface));
      expect(rows.filter(row => row.status !== 'match')).toEqual([]);
      expect(rows.map(row => row.property)).toEqual(
        expect.arrayContaining([
          'backgroundColor',
          'paddingStart',
          'paddingTop',
          'borderTopStartRadius',
          'rowGap',
        ]),
      );
      expect(collapseRows(rows).map(row => row.property)).toEqual([
        'backgroundColor',
        'borderColor',
        'borderWidth',
        'borderRadius',
        'paddingBlock',
        'paddingInline',
        'gap',
      ]);
    },
  );

  it('reports a different token as a mismatch, and an RN-only fill as one too', () => {
    const rows = compareEntry(
      ...entry({...surface, backgroundColor: '$color.backgroundBody'}),
    );
    expect(rows.find(row => row.property === 'backgroundColor')).toMatchObject({
      status: 'mismatch',
      core: '$color.backgroundSurface',
      rn: '$color.backgroundBody',
    });
    const extra = compareEntry(...entry({...surface, opacity: 0.5}));
    expect(extra.find(row => row.property === 'opacity')).toMatchObject({
      status: 'mismatch',
      core: '—',
      rn: '0.5',
    });
  });

  itPinnedCore('a longhand beats its shorthand on either side', () => {
    const rows = compareEntry(
      ...entry({
        ...surface,
        paddingVertical: undefined as never,
        padding: '$space.s1',
        paddingStart: '$space.s2',
        paddingEnd: '$space.s2',
      }),
    );
    expect(rows.filter(row => row.status !== 'match')).toEqual([]);
  });

  itPinnedCore(
    'owed drift is pending only at the pinned React Native value; another value is a mismatch',
    () => {
      const status = (borderColor: string) =>
        compareEntry(...entry({...surface, borderColor}))
          .filter(row => row.property === 'borderTopColor')
          .map(row => [row.status, row.pending]);
      expect(status('$color.borderEmphasized')).toEqual([
        ['pending', 'borderControl'],
      ]);
      expect(status('$color.border')).toEqual([['mismatch', undefined]]);
    },
  );

  it('a deliberate mark needs a reason key, and a mark on a matching property fails', () => {
    const [e, i] = entry(
      {...surface, paddingVertical: 0},
      {deliberate: {paddingBlock: 'touchHeight'}},
    );
    expect(
      compareEntry(e, i)
        .filter(row => row.status === 'deliberate')
        .map(row => [row.property, row.reason]),
    ).toEqual([
      ['paddingTop', 'touchHeight'],
      ['paddingBottom', 'touchHeight'],
    ]);
    expect(() =>
      compareEntry(
        ...entry(surface, {deliberate: {paddingBlock: 'touchHeight'}}),
      ),
    ).toThrow(/matches core/);
  });

  it('a core condition is selected by the entry state; unset equivalents draw no row', () => {
    const [e, i] = entry(
      {
        borderColor: '$color.accent',
        boxShadow: 'inset 0 0 0 2 {$color.accentMuted}',
      },
      {state: ':focus-within', only: ['borderColor', 'boxShadow', 'outline']},
    );
    const rows = compareEntry(e, i);
    expect(rows.every(row => row.status === 'match')).toBe(true);
    expect(rows.some(row => row.property === 'outlineWidth')).toBe(false);
  });

  it('an equivalence note covers only computed values and prints as a match', () => {
    // Core SegmentedControl item radius: calc(var(--_track-radius) - spacing-0.5); React Native computes the same.
    const [e, i] = [
      {
        component: 'P',
        part: 'p',
        variant: 'v',
        core: ['SegmentedControl/SegmentedControlItem.tsx#sizeStyles.md'],
        rn: ['P#useP.box'],
        only: ['borderRadius'],
        equivalent: {borderRadius: 'element radius less the track inset'},
      } as ParityEntry,
      index({'P#useP.box': {borderRadius: 'computed:101000'}}),
    ];
    const rows = compareEntry(e, i);
    expect(rows.length).toBeGreaterThan(0);
    expect(
      rows.every(
        row =>
          row.status === 'match' &&
          row.equivalence === 'element radius less the track inset',
      ),
    ).toBe(true);
    expect(() =>
      compareEntry(
        {...e, only: ['backgroundColor'], equivalent: {backgroundColor: 'x'}},
        index({'P#useP.box': {backgroundColor: '$color.accent'}}),
      ),
    ).toThrow(/only for computed values/);
  });

  it('a custom property one namespace sets resolves where another reads it (var() with or without a fallback)', () => {
    expect(
      resolveVars(
        'var(--_inset, {$space.s2})',
        new Map([['--_inset', '$space.s3']]),
      ),
    ).toBe('{$space.s3}');
    expect(resolveVars('var(--_inset, {$space.s2})', new Map())).toBe(
      '{$space.s2}',
    );
    expect(
      resolveVars('calc(var(--_pad) + 1px)', new Map([['--_pad', 4]])),
    ).toBe('calc(4 + 1px)');
  });

  it('a two-value core gap splits into row and column gaps', () => {
    const rows = compareEntry(
      {
        component: 'P',
        part: 'p',
        variant: 'v',
        core: ['FormLayout/FormLayout.tsx#styles.horizontalLabels'],
        rn: ['P#useP.box'],
        only: ['gap'],
      },
      index({'P#useP.box': {rowGap: '$space.s3', columnGap: '$space.s4'}}),
    );
    expect(rows.map(row => [row.property, row.core, row.status])).toEqual([
      ['rowGap', '$space.s3', 'match'],
      ['columnGap', '$space.s4', 'match'],
    ]);
  });

  it('a missing React Native leaf or core namespace fails loudly', () => {
    expect(() =>
      compareEntry(
        {
          component: 'P',
          part: 'p',
          variant: 'v',
          core: [`${W}.base`],
          rn: ['P#useP.gone'],
        },
        index({}),
      ),
    ).toThrow(/not found/);
    expect(() =>
      compareEntry(
        {component: 'P', part: 'p', variant: 'v', core: [`${W}.gone`], rn: []},
        index({}),
      ),
    ).toThrow(/not found/);
  });
});
