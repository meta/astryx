// Copyright (c) Meta Platforms, Inc. and affiliates.

import fs from 'node:fs';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';
import {describe, it, expect, vi} from 'vitest';

const require = createRequire(import.meta.url);
const treePlugin = path.resolve(
  import.meta.dirname,
  '../../../../../../core/src/Table/plugins/tree',
);

async function applyTransform(source, path = 'test.tsx') {
  const {default: transform} =
    await import('../migrate-table-rowexpansion-to-tree.mjs');
  const jscodeshift = (await import('jscodeshift')).default;
  const j = jscodeshift.withParser('tsx');
  const api = {jscodeshift: j, stats: () => {}, report: () => {}};
  const file = {source, path};
  const result = transform(file, api);
  return result ?? source;
}

function normalize(str) {
  return str
    .replace(/\s+/g, ' ')
    .replace(/\{\s+/g, '{')
    .replace(/\s+\}/g, '}')
    .trim();
}

const IMPORT = `import {useTableRowExpansion, useTableRowExpansionState} from '@astryxdesign/core';`;

/**
 * Run migrated code over a small tree. The hooks are stand-ins: the state hook
 * records its config, and `rows` walks that config the way the real hook does.
 */
async function runMigrated(source, expandedKeys) {
  const output = await applyTransform(source, 'test.jsx');
  const leaf = id => ({id, files: [], meta: {files: []}});
  const branch = (id, files) => ({id, files, meta: {files}});
  const lib = branch('lib', [leaf('b.ts')]);
  const src = branch('src', [lib, leaf('a.ts')]);
  const files = {src: src.files, lib: lib.files};
  const load = id => files[id] ?? [];
  load.fromRow = item => load(item.id);
  let config;
  const setExpandedKeys = vi.fn();
  const scope = {
    tree: [src],
    row: [],
    key: 'files',
    cyclic: {id: 'cyclic'},
    childrenByFolder: {src: [lib, leaf('a.ts')], lib: lib.files},
    load,
    getRowChildren: item => item.files,
    getChildren: item => item.files,
    useCallback: fn => fn,
    expandedKeys,
    setExpandedKeys,
    useTableTreeState(value) {
      config = value;
      return {visibleData: 'visible rows', treeConfig: 'tree config'};
    },
    useTableTreeData: value => value,
  };
  const body = output.replace(/^import .*$/m, '');
  const [data, plugin] = new Function(
    ...Object.keys(scope),
    `${body}; return [data, expansion];`,
  )(...Object.values(scope));

  // Walk the config as useTableTreeState does: it reads every row's children
  // to find the expandable rows, and a row that isItemExpandable rejects never
  // expands.
  const childrenOf = item => {
    const children = item[config.childrenKey ?? 'children'];
    return Array.isArray(children) ? children : [];
  };
  const isExpandable = item =>
    config.isItemExpandable
      ? config.isItemExpandable(item)
      : childrenOf(item).length > 0;
  const visitAll = (items, ancestors) => {
    for (const item of items) {
      const id = config.idKey(item);
      if (ancestors.includes(id)) continue;
      visitAll(childrenOf(item), [...ancestors, id]);
    }
  };
  visitAll(config.data, []);
  const rows = [];
  const walk = (items, level, ancestors) => {
    for (const item of items) {
      const id = config.idKey(item);
      if (ancestors.includes(id)) continue;
      rows.push(`${level} ${id}`);
      if (isExpandable(item) && config.expandedIds?.has(id)) {
        walk(childrenOf(item), level + 1, [...ancestors, id]);
      }
    }
  };
  walk(config.data, 0, []);
  return {output, config, rows, data, plugin, setExpandedKeys};
}

const treeSource = ({
  getChildren = 'getChildren: item => item.children ?? []',
  binding = 'expansionConfig',
  pluginArg = 'expansionConfig',
} = {}) => `${IMPORT}
const {data, ${binding}} = useTableRowExpansionState({
  baseData: tree,
  ${getChildren},
  getRowKey: item => item.id,
  expandedKeys,
  setExpandedKeys,
});
const expansion = useTableRowExpansion(${pluginArg});
`;

