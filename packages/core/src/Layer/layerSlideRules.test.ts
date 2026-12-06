// Copyright (c) Meta Platforms, Inc. and affiliates.

import {afterEach, describe, expect, it} from 'vitest';
import {
  NAMED_FLIP_RULES_ID,
  ensureNamedFlipRules,
  getNamedFlipFallbacks,
  namedFlipRulesCss,
} from './layerSlideRules';

describe('getNamedFlipFallbacks', () => {
  it('lists the three named flips in the standard order, then the slide, with no flip tactic', () => {
    const items = getNamedFlipFallbacks().split(', ');
    expect(items).toEqual([
      '--astryx-layer-flip-above-start',
      '--astryx-layer-flip-below-end',
      '--astryx-layer-flip-above-end',
      '--astryx-layer-slide-below-same',
      '--astryx-layer-slide-below-opposite',
    ]);
    for (const item of items) {
      expect(item).not.toMatch(/^flip-(block|inline)/);
    }
  });
});

describe('namedFlipRulesCss', () => {
  const rule = (name: string) =>
    namedFlipRulesCss().match(
      new RegExp(`@position-try ${name}\\{([^}]*)\\}`),
    )?.[1] ?? '';

  it('writes each flip with the placement geometry and the aligned geometry of its landing', () => {
    const aboveStart = rule('--astryx-layer-flip-above-start');
    expect(aboveStart).toMatch(/^inset-block-end:calc\(anchor\(outside\) \+ /);
    expect(aboveStart).toContain('align-self:self-end;');
    expect(aboveStart).toContain('inset-inline-end:0;margin-inline-start:0;');
    expect(aboveStart).toContain('justify-self:self-start;');

    const belowEnd = rule('--astryx-layer-flip-below-end');
    expect(belowEnd).toMatch(/^inset-block-start:calc\(anchor\(outside\) - /);
    expect(belowEnd).toContain('align-self:self-start;');
    expect(belowEnd).toMatch(
      /inset-inline-end:max\([^;]*anchor\(inside\)\);inset-inline-end:max\([^;]*env\(safe-area-inset-right[^;]*anchor\(inside\)\);inset-inline-start:0;margin-inline-end:0;margin-inline-start:/,
    );
    expect(belowEnd).toContain('justify-self:self-end;');

    const aboveEnd = rule('--astryx-layer-flip-above-end');
    expect(aboveEnd).toMatch(/^inset-block-end:calc\(anchor\(outside\) \+ /);
    expect(aboveEnd).toContain('justify-self:self-end;');
  });

  it('names three options, the ones the list names', () => {
    const names = [
      ...namedFlipRulesCss().matchAll(/@position-try (--[a-z-]+)\{/g),
    ].map(match => match[1]);
    expect(names).toEqual(getNamedFlipFallbacks().split(', ').slice(0, 3));
  });
});

describe('ensureNamedFlipRules', () => {
  afterEach(() => {
    document.getElementById(NAMED_FLIP_RULES_ID)?.remove();
  });

  it('installs one sheet in the document head, once', () => {
    ensureNamedFlipRules(document);
    ensureNamedFlipRules(document);
    const sheets = document.head.querySelectorAll(`#${NAMED_FLIP_RULES_ID}`);
    expect(sheets).toHaveLength(1);
    expect(sheets[0]?.textContent).toBe(namedFlipRulesCss());
  });
});
