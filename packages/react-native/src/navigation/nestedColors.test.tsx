// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Colours inside object props. React Native processes a top-level ColorValue prop of a native component (its view
 * config carries processColor) but never one nested in an object or an array element: a raw colour string there
 * reaches native unprocessed (Fabric reads 0, clear). This guard walks every codegen spec for nested ColorValue fields
 * and requires each to have a known JavaScript processor: the router (ROUTER_NESTED_COLORS) for the navigation hosts,
 * the platform's native appearance (useNativeAppearance) for `appearance.accent`. A new nested colour fails here until
 * whoever sends it processes it and lists it.
 */
import fs from 'node:fs';
import path from 'node:path';
import {Text} from 'react-native';
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {mockNavigationHosts} from '../../platform/src/testing';
import {NavigationRoot, createNavigationRef} from './index';
import {createStack} from './stack/createStack';
import {
  ROUTER_NESTED_COLORS,
  nativeColor,
  toNativeScreenProps,
} from './stack/hostProps';

const SPECS = path.resolve(__dirname, '../../platform/src/specs');

/** Nested fields processed outside the router, by spec type path (file name, then the path inside it). */
const PROCESSED_ELSEWHERE: Readonly<Record<string, string>> = {
  'AstryxPresentationHostNativeComponent.ts NativeProps.appearance.accent':
    'useNativeAppearance (platform/src/appearance.tsx)',
  'AstryxDatePickerNativeComponent.ts NativeProps.appearance.accent':
    'useNativeAppearance (platform/src/appearance.tsx)',
  'AstryxNativeButtonNativeComponent.ts NativeProps.appearance.accent':
    'useNativeAppearance (platform/src/appearance.tsx)',
  'AstryxNativeTextFieldNativeComponent.ts NativeProps.appearance.accent':
    'useNativeAppearance (platform/src/appearance.tsx)',
};

function specFiles(dir: string): string[] {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return specFiles(full);
    }
    return /NativeComponent\.ts$/.test(entry.name) ? [full] : [];
  });
}

/**
 * The ColorValue fields of one spec source, each as `<file> <type path>` and whether it is top-level (a direct property
 * of the props interface). A small type reader over the spec's declarations (`export type X = Readonly<{ … }>`,
 * `interface NativeProps … { … }`): an object type (`Readonly<{ … }>`, or a plain `{ … }`, as a property or an array
 * element: `{ … }[]`, `ReadonlyArray<{ … }>`) is read member by member, however it is laid out over lines; a colour is a
 * member typed `ColorValue`, `CodegenTypes.WithDefault<ColorValue, …>` or `ReadonlyArray<ColorValue>`. A named type is
 * not followed (its own declaration is read). A declaration it cannot read throws, so a new spec shape fails the guard
 * instead of hiding its colours.
 */
