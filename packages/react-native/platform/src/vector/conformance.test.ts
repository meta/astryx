// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The shared VectorScene conformance cases (conformance.json) against a JavaScript reference reader that follows
 * types.ts. The Kotlin reader (AstryxVectorSceneTest) runs the same cases; iOS follows the
 * same code paths (no unit-test target).
 */
import fs from 'node:fs';
import path from 'node:path';
import {VECTOR_MAX_NESTING} from './types';

type Summary = {error: string} | {leaves: number; paints: number; fit: string};
type Json = null | boolean | number | string | Json[] | {[key: string]: Json};

/** The deepest [ / { nesting, scanned iteratively (strings skipped). */
function nesting(text: string): number {
  let depth = 0;
  let max = 0;
  let inString = false;
  let escaped = false;
  for (const c of text) {
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (c === '\\') {
        escaped = true;
      } else if (c === '"') {
        inString = false;
      }
    } else if (c === '"') {
      inString = true;
    } else if (c === '[' || c === '{') {
      max = Math.max(max, ++depth);
    } else if (c === ']' || c === '}') {
      depth--;
    }
  }
  return max;
}

const isNum = (v: Json | undefined): v is number =>
  typeof v === 'number' && Number.isFinite(v);
const numbers = (v: Json | undefined): boolean =>
  Array.isArray(v) && v.every(isNum);
const obj = (v: Json | undefined): v is {[key: string]: Json} =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const COLOR = /^#[0-9a-fA-F]{8}$/;

/** null: the node is unreadable; otherwise whether the paint draws. */
function paint(v: Json | undefined): boolean | null {
  if (v === undefined || v === null) {
    return false;
  }
  if (typeof v === 'string') {
    return COLOR.test(v);
  }
  if (!obj(v)) {
    return false;
  }
  const coords =
    v.type === 'linear'
      ? ['x1', 'y1', 'x2', 'y2']
      : v.type === 'radial'
        ? ['cx', 'cy', 'r']
        : null;
  if (!coords) {
    return false;
  }
  if (!coords.every(k => v[k] === undefined || isNum(v[k]))) {
    return null;
  }
  if (
    v.bbox !== undefined &&
    !(numbers(v.bbox) && (v.bbox as number[]).length === 4)
  ) {
    return null;
  }
  const stops = Array.isArray(v.stops)
    ? v.stops.filter(
        s =>
          obj(s) &&
          isNum(s.offset) &&
          typeof s.color === 'string' &&
          COLOR.test(s.color),
      )
    : [];
  if (stops.length === 0) {
    return false;
  }
  const box = v.bbox as number[] | undefined;
  if (v.units !== 'user' && box && (box[2]! <= 0 || box[3]! <= 0)) {
    return false;
  }
  return true;
}

function count(nodes: Json, acc: {leaves: number; paints: number}): void {
  if (!Array.isArray(nodes)) {
    return;
  }
  for (const n of nodes) {
    if (!obj(n)) {
      continue;
    }
    if (n.type === 'group') {
      if (!Array.isArray(n.children)) {
        continue;
      }
      if (
        n.transform !== undefined &&
        !(numbers(n.transform) && (n.transform as number[]).length === 6)
      ) {
        continue;
      }
      if (n.clip !== undefined && !(obj(n.clip) && numbers(n.clip.path))) {
        continue;
      }
      count(n.children, acc);
      continue;
    }
    if (n.type !== undefined && n.type !== 'shape') {
      continue;
    }
    if (!numbers(n.path)) {
      continue;
    }
    if (
      n.transform !== undefined &&
      !(numbers(n.transform) && (n.transform as number[]).length === 6)
    ) {
      continue;
    }
    if (n.dash !== undefined && !numbers(n.dash)) {
      continue;
    }
    const fill = paint(n.fill);
    const stroke = paint(n.stroke);
    if (fill === null || stroke === null) {
      continue;
    }
    const width = isNum(n.strokeWidth) ? n.strokeWidth : 1;
    acc.leaves++;
    acc.paints += (fill ? 1 : 0) + (stroke && width > 0 ? 1 : 0);
  }
}

function summary(text: string): Summary {
  if (nesting(text) > VECTOR_MAX_NESTING) {
    return {error: 'too-deep'};
  }
  let root: Json;
  try {
    root = JSON.parse(text) as Json;
  } catch {
    return {error: 'unreadable'};
  }
  if (!obj(root)) {
    return {error: 'unreadable'};
  }
  if (root.version !== 1 && root.version !== 2) {
    return {error: 'unsupported-version'};
  }
  if (
    root.viewBox !== undefined &&
    root.viewBox !== null &&
    !(numbers(root.viewBox) && (root.viewBox as number[]).length === 4)
  ) {
    return {error: 'unreadable'};
  }
  const fit = root.fit === 'slice' || root.fit === 'none' ? root.fit : 'meet';
  const acc = {leaves: 0, paints: 0};
  count(root.shapes ?? [], acc);
  return {...acc, fit};
}

const fixture = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'conformance.json'), 'utf8'),
) as {
  maxNesting: number;
  cases: {name: string; json: string; expect: Summary}[];
};

it('uses the same ceiling as the fixture', () => {
  expect(fixture.maxNesting).toBe(VECTOR_MAX_NESTING);
});

it.each(fixture.cases.map(c => [c.name, c] as const))('%s', (_name, c) => {
  expect(summary(c.json)).toEqual(c.expect);
});
