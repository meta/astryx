// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {getReferenceColors} from '../components/docs/referenceColors';
import {docTopics} from '../generated/docsRegistry';

const hex = /^#(?:[0-9a-f]{6}|[0-9a-f]{8})$/i;

describe('Token reference colors', () => {
  it('uses the Neutral overrides and Core data defaults in both modes', () => {
    const values = getReferenceColors([
      '`--color-border` and `--color-data-categorical-blue`',
    ]);
    expect(
      values.map(value => [
        value.name,
        value.light.toUpperCase(),
        value.dark.toUpperCase(),
      ]),
    ).toEqual([
      ['--color-border', '#00000014', '#FFFFFF1A'],
      ['--color-data-categorical-blue', '#0171E3', '#0171E3'],
    ]);
  });

  it('keeps the order of explicit colors and skips duplicate and non-color values', () => {
    const values = getReferenceColors([
      'Text: `--color-text-primary`; radius: `--radius-element`',
      'Border: `--color-border`; text: `--color-text-primary`',
      'Series data token; --color-data-categorical-blue',
    ]);
    expect(values.map(value => value.name)).toEqual([
      '--color-text-primary',
      '--color-border',
    ]);
    expect(
      getReferenceColors(['`--color-missing` and a series color']),
    ).toEqual([]);
  });

  it('resolves both mode values for every authored color in the reference tables', () => {
    const reference = docTopics.find(
      topic => topic.topic === 'visualization-references',
    );
    expect(reference).toBeDefined();
    for (const section of reference!.sections) {
      for (const block of section.content) {
        if (block.type !== 'table') {
          continue;
        }
        for (const row of block.rows ?? []) {
          const authored = [
            ...new Set(
              row.flatMap(cell =>
                [...cell.matchAll(/`(--color-[a-z0-9-]+)`/g)].map(
                  match => match[1],
                ),
              ),
            ),
          ];
          const colors = getReferenceColors(row);
          expect(
            colors.map(color => color.name),
            section.title,
          ).toEqual(authored);
          for (const color of colors) {
            expect(color.light, color.name).toMatch(hex);
            expect(color.dark, color.name).toMatch(hex);
          }
        }
      }
    }
  });
});
