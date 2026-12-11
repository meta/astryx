// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {readPublicExports} from './public-exports.mjs';

/** @param {Record<string, string>} files */
const reader = files => ({
  /** @param {string} file */
  read: file => files[file] ?? null,
});

/** @param {Record<string, string>} files */
const kinds = files =>
  Object.fromEntries(
    readPublicExports(reader(files), 'pkg/src/index.ts').map(e => [
      e.name,
      e.kind,
    ]),
  );

describe('readPublicExports', () => {
  it('follows star and named re-exports to each declaration', () => {
    expect(
      kinds({
        'pkg/src/index.ts':
          "export * from './Chip';\nexport {Row as TableRow} from './Table/Row';",
        'pkg/src/Chip/index.ts':
          "export {Chip} from './Chip';\nexport type {ChipProps} from './Chip';",
        'pkg/src/Chip/Chip.tsx':
          'export function Chip() { return null; }\nexport interface ChipProps {}',
        'pkg/src/Table/Row.tsx': 'export const Row = () => null;',
      }),
    ).toEqual({Chip: 'component', TableRow: 'component'});
  });

  it('classifies hooks, wrapped components, providers and plain values', () => {
    expect(
      kinds({
        'pkg/src/index.ts': [
          "export {Card, CardContext, CardProvider, CARD_SIZES, Grid, useCard, Table} from './Card';",
          "export {Elevation} from './tokens';",
        ].join('\n'),
        'pkg/src/Card.tsx': [
          "import {GridInner} from './GridInner';",
          'export const Card = forwardRef(function Card() { return null; });',
          'export const CardContext = createContext(null);',
          'export const CardProvider = CardContext.Provider;',
          "export const CARD_SIZES = ['sm', 'md'];",
          'export const Grid = GridInner as typeof GridInner;',
          'export function useCard() {}',
          'const TableInner = () => null;',
          'export const Table = TableInner as () => null;',
        ].join('\n'),
        'pkg/src/GridInner.tsx': 'export const GridInner = memo(() => null);',
        'pkg/src/tokens.ts':
          "export const Elevation = stylex.defineVars({low: '1'});",
      }),
    ).toEqual({
      CARD_SIZES: 'value',
      Card: 'component',
      CardContext: 'value',
      CardProvider: 'component',
      Elevation: 'value',
      Grid: 'component',
      Table: 'component',
      useCard: 'hook',
    });
  });

  it('counts a two-capital name and a class as components', () => {
    expect(
      kinds({
        'pkg/src/index.ts':
          "export {HStack, Boundary, ICON_SIZES} from './Stack';",
        'pkg/src/Stack.tsx': [
          'export const HStack = forwardRef(() => null);',
          'export class Boundary extends Component {}',
          'export const ICON_SIZES = {sm: 1};',
        ].join('\n'),
      }),
    ).toEqual({
      Boundary: 'component',
      HStack: 'component',
      ICON_SIZES: 'value',
    });
  });

  it('follows default exports and counts members and .ts wrappers', () => {
    expect(
      kinds({
        'pkg/src/index.ts': [
          "export {default as Banner} from './Banner';",
          "export {Sheet} from './Sheet';",
          "export {TabsPanel, Spinner} from './Tabs';",
        ].join('\n'),
        'pkg/src/Banner.tsx':
          'export default function Banner() { return null; }',
        'pkg/src/Sheet.ts': "import Sheet from './SheetImpl';\nexport {Sheet};",
        'pkg/src/SheetImpl.tsx':
          'const SheetImpl = () => null;\nexport default SheetImpl;',
        'pkg/src/Tabs.ts': [
          "import {Tabs} from './TabsImpl';",
          'export const TabsPanel = Tabs.Panel;',
          'export const Spinner = memo(SpinnerInner);',
        ].join('\n'),
        'pkg/src/TabsImpl.tsx':
          'export const Tabs = Object.assign(() => null, {Panel: () => null});',
      }),
    ).toEqual({
      Banner: 'component',
      Sheet: 'component',
      Spinner: 'component',
      TabsPanel: 'component',
    });
  });

  it('classifies the component shapes of a .ts file', () => {
    expect(
      kinds({
        'pkg/src/index.ts': "export * from './shapes';",
        'pkg/src/shapes.ts': [
          'export function Portal() { return null; }',
          'export const Slot = forwardRef(() => null);',
          'export const Field = Object.assign(Root, {Label});',
          'export const Pill = () => null;',
          'export class Boundary extends React.Component {}',
          'export class ParseError extends Error {}',
          'export const Sizes = {sm: 1};',
          'export const Theme = createTheme({});',
          "export const Chart = lazy(() => import('./Chart'));",
          'export const ThemedPill = withTheme(Pill);',
          'export class FancyBoundary extends Boundary {}',
        ].join('\n'),
      }),
    ).toEqual({
      Boundary: 'component',
      Chart: 'component',
      FancyBoundary: 'component',
      Field: 'component',
      ParseError: 'value',
      Pill: 'component',
      Portal: 'component',
      Sizes: 'value',
      Slot: 'component',
      Theme: 'value',
      ThemedPill: 'component',
    });
  });

  it('counts any other PascalCase value as a component', () => {
    expect(
      kinds({
        'pkg/src/index.ts': [
          "export {default as Chip} from './Chip';",
          "export {default as Panel} from './Panel';",
          "export * from './more';",
        ].join('\n'),
        'pkg/src/Chip.tsx': 'export default function () { return null; }',
        'pkg/src/Panel.tsx': 'export default class extends Component {}',
        'pkg/src/more.ts': [
          "import {Button} from '@astryxdesign/core';",
          'export const Toolbar = createToolbar({items: []});',
          "export const Styled = styled('div')({});",
          'export const AliasButton = Button;',
          'export const Either = isServer ? A : B;',
          'export const Lazy = class extends Component {};',
          'export enum Tone { Soft, Loud }',
          'export const Registry = new Map();',
          "export const Label = 'x';",
          'export const Frozen = Object.freeze({a: 1});',
        ].join('\n'),
      }),
    ).toEqual({
      AliasButton: 'component',
      Chip: 'component',
      Either: 'component',
      Frozen: 'value',
      Label: 'value',
      Lazy: 'component',
      Panel: 'component',
      Registry: 'value',
      Styled: 'component',
      Tone: 'value',
      Toolbar: 'component',
    });
  });

  it('judges an uninitialized export, a long alias chain and other calls by name', () => {
    expect(
      kinds({
        'pkg/src/index.ts': "export * from './shapes';",
        'pkg/src/shapes.tsx': [
          'export let Panel: FC;',
          'const A1 = () => null;',
          'const A2 = A1;',
          'const A3 = A2;',
          'const A4 = A3;',
          'const A5 = A4;',
          'const A6 = A5;',
          'const A7 = A6;',
          'export const Deep = A7;',
          'export const Sheet = Things.create(SheetImpl);',
          'const Inner = () => null;',
          'export const Wrapped = Object.freeze(Inner);',
          'export const Styles = stylex.create({a: {}});',
          'export const Ctx2 = React.createContext(null);',
        ].join('\n'),
      }),
    ).toEqual({
      Ctx2: 'value',
      Deep: 'component',
      Panel: 'component',
      Sheet: 'component',
      Styles: 'value',
      Wrapped: 'component',
    });
  });

  it('judges an export with no readable declaration by its name', () => {
    expect(
      kinds({
        'pkg/src/index.ts': [
          'export const {ToastProvider, useToast, toastTone} = createToastSystem();',
          "export {useInternalThing, Field as LabField} from '@astryxdesign/core';",
          "import {Button} from '@astryxdesign/core';",
          'export {Button as LabButton};',
          "export * as Charts from './charts';",
          "export type {ButtonProps} from '@astryxdesign/core';",
        ].join('\n'),
        'pkg/src/charts.ts': 'export const x = 1;',
      }),
    ).toEqual({
      Charts: 'component',
      LabButton: 'component',
      LabField: 'component',
      ToastProvider: 'component',
      toastTone: 'value',
      useInternalThing: 'hook',
      useToast: 'hook',
    });
  });

  it('reads several entries and follows type imports and export-import aliases', () => {
    const items = readPublicExports(
      reader({
        'pkg/src/index.ts': [
          "import {type ButtonProps, Button} from '@astryxdesign/core';",
          "import type {Size} from './types';",
          'export {ButtonProps, Size, Button as LabButton};',
          "import * as Impl from './impl';",
          'export import Peek = Impl.Peek;',
        ].join('\n'),
        'pkg/src/types.ts': 'export type Size = 1;',
        'pkg/src/impl.ts': 'export const Peek = () => null;',
        'pkg/src/Layer/index.ts':
          "export {useLayerDismissal} from './useLayerDismissal';",
        'pkg/src/Layer/useLayerDismissal.ts':
          'export function useLayerDismissal() {}',
      }),
      ['pkg/src/index.ts', 'pkg/src/Layer/index.ts'],
    );
    expect(Object.fromEntries(items.map(e => [e.name, e.kind]))).toEqual({
      LabButton: 'component',
      Peek: 'component',
      useLayerDismissal: 'hook',
    });
  });

  it('leaves out type-only stars and type-only namespace imports', () => {
    expect(
      kinds({
        'pkg/src/index.ts': [
          "export type * from './Chip';",
          "import type * as Types from './types';",
          'export {Types};',
        ].join('\n'),
        'pkg/src/Chip.tsx': 'export const Chip = () => null;',
        'pkg/src/types.ts': 'export type Size = 1;',
      }),
    ).toEqual({});
  });

  it('keeps a value export when a same-name type follows it', () => {
    expect(
      kinds({
        'pkg/src/index.ts': [
          "export * from './Chip';",
          "export * from './Panel';",
        ].join('\n'),
        'pkg/src/Chip.tsx': [
          'export const Chip = () => null;',
          'export type Chip = ReturnType<typeof Chip>;',
        ].join('\n'),
        'pkg/src/Panel.tsx': [
          'export function Panel() { return null; }',
          'export interface Panel { open: boolean }',
        ].join('\n'),
      }),
    ).toEqual({Chip: 'component', Panel: 'component'});
  });

  it('counts an error class written as a class expression as a value', () => {
    expect(
      kinds({
        'pkg/src/index.ts': [
          'export const ChipError = class extends Error {};',
          'export const ChipPart = class extends Base {};',
        ].join('\n'),
      }),
    ).toEqual({ChipError: 'value', ChipPart: 'component'});
  });

  it('counts a wrapped error class expression as a value', () => {
    expect(
      kinds({
        'pkg/src/index.ts': [
          'export const ParenError = (class extends Error {});',
          'export const AsError = class extends Error {} as typeof Error;',
          'export const SatisfiesError = class extends Error {} satisfies typeof Error;',
          'export const WrappedPart = (class extends Base {});',
        ].join('\n'),
      }),
    ).toEqual({
      ParenError: 'value',
      AsError: 'value',
      SatisfiesError: 'value',
      WrappedPart: 'component',
    });
  });

  it('follows a base class to Error, across files', () => {
    expect(
      kinds({
        'pkg/src/index.ts': [
          "export * from './errors';",
          "export * from './parse';",
        ].join('\n'),
        'pkg/src/errors.ts': [
          'export class AstryxFailure extends Error {}',
          'export class Widget extends Component {}',
        ].join('\n'),
        'pkg/src/parse.ts': [
          "import {AstryxFailure, Widget} from './errors';",
          'export class ParseFailure extends AstryxFailure {}',
          'export class FancyWidget extends Widget {}',
        ].join('\n'),
      }),
    ).toEqual({
      AstryxFailure: 'value',
      Widget: 'component',
      ParseFailure: 'value',
      FancyWidget: 'component',
    });
  });

  it('leaves out type-only exports and names a star module it cannot read', () => {
    expect(
      kinds({
        'pkg/src/index.ts': [
          "export type {Size} from './types';",
          "export {type Mode, useMode} from './mode';",
          "export * from 'react';",
          "export * from './missing';",
        ].join('\n'),
        'pkg/src/types.ts': 'export type Size = 1;',
        'pkg/src/mode.ts':
          'export type Mode = 1;\nexport function useMode() {}',
      }),
    ).toEqual({useMode: 'hook', 'pkg/src/missing': 'unreadable'});
  });

  it('records the declaring file and local name of an alias', () => {
    const [item] = readPublicExports(
      reader({
        'pkg/src/index.ts': "export {Button as LegacyButton} from './Button';",
        'pkg/src/Button.tsx': 'export function Button() { return null; }',
      }),
      'pkg/src/index.ts',
    );
    expect(item).toEqual({
      name: 'LegacyButton',
      kind: 'component',
      file: 'pkg/src/Button.tsx',
      local: 'Button',
    });
  });
});
