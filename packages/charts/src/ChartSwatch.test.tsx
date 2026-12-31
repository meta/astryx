// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ChartSwatch.test.tsx
 * @input Uses vitest, @testing-library/react, ChartSwatch
 * @output Functional tests for the ChartSwatch color primitive
 * @position Colocated test for ChartSwatch.tsx (issue #4295 viz coverage)
 */

import {describe, it, expect} from 'vitest';
import {render} from '@testing-library/react';
import {ChartSwatch, swatchVariantForType} from './ChartSwatch';

describe('ChartSwatch', () => {
  it('renders a decorative element hidden from the accessibility tree', () => {
    const {container} = render(<ChartSwatch color="#ff0000" />);
    const swatch = container.firstElementChild;
    expect(swatch).not.toBeNull();
    expect(swatch).toHaveAttribute('aria-hidden', 'true');
  });

  it('applies the given color through a dynamic style', () => {
    const {container} = render(<ChartSwatch color="#ff0000" />);
    const swatch = container.firstElementChild as HTMLElement;
    expect(swatch.getAttribute('style')).toContain('#ff0000');
  });

  it('styles the square and line variants differently', () => {
    const {container: square} = render(<ChartSwatch color="#000" />);
    const {container: line} = render(
      <ChartSwatch color="#000" variant="line" />,
    );
    expect(square.firstElementChild!.className).not.toBe(
      line.firstElementChild!.className,
    );
  });
});

/**
 * The value a style rule that matches `el` declares for `property`. jsdom's
 * computed style drops a `var()` from the border-radius shorthand.
 */
function declared(el: Element, property: string): string {
  let value = '';
  for (const sheet of Array.from(document.styleSheets)) {
    for (const rule of Array.from(sheet.cssRules)) {
      if (rule instanceof CSSStyleRule && el.matches(rule.selectorText)) {
        value = rule.style.getPropertyValue(property) || value;
      }
    }
  }
  return value;
}

describe('ChartSwatch key shape', () => {
  it('draws the filled key as an 8px square with the data key radius and a 2px fallback', () => {
    const {container} = render(<ChartSwatch color="#000" />);
    const key = container.firstElementChild!;
    expect(declared(key, 'width')).toBe('8px');
    expect(declared(key, 'height')).toBe('8px');
    expect(declared(key, 'border-radius')).toBe('var(--radius-data-key,2px)');
  });

  it('centers the square in the 10px box the line key uses', () => {
    const {container: square} = render(<ChartSwatch color="#000" />);
    const {container: line} = render(
      <ChartSwatch color="#000" variant="line" />,
    );
    // 8px wide plus 1px on each inline side.
    expect(declared(square.firstElementChild!, 'margin-inline')).toBe('1px');
    expect(declared(line.firstElementChild!, 'width')).toBe('10px');
    expect(declared(line.firstElementChild!, 'height')).toBe('3px');
    expect(declared(line.firstElementChild!, 'border-radius')).toBe('1.5px');
  });
});

describe('swatchVariantForType', () => {
  it('maps bar series to the square chip', () => {
    expect(swatchVariantForType('bar')).toBe('square');
  });

  it('maps every non-bar series (and unknown types) to the line stroke', () => {
    expect(swatchVariantForType('line')).toBe('line');
    expect(swatchVariantForType('dot')).toBe('line');
    expect(swatchVariantForType('area')).toBe('line');
    expect(swatchVariantForType(undefined)).toBe('line');
  });
});