export function colorFields(
  file: string,
  source: string,
): Array<{id: string; topLevel: boolean}> {
  const name = path.basename(file);
  const out: Array<{id: string; topLevel: boolean}> = [];
  // Comments out, strings kept (a string literal type holds no braces the reader would miscount: it skips them).
  const text = source
    .replace(/\/\*[\s\S]*?\*\//g, match => match.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"])\/\/[^\n]*/g, '$1');
  let i = 0;
  const fail = (what: string): never => {
    throw new Error(
      `nestedColors: ${name}: ${what} the scanner does not read at "${text
        .slice(i, i + 40)
        .replace(/\s+/g, ' ')
        .trim()}" (teach colorFields the shape)`,
    );
  };
  const blank = () => {
    while (i < text.length && /\s/.test(text[i]!)) {
      i += 1;
    }
  };
  const eat = (token: string) => {
    blank();
    if (!text.startsWith(token, i)) {
      fail(`a missing "${token}":`);
    }
    i += token.length;
  };
  /** Skips a type expression this reader does not open (a name, a union, a generic), up to the depth-0 `;`, `,`, `}` or `>`. */
  const skipType = (): string => {
    const from = i;
    let depth = 0;
    while (i < text.length) {
      const ch = text[i]!;
      if (ch === "'" || ch === '"') {
        const close = text.indexOf(ch, i + 1);
        i = close < 0 ? text.length : close + 1;
        continue;
      }
      if (ch === '{' || ch === '(' || ch === '[' || ch === '<') {
        depth += 1;
      } else if (ch === '}' || ch === ')' || ch === ']' || ch === '>') {
        if (depth === 0) {
          break;
        }
        depth -= 1;
      } else if ((ch === ';' || ch === ',') && depth === 0) {
        break;
      } else if (ch === '=' && text[i + 1] === '>') {
        i += 1;
      } // an arrow in a function type
      i += 1;
    }
    return text.slice(from, i).trim();
  };
  const isColor = (type: string) =>
    /^(?:CodegenTypes\.WithDefault<\s*|ReadonlyArray<\s*)?ColorValue\b/.test(
      type,
    );
  /** Reads one type at `i`: an object type's members go to `members(path)`; returns the text of any other type. */
  const readType = (at: string[], topLevel: boolean): string | null => {
    blank();
    for (const wrapper of ['Readonly<', 'ReadonlyArray<']) {
      if (
        text.startsWith(wrapper, i) &&
        /^\s*\{/.test(text.slice(i + wrapper.length))
      ) {
        i += wrapper.length;
        readType(at, false);
        eat('>');
        arraySuffix();
        return null;
      }
    }
    if (text[i] === '{') {
      readMembers(at, topLevel);
      arraySuffix();
      return null;
    }
    return skipType();
  };
  const arraySuffix = () => {
    for (;;) {
      blank();
      if (text.startsWith('[]', i)) {
        i += 2;
      } else {
        return;
      }
    }
  };
  const readMembers = (at: string[], topLevel: boolean) => {
    eat('{');
    for (;;) {
      blank();
      if (text[i] === '}') {
        i += 1;
        return;
      }
      const member =
        /^(?:readonly\s+)?([A-Za-z_$][\w$]*|'[^']*'|"[^"]*")\s*\??\s*:/.exec(
          text.slice(i),
        );
      if (!member) {
        fail('a member');
      }
      i += member![0].length;
      const key = member![1]!.replace(/^['"]|['"]$/g, '');
      const type = readType([...at, key], false);
      if (type !== null && isColor(type)) {
        out.push({id: `${name} ${[...at, key].join('.')}`, topLevel});
      }
      blank();
      if (text[i] === ';' || text[i] === ',') {
        i += 1;
      }
    }
  };
  const declaration =
    /\b(?:type\s+(\w+)\s*(?:<[^=]*>)?\s*=|interface\s+(\w+)[^{]*(?=\{))/g;
  let depth = 0;
  for (let at = 0; at < text.length;) {
    declaration.lastIndex = at;
    const match = declaration.exec(text);
    if (!match) {
      break;
    }
    for (let k = at; k < match.index; k++) {
      depth += text[k] === '{' ? 1 : text[k] === '}' ? -1 : 0;
    }
    if (depth !== 0) {
      at = match.index + match[0].length;
      continue;
    }
    i = match.index + match[0].length;
    const owner = (match[1] ?? match[2])!;
    if (match[2] !== undefined) {
      readMembers([owner], /Props$/.test(owner));
    } else {
      readType([owner], /Props$/.test(owner));
    }
    at = i;
  }
  return out;
}

describe('nested ColorValue fields in the codegen specs', () => {
  it('the scanner finds nested and top-level colours', () => {
    const sample = [
      'export type Item = Readonly<{',
      '  color?: ColorValue;',
      '}>;',
      'export interface NativeProps extends ViewProps {',
      '  tint?: ColorValue;',
      '  style2?: Readonly<{backgroundColor?: ColorValue}>;',
      '  appearance?: Readonly<{',
      '    accent?: ColorValue;',
      '  }>;',
      '  items?: ReadonlyArray<Item>;',
      '}',
    ].join('\n');
    expect(colorFields('/x/XNativeComponent.ts', sample)).toEqual([
      {id: 'XNativeComponent.ts Item.color', topLevel: false},
      {id: 'XNativeComponent.ts NativeProps.tint', topLevel: true},
      {
        id: 'XNativeComponent.ts NativeProps.style2.backgroundColor',
        topLevel: false,
      },
      {
        id: 'XNativeComponent.ts NativeProps.appearance.accent',
        topLevel: false,
      },
    ]);
  });

  it('the scanner reads every object type, however it is laid out, and refuses a member it cannot read', () => {
    expect(
      colorFields(
        '/x/YNativeComponent.ts',
        'export type Plain = {\n  color?: ColorValue;\n};',
      ),
    ).toEqual([{id: 'YNativeComponent.ts Plain.color', topLevel: false}]);
    expect(
      colorFields(
        '/x/YNativeComponent.ts',
        'export interface NativeProps extends ViewProps {\n  style?: {\n    color?: ColorValue;\n  };\n}',
      ),
    ).toEqual([
      {id: 'YNativeComponent.ts NativeProps.style.color', topLevel: false},
    ]);
    // One shape on one line and as a formatter wraps it: the same fields.
    const oneLine =
      'export type E = Readonly<{\n  codes: {value: string; tint: ColorValue; corners: {x: Double; c?: CodegenTypes.WithDefault<ColorValue, null>}[]}[];\n}>;';
    const wrapped =
      'export type E = Readonly<{\n  codes: {\n    value: string;\n    tint: ColorValue;\n    corners: {\n      x: Double;\n      c?: CodegenTypes.WithDefault<\n        ColorValue,\n        null\n      >;\n    }[];\n  }[];\n}>;';
    expect(colorFields('/x/E.ts', wrapped)).toEqual(
      colorFields('/x/E.ts', oneLine),
    );
    expect(colorFields('/x/E.ts', oneLine).map(field => field.id)).toEqual([
      'E.ts E.codes.tint',
      'E.ts E.codes.corners.c',
    ]);
    expect(() =>
      colorFields(
        '/x/YNativeComponent.ts',
        'export interface NativeProps {\n  [key: string]: ColorValue;\n}',
      ),
    ).toThrow(/does not read/);
  });

  it('every nested colour in a spec has a JavaScript processor (the router or the native appearance)', () => {
    const nested = specFiles(SPECS)
      .flatMap(file => colorFields(file, fs.readFileSync(file, 'utf8')))
      .filter(field => !field.topLevel)
      .map(field => field.id)
      .sort();
    const known = [
      ...Object.keys(ROUTER_NESTED_COLORS),
      ...Object.keys(PROCESSED_ELSEWHERE),
    ].sort();
    expect(nested).toEqual(known);
  });
});

function ScreenA() {
  return <Text>a</Text>;
}

describe('the router sends nested colours processed', () => {
  it("headerStyle.backgroundColor and the title styles' colours reach the host as numbers, not strings", () => {
    const props = toNativeScreenProps(
      {
        headerStyle: {backgroundColor: '#336699'},
        headerTitleStyle: {fontSize: 17, color: 'red'},
        headerLargeTitleStyle: {color: 'rgba(0, 0, 0, 0.5)'},
      },
      'system',
    );
    expect(typeof props.headerStyle?.backgroundColor).toBe('number');
    expect(props.headerStyle?.backgroundColor).toBe(nativeColor('#336699'));
    expect(typeof props.headerTitleStyle?.color).toBe('number');
    expect(props.headerTitleStyle?.fontSize).toBe(17);
    expect(typeof props.headerLargeTitleStyle?.color).toBe('number');
    // Not a colour: left out rather than sent as something native would read as clear.
    expect(
      toNativeScreenProps(
        {headerStyle: {backgroundColor: 'not-a-colour'}},
        'system',
      ).headerStyle,
    ).toBeUndefined();
  });

  it('the stack screen host receives the processed colour', () => {
    const hosts = mockNavigationHosts();
    try {
      const S = createStack<{A: undefined}>();
      const ref = createNavigationRef();
      let tree: ReactTestRenderer | undefined;
      act(() => {
        tree = renderer.create(
          <NavigationRoot ref={ref}>
            <S.Navigator render="system">
              <S.Screen
                name="A"
                component={ScreenA}
                options={{
                  headerStyle: {backgroundColor: '#ffffff'},
                  headerTitleStyle: {color: '#000000'},
                }}
              />
            </S.Navigator>
          </NavigationRoot>,
        );
      });
      const screen = hosts.stackScreen(ref.getCurrentRoute()!.key)!;
      expect(typeof screen.headerStyle?.backgroundColor).toBe('number');
      expect(
        typeof (screen.headerTitleStyle as {color?: unknown} | undefined)
          ?.color,
      ).toBe('number');
      act(() => tree!.unmount());
    } finally {
      hosts.restore();
    }
  });
});
