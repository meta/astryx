// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file rendererA11y.test.ts
 * @input The Heroicons test model
 * @output Checks the accessibility attributes and colour defaults of the emitted svg
 * @position Internal to Lab tests
 */

import {describe, expect, it} from 'vitest';

import {renderIcon} from './renderer';
import {heroiconsModel} from '../__tests__/harness';

const icon = heroiconsModel().icons['academic-cap'];

describe('renderIcon accessibility and colours', () => {
  it('defaults the ink to currentColor', () => {
    const r = renderIcon({variant: 'outline', icon});
    expect(r.svg).toMatch(/<path[^>]*fill="currentColor"/);
    expect(r.svg).not.toMatch(/#111111/);
  });

  it('uses an explicit ink', () => {
    const r = renderIcon({variant: 'outline', icon, colors: {ink: '#ff0000'}});
    expect(r.svg).toMatch(/fill="#ff0000"/);
  });

  it('makes an icon without a title decorative', () => {
    const r = renderIcon({variant: 'outline', icon});
    expect(r.svg).toMatch(/^<svg[^>]*aria-hidden="true"[^>]*focusable="false"/);
    expect(r.svg).not.toMatch(/role="img"/);
  });

  it('names the icon with an escaped title', () => {
    const r = renderIcon({
      variant: 'outline',
      icon,
      title: 'Grad <cap> & gown',
    });
    expect(r.svg).toMatch(
      /^<svg[^>]*role="img"><title>Grad &lt;cap&gt; &amp; gown<\/title>/,
    );
    expect(r.svg).not.toMatch(/aria-hidden/);
  });
});
