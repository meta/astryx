// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file themeEntries.ts
 * @input A decoded model and a theme: size names, variant names and the
 *   weights behind them
 * @output Exports createIconEntries, enumerateRequests, prerender and SIZE_NAMES
 * @position Internal to Lab; maps an icon API of one variant name and one
 *   size name onto renderer.ts
 *
 * The callsite asks for a variant name and a size name. The theme owns the
 * continuous axes (weight, optical size, ink) behind those names. Entries
 * are pure: the same request always returns the same artwork, so build
 * tooling can enumerate and pre-render every request.
 */

import {type RenderResult, type SourceVariant, renderIcon} from './renderer';
import type {IconColors} from '../format/types';

export const SIZE_NAMES = ['xsm', 'sm', 'md', 'lg'] as const;

export type SizeName = (typeof SIZE_NAMES)[number];

export interface ThemeSize {
  px: number;
  /** Weight added at this size, in units. */
  weight?: number;
  colors?: IconColors;
}

export interface ThemeVariant {
  /** The model variant to render. Missing variants render `outline`. */
  master: string;
  weight?: number;
  colors?: IconColors;
}

export interface IconRequest {
  size?: string;
  variant?: string;
  /** Accessible name. Without it the icon is decorative. */
  title?: string;
}

export interface EntryInfo {
  name: string;
  size: SizeName;
  variant: string;
  result: RenderResult;
}

export type IconEntry<Art> = (request?: IconRequest) => Art;

export interface IconTheme<Art> {
  iconVariants: string[];
  icons: Record<string, IconEntry<Art>>;
}

export interface IconEntriesOptions<Art> {
  /** A decoded model (point loops). */
  model: {icons: Record<string, {variants: Record<string, SourceVariant>}>};
  /** Every size name needs a `px`. Default: 12, 16, 20 and 24px. */
  sizes?: Partial<Record<SizeName, ThemeSize>>;
  variants?: Record<string, ThemeVariant>;
  defaultVariant?: string;
  /** Wraps the svg, for example in a React node. Default: the svg string. */
  render?: (svg: string, info: EntryInfo) => Art;
  colors?: IconColors;
  /** The icons that get entries. Default: every icon of the model. */
  names?: string[];
  renderer?: {renderIcon: typeof renderIcon};
}

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) {
    throw new TypeError('createIconEntries: ' + msg);
  }
}

/** Builds one entry per icon from a theme. */
export function createIconEntries(
  opts: IconEntriesOptions<string>,
): IconTheme<string>;
export function createIconEntries<Art>(
  opts: IconEntriesOptions<Art> & {
    render: (svg: string, info: EntryInfo) => Art;
  },
): IconTheme<Art>;
export function createIconEntries<Art>(
  opts: IconEntriesOptions<Art | string>,
): IconTheme<Art | string> {
  check(
    opts && opts.model && opts.model.icons,
    'opts.model must be a decoded model',
  );
  const renderer = opts.renderer || {renderIcon};
  const sizes: Partial<Record<SizeName, ThemeSize>> = opts.sizes || {
    xsm: {px: 12},
    sm: {px: 16},
    md: {px: 20},
    lg: {px: 24},
  };
  for (const s of SIZE_NAMES) {
    const size = sizes[s];
    check(size && size.px > 0, 'sizes.' + s + '.px is required');
  }
  const variants = opts.variants || {outline: {master: 'outline'}};
  const variantNames = Object.keys(variants);
  const defaultVariant = opts.defaultVariant || variantNames[0];
  check(variants[defaultVariant], 'defaultVariant must be a listed variant');
  const render = opts.render || ((svg: string) => svg);
  const model = opts.model;
  const names = opts.names || Object.keys(model.icons);

  function entryFor(name: string): IconEntry<Art | string> {
    const icon = model.icons[name];
    check(icon, 'unknown icon ' + name);
    return (request: IconRequest = {}) => {
      const sizeName: SizeName = (SIZE_NAMES as readonly string[]).includes(
        request.size || '',
      )
        ? (request.size as SizeName)
        : 'md';
      // An unlisted variant renders the default artwork.
      const vName =
        request.variant && variants[request.variant]
          ? request.variant
          : defaultVariant;
      const v = variants[vName];
      const s = sizes[sizeName] as ThemeSize;
      const master = icon.variants[v.master] ? v.master : 'outline';
      const result = renderer.renderIcon({
        icon,
        variant: master,
        size: s.px,
        weight: (v.weight || 0) + (s.weight || 0),
        colors: v.colors || s.colors || opts.colors,
        title: request.title,
      });
      return render(result.svg, {name, size: sizeName, variant: vName, result});
    };
  }

  const icons: Record<string, IconEntry<Art | string>> = {};
  for (const n of names) {
    icons[n] = entryFor(n);
  }
  return {iconVariants: variantNames, icons};
}

export interface EnumeratedRequest {
  name: string;
  size: SizeName;
  variant?: string;
}

/** Every request an entry can receive: each size with no variant and with each listed variant. */
export function enumerateRequests<Art>(
  theme: IconTheme<Art>,
): EnumeratedRequest[] {
  const out: EnumeratedRequest[] = [];
  for (const name of Object.keys(theme.icons)) {
    for (const size of SIZE_NAMES) {
      out.push({name, size});
      for (const variant of theme.iconVariants) {
        out.push({name, size, variant});
      }
    }
  }
  return out;
}

/**
 * Pre-renders every request at build time, keyed `name:size:variant`. An app
 * that never morphs can ship these results and no renderer.
 */
export function prerender<Art>(theme: IconTheme<Art>): Record<string, Art> {
  const out: Record<string, Art> = {};
  for (const r of enumerateRequests(theme)) {
    out[r.name + ':' + r.size + ':' + (r.variant || '')] = theme.icons[r.name]({
      size: r.size,
      variant: r.variant,
    });
  }
  return out;
}
