// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file themeEntries.test.ts
 * @input The Lucide test model and a theme of four sizes and three variants
 * @output Checks the entries, the enumeration and the pre-render of a theme
 * @position Internal to Lab tests
 */

import {describe, expect, it} from 'vitest';

import {renderIcon} from './renderer';
import {createIconEntries, enumerateRequests, prerender} from './themeEntries';
import {lucideModel} from '../__tests__/harness';

const model = lucideModel();

const theme = createIconEntries({
  model,
  names: ['heart', 'bell', 'search'],
  sizes: {
    xsm: {px: 12, weight: 0.15},
    sm: {px: 16, weight: 0.1},
    md: {px: 20},
    lg: {px: 24},
  },
  variants: {
    outline: {master: 'outline'},
    filled: {master: 'filled'},
    emphasis: {master: 'outline', weight: 0.25},
  },
});

describe('theme entries', () => {
  it('lists the variant names once', () => {
    expect(theme.iconVariants).toEqual(['outline', 'filled', 'emphasis']);
  });

  it('renders a size name at the theme pixel size with the theme size weight', () => {
    const svg = theme.icons.heart({size: 'sm'});
    expect(svg).toMatch(/width="16"/);
    const direct = renderIcon({
      icon: model.icons.heart,
      variant: 'outline',
      size: 16,
      weight: 0.1,
    }).svg;
    expect(svg).toBe(direct);
  });

  it('adds the weight of a listed variant to the size weight', () => {
    const svg = theme.icons.heart({size: 'lg', variant: 'emphasis'});
    const direct = renderIcon({
      icon: model.icons.heart,
      variant: 'outline',
      size: 24,
      weight: 0.25,
    }).svg;
    expect(svg).toBe(direct);
  });

  it('renders the default artwork for an unlisted variant', () => {
    expect(theme.icons.heart({size: 'md', variant: 'sparkly'})).toBe(
      theme.icons.heart({size: 'md'}),
    );
  });

  it('passes the title through, and is decorative without one', () => {
    const named = theme.icons.heart({size: 'md', title: 'Like'});
    expect(named).toContain('role="img"><title>Like</title>');
    expect(theme.icons.heart({size: 'md'})).toContain('aria-hidden="true"');
  });

  it('is pure: the same request returns the same artwork', () => {
    expect(theme.icons.bell({size: 'xsm', variant: 'filled'})).toBe(
      theme.icons.bell({size: 'xsm', variant: 'filled'}),
    );
  });

  it('lets build tooling enumerate and pre-render every request', () => {
    const reqs = enumerateRequests(theme);
    expect(reqs.length).toBe(3 * 4 * (1 + 3));
    const out = prerender(theme);
    expect(Object.keys(out).length).toBe(reqs.length);
    expect(out['search:sm:emphasis']).toBe(
      theme.icons.search({size: 'sm', variant: 'emphasis'}),
    );
  });

  it('rejects a missing size definition', () => {
    expect(() => createIconEntries({model, sizes: {md: {px: 20}}})).toThrow(
      TypeError,
    );
  });
});
