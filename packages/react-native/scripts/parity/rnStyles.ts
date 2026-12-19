// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * React Native style reader for the web-parity audit (docs/parity/web-parity.md). Every `use<Name>Styles` hook exported
 * by a `src/**\/*.styles.ts` module is rendered once under a *fingerprint* theme: a token tree shaped like the real
 * ones in which every colour, spacing step, radius, size, focus metric, type size and shadow holds a value no other
 * token holds. Reading a style value back through that table names the token the style asked for (`#0f002aff` →
 * `$color.backgroundSurface`), so the comparison is token against token and never depends on two tokens happening to
 * share a colour in one theme. A value the table does not know is a literal (`0`, `'transparent'`, a platform
 * constant) or a computed value (`computed:…`: arithmetic on a token, such as a scaled height).
 */
import fs from 'fs';
import path from 'path';
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {isStyleGroup} from '../../src/styles/createStyles';
import {AstryxProvider} from '../../src/theme/AstryxProvider';
import {defaultTheme} from '../../src/theme/generated/defaultTheme';
import type {
  ColorValue,
  ThemeDefinition,
  Tokens,
  TypeStyleTokens,
} from '../../src/theme/generated/Tokens';

export const SRC_ROOT = path.resolve(__dirname, '../../src');

/** A decoded style value: a token path (`$space.s2`), a literal, or `computed:<value>`. */
export type RnScalar = string | number | null;
export type RnStyle = Readonly<Record<string, RnScalar>>;

const ROLE_WEIGHT = 900;
const NAMED_WEIGHTS = {
  normal: 100,
  medium: 200,
  semibold: 300,
  bold: 400,
} as const;
const ROLE_KEYS = [
  'body',
  'code',
  'display1',
  'display2',
  'display3',
  'heading1',
  'heading2',
  'heading3',
  'heading4',
  'heading5',
  'heading6',
  'label',
  'large',
  'supporting',
] as const;

// Token values sit 1000 apart in separate ranges with a .25 signature, so any arithmetic on tokens (a difference, a half,
// a sum) reads back as `computed:`; real literals (0, 1, a platform constant) stay small.
const hex = (n: number, width: number) => n.toString(16).padStart(width, '0');

export interface Fingerprint {
  readonly theme: ThemeDefinition;
  /** Decodes one style value of the named property. */
  decode(property: string, value: unknown): RnScalar;
}