describe('migrate-table-rowexpansion-to-tree', () => {
  it('rewrites the useTableRowExpansionState import to useTableTreeState', async () => {
    const input = `import {Table, useTableRowExpansion, useTableRowExpansionState} from '@astryxdesign/core';
function C() {
  const {data, expansionConfig} = useTableRowExpansionState({
    baseData: tree,
    getChildren: item => item.children ?? [],
    getRowKey: item => item.id,
    expandedKeys,
    setExpandedKeys,
  });
  const expansion = useTableRowExpansion(expansionConfig);
  return <Table data={data} columns={cols} idKey="id" plugins={{expansion}} />;
}`;
    const output = await applyTransform(input);
    expect(output).not.toContain('useTableRowExpansionState');
    expect(output).toContain('useTableTreeState');
    expect(output).toContain('useTableTreeData');
  });

  it('maps baseData to data and getChildren to childrenKey', async () => {
    const input = `import {Table, useTableRowExpansion, useTableRowExpansionState} from '@astryxdesign/core';
function C() {
  const {data, expansionConfig} = useTableRowExpansionState({
    baseData: tree,
    getChildren: item => item.children ?? [],
    getRowKey: item => item.id,
    expandedKeys,
    setExpandedKeys,
  });
  const expansion = useTableRowExpansion(expansionConfig);
  return <Table data={data} columns={cols} idKey="id" plugins={{expansion}} />;
}`;
    const output = await applyTransform(input);
    const n = normalize(output);
    expect(n).toContain('data: tree');
    expect(n).toContain("childrenKey: 'children'");
    expect(output).not.toContain('baseData');
    expect(output).not.toContain('getChildren');
  });

  it('maps getRowKey to idKey preserving the accessor function', async () => {
    const input = `import {Table, useTableRowExpansion, useTableRowExpansionState} from '@astryxdesign/core';
function C() {
  const {data, expansionConfig} = useTableRowExpansionState({
    baseData: tree,
    getChildren: item => item.children ?? [],
    getRowKey: item => item.id,
    expandedKeys,
    setExpandedKeys,
  });
  const expansion = useTableRowExpansion(expansionConfig);
  return <Table data={data} columns={cols} idKey="id" plugins={{expansion}} />;
}`;
    const output = await applyTransform(input);
    const n = normalize(output);
    expect(n).toContain('idKey: item => item.id');
    expect(output).not.toContain('getRowKey');
  });

  it('swaps the useTableRowExpansion plugin call for useTableTreeData', async () => {
    const input = `import {Table, useTableRowExpansion, useTableRowExpansionState} from '@astryxdesign/core';
function C() {
  const {data, expansionConfig} = useTableRowExpansionState({
    baseData: tree,
    getChildren: item => item.children ?? [],
    getRowKey: item => item.id,
    expandedKeys,
    setExpandedKeys,
  });
  const expansion = useTableRowExpansion(expansionConfig);
  return <Table data={data} columns={cols} idKey="id" plugins={{expansion}} />;
}`;
    const output = await applyTransform(input);
    // The state hook now returns treeConfig; the plugin consumes it.
    expect(output).toContain('treeConfig');
    expect(output).toContain('useTableTreeData(treeConfig)');
    expect(output).not.toMatch(/useTableRowExpansion\(/);
  });

  it('maps getIsItemExpandable to isItemExpandable', async () => {
    const input = `import {Table, useTableRowExpansion, useTableRowExpansionState} from '@astryxdesign/core';
function C() {
  const {data, expansionConfig} = useTableRowExpansionState({
    baseData: tree,
    getChildren: item => item.children ?? [],
    getRowKey: item => item.id,
    getIsItemExpandable: item => item.type === 'folder',
    expandedKeys,
    setExpandedKeys,
  });
  const expansion = useTableRowExpansion(expansionConfig);
  return <Table data={data} columns={cols} idKey="id" plugins={{expansion}} />;
}`;
    const output = await applyTransform(input);
    expect(output).toContain('isItemExpandable');
    expect(output).not.toContain('getIsItemExpandable');
  });

  it('leaves the new detail-panel usage (renderExpanded) untouched', async () => {
    const input = `import {Table, useTableRowExpansion} from '@astryxdesign/core';
function C() {
  const expansion = useTableRowExpansion({
    expandedKeys,
    onToggle,
    getRowKey: item => item.id,
    renderExpanded: item => <Details item={item} />,
  });
  return <Table data={rows} columns={cols} idKey="id" plugins={{expansion}} />;
}`;
    const output = await applyTransform(input);
    // No useTableRowExpansionState import here, and renderExpanded present:
    // this is the new detail-panel API. The codemod must not touch it.
    expect(output).toBe(input);
  });

  it('does not touch files that never imported the row-expansion hooks', async () => {
    const input = `import {Table, useTableSelection} from '@astryxdesign/core';
const t = <Table data={rows} columns={cols} idKey="id" />;`;
    const output = await applyTransform(input);
    expect(output).toBe(input);
  });

  it('supports the @xds/core import source alias', async () => {
    const input = `import {Table, useTableRowExpansion, useTableRowExpansionState} from '@xds/core';
function C() {
  const {data, expansionConfig} = useTableRowExpansionState({
    baseData: tree,
    getChildren: item => item.children ?? [],
    getRowKey: item => item.id,
    expandedKeys,
    setExpandedKeys,
  });
  const expansion = useTableRowExpansion(expansionConfig);
  return <Table data={data} columns={cols} idKey="id" plugins={{expansion}} />;
}`;
    const output = await applyTransform(input);
    expect(output).toContain('useTableTreeState');
    expect(output).not.toContain('useTableRowExpansionState');
  });

  it('emits treeConfig as a shorthand (not treeConfig: treeConfig)', async () => {
    const input = `import {Table, useTableRowExpansion, useTableRowExpansionState} from '@astryxdesign/core';
function C() {
  const {data, expansionConfig} = useTableRowExpansionState({
    baseData: tree,
    getChildren: item => item.children ?? [],
    getRowKey: item => item.id,
    expandedKeys,
    setExpandedKeys,
  });
  const expansion = useTableRowExpansion(expansionConfig);
  return <Table data={data} columns={cols} idKey="id" plugins={{expansion}} />;
}`;
    const output = await applyTransform(input);
    expect(output).not.toContain('treeConfig: treeConfig');
    expect(normalize(output)).toContain('visibleData: data');
  });

  it.each([
    'getChildren: item => item.files',
    'getChildren: item => item.files ?? []',
    'getChildren: item => item.files || []',
    'getChildren: item => item?.files ?? []',
    "getChildren: item => item['files']",
    'getChildren: item => (item.files ?? []) as Row[]',
    'getChildren: item => item.files!',
    'getChildren: item => { return item.files ?? []; }',
    'getChildren: function (item) { return item.files; }',
    'getChildren(item) { return item.files; }',
    'getChildren: ({files}) => files ?? []',
  ])('reads childrenKey from `%s`', async getChildren => {
    const output = await applyTransform(treeSource({getChildren}));
    expect(normalize(output)).toContain("childrenKey: 'files'");
    expect(output).not.toContain('getChildren');
    expect(output).not.toContain('TODO(astryx upgrade)');
  });

  it.each([
    'getChildren: item => load(item.id)',
    'getChildren(item) { const {id} = item; return load(id); }',
    'getChildren: item => item.meta.files',
    'getChildren: item => item[key]',
    'getChildren: item => item.files.filter(Boolean)',
    'getChildren: item => (item.files.length ? item.files : row)',
    'getChildren: load.fromRow',
    'getChildren: getRowChildren',
    'getChildren',
    'getChildren: useCallback(item => item.files, [])',
  ])(
    'shows the same rows when `%s` is not one property read',
    async getChildren => {
      const {rows, output} = await runMigrated(
        treeSource({getChildren}),
        new Set(['src', 'lib']),
      );
      expect(rows).toEqual(['0 src', '1 lib', '2 b.ts', '1 a.ts']);
      expect(output).not.toMatch(/TODO|astryx-migration/);
    },
  );

  it('stops at a row that is its own descendant', async () => {
    const {rows} = await runMigrated(
      treeSource({getChildren: 'getChildren: item => [cyclic]'}),
      new Set(['src', 'cyclic']),
    );
    expect(rows).toEqual(['0 src', '1 cyclic']);
  });

  it.each([
    'getIsItemExpandable: item => item.id !== "a.ts" && item.id !== "b.ts"',
    'getIsItemExpandable(item) { return item.id !== "a.ts" && item.id !== "b.ts"; }',
  ])(
    'asks getChildren only for rows that `%s` accepts',
    async getIsItemExpandable => {
      const source = treeSource({
        getChildren: 'getChildren: item => childrenByFolder[item.id]',
      }).replace('  getRowKey:', `  ${getIsItemExpandable},\n  getRowKey:`);
      const {rows} = await runMigrated(source, new Set(['src', 'lib']));
      expect(rows).toEqual(['0 src', '1 lib', '2 b.ts', '1 a.ts']);
    },
  );

  it.each([
    [
      'a config in a variable',
      'const config = {baseData: tree, getChildren: item => childrenByFolder[item.id], getIsItemExpandable: item => item.id === "src" || item.id === "lib", getRowKey: item => item.id, expandedKeys, setExpandedKeys};\nconst {data, expansionConfig} = useTableRowExpansionState(config);',
    ],
    [
      'a spread with named keys',
      'const base = {getRowKey: item => item.id, expandedKeys, setExpandedKeys};\nconst {data, expansionConfig} = useTableRowExpansionState({...base, baseData: tree, getChildren: item => childrenByFolder[item.id], getIsItemExpandable: item => item.id === "src" || item.id === "lib"});',
    ],
  ])(
    'asks getChildren only for accepted rows through the adapter (%s)',
    async (_, call) => {
      const source = `${IMPORT}\n${call}\nconst expansion = useTableRowExpansion(expansionConfig);\n`;
      const {rows} = await runMigrated(source, new Set(['src', 'lib']));
      expect(rows).toEqual(['0 src', '1 lib', '2 b.ts', '1 a.ts']);
    },
  );

  it('keeps expansion controlled by expandedKeys and setExpandedKeys', async () => {
    const {config, setExpandedKeys} = await runMigrated(
      treeSource(),
      new Set(['src']),
    );
    expect([...config.expandedIds]).toEqual(['src']);
    config.onExpandedIdsChange(new Set(['src', 'lib']));
    expect(setExpandedKeys).toHaveBeenCalledWith(new Set(['src', 'lib']));
  });

  it.each([
    ['a variable', 'useTableRowExpansionState(options)'],
    ['a spread', 'useTableRowExpansionState({...options})'],
    [
      'a spread with a key after it',
      'useTableRowExpansionState({...options, getChildren: item => item.meta.files})',
    ],
    [
      'a spread with a one-property getChildren after it',
      'useTableRowExpansionState({...options, getChildren: item => item.files, getRowKey: item => item.id})',
    ],
    [
      'a spread with a key before it',
      'useTableRowExpansionState({getChildren: () => [], ...options})',
    ],
  ])('migrates a config passed as %s', async (_name, call) => {
    const {rows, config, plugin} = await runMigrated(
      `${IMPORT}
const options = {baseData: tree, getChildren: item => item.files, getRowKey: item => item.id, expandedKeys, setExpandedKeys};
const {data, expansionConfig} = ${call};
const expansion = useTableRowExpansion(expansionConfig);
`,
      new Set(['src']),
    );
    expect(rows).toEqual(['0 src', '1 lib', '1 a.ts']);
    expect([...config.expandedIds]).toEqual(['src']);
    expect(plugin).toBe('tree config');
  });

  it.each([
    [
      'one variable',
      'const state = CALL; const {data} = state; const expansion = useTableRowExpansion(state.expansionConfig);',
    ],
    [
      'a rest pattern',
      'const {data, ...rest} = CALL; const expansion = useTableRowExpansion(rest.expansionConfig);',
    ],
    [
      'a return value',
      'const useFiles = () => CALL; const {data, expansionConfig} = useFiles(); const expansion = useTableRowExpansion(expansionConfig);',
    ],
  ])(
    'keeps the old result names when the result is %s',
    async (_name, code) => {
      const call =
        'useTableRowExpansionState({baseData: tree, getChildren: item => item.files, getRowKey: item => item.id, expandedKeys, setExpandedKeys})';
      const {plugin, data} = await runMigrated(
        `${IMPORT}\n${code.replace('CALL', call)}\n`,
        new Set(['src']),
      );
      expect(plugin).toBe('tree config');
      expect(data).toBe('visible rows');
    },
  );

  it('keeps a detail-panel call in a file that also has a tree table', async () => {
    const output = await applyTransform(`${treeSource()}
const detail = useTableRowExpansion({expandedKeys, onToggle, getRowKey, renderExpanded});`);
    expect(output).toContain('const detail = useTableRowExpansion({');
    expect(output).toMatch(/import \{[^}]*\buseTableRowExpansion\b[^}]*\}/);
    expect(output).toContain('useTableTreeData(treeConfig)');
  });

  it('keeps an aliased expansionConfig bound to the name the plugin call reads', async () => {
    const output = await applyTransform(
      treeSource({binding: 'expansionConfig: cfg', pluginArg: 'cfg'}),
    );
    expect(normalize(output)).toContain('{visibleData: data, treeConfig: cfg}');
    expect(output).toContain('useTableTreeData(cfg)');
  });

  it('keeps the expansionConfig binding when code other than the plugin argument reads it', async () => {
    const output = await applyTransform(
      treeSource({pluginArg: "{...expansionConfig, indent: 'sm'}"}),
    );
    expect(normalize(output)).toContain(
      '{visibleData: data, treeConfig: expansionConfig}',
    );
    expect(output).toContain('...expansionConfig');
  });

  it('renames the plugin argument with a binding written `expansionConfig: expansionConfig`', async () => {
    const output = await applyTransform(
      treeSource({binding: 'expansionConfig: expansionConfig'}),
    );
    expect(normalize(output)).toContain('{visibleData: data, treeConfig}');
    expect(output).toContain('useTableTreeData(treeConfig)');
  });

  it('keeps the name when a component also receives expansionConfig as a prop', async () => {
    const output = await applyTransform(`${treeSource()}
function Child({expansionConfig}) {
  return useTableRowExpansion(expansionConfig);
}`);
    expect(normalize(output)).toContain(
      '{visibleData: data, treeConfig: expansionConfig}',
    );
    expect(output).toContain('return useTableTreeData(expansionConfig);');
  });
  it('keeps the type argument of the state hook call', async () => {
    const output = await applyTransform(
      treeSource().replace(
        'useTableRowExpansionState({',
        'useTableRowExpansionState<Row>({',
      ),
    );
    expect(normalize(output)).toContain('useTableTreeState<Row>({');
  });

  it('writes no type argument when the call had none', async () => {
    const output = await applyTransform(treeSource());
    expect(output).toContain('useTableTreeState({');
    expect(output).not.toContain('useTableTreeState<');
  });

  const typedHeader = `import {useTableRowExpansion, useTableRowExpansionState} from '@astryxdesign/core';
type Row = {id: string; key: string; type: 'folder' | 'file'; files?: Row[]};
declare const rows: Row[];
declare const byKey: Record<string, Row[]>;
declare const expandedKeys: Set<string>;
declare const setExpandedKeys: (next: Set<string>) => void;
`;

  it.each([
    [
      'the row type the call named',
      `const {data, expansionConfig} = useTableRowExpansionState<Row>({
    baseData: rows,
    getChildren: row => row.files ?? [],
    getRowKey: row => row.key,
    getIsItemExpandable: row => row.key !== '',
    expandedKeys,
    setExpandedKeys,
  });`,
    ],
    [
      'an inline getIsItemExpandable beside a computed getChildren',
      `const {data, expansionConfig} = useTableRowExpansionState({
    baseData: rows,
    getChildren: row => byKey[row.key],
    getIsItemExpandable: row => row.type === 'folder',
    getRowKey: row => row.key,
    expandedKeys,
    setExpandedKeys,
  });`,
    ],
    [
      'an inline getIsItemExpandable in a call that spreads a base config',
      `const base = {getRowKey: (row: Row) => row.key, expandedKeys, setExpandedKeys};
  const {data, expansionConfig} = useTableRowExpansionState({
    ...base,
    baseData: rows,
    getChildren: row => byKey[row.key],
    getIsItemExpandable: row => row.type === 'folder',
  });`,
    ],
    [
      'a config variable that sets getIsItemExpandable',
      `const config = {
    baseData: rows,
    getChildren: (row: Row) => byKey[row.key],
    getIsItemExpandable: (row: Row) => row.type === 'folder',
    getRowKey: (row: Row) => row.key,
    expandedKeys,
    setExpandedKeys,
  };
  const {data, expansionConfig} = useTableRowExpansionState(config);`,
    ],
    [
      'a config variable without getIsItemExpandable',
      `const config = {
    baseData: rows,
    getChildren: (row: Row) => byKey[row.key],
    getRowKey: (row: Row) => row.key,
    expandedKeys,
    setExpandedKeys,
  };
  const {data, expansionConfig} = useTableRowExpansionState(config);`,
    ],
    [
      'a config variable without getIsItemExpandable whose getChildren reads one property',
      `const config = {
    baseData: rows,
    getChildren: (row: Row) => row.files ?? [],
    getRowKey: (row: Row) => row.key,
    expandedKeys,
    setExpandedKeys,
  };
  const {data, expansionConfig} = useTableRowExpansionState(config);`,
    ],
    [
      'a config variable whose type makes getIsItemExpandable optional',
      `const config = {
    baseData: rows,
    getChildren: (row: Row) => byKey[row.key],
    getRowKey: (row: Row) => row.key,
    expandedKeys,
    setExpandedKeys,
  } as {
    baseData: Row[];
    getChildren: (row: Row) => Row[];
    getRowKey: (row: Row) => string;
    getIsItemExpandable?: (row: Row) => boolean;
    expandedKeys: Set<string>;
    setExpandedKeys: (next: Set<string>) => void;
  };
  const {data, expansionConfig} = useTableRowExpansionState(config);`,
    ],
    [
      'a computed getChildren and no getIsItemExpandable in a call that spreads a base config',
      `const base = {getRowKey: (row: Row) => row.key, expandedKeys, setExpandedKeys};
  const {data, expansionConfig} = useTableRowExpansionState({
    ...base,
    baseData: rows,
    getChildren: row => byKey[row.key],
  });`,
    ],
  ])('emits code that type-checks with %s', async (_, call) => {
    const source = `${typedHeader}export function useRows() {
  ${call}
  const expansion = useTableRowExpansion(expansionConfig);
  return {data, expansion};
}
`;
    const output = (await applyTransform(source)).replace(
      "'@astryxdesign/core'",
      JSON.stringify(treePlugin),
    );
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tree-codemod-'));
    const file = path.join(dir, 'migrated.tsx');
    fs.writeFileSync(file, output);
    const ts = require('typescript');
    const program = ts.createProgram([file], {
      strict: true,
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      target: ts.ScriptTarget.ES2022,
      lib: ['lib.es2023.d.ts', 'lib.dom.d.ts'],
      noEmit: true,
      skipLibCheck: true,
      types: [],
    });
    const errors = ts
      .getPreEmitDiagnostics(program)
      .filter((/** @type {any} */ d) => d.file?.fileName === file)
      .map((/** @type {any} */ d) =>
        ts.flattenDiagnosticMessageText(d.messageText, ' '),
      );
    fs.rmSync(dir, {recursive: true, force: true});
    expect(errors).toEqual([]);
  });
});
