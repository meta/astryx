// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file scripts/theme/icon-paths.test.ts
 * The vector icon table (scripts/theme/generate-icon-paths.mjs → src/icons/generated/iconPaths.ts): the committed table
 * is what a regeneration writes and covers every built-in icon name once; every shape is a well-formed compact path
 * (move/line/cubic/quadratic/close with the right arity, finite coordinates inside the 24-unit viewBox's neighbourhood)
 * with at least one paint; theme overrides name base glyphs only; the SVG → glyph conversion handles every Lucide
 * element kind, keeps only non-default stroke style, and refuses what is not a plain glyph (transforms, text, opacity,
 * a paint other than the icon colour).
 */
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {BUILTIN_ICON_NAMES} from '../../src/icons/registry';
import {
  ICON_GLYPH_STROKE,
  ICON_GLYPH_VIEW_BOX,
  ICON_GLYPHS,
  THEME_ICON_GLYPHS,
} from '../../src/icons/generated/iconPaths';
import type {IconGlyph} from '../../src/icons/generated/iconPaths';

const PACKAGE = path.resolve(__dirname, '../..');
const SCRIPT = path.join(PACKAGE, 'scripts/theme/generate-icon-paths.mjs');
// The icon sources (the Neutral catalog under experiments/) belong to the repository's workspace; a checkout of the
// package alone keeps the generated table as shipped, so the freshness check skips there.
const HAS_ICON_SOURCES = fs.existsSync(
  path.join(PACKAGE, '../../experiments/neutral-catalog/icon-resources.json'),
);
const ARITY: Record<number, number> = {0: 2, 1: 2, 2: 6, 3: 4, 4: 0};

/** The conversion's test seam: one SVG → its glyph, or the generator's error message. */
function glyphOf(svg: string): IconGlyph {
  const result = spawnSync(process.execPath, [SCRIPT, '--glyph'], {
    input: svg,
    encoding: 'utf8',
    cwd: PACKAGE,
  });
  if (result.status !== 0) {
    throw new Error(result.stderr.trim());
  }
  return JSON.parse(result.stdout) as IconGlyph;
}

function checkGlyph(glyph: IconGlyph, where: string): void {
  expect(glyph.shapes.length).toBeGreaterThan(0);
  for (const shape of glyph.shapes) {
    expect(shape.stroke === true || shape.fill === true).toBe(true);
    const p = shape.path;
    let i = 0;
    let moves = 0;
    while (i < p.length) {
      const command = p[i]!;
      expect(command in ARITY).toBe(true);
      if (command === 0) {
        moves += 1;
      }
      for (let k = 1; k <= ARITY[command]!; k++) {
        const value = p[i + k]!;
        expect(Number.isFinite(value)).toBe(true);
        // Control points of arc-derived cubics may step a little outside the box; drawn geometry stays near it.
        expect(value).toBeGreaterThanOrEqual(-ICON_GLYPH_VIEW_BOX);
        expect(value).toBeLessThanOrEqual(2 * ICON_GLYPH_VIEW_BOX);
        expect(Math.round(value * 1000) / 1000).toBe(value);
      }
      i += 1 + ARITY[command]!;
    }
    expect(i).toBe(p.length);
    expect(moves).toBeGreaterThan(0);
    if (shape.strokeWidth !== undefined) {
      expect(shape.strokeWidth).not.toBe(ICON_GLYPH_STROKE.width);
    }
    if (shape.cap !== undefined) {
      expect(shape.cap).not.toBe(ICON_GLYPH_STROKE.cap);
    }
    if (shape.join !== undefined) {
      expect(shape.join).not.toBe(ICON_GLYPH_STROKE.join);
    }
  }
  expect(where).toBeTruthy();
}

test('the committed table is current, sorted, and covers every built-in icon name exactly once', () => {
  const out = execFileSync(process.execPath, [SCRIPT, '--check'], {
    encoding: 'utf8',
    cwd: PACKAGE,
  });
  expect(out).toContain(
    HAS_ICON_SOURCES ? 'icon-paths: current' : 'icon-paths: skipped',
  );
  const names = Object.keys(ICON_GLYPHS);
  // Every built-in name, plus the namespaced core fallbacks Neutral's manifest inherits (`numberInput:stepperDown`), as the PNG tables.
  for (const name of BUILTIN_ICON_NAMES) {
    expect(names).toContain(name);
  }
  const extra = names.filter(
    name => !(BUILTIN_ICON_NAMES as readonly string[]).includes(name),
  );
  expect(
    extra.every(name => /^[a-z][A-Za-z0-9]*:[a-z][A-Za-z0-9]*$/.test(name)),
  ).toBe(true);
  expect(new Set(names).size).toBe(names.length);
  expect(names).toEqual(
    [...names].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
  );
}, 120_000);

test('every glyph is well-formed compact path data with a paint, in the viewBox', () => {
  for (const [name, glyph] of Object.entries(ICON_GLYPHS)) {
    checkGlyph(glyph, name);
  }
  for (const [theme, glyphs] of Object.entries(THEME_ICON_GLYPHS)) {
    for (const [name, glyph] of Object.entries(glyphs)) {
      expect(ICON_GLYPHS[name]).toBeDefined();
      expect(JSON.stringify(glyph)).not.toBe(JSON.stringify(ICON_GLYPHS[name]));
      checkGlyph(glyph, `${theme}/${name}`);
    }
  }
  // The filled variants carry a fill; plain glyphs are stroke-only.
  expect(ICON_GLYPHS.heartFill!.shapes.some(shape => shape.fill)).toBe(true);
  expect(
    ICON_GLYPHS.heart!.shapes.every(
      shape => shape.fill === undefined && shape.stroke,
    ),
  ).toBe(true);
});

test('SVG → glyph: every Lucide element kind, inherited root attributes, only non-default stroke style kept', () => {
  const svg = (
    body: string,
    root = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"',
  ) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" ${root}>${body}</svg>`;
  const glyph = glyphOf(
    svg(
      '<path d="M18 6 6 18"/><circle cx="12" cy="12" r="3"/><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="2" y1="2" x2="22" y2="22"/><polyline points="22 12 16 12 14 15"/><polygon points="3 11 22 2 13 21"/><ellipse cx="12" cy="12" rx="10" ry="5"/>',
    ),
  );
  expect(glyph.shapes).toHaveLength(7);
  for (const shape of glyph.shapes) {
    expect(shape).toEqual({path: shape.path, stroke: true});
  }
  expect(glyph.shapes[0]!.path).toEqual([0, 18, 6, 1, 6, 18]);
  // A polyline is open; a polygon closes.
  expect(glyph.shapes[4]!.path.at(-1)).not.toBe(4);
  expect(glyph.shapes[5]!.path.at(-1)).toBe(4);
  // Filled shape, square caps, a thinner stroke, an element's own fill="none" over an inherited fill.
  const styled = glyphOf(
    svg(
      '<path d="M0 0h24v24H0z" fill="currentColor"/><path d="M2 2h4" stroke-linecap="square" stroke-width="1.5"/><path d="M2 4h4" fill="none"/>',
      'fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"',
    ),
  );
  expect(styled.shapes[0]).toEqual({
    path: styled.shapes[0]!.path,
    stroke: true,
    fill: true,
  });
  expect(styled.shapes[1]).toEqual({
    path: styled.shapes[1]!.path,
    stroke: true,
    fill: true,
    strokeWidth: 1.5,
    cap: 'square',
  });
  expect(styled.shapes[2]).toEqual({
    path: styled.shapes[2]!.path,
    stroke: true,
  });
  // Arcs become cubics; numbers are rounded to three decimals.
  const arc = glyphOf(svg('<path d="M12 2a10 10 0 0 1 10 10"/>'));
  expect(arc.shapes[0]!.path[0]).toBe(0);
  expect(arc.shapes[0]!.path[3]).toBe(2);
  expect(
    arc.shapes[0]!.path.every(
      value => Math.round(value * 1000) / 1000 === value,
    ),
  ).toBe(true);
});

test('SVG → glyph refuses what is not a plain glyph', () => {
  const svg = (
    body: string,
    root = 'fill="none" stroke="currentColor" stroke-width="2"',
  ) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" ${root}>${body}</svg>`;
  expect(() =>
    glyphOf(svg('<path d="M0 0h4" transform="rotate(45)"/>')),
  ).toThrow(/transform/);
  expect(() => glyphOf(svg('<text x="0" y="0">a</text>'))).toThrow(/<text>/);
  expect(() => glyphOf(svg('<path d="M0 0h4" opacity="0.5"/>'))).toThrow(
    /opacity/,
  );
  expect(() => glyphOf(svg('<path d="M0 0h4" stroke="#ff0000"/>'))).toThrow(
    /icon colour/,
  );
  expect(() =>
    glyphOf(svg('<path d="M0 0h4"/>', 'fill="none" stroke="none"')),
  ).toThrow(/neither stroke nor fill/);
  expect(() =>
    glyphOf(
      `<svg viewBox="0 0 16 16" stroke="currentColor"><path d="M0 0h4"/></svg>`,
    ),
  ).toThrow(/viewBox/);
  expect(() => glyphOf(svg(''))).toThrow(/no drawn shape/);
});
