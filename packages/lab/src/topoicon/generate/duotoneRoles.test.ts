// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file duotoneRoles.test.ts
 * @input The Lucide test model with surfaces tagged secondary
 * @output Checks that secondary surfaces paint with the secondary colour,
 *   also after a weight change
 * @position Internal to Lab tests
 */

import {describe, expect, it} from 'vitest';

import {renderIcon} from './renderer';
import {lucideModel, masterOf} from '../__tests__/harness';

const lucide = lucideModel();
const fills = (svg: string) =>
  [...svg.matchAll(/<path [^>]*fill="([^"]+)"/g)].map(m => m[1]);

function tagged(name: string, secondary: number[]) {
  const o = masterOf(lucide.icons[name]);
  return {
    variants: {
      outline: {
        ...o,
        surfaces: o.surfaces.map((s, i) => ({
          ...s,
          role: secondary.includes(i) ? 'secondary' : undefined,
        })),
      },
    },
  };
}

describe('colour roles', () => {
  it('paints secondary surfaces with the secondary colour', () => {
    const r = renderIcon({
      icon: tagged('circle-dot', [1]),
      variant: 'outline',
      colors: {ink: '#111', secondary: '#e41e3f'},
    });
    expect(fills(r.svg).sort()).toEqual(['#111', '#e41e3f']);
  });

  it('uses a CSS custom property as the default secondary colour', () => {
    const r = renderIcon({icon: tagged('circle-dot', [1]), variant: 'outline'});
    expect(fills(r.svg)).toContain('var(--icon-secondary, currentColor)');
  });

  it('keeps each surface in its role through a weight change', () => {
    const r = renderIcon({
      icon: tagged('circle-dot', [1]),
      variant: 'outline',
      weight: 0.25,
      colors: {ink: '#111', secondary: '#e41e3f'},
    });
    expect(fills(r.svg).sort()).toEqual(['#111', '#e41e3f']);
  });

  it('emits one path for a master without roles', () => {
    const r = renderIcon({
      icon: lucide.icons['circle-dot'],
      variant: 'outline',
      colors: {ink: '#111'},
    });
    expect(fills(r.svg)).toEqual(['#111']);
  });
});