export function createFingerprint(
  base: Tokens = defaultTheme.light,
): Fingerprint {
  const colours = new Map<string, string>();
  const numbers = new Map<number, string>();
  let colourIndex = 1;
  const colour = (tokenPath: string, family: number): ColorValue => {
    const value = `#${hex(family, 2)}${hex(colourIndex++, 4)}ff` as ColorValue;
    colours.set(value.slice(0, 7), tokenPath);
    return value;
  };
  // Every numeric token ends in .25: a sum of two tokens ends in .5, a difference in .0 and a half in .125, so token
  // arithmetic never lands on another token's value.
  const number = (tokenPath: string, start: number) => {
    const value = start + 0.25;
    numbers.set(value, tokenPath);
    return value;
  };
  const sorted = (record: object) => Object.keys(record).sort();

  const color = Object.fromEntries(
    sorted(base.color).map(key => [key, colour(`color.${key}`, 0x0f)]),
  ) as unknown as Tokens['color'];
  const space = Object.fromEntries(
    sorted(base.space).map((key, i) => [
      key,
      number(`space.${key}`, 100000 + i * 1000),
    ]),
  ) as unknown as Tokens['space'];
  const radius = Object.fromEntries(
    sorted(base.radius).map((key, i) => [
      key,
      number(`radius.${key}`, 200000 + i * 1000),
    ]),
  ) as unknown as Tokens['radius'];
  const size = Object.fromEntries(
    sorted(base.size).map((key, i) => [
      key,
      number(`size.${key}`, 300000 + i * 1000),
    ]),
  ) as unknown as Tokens['size'];
  const focus: Tokens['focus'] = {
    outlineColor: colour('focus.outlineColor', 0x0e),
    outlineWidth: number('focus.outlineWidth', 600000),
    outlineOffset: number('focus.outlineOffset', 601000),
  };
  const fontSize = Object.fromEntries(
    sorted(base.font.size).map((key, i) => [
      key,
      number(`font.size.${key}`, 500000 + i * 1000),
    ]),
  ) as unknown as Tokens['font']['size'];
  const leadings = new Map<number, string>();
  const roleWeights = new Map<string, string>();
  const roles = Object.fromEntries(
    ROLE_KEYS.map((key, i) => {
      // A role's weight is unique too (901, 902, …: style values here are never drawn), so a role weight reads back by name
      // even beside another role's size.
      const weight = (ROLE_WEIGHT + 1 + i) as TypeStyleTokens['weight'];
      roleWeights.set(String(weight), `font.${key}.weight`);
      const role: TypeStyleTokens = {
        size: number(`font.${key}.size`, 400000 + i * 1000),
        weight,
        leading: base.font[key].leading,
      };
      leadings.set(
        Math.round(role.size * role.leading * 100) / 100,
        `font.${key}.leading`,
      );
      return [key, role];
    }),
  ) as Record<(typeof ROLE_KEYS)[number], TypeStyleTokens>;
  const shadowColours = new Map<string, string>();
  const shadow = Object.fromEntries(
    sorted(base.shadow).map(key => {
      const layers = base.shadow[key as keyof Tokens['shadow']].map(layer => ({
        ...layer,
        color: colour(`shadow.${key}`, 0x0d),
      }));
      shadowColours.set(
        layers.map(layer => layer.color).join(','),
        `shadow.${key}`,
      );
      return [key, layers];
    }),
  ) as unknown as Tokens['shadow'];
  const tokens: Tokens = {
    color,
    space,
    radius,
    size,
    focus,
    shadow,
    motion: base.motion,
    font: {
      family: base.font.family,
      size: fontSize,
      weight: NAMED_WEIGHTS,
      ...roles,
    },
  };
  const theme: ThemeDefinition = {
    name: 'parity-fingerprint',
    light: tokens,
    dark: tokens,
    adaptations: [],
    onDark: {},
    onLight: {},
    local: {light: {}, dark: {}},
  };

  const decodeColour = (text: string): string | undefined => {
    const lower = text.toLowerCase();
    const tokenPath = colours.get(lower.slice(0, 7));
    if (!tokenPath || lower.length !== 9) {
      return undefined;
    }
    return lower.endsWith('ff')
      ? `$${tokenPath}`
      : `$${tokenPath}@${lower.slice(7)}`;
  };
  const decodeNumber = (n: number): RnScalar => {
    const direct = numbers.get(n) ?? numbers.get(-n);
    if (direct) {
      return n < 0 ? `-$${direct}` : `$${direct}`;
    }
    if (Math.abs(n) >= 900) {
      return `computed:${n}`;
    }
    return n;
  };
  const decodeShadow = (layers: readonly Record<string, unknown>[]): string => {
    const key = layers
      .map(layer => String(layer.color ?? '').toLowerCase())
      .join(',');
    const token = shadowColours.get(key);
    if (token) {
      return `$${token}`;
    }
    return layers
      .map(layer =>
        [
          layer.inset ? 'inset' : '',
          layer.offsetX ?? 0,
          layer.offsetY ?? 0,
          layer.blurRadius ?? 0,
          layer.spreadDistance ?? 0,
          typeof layer.color === 'string'
            ? `{${decodeColour(layer.color) ?? layer.color}}`
            : '',
        ]
          .filter(part => part !== '')
          .join(' '),
      )
      .join(', ');
  };

  return {
    theme,
    decode(property, value) {
      if (value === undefined || value === null) {
        return null;
      }
      if (property === 'boxShadow' && Array.isArray(value)) {
        return value.length === 0
          ? 'none'
          : decodeShadow(value as Record<string, unknown>[]);
      }
      if (property === 'lineHeight' && typeof value === 'number') {
        const leading = leadings.get(value);
        if (leading) {
          return `$${leading}`;
        }
      }
      if (property === 'fontWeight') {
        const weight = Number(value);
        const named = Object.entries(NAMED_WEIGHTS).find(
          ([, w]) => w === weight,
        );
        if (named) {
          return `$font.weight.${named[0]}`;
        }
        const role = roleWeights.get(String(value));
        if (role) {
          return `$${role}`;
        }
        return String(value);
      }
      if (typeof value === 'number') {
        return decodeNumber(value);
      }
      if (typeof value === 'string') {
        return decodeColour(value) ?? value;
      }
      if (Array.isArray(value)) {
        return `expr:${JSON.stringify(value)}`;
      }
      return `expr:${JSON.stringify(value)}`;
    },
  };
}

