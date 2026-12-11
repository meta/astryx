// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file cssAxis.test.ts
 * @input The Lucide test model
 * @output Tests the stop path data, the CSS rules and the input checks of axisCSS
 * @position Internal to Lab; colocated test for cssAxis.ts
 *
 * Every stop must have the same command list, so that CSS can interpolate `d`.
 */

import {describe, expect, it} from 'vitest';

import {lucideModel} from '../__tests__/harness';
import {axisCSS} from './cssAxis';
import type {Master} from '../format/types';

function outline(name: string): Master {
  const v = lucideModel().icons[name].variants.outline;
  if (!('surfaces' in v)) {
    throw new Error(`${name}: outline is not a master`);
  }
  return v;
}

const commands = (d: string): string => d.replace(/[^MLZ]/g, '');

describe('axisCSS', () => {
  it('every stop has the same command list, so CSS can interpolate d', () => {
    const axis = axisCSS({
      axis: 'state',
      from: outline('toggle-left'),
      to: outline('toggle-right'),
      selector: '.t',
    });
    expect(axis.ds.length).toBe(5);
    for (const d of axis.ds) {
      expect(commands(d)).toBe(commands(axis.ds[0]));
    }
    expect(axis.ds[0]).not.toBe(axis.ds[4]);
    expect(axis.property).toBe('--icon-state');
  });

  it('CSS registers the axis, selects stops, and honours reduced motion', () => {
    const {css} = axisCSS({
      axis: 'state',
      from: outline('toggle-left'),
      to: outline('toggle-right'),
      selector: '.t',
    });
    expect(css).toMatch(/@property --icon-state \{/);
    expect(css).toMatch(/@container style\(--icon-state >= 0\.88\)/);
    expect(css).toMatch(/@container style\(--icon-state: 1\)/);
    expect(css).toMatch(/transition: d /);
    expect(css).toMatch(
      /prefers-reduced-motion: reduce\) \{\n {2}\.t path \{ transition: none; \}/,
    );
    expect(css).not.toMatch(/javascript|url\(/i);
  });

  it('a pair with a different signature is refused (use a discrete swap)', () => {
    expect(() =>
      axisCSS({
        axis: 'state',
        from: outline('lock'),
        to: outline('lock-open'),
        selector: '.t',
      }),
    ).toThrow(/same signature/);
  });

  it('axis names and stops are validated', () => {
    const base = {
      from: outline('toggle-left'),
      to: outline('toggle-right'),
      selector: '.t',
    };
    expect(() => axisCSS({...base, axis: 'x;}body{'})).toThrow(TypeError);
    expect(() => axisCSS({...base, axis: 'state', stops: [0, 0.5]})).toThrow(
      TypeError,
    );
    expect(() =>
      axisCSS({...base, axis: 'state', stops: [0, 0.6, 0.4, 1]}),
    ).toThrow(TypeError);
  });
});
