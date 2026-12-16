// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `onPress` and `onClick` on the library's pressables: either name is the press, both first-class,
 * neither warns. When both are given, `onPress` runs and `onClick` does not. These tests check that rule on the
 * pressables directly (press fires each name; both given runs onPress only; no warning), on the bar item data headers
 * take (BarButton's data form: the system bars and the floating header), and that every contract with `onClick` also
 * declares `onPress` and every implementation resolves the two through `pressHandler`.
 */
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {
  argumentNames,
  assignedPropertyStrings,
  callsTo,
  exportedConsts,
  literalValue,
  parseSource,
  propertySignatureStrings,
  stringOf,
} from '../../test/sourceAst';
import {blankCode, unitAround} from '../../test/sourceText';
import {findByText, press} from '../../test/tree';
import {Button} from '../Button/Button';
import {DropdownMenuItem} from '../DropdownMenu/DropdownMenuItem';
import {describeMenu} from '../DropdownMenu/internal/describeMenu';
import {ClickableCard} from '../ClickableCard/ClickableCard';
import {floatingActions} from '../AppHeader/AppHeader';
import {IconButton} from '../IconButton/IconButton';
import {Item} from '../Item/Item';
import {Link} from '../Link/Link';
import {ListItem} from '../List/ListItem';
import {overflowOption} from '../OverflowList/internal/option';
import {Token} from '../Token/Token';
import {systemBarItem} from '../platform/chromeConfig';
import {PRESSABLE_COMPONENTS, pressHandler} from './pressProps';

const SRC = path.join(__dirname, '..');

type Press = {onClick?: () => void; onPress?: () => void};
const CASES: ReadonlyArray<{
  name: string;
  words: string;
  render: (press: Press) => React.ReactElement;
}> = [
  {name: 'Button', words: 'Save', render: p => <Button label="Save" {...p} />},
  {
    name: 'IconButton',
    words: 'Like',
    render: p => <IconButton label="Like" icon="heart" {...p} />,
  },
  {
    name: 'ClickableCard',
    words: 'Open card',
    render: p => <ClickableCard label="Open card" {...p} />,
  },
  {name: 'Item', words: 'Row', render: p => <Item label="Row" {...p} />},
  {
    name: 'ListItem',
    words: 'List row',
    render: p => <ListItem label="List row" {...p} />,
  },
  {
    name: 'Link',
    words: 'Read more',
    render: p => <Link {...p}>Read more</Link>,
  },
  {name: 'Token', words: 'Tag', render: p => <Token label="Tag" {...p} />},
];

/** The case's words as visible text, else as a spoken name (an icon-only button). */
function target(root: ReactTestInstance, words: string): ReactTestInstance {
  const named = root.findAll(
    node =>
      typeof node.type === 'string' && node.props.accessibilityLabel === words,
  );
  return named[0] ?? findByText(root, words);
}

let warn: jest.SpyInstance;
let error: jest.SpyInstance;
beforeEach(() => {
  warn = jest.spyOn(console, 'warn');
  error = jest.spyOn(console, 'error');
});
afterEach(() => {
  // Neither name warns (both are first-class).
  const pressWords = (calls: unknown[][]) =>
    calls
      .map(call => String(call[0]))
      .filter(text => /onPress|onClick/.test(text));
  expect(pressWords(warn.mock.calls)).toEqual([]);
  expect(pressWords(error.mock.calls)).toEqual([]);
  warn.mockRestore();
  error.mockRestore();
});

describe('onPress and onClick on a pressable', () => {
  it.each(CASES)('$name: onPress fires on a press', ({words, render}) => {
    const onPress = jest.fn();
    press(target(renderWithTheme(render({onPress})).root, words));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it.each(CASES)('$name: onClick fires on a press', ({words, render}) => {
    const onClick = jest.fn();
    press(target(renderWithTheme(render({onClick})).root, words));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it.each(CASES)(
    '$name: with both, onPress runs and onClick does not',
    ({words, render}) => {
      const onClick = jest.fn();
      const onPress = jest.fn();
      press(target(renderWithTheme(render({onClick, onPress})).root, words));
      expect(onPress).toHaveBeenCalledTimes(1);
      expect(onClick).not.toHaveBeenCalled();
    },
  );

  it('pressHandler: onPress when given, else onClick', () => {
    const onClick = (): void => undefined;
    const onPress = (): void => undefined;
    expect(pressHandler(onPress, onClick)).toBe(onPress);
    expect(pressHandler(undefined, onClick)).toBe(onClick);
    expect(pressHandler(onPress, undefined)).toBe(onPress);
    expect(pressHandler(undefined, undefined)).toBeUndefined();
  });
});

describe("the bar item data (BarButton's data form)", () => {
  const onClick = (): void => undefined;
  const onPress = (): void => undefined;

  it('the system bars take either name, onPress first', () => {
    expect(systemBarItem({id: 'a', label: 'Share', onPress})).toMatchObject({
      type: 'button',
      onPress,
    });
    expect(systemBarItem({id: 'b', label: 'Share', onClick})).toMatchObject({
      type: 'button',
      onPress: onClick,
    });
    expect(
      systemBarItem({id: 'c', label: 'Share', onClick, onPress}),
    ).toMatchObject({type: 'button', onPress});
  });

  it('the floating header takes either name, onPress first', () => {
    const [byPress, byClick, both] = floatingActions(
      [
        {id: 'a', label: 'Share', icon: 'heart', onPress},
        {id: 'b', label: 'Share', icon: 'heart', onClick},
        {id: 'c', label: 'Share', icon: 'heart', onClick, onPress},
      ],
      'bar',
    );
    expect(byPress).toMatchObject({onClick: onPress});
    expect(byClick).toMatchObject({onClick});
    expect(both).toMatchObject({onClick: onPress});
  });
});

describe("where the library reads a pressable's props itself", () => {
  it('the system menu (iOS presentation auto/native) runs an onPress-only DropdownMenuItem', () => {
    const onPress = jest.fn();
    const onClick = jest.fn();
    const described = describeMenu(
      'Edit',
      [
        <DropdownMenuItem key="a" label="Cut" onPress={onPress} />,
        <DropdownMenuItem
          key="b"
          label="Copy"
          onClick={onClick}
          onPress={onPress}
        />,
      ],
      {openURL: () => undefined},
    );
    described?.handlers.get('m.0')?.();
    expect(onPress).toHaveBeenCalledTimes(1);
    described?.handlers.get('m.1')?.();
    expect(onPress).toHaveBeenCalledTimes(2);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('an overflowed onPress-only child chosen from the More menu runs', () => {
    const onPress = jest.fn();
    const onClick = jest.fn();
    const byPress = overflowOption(
      {index: 0, child: <Button label="Share" onPress={onPress} />},
      'More',
    );
    byPress.onClick?.();
    expect(onPress).toHaveBeenCalledTimes(1);
    const both = overflowOption(
      {
        index: 1,
        child: <Button label="Share" onClick={onClick} onPress={onPress} />,
      },
      'More',
    );
    both.onClick?.();
    expect(onPress).toHaveBeenCalledTimes(2);
    expect(onClick).not.toHaveBeenCalled();
    expect(
      overflowOption(
        {index: 2, child: <Button label="Share" onClick={onClick} />},
        'More',
      ).onClick,
    ).toBe(onClick);
  });

  it('every read of a press named onClick also reads onPress (props, items, options, actions, accessories)', () => {
    // Internal objects that are not a caller's press, by file and name: a menu trigger's own handlers, a field's clear
    // control. (A text check over the read's statement, JSX attribute or array element, however it is laid out over
    // lines: destructured or bracket reads are not seen; the rendered tests above cover the pressables.)
    const INTERNAL = new Set([
      'BarButton/internal/target.tsx:trigger',
      'Selector/internal/SelectorControl.tsx:clear',
    ]);
    const misses: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (
          /\.tsx?$/.test(entry.name) &&
          !/\.(test|typecheck|examples|contract|additions)\./.test(entry.name)
        ) {
          const text = fs.readFileSync(full, 'utf8');
          const code = blankCode(text);
          // A read, not an assignment (`option.onClick = press` writes the resolved press).
          for (const match of code.matchAll(
            /(\w+)\??\.onClick\b(?!\s*=[^=])/g,
          )) {
            const where = path.relative(SRC, full).split(path.sep).join('/');
            const [start, end] = unitAround(code, match.index!);
            if (
              !INTERNAL.has(`${where}:${match[1]!}`) &&
              !text.slice(start, end).includes('onPress')
            ) {
              misses.push(
                `${where}:${text.slice(0, match.index!).split('\n').length}`,
              );
            }
          }
        }
      }
    };
    walk(SRC);
    expect(misses).toEqual([]);
  });
});

describe('every pressable', () => {
  const files = (dir: string, keep: (name: string) => boolean): string[] =>
    fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory()
        ? files(full, keep)
        : keep(entry.name)
          ? [full]
          : [];
    });

  it('is exactly a contract with an onClick callback, and that contract declares onPress beside it', () => {
    const withClick: string[] = [];
    const withoutPress: string[] = [];
    let contracts = 0;
    for (const file of files(SRC, name => name.endsWith('.contract.ts'))) {
      const source = parseSource(file, fs.readFileSync(file, 'utf8'));
      for (const contract of exportedConsts(
        source,
        /^[A-Z_]+_CONTRACT$/,
      ).filter(declaration => declaration.type === 'ContractData')) {
        const data = literalValue(contract.initializer) as {
          name?: unknown;
        } & Record<string, unknown>;
        if (typeof data?.name !== 'string') {
          continue;
        }
        contracts += 1;
        // The props of each section (core, the platform sections): an object of prop entries.
        const sections = Object.values(data).filter(
          (
            value,
          ): value is Record<string, {kind?: unknown; required?: unknown}> =>
            typeof value === 'object' &&
            value !== null &&
            !Array.isArray(value),
        );
        if (!sections.some(section => section.onClick?.kind === 'fn')) {
          continue;
        }
        withClick.push(data.name);
        if (
          !sections.some(
            section =>
              section.onPress?.kind === 'fn' &&
              section.onPress.required === false,
          )
        ) {
          withoutPress.push(data.name);
        }
      }
    }
    // The contracts were read (a reader that finds none would make the comparison below vacuous).
    expect(contracts).toBeGreaterThan(100);
    expect([...PRESSABLE_COMPONENTS].sort()).toEqual(withClick.sort());
    expect(withoutPress).toEqual([]);
  });

  it('resolves the press through pressHandler(onPress, onClick)', () => {
    const resolving = new Set<string>();
    for (const file of files(
      SRC,
      name =>
        /\.tsx$/.test(name) && !/\.(test|typecheck|examples)\./.test(name),
    )) {
      const source = parseSource(file, fs.readFileSync(file, 'utf8'));
      const resolves = callsTo(source, 'pressHandler').some(call => {
        const [pressName, clickName] = argumentNames(call);
        return (
          call.arguments.length === 2 &&
          (pressName === 'onPress' || pressName === 'onPressProp') &&
          clickName === 'onClickProp'
        );
      });
      if (!resolves) {
        continue;
      }
      for (const call of callsTo(source, 'useInspectable')) {
        const name = stringOf(call.arguments[0]);
        if (name !== undefined) {
          resolving.add(name);
        }
      }
      // A shared implementation (a component and its alias) names the components it draws for.
      for (const name of propertySignatureStrings(source, 'inspectName')) {
        resolving.add(name);
      }
      // The implementation behind an alias that registers nothing itself names the part it draws.
      for (const name of assignedPropertyStrings(source, 'astryxPart')) {
        resolving.add(name);
      }
    }
    expect(PRESSABLE_COMPONENTS.filter(name => !resolving.has(name))).toEqual(
      [],
    );
  });
});