/** Every `src/**\/*.styles.ts` module, relative to src (posix). */
export function styleModules(root = SRC_ROOT): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== 'generated' && entry.name !== 'examples') {
          walk(full);
        }
      } else if (/\.styles\.ts$/.test(entry.name)) {
        out.push(path.relative(root, full).split(path.sep).join('/'));
      }
    }
  };
  walk(root);
  return out.sort();
}

type Tree = Record<string, unknown>;
const isPlainObject = (value: unknown): value is Tree =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function renderHook(hook: () => unknown, theme: ThemeDefinition): unknown {
  let result: unknown;
  function Probe(): null {
    result = hook();
    return null;
  }
  let tree: renderer.ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      React.createElement(AstryxProvider, {
        theme,
        mode: 'light',
        textScaleOverride: 1,
        children: React.createElement(Probe),
      }),
    );
  });
  act(() => tree?.unmount());
  return result;
}

/** One hook's leaves: `box` → style, `boxSize.md` → style. */
export function decodeTree(
  tree: unknown,
  fingerprint: Fingerprint,
  prefix = '',
  out: Record<string, RnStyle> = {},
): Record<string, RnStyle> {
  if (!isPlainObject(tree)) {
    return out;
  }
  if (prefix !== '' && !isStyleGroup(tree)) {
    out[prefix] = Object.fromEntries(
      Object.entries(tree).map(([key, value]) => [
        key,
        fingerprint.decode(key, value),
      ]),
    );
    return out;
  }
  for (const [key, value] of Object.entries(tree)) {
    decodeTree(value, fingerprint, prefix ? `${prefix}.${key}` : key, out);
  }
  return out;
}

export interface RnStyleIndex {
  /** `Field/Field.styles.ts#useFieldStyles.box` → decoded style. */
  readonly styles: ReadonlyMap<string, RnStyle>;
  /** Hooks that could not be rendered without arguments, with the error. */
  readonly skipped: ReadonlyArray<readonly [string, string]>;
}

/** Renders every style hook of every module under the fingerprint theme. */
export function readRnStyles(
  fingerprint = createFingerprint(),
  modules = styleModules(),
): RnStyleIndex {
  const styles = new Map<string, RnStyle>();
  const skipped: Array<readonly [string, string]> = [];
  for (const relative of modules) {
    const exports = require(path.join(SRC_ROOT, relative)) as Record<
      string,
      unknown
    >;
    for (const [name, hook] of Object.entries(exports)) {
      if (!/^use\w*Styles$/.test(name) || typeof hook !== 'function') {
        continue;
      }
      try {
        const tree = renderHook(hook as () => unknown, fingerprint.theme);
        for (const [leaf, style] of Object.entries(
          decodeTree(tree, fingerprint),
        )) {
          styles.set(`${relative}#${name}.${leaf}`, style);
        }
      } catch (error) {
        skipped.push([
          `${relative}#${name}`,
          (error as Error).message.split('\n')[0] ?? '',
        ]);
      }
    }
  }
  return {styles, skipped};
}
