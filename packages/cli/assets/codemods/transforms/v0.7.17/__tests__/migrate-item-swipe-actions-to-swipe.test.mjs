// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import transform from '../migrate-item-swipe-actions-to-swipe.mjs';

async function applyTransform(source) {
  const jscodeshift = (await import('jscodeshift')).default;
  const j = jscodeshift.withParser('tsx');
  const api = {jscodeshift: j, stats: () => {}, report: () => {}};
  return transform({source, path: 'test.tsx'}, api) ?? source;
}

/** Collapse whitespace so assertions ignore the printer's line breaks. */
const flat = text => text.replace(/\s+/g, ' ');

/**
 * Each swipe the output defines, as the key a row compares when its swipe
 * changes (`idsKeyOf` in `SwipeActionsLayer.tsx`). It holds the leading ids,
 * then the trailing ids, an entry with none as ''. An open row closes only
 * when its key changes.
 */
async function swipeKeys(output) {
  const jscodeshift = (await import('jscodeshift')).default;
  const j = jscodeshift.withParser('tsx');
  const keyOf = property => property.key?.name ?? property.key?.value;
  return j(output)
    .find(j.CallExpression, {callee: {name: 'createSwipe'}})
    .nodes()
    .map(call => {
      const options = call.arguments[0];
      const ids = side => {
        const list = options.properties.find(p => keyOf(p) === side)?.value;
        return (list?.elements ?? [])
          .map(entry => {
            const id = entry.properties.find(p => keyOf(p) === 'id');
            return id == null
              ? ''
              : id.value.type === 'Identifier'
                ? `<${id.value.name}>`
                : id.value.value;
          })
          .join('\u0000');
      };
      return `${ids('leading')}\u0001${ids('trailing')}`;
    });
}

/** The output parses as TSX, and a second run changes nothing. */
async function expectStable(output) {
  expect(await applyTransform(output)).toBe(output);
  const jscodeshift = (await import('jscodeshift')).default;
  expect(() => jscodeshift.withParser('tsx')(output)).not.toThrow();
}

describe('migrate-item-swipe-actions-to-swipe', () => {
  it('rewrites an inline swipeActions object into one swipe defined at module scope, naming each entry with no id after its label, and merging swipeBehavior in place', async () => {
    const raw =
      await applyTransform(`import {Item} from '@astryxdesign/core/Item';
import {archive, remove} from './actions';
const a = <Item label="A" swipeActions={{trailing: [{label: 'Archive', onActivate: archive}, {id: 'remove', label: 'Delete', onActivate: remove}]}} swipeBehavior="commit" />;`);
    const output = flat(raw);
    expect(output).not.toContain('swipeActions=');
    expect(output).not.toContain('swipeBehavior=');
    expect(output).toContain(
      "import { createSwipe } from '@astryxdesign/core/Swipe';",
    );
    expect(output).toMatch(
      /const archiveRemoveSwipe = createSwipe\(\{ ?trailing: \[\{ id: 'archive', label: 'Archive', onActivate: archive \}, \{id: 'remove', label: 'Delete', onActivate: remove\}\], swipeBehavior: 'commit' ?\}\);/,
    );
    expect(output).toContain('<Item label="A" swipe={archiveRemoveSwipe} />');
    expect(output.indexOf('const archiveRemoveSwipe')).toBeLessThan(
      output.indexOf('const a ='),
    );
    await expectStable(raw);
  });

  it('drops a static swipeBehavior="reveal", the default', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
import {read} from './actions';
const a = <ListItem label="A" swipeBehavior="reveal" swipeActions={{leading: [{label: 'Read', onActivate: read}]}} />;`);
    const output = flat(raw);
    expect(output).toMatch(
      /const readSwipe = createSwipe\(\{ ?leading: \[\{ id: 'read', label: 'Read', onActivate: read \}\] ?\}\);/,
    );
    expect(output).toContain('swipe={readSwipe}');
    expect(output).not.toContain('reveal');
    await expectStable(raw);
  });

  it('reports a value whose entries it cannot see, leaving it unchanged, once', async () => {
    const source = `import {Item, ListItem} from '@astryxdesign/core';
const a = <Item label="A" swipeActions={actions} />;
const b = <ListItem label="B" swipeActions={row.actions} swipeBehavior={mode} />;
const c = <Item label="C" swipeActions={actionsFor(row)} />;
const d = <Item label="D" swipeActions={{...base, trailing: [{label: 'Archive', onActivate: archive}]}} />;
const e = <Item label="E" swipeActions={{trailing: [archive]}} />;
const f = <Item label="F" swipeActions={{trailing: entries}} />;
const g = <Item label="G" swipeActions={isOn && {trailing: [{label: 'Archive', onActivate: archive}]}} />;`;
    const once = await applyTransform(source);
    expect(once).not.toContain('@astryxdesign/core/Swipe');
    expect(once.match(/swipeActions=/g)).toHaveLength(7);
    expect(
      once.match(/does not show every entry as an object literal/g),
    ).toHaveLength(7);
    await expectStable(once);
  });

  it('follows aliases and namespace imports, gives two rows with the same actions one definition, and leaves other libraries alone', async () => {
    const raw =
      await applyTransform(`import {Item as Row} from '@astryxdesign/core/Item';
import * as Core from '@astryxdesign/core';
import {Item} from 'other-library';
import {archive} from './actions';
const a = <Row label="A" swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />;
const b = <Core.ListItem label="B" swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />;
const c = <Item label="C" swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />;`);
    const output = flat(raw);
    expect(output.match(/= createSwipe\(/g)).toHaveLength(1);
    expect(output.match(/swipe=\{archiveSwipe\}/g)).toHaveLength(2);
    expect(output).toContain(
      `<Item label="C" swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />`,
    );
    await expectStable(raw);
  });

  it('reuses an existing createSwipe import, and takes a free alias when the name is taken', async () => {
    const reusedRaw =
      await applyTransform(`import {Item} from '@astryxdesign/core/Item';
import {createSwipe as make} from '@astryxdesign/core/Swipe';
import {archive} from './actions';
const a = <Item label="A" swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />;`);
    const reused = flat(reusedRaw);
    expect(reused).toMatch(
      /const archiveSwipe = make\(\{ ?trailing: \[\{ id: 'archive', label: 'Archive', onActivate: archive \}\] ?\}\);/,
    );
    expect(reused).toContain('swipe={archiveSwipe}');
    expect(reused.match(/import/g)).toHaveLength(3);
    await expectStable(reusedRaw);
    const aliasedRaw =
      await applyTransform(`import {Item} from '@astryxdesign/core/Item';
import {archive} from './actions';
const createSwipe = () => null;
const a = <Item label="A" swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />;`);
    const aliased = flat(aliasedRaw);
    expect(aliased).toContain(
      "import { createSwipe as createSwipe2 } from '@astryxdesign/core/Swipe';",
    );
    expect(aliased).toContain('const archiveSwipe = createSwipe2({');
    await expectStable(aliasedRaw);
  });

  it('removes the deprecated props from a row that already sets swipe, and a lone swipeBehavior', async () => {
    const raw =
      await applyTransform(`import {Item} from '@astryxdesign/core/Item';
import {createSwipe} from '@astryxdesign/core/Swipe';
const swipe = createSwipe({trailing: [{id: 'archive', label: 'Archive', onActivate: archive}]});
const a = <Item label="A" swipe={swipe} swipeActions={old} swipeBehavior="commit" />;
const b = <Item label="B" swipeBehavior="commit" />;`);
    const output = flat(raw);
    expect(output).toContain('<Item label="A" swipe={swipe} />');
    expect(output).toContain('<Item label="B" />');
    await expectStable(raw);
  });

  it('keeps the deprecated props on a row whose swipe may be undefined', async () => {
    const source = `import {Item} from '@astryxdesign/core/Item';
import {createSwipe} from '@astryxdesign/core/Swipe';
const archive = () => {};
export const literal = <Item label="A" swipe={undefined} swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />;
export const unknown = (swipe) => <Item label="B" swipe={swipe} swipeActions={old} />;
export const mixed = (c) => <Item label="C" swipe={c ? createSwipe({}) : undefined} swipeActions={old} />;`;
    const output = await applyTransform(source);
    expect(output).toContain('swipe={undefined} swipeActions=');
    expect(output).toContain('swipe={swipe} swipeActions={old}');
    expect(output).toContain(
      'swipe={c ? createSwipe({}) : undefined} swipeActions={old}',
    );
    expect(output.match(/cannot prove it is always set/g)).toHaveLength(3);
    await expectStable(output);
  });

  it('keeps the deprecated props when swipe only looks set: a createSwipe or useMemo from another module, a name the row shadows, or a later spread', async () => {
    const source = `import {Item} from '@astryxdesign/core/Item';
import {createSwipe as coreSwipe} from '@astryxdesign/core/Swipe';
import {createSwipe} from './swipes';
import {useMemo} from './memo';
import {rowSwipe} from './rowSwipe';
const fixed = coreSwipe({trailing: [{id: 'a', label: 'A', onActivate: a}]});
const fromImport = rowSwipe;
export const foreign = <Item label="A" swipe={createSwipe({})} swipeActions={old} />;
export function Memo({go}) {
  const memo = useMemo(() => coreSwipe({trailing: [{id: 'a', label: 'A', onActivate: go}]}), [go]);
  return <Item label="B" swipe={memo} swipeActions={old} />;
}
export function Shadow() {
  const rowSwipe = coreSwipe({trailing: [{id: 'a', label: 'A', onActivate: a}]});
  return <Item label="C" swipe={fromImport} swipeActions={old} />;
}
export const spread = (props) => <Item label="D" swipe={fixed} {...props} swipeActions={old} />;`;
    const output = await applyTransform(source);
    expect(output.match(/swipeActions=\{old\}/g)).toHaveLength(4);
    expect(output.match(/cannot prove it is always set/g)).toHaveLength(4);
    await expectStable(output);
  });

  it('keeps the deprecated props when a block-scoped const shadows the name, or when swipe is repeated', async () => {
    const source = `import {Item, ListItem} from '@astryxdesign/core';
import {createSwipe} from '@astryxdesign/core/Swipe';
import {rowSwipe} from './rowSwipe';
const fixed = createSwipe({trailing: [{id: 'a', label: 'A', onActivate: a}]});
export function Row({c}) {
  if (c) {
    const rowSwipe = createSwipe({trailing: [{id: 'a', label: 'A', onActivate: a}]});
    use(rowSwipe);
  }
  return <Item label="A" swipe={rowSwipe} swipeActions={old} />;
}
export function Cell({k}) {
  switch (k) {
    case 1: {
      const rowSwipe = createSwipe({trailing: [{id: 'a', label: 'A', onActivate: a}]});
      use(rowSwipe);
    }
  }
  return <ListItem label="B" swipe={rowSwipe} swipeActions={old} />;
}
export const twice = <Item label="C" swipe={fixed} swipeActions={old} swipe={undefined} />;`;
    const output = await applyTransform(source);
    expect(output.match(/swipeActions=\{old\}/g)).toHaveLength(3);
    expect(output.match(/cannot prove it is always set/g)).toHaveLength(3);
    await expectStable(output);
  });

  it('keeps a lone swipeBehavior on a row that sets swipe when a spread may bring swipeActions', async () => {
    const source = `import {Item} from '@astryxdesign/core/Item';
import {createSwipe} from '@astryxdesign/core/Swipe';
const fixed = createSwipe({trailing: [{id: 'a', label: 'A', onActivate: a}]});
export const before = (legacyProps) => <Item {...legacyProps} swipe={undefined} swipeBehavior="commit" />;
export const after = (p) => <Item swipe={fixed} {...p} swipeBehavior="commit" />;`;
    const output = await applyTransform(source);
    expect(output.match(/swipeBehavior="commit"/g)).toHaveLength(2);
    expect(
      output.match(/this row spreads props that may carry them/g),
    ).toHaveLength(2);
    await expectStable(output);
  });

  it('keeps the props when a spread reads a const it cannot see, or a const written after its declaration', async () => {
    const source = `import {Item} from '@astryxdesign/core';
import {createSwipe} from '@astryxdesign/core/Swipe';
import {extra, legacy} from './props';
const fixed = createSwipe({trailing: [{id: 'a', label: 'A', onActivate: a}]});
export function Hidden({c}) {
  if (c) {
    const extra = {label: 'x'};
    const legacy = {label: 'y'};
    use(extra, legacy);
  }
  return (
    <>
      <Item swipe={fixed} {...extra} swipeActions={old} />
      <Item {...legacy} swipe={undefined} swipeBehavior="commit" />
    </>
  );
}
export function Written({actions}) {
  const more = {label: 'x'};
  more.swipe = undefined;
  const base = {label: 'y'};
  base.swipeActions = actions;
  return (
    <>
      <Item swipe={fixed} {...more} swipeActions={old} />
      <Item {...base} swipe={undefined} swipeBehavior="commit" />
    </>
  );
}`;
    const output = await applyTransform(source);
    expect(output.match(/swipeActions=\{old\}/g)).toHaveLength(2);
    expect(output.match(/swipeBehavior="commit"/g)).toHaveLength(2);
    await expectStable(output);
  });

  it('keeps the props when a spread reads a map parameter the callback writes through or hands on, or an exported const', async () => {
    const source = `import {Item} from '@astryxdesign/core';
import {createSwipe} from '@astryxdesign/core/Swipe';
const fixed = createSwipe({trailing: [{id: 'a', label: 'A', onActivate: a}]});
export const writes = [{label: 'A'}].map(p => {
  p.swipe = undefined;
  return <Item swipe={fixed} {...p} swipeActions={old} />;
});
export const handsOn = [{label: 'B'}].map(p => {
  register(p);
  return <Item {...p} swipe={undefined} swipeBehavior="commit" />;
});
export const arrayTarget = [{label: 'C'}].map(p => {
  [p.swipe] = [undefined];
  return <Item swipe={fixed} {...p} swipeActions={old} />;
});
export const objectTarget = [{label: 'D'}].map(p => {
  ({x: p.swipe} = {x: undefined});
  return <Item swipe={fixed} {...p} swipeActions={old} />;
});
export const defaultTarget = [{label: 'E'}].map(p => {
  [p.swipe = undefined] = [];
  return <Item swipe={fixed} {...p} swipeActions={old} />;
});
export const loopTarget = [{label: 'F'}].map(p => {
  for ([p.swipe] of [[undefined]]) {}
  return <Item swipe={fixed} {...p} swipeActions={old} />;
});
export const actionsTarget = [{label: 'G'}].map(p => {
  [p.swipeActions] = [actions];
  return <Item {...p} swipe={undefined} swipeBehavior="commit" />;
});
export const read = [{label: 'H'}].map(p => {
  const copy = {label: p.label};
  return <Item swipe={fixed} {...p} {...copy} swipeActions={old} />;
});
export const extra = {label: 'x'};
export const one = <Item swipe={fixed} {...extra} swipeActions={old} />;
const legacy = {label: 'y'};
export {legacy};
export const two = <Item {...legacy} swipe={undefined} swipeBehavior="commit" />;`;
    const output = await applyTransform(source);
    expect(output.match(/swipeActions=\{old\}/g)).toHaveLength(6);
    expect(output.match(/swipeBehavior="commit"/g)).toHaveLength(3);
    await expectStable(output);
  });

  it('keeps the props when a nested function redeclares the spread name in an inner block, so its writes cannot be told apart', async () => {
    const source = `import {Item} from '@astryxdesign/core';
import {createSwipe} from '@astryxdesign/core/Swipe';
const fixed = createSwipe({trailing: [{id: 'a', label: 'A', onActivate: a}]});
export function Row({flag}) {
  const extra = {label: 'x'};
  const clear = () => {
    if (flag) {
      const extra = 1;
      use(extra);
    }
    extra.swipe = undefined;
  };
  clear();
  return <Item swipe={fixed} {...extra} swipeActions={old} />;
}
export function Assigned({flag}) {
  const extra = {label: 'y'};
  const fill = () => {
    for (const extra of []) {
      use(extra);
    }
    Object.assign(extra, {swipe: undefined});
  };
  fill();
  return <Item swipe={fixed} {...extra} swipeActions={old} />;
}
export const mapped = [{label: 'A'}].map(p => {
  const clear = () => {
    for (const p of []) {
      use(p);
    }
    p.swipe = undefined;
  };
  clear();
  return <Item swipe={fixed} {...p} swipeActions={old} />;
});
export function Caught() {
  const extra = {label: 'c'};
  const clear = () => {
    try {
      work();
    } catch {
      const extra = 1;
      use(extra);
    }
    const inner = () => {
      extra.swipe = undefined;
    };
    inner();
  };
  clear();
  return <Item swipe={fixed} {...extra} swipeActions={old} />;
}
export function BlockFunction({flag}) {
  const extra = {label: 'f'};
  const clear = () => {
    if (flag) {
      function extra() {}
      use(extra);
    }
    const inner = () => {
      extra.swipe = undefined;
    };
    inner();
  };
  clear();
  return <Item swipe={fixed} {...extra} swipeActions={old} />;
}
export function BlockClass({flag}) {
  const extra = {label: 'k'};
  const clear = () => {
    if (flag) {
      class extra {}
      use(extra);
    }
    const inner = () => {
      extra.swipe = undefined;
    };
    inner();
  };
  clear();
  return <Item swipe={fixed} {...extra} swipeActions={old} />;
}
export function CaughtPattern() {
  try {
    work();
  } catch ({message}) {
    const fixed = undefined;
    use(message);
    return <Item swipe={fixed} swipeActions={old} />;
  }
  return null;
}
export function MethodKey() {
  const extra = {label: 'm'};
  const host = {
    [(extra.swipe = undefined, 'k')](extra) {
      return extra;
    },
  };
  use(host);
  return <Item swipe={fixed} {...extra} swipeActions={old} />;
}
const legacy = {label: 'z'};
function arm(flag) {
  if (flag) {
    const legacy = 1;
    use(legacy);
  }
  legacy.swipeActions = actions;
}
arm(true);
export const commits = <Item {...legacy} swipe={undefined} swipeBehavior="commit" />;`;
    const output = await applyTransform(source);
    expect(output.match(/swipeActions=\{old\}/g)).toHaveLength(8);
    expect(output.match(/swipeBehavior="commit"/g)).toHaveLength(1);
    await expectStable(output);
  });

  it('reads a spread name inside a catch clause with no parameter without failing the file', async () => {
    const source = `import {Item} from '@astryxdesign/core';
const extra = {label: 'x'};
try {
  work();
} catch {
  log(extra.label);
}
export const Row = () => <Item {...extra} swipeActions={{trailing: []}} />;`;
    const output = await applyTransform(source);
    // The spread reaches a call, so the props stay with the spread TODO.
    expect(output).toContain('swipeActions={{trailing: []}}');
    expect(output).toMatch(/TODO/);
    await expectStable(output);
  });

  it('defines a swipe once when a parameter elsewhere has the name of a value it reads', async () => {
    const moduleRaw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
import {archive} from './actions';
export function Toolbar({archive}) {
  return archive;
}
const a = <ListItem label="A" swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />;`);
    const moduleOutput = flat(moduleRaw);
    expect(moduleOutput).toMatch(/const archiveSwipe = createSwipe\(/);
    expect(moduleOutput).not.toContain('define this swipe once');
    await expectStable(moduleRaw);
    const memoRaw = await applyTransform(`import {useCallback} from 'react';
import {ListItem} from '@astryxdesign/core/List';
export function Inbox({items, onDelete}) {
  const remove = useCallback(() => onDelete(), [onDelete]);
  const labels = items.map(remove => remove.label);
  return <ListItem label={labels[0]} swipeActions={{trailing: [{label: 'Delete', onActivate: remove}]}} />;
}`);
    const memoOutput = flat(memoRaw);
    expect(memoOutput).toMatch(
      /const deleteSwipe = useMemo\(\(\) => createSwipe\(.*\), \[remove\]\);/,
    );
    expect(memoOutput).not.toContain('define this swipe once');
    await expectStable(memoRaw);
  });

  it('migrates rows inside a catch clause with no parameter without failing the file', async () => {
    const source = `import {Item} from '@astryxdesign/core';
const extra = {label: 'x'};
const rows = [];
try {
  work();
} catch {
  rows.push(<Item {...extra} swipeActions={old} />);
  rows.push(<Item swipeActions={{trailing: [{label: 'Delete', onActivate: remove}]}} />);
}`;
    const output = await applyTransform(source);
    expect(output).toContain('swipeActions={old}');
    expect(output).toMatch(/TODO/);
    expect(output).toMatch(/swipe=\{/);
    await expectStable(output);
  });

  it('reads Item as the import outside a nested block of a function that redeclares it', async () => {
    const source = `import {Item} from '@astryxdesign/core';
export function Rows({c, old}) {
  if (c) {
    const Item = Other;
    use(Item);
  }
  return <Item swipe={undefined} swipeActions={old} />;
}`;
    const output = await applyTransform(source);
    expect(output).toMatch(/TODO/);
    await expectStable(output);
  });

  it('reads a var in a nested block as the local in the whole function', async () => {
    const source = `import {Item} from '@astryxdesign/core';
import {createSwipe} from '@astryxdesign/core/Swipe';
export function Row({c, Other}) {
  if (c) {
    var Item = Other;
  }
  return <Item swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />;
}
export function Fixed({c, maybe}) {
  if (c) {
    var createSwipe = maybe;
  }
  return <Item swipe={createSwipe({})} swipeActions={old} />;
}`;
    const output = await applyTransform(source);
    expect(output).toContain(
      "swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}}",
    );
    expect(output).toContain('swipeActions={old}');
    await expectStable(output);
  });

  it('keeps the props when a parameter default writes a name the function body declares again', async () => {
    const source = `import {Item} from '@astryxdesign/core';
import {createSwipe} from '@astryxdesign/core/Swipe';
const fixed = createSwipe({trailing: [{id: 'a', label: 'A', onActivate: a}]});
const extra = {label: 'x'};
function clear(run = () => { extra.swipe = undefined; }) {
  var extra;
  run();
}
clear();
export const row = <Item swipe={fixed} {...extra} swipeActions={old} />;
const legacy = {label: 'l'};
const arm = (run = () => { legacy.swipeActions = actions; }) => {
  const legacy = 1;
  run();
};
arm();
export const commits = <Item {...legacy} swipe={undefined} swipeBehavior="commit" />;
const late = {label: 'z'};
const fill = (run = () => { late.swipeActions = actions; }) => {
  const late = 1;
  run();
};
fill();
export const ordered = <Item swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} {...late} />;
const keyed = {label: 'k'};
function clearKeyed({[(keyed.swipe = undefined, 'k')]: k}) {
  var keyed;
  return k;
}
clearKeyed({});
export const keyedRow = <Item swipe={fixed} {...keyed} swipeActions={kept} />;
const keyedLegacy = {label: 'kl'};
const armKeyed = ({[(keyedLegacy.swipeActions = actions, 'k')]: k}) => {
  const keyedLegacy = 1;
  return k;
};
armKeyed({});
export const keyedCommits = <Item {...keyedLegacy} swipe={undefined} swipeBehavior="kept" />;
const keyedLate = {label: 'kz'};
const fillKeyed = ({[(keyedLate.swipeActions = actions, 'k')]: k}) => {
  const keyedLate = 1;
  return k;
};
fillKeyed({});
export const keyedOrdered = <Item swipeActions={{trailing: [{label: 'Keep', onActivate: keep}]}} {...keyedLate} />;`;
    const output = await applyTransform(source);
    expect(output).toContain('swipeActions={old}');
    expect(output).toContain('swipeBehavior="commit"');
    expect(output).toContain(
      "swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}}",
    );
    expect(output).toContain('swipeActions={kept}');
    expect(output).toContain('swipeBehavior="kept"');
    expect(output).toContain(
      "swipeActions={{trailing: [{label: 'Keep', onActivate: keep}]}}",
    );
    await expectStable(output);
  });

  it('defines a swipe once beside a callback parameter of the same name in a function with a default or in a destructured catch', async () => {
    const memoRaw = await applyTransform(`import {useCallback} from 'react';
import {ListItem} from '@astryxdesign/core/List';
export function Inbox({items, onDelete = noop}) {
  const remove = useCallback(() => onDelete(), [onDelete]);
  const labels = items.map(remove => remove.label);
  return <ListItem label={labels[0]} swipeActions={{trailing: [{label: 'Delete', onActivate: remove}]}} />;
}`);
    const memoOutput = flat(memoRaw);
    expect(memoOutput).toMatch(
      /const deleteSwipe = useMemo\(\(\) => createSwipe\(.*\), \[remove\]\);/,
    );
    expect(memoOutput).not.toContain('define this swipe once');
    await expectStable(memoRaw);
    const moduleRaw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
import {archive} from './actions';
export function Toolbar({items, size = 'md'}) {
  return items.map(archive => archive.id);
}
try {
  work();
} catch ({message}) {
  log([message].map(archive => archive));
}
const a = <ListItem label="A" swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />;`);
    const moduleOutput = flat(moduleRaw);
    expect(moduleOutput).toMatch(/const archiveSwipe = createSwipe\(/);
    expect(moduleOutput).not.toContain('define this swipe once');
    await expectStable(moduleRaw);
  });

  it('migrates a row outside a namespace that declares Item, and keeps the props where a namespace const names the swipe value', async () => {
    const migrated =
      await applyTransform(`import {Item} from '@astryxdesign/core';
namespace Rows {
  const Item = Other;
}
export const row = <Item swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />;`);
    expect(migrated).not.toContain('swipeActions=');
    expect(migrated).toMatch(/swipe=\{/);
    await expectStable(migrated);
    const kept = await applyTransform(`import {Item} from '@astryxdesign/core';
import {createSwipe} from '@astryxdesign/core/Swipe';
namespace Swipes {
  const fixed = createSwipe({trailing: [{id: 'a', label: 'A', onActivate: a}]});
}
export const row = <Item swipe={fixed} swipeActions={old} />;`);
    expect(kept).toContain('swipeActions={old}');
    await expectStable(kept);
  });

  it('keeps the props when a namespace import alias shadows the swipe value', async () => {
    const source = `import {Item} from '@astryxdesign/core';
import {createSwipe} from '@astryxdesign/core/Swipe';
const fixed = createSwipe({trailing: [{id: 'a', label: 'A', onActivate: archive}]});
export namespace Rows {
  import fixed = Other.optionalSwipe;
  export const row = <Item swipe={fixed} swipeActions={old} />;
}`;
    const output = await applyTransform(source);
    expect(output).toContain('swipeActions={old}');
    await expectStable(output);
  });

  it('still reads Item as the import beside a callback parameter of the same name elsewhere', async () => {
    const source = `import {Item} from '@astryxdesign/core';
export function Rows({renderers, old}) {
  const extra = renderers.map(Item => <Item />);
  return (
    <>
      {extra}
      <Item swipe={undefined} swipeActions={old} />
    </>
  );
}`;
    const output = await applyTransform(source);
    expect(output).toMatch(/TODO/);
    await expectStable(output);
  });

  it('keeps the props when a top-level block or loop redeclares createSwipe or useMemo', async () => {
    const source = `import {Item} from '@astryxdesign/core';
import {createSwipe} from '@astryxdesign/core/Swipe';
import {useMemo} from 'react';
const rows = [];
for (const createSwipe of factories) {
  rows.push(<Item swipe={createSwipe({})} swipeActions={old} />);
}
{
  const useMemo = f => maybe;
  const memo = useMemo(() => createSwipe({}), []);
  rows.push(<Item swipe={memo} swipeActions={old} />);
}
switch (k) {
  case 1:
    const createSwipe = maybe;
  case 2:
    rows.push(<Item swipe={createSwipe({})} swipeActions={old} />);
}`;
    const output = await applyTransform(source);
    expect(output.match(/swipeActions=\{old\}/g)).toHaveLength(3);
    await expectStable(output);
  });

  it('keeps the props when other code can reach a spread object', async () => {
    const source = `import {Item} from '@astryxdesign/core';
import {createSwipe} from '@astryxdesign/core/Swipe';
const fixed = createSwipe({trailing: [{id: 'a', label: 'A', onActivate: a}]});
export const viaArray = [{label: 'A'}].map((p, i, all) => {
  all[i].swipe = undefined;
  return <Item swipe={fixed} {...p} swipeActions={old} />;
});
export function Tagged() {
  const extra = {label: 'x'};
  tag\`\${extra}\`;
  return <Item swipe={fixed} {...extra} swipeActions={old} />;
}
export function Defaulted() {
  const extra = {label: 'x'};
  const clear = (row = extra) => {
    row.swipe = undefined;
  };
  clear();
  return <Item swipe={fixed} {...extra} swipeActions={old} />;
}
export function Passed() {
  const legacy = {label: 'y'};
  return (
    <>
      <Editor target={legacy} />
      <Item {...legacy} swipe={undefined} swipeBehavior="commit" />
    </>
  );
}
export function Printed() {
  const extra = {label: 'x', toString() { return 'x'; }};
  const text = \`\${extra}\`;
  return <Item swipe={fixed} {...extra} swipeActions={old} title={text} />;
}`;
    const output = await applyTransform(source);
    expect(output.match(/swipeActions=\{old\}/g)).toHaveLength(4);
    expect(output.match(/swipeBehavior="commit"/g)).toHaveLength(1);
    await expectStable(output);
  });

  it('keeps the props when a spread object has a getter or a __proto__ key', async () => {
    const source = `import {Item} from '@astryxdesign/core';
import {createSwipe} from '@astryxdesign/core/Swipe';
const fixed = createSwipe({trailing: [{id: 'a', label: 'A', onActivate: a}]});
export function Getter() {
  const extra = {label: 'x', get tone() { this.swipe = undefined; return 'n'; }};
  return <Item title={extra.tone} swipe={fixed} {...extra} swipeActions={old} />;
}
export function Proto() {
  const viaProto = {__proto__: base, label: 'x'};
  return <Item swipe={fixed} {...viaProto} swipeActions={old} />;
}
export function Setter() {
  const legacy = {label: 'y', get tone() { this.swipeActions = actions; return 'n'; }};
  return <Item {...legacy} swipe={undefined} swipeBehavior="commit" />;
}`;
    const output = await applyTransform(source);
    expect(output.match(/swipeActions=\{old\}/g)).toHaveLength(2);
    expect(output.match(/swipeBehavior="commit"/g)).toHaveLength(1);
    await expectStable(output);
  });

  it('still migrates a row outside a top-level block that redeclares Item', async () => {
    const source = `import {Item} from '@astryxdesign/core';
import {createSwipe} from '@astryxdesign/core/Swipe';
const fixed = createSwipe({trailing: [{id: 'a', label: 'A', onActivate: a}]});
export const row = <Item swipe={fixed} swipeActions={old} />;
for (const Item of others) {
  rows.push(<Item swipe={fixed} swipeActions={kept} />);
}`;
    const output = await applyTransform(source);
    expect(output).not.toContain('swipeActions={old}');
    expect(output).toContain('swipeActions={kept}');
    await expectStable(output);
  });

  it('keeps the props on a row component that a top-level block redeclares', async () => {
    const source = `import {Item} from '@astryxdesign/core';
const rows = [];
{
  const Item = Other;
  rows.push(<Item swipe={undefined} swipeBehavior="commit" />);
}`;
    const output = await applyTransform(source);
    expect(output).toContain('swipeBehavior="commit"');
    await expectStable(output);
  });

  it('still removes the deprecated props when swipe is a createSwipe call, a useMemo of one, or a const of either', async () => {
    const raw = await applyTransform(`import {useMemo} from 'react';
import {Item} from '@astryxdesign/core/Item';
import {createSwipe} from '@astryxdesign/core/Swipe';
const fixed = createSwipe({trailing: [{id: 'a', label: 'A', onActivate: a}]});
export const direct = <Item label="A" swipe={createSwipe({trailing: [{id: 'a', label: 'A', onActivate: a}]})} swipeActions={old} />;
export const named = <Item label="B" swipe={fixed} swipeActions={old} />;
export const either = (c) => <Item label="C" swipe={c ? fixed : fixed} swipeActions={old} />;
export function Row({go}) {
  const memo = useMemo(() => createSwipe({trailing: [{id: 'a', label: 'A', onActivate: go}]}), [go]);
  return <Item label="D" swipe={memo} swipeActions={old} />;
}`);
    expect(raw).not.toContain('swipeActions');
    expect(raw).not.toContain('TODO(astryx upgrade)');
    await expectStable(raw);
  });

  it('reports a row that spreads props, leaving it unchanged, once', async () => {
    const source = `import {Item} from '@astryxdesign/core/Item';
const b = <Item label="B" {...rest} swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />;
const c = <Item label="C" {...rest} />;`;
    const once = await applyTransform(source);
    expect(once).toContain(
      "swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}}",
    );
    expect(once.match(/spreads props that may carry them/g)).toHaveLength(2);
    await expectStable(once);
  });

  it('reports nothing on a row that spreads a local object literal with no swipe props, and migrates it', async () => {
    const source = `import {Item} from '@astryxdesign/core/Item';
import {archive} from './actions';
function Rows() {
  const slots = {label: 'A', description: 'B', startContent: <span />};
  return (
    <>
      <Item {...slots} />
      <Item {...slots} marker={marker} swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />
    </>
  );
}`;
    const raw = await applyTransform(source);
    const output = flat(raw);
    expect(output).not.toContain('TODO');
    expect(output).toContain('<Item {...slots} />');
    expect(output).toContain(
      '<Item {...slots} marker={marker} swipe={archiveSwipe} />',
    );
    await expectStable(raw);
    const unproven =
      await applyTransform(`import {Item} from '@astryxdesign/core/Item';
function Rows({extra}) {
  const slots = {label: 'A', ...extra};
  return <Item {...slots} />;
}`);
    expect(unproven).toContain('spreads props that may carry them');
  });

  it("reports nothing on a row that spreads what an array literal's map callback takes, when every element gives it an object literal with no swipe props", async () => {
    const source = `import {Item} from '@astryxdesign/core/Item';
const rows = (
  [
    ['Rest', {}],
    ['Selected', {isSelected: true}],
  ] as const
).map(([label, state]) => <Item key={label} {...state} label={label} />);
const items = [{label: 'A'}, {label: 'B', isDisabled: true}].map(props => (
  <Item key={props.label} {...props} />
));`;
    expect(await applyTransform(source)).toBe(source);
    await expectStable(source);
    const unproven =
      await applyTransform(`import {Item} from '@astryxdesign/core/Item';
const rows = [
  ['Rest', {}],
  ['Mail', {swipeActions: mailActions}],
].map(([label, state]) => <Item key={label} {...state} label={label} />);`);
    expect(unproven).toContain('spreads props that may carry them');
    await expectStable(unproven);
  });

  it('defines the swipe in useMemo when a handler reads the component state, with a useState setter left out of its dependencies', async () => {
    const raw = await applyTransform(`import {useState} from 'react';
import {ListItem} from '@astryxdesign/core/List';
export function Inbox({onDelete}) {
  const [rows, setRows] = useState([]);
  return <ListItem label="A" swipeActions={{trailing: [{label: 'Delete', onActivate: () => { onDelete(); setRows([]); }}]}} />;
}`);
    const output = flat(raw);
    expect(output).toMatch(/import \{ ?useState, useMemo ?\} from 'react';/);
    expect(output).toMatch(
      /const deleteSwipe = useMemo\(\(\) => createSwipe\(\{ ?trailing: \[\{ id: 'delete', label: 'Delete', onActivate: \(\) => \{ onDelete\(\); setRows\(\[\]\); \} \}\] ?\}\), \[onDelete\]\);/,
    );
    expect(output).toContain('<ListItem label="A" swipe={deleteSwipe} />');
    expect(output.indexOf('useState([])')).toBeLessThan(
      output.indexOf('const deleteSwipe'),
    );
    expect(output.indexOf('const deleteSwipe')).toBeLessThan(
      output.indexOf('return <ListItem'),
    );
    await expectStable(raw);
  });

  it('names each id after its static label, unique across the swipe; then after its handler; and otherwise keeps a positional id and leaves a TODO', async () => {
    const raw =
      await applyTransform(`import {Item} from '@astryxdesign/core/Item';
import {markRead, remove, removeAll, handleArchive} from './actions';
import {t} from './i18n';
const a = <Item label="A" swipeActions={{leading: [{label: 'Mark as read', onActivate: markRead}], trailing: [{label: 'Delete', onActivate: remove}, {label: 'Delete', onActivate: removeAll}, {label: t('archive'), onActivate: handleArchive}, {label: t('x'), onActivate: () => {}}]}} />;`);
    const output = flat(raw);
    expect(output).toContain("id: 'mark-as-read'");
    expect(output).toContain("id: 'delete'");
    expect(output).toContain("id: 'delete-2'");
    expect(output).toContain("id: 'archive'");
    expect(output).toContain("id: 'trailing-3'");
    expect(output).toContain(
      'a row keys its swipe on the ids (AST-057 DEC-10)',
    );
    // The `t(…)` labels run at render, so the swipe stays on the row.
    expect(output).toContain('swipe={createSwipe({');
    expect(output).toContain('an Item passes no itemKey to onActivate');
    await expectStable(raw);
  });

  it('gives the entries at one side and place in both branches of a condition one id, so an open row stays open when the condition flips', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
import {markRead, markUnread} from './actions';
const a = <ListItem label="A" swipeActions={isUnread ? {leading: [{label: 'Read', onActivate: markRead}]} : {leading: [{label: 'Unread', onActivate: markUnread}]}} />;`);
    const keys = await swipeKeys(raw);
    expect(keys).toHaveLength(2);
    // Before the migration, both branches keyed their one leading entry as ''.
    expect(keys[0]).toBe(keys[1]);
    const output = flat(raw);
    expect(output.split("id: 'leading-0'")).toHaveLength(3);
    expect(output).toContain(
      'Give it the same id at the same side and place in both branches of the condition.',
    );
    await expectStable(raw);
  });

  it("shares the handler's id across the branches when only the labels differ, and a label's id when the labels match", async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
import {remove, toggleRead} from './actions';
const a = <ListItem label="A" swipeActions={isUnread ? {leading: [{label: 'Read', onActivate: toggleRead}], trailing: [{label: 'Delete', onActivate: remove}]} : {leading: [{label: 'Unread', onActivate: toggleRead}], trailing: [{label: 'Delete', onActivate: remove}]}} />;`);
    const keys = await swipeKeys(raw);
    expect(keys).toHaveLength(2);
    expect(keys[0]).toBe(keys[1]);
    const output = flat(raw);
    expect(output.split("id: 'toggle-read'")).toHaveLength(3);
    expect(output.split("id: 'delete'")).toHaveLength(3);
    expect(output).not.toContain('TODO');
    await expectStable(raw);
  });

  it('keeps each branch its own ids when the branches key their entries apart, as one entry and two on a side do', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
import {markRead, markUnread, pin} from './actions';
const a = <ListItem label="A" swipeActions={isUnread ? {leading: [{label: 'Read', onActivate: markRead}]} : {leading: [{label: 'Unread', onActivate: markUnread}, {label: 'Pin', onActivate: pin}]}} />;`);
    const keys = await swipeKeys(raw);
    expect(keys).toEqual(['read\u0001', 'unread\u0000pin\u0001']);
    expect(flat(raw)).not.toContain('TODO');
    await expectStable(raw);
  });

  it('keeps the props, with a TODO, when one branch has an entry with no id where the other has none: both key alike, and no ids can', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
import {markRead, remove} from './actions';
const a = <ListItem label="A" swipeActions={isUnread ? {leading: [{label: 'Read', onActivate: markRead}], trailing: [{label: 'Delete', onActivate: remove}]} : {trailing: [{label: 'Delete', onActivate: remove}]}} />;`);
    const output = flat(raw);
    expect(output).toContain('swipeActions={isUnread ?');
    expect(output).not.toContain('createSwipe');
    expect(output.split('equal, or apart, as they are now.')).toHaveLength(2);
    await expectStable(raw);
  });

  it('gives an entry with no id a free id when the other branch sets that place to the id its label gives, so the keys stay apart as before', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
import {markRead} from './actions';
const a = <ListItem label="A" swipeActions={isUnread ? {leading: [{id: 'read', label: 'Mark read', onActivate: markRead}]} : {leading: [{label: 'Read', onActivate: markRead}]}} />;`);
    const keys = await swipeKeys(raw);
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBe(keys[1]);
    const output = flat(raw);
    expect(output).toContain("id: 'read-2'");
    expect(output).not.toContain('TODO');
    await expectStable(raw);
  });

  it('keeps the props, with a TODO, when a branch sets an id it cannot read, such as a name, even against the same string literal', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
import {READ_ID} from './ids';
import {archive, markRead, remove} from './actions';
const a = <ListItem label="A" swipeActions={isUnread ? {leading: [{id: READ_ID, label: 'Read', onActivate: markRead}], trailing: [{label: 'Delete', onActivate: remove}]} : {leading: [{id: 'read', label: 'Read', onActivate: markRead}], trailing: [{label: 'Archive', onActivate: archive}]}} />;`);
    const output = flat(raw);
    expect(output).toContain('swipeActions={isUnread ?');
    expect(output).not.toContain('createSwipe');
    expect(output.split('equal, or apart, as they are now.')).toHaveLength(2);
    await expectStable(raw);
  });

  it('keeps the props, with a TODO, when an entry with no id faces an id it cannot read in the other branch: no id is sure to key it as before', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
import {DELETE_ID} from './ids';
import {archive, remove} from './actions';
const a = <ListItem label="A" swipeActions={isPinned ? {trailing: [{id: DELETE_ID, label: 'Delete', onActivate: remove}]} : {trailing: [{label: 'Archive', onActivate: archive}]}} />;`);
    const output = flat(raw);
    expect(output).toContain('swipeActions={isPinned ?');
    expect(output).not.toContain('createSwipe');
    expect(output.split('equal, or apart, as they are now.')).toHaveLength(2);
    await expectStable(raw);
  });

  it('keeps the props, with a TODO, when an entry spreads a shared action, whose id it cannot see', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
import {deleteAction, remove} from './actions';
const a = <ListItem label="A" swipeActions={isPinned ? {trailing: [{...deleteAction, label: 'Delete'}]} : {trailing: [{label: 'Delete', onActivate: remove}]}} />;`);
    const output = flat(raw);
    expect(output).toContain('swipeActions={isPinned ?');
    expect(output).not.toContain('createSwipe');
    expect(output.split('equal, or apart, as they are now.')).toHaveLength(2);
    await expectStable(raw);
  });

  it('migrates a condition only when it can read every id and its two swipes key alike exactly where the deprecated props did, else keeps the props with a TODO, for small shapes of every entry kind', async () => {
    const jscodeshift = (await import('jscodeshift')).default;
    const j = jscodeshift.withParser('tsx');
    const sides = ['leading', 'trailing'];
    const todo = 'equal, or apart, as they are now.';
    // An entry's id is a string literal ('id') or none, which the codemod can
    // read. Or it is unreadable: an imported name, a spread or a computed key.
    const unreadable = ['name', 'spread', 'computed'];
    // Every list of up to `most` entries, each of one of `kinds`.
    const lists = (kinds, most) => {
      let level = [[]];
      const all = [[]];
      for (let count = 0; count < most; count++) {
        level = level.flatMap(list => kinds.map(kind => [...list, kind]));
        all.push(...level);
      }
      return all;
    };
    const shapesOf = pairsOfLists =>
      pairsOfLists.map(([leading, trailing]) => ({leading, trailing}));
    // Readable entries only: up to two a side.
    const readable = shapesOf(
      lists(['id', 'none'], 2).flatMap(leading =>
        lists(['id', 'none'], 2).map(trailing => [leading, trailing]),
      ),
    );
    // Every kind: up to one a side, or two on one side with one unreadable.
    const one = lists(['id', 'none', ...unreadable], 1);
    const mixed = unreadable.flatMap(kind =>
      ['id', 'none'].flatMap(other => [
        [kind, other],
        [other, kind],
      ]),
    );
    const every = shapesOf([
      ...one.flatMap(leading => one.map(trailing => [leading, trailing])),
      ...mixed.flatMap(list => [
        [list, []],
        [[], list],
      ]),
    ]);
    const pairs = new Map();
    for (const set of [readable, every]) {
      for (const first of set) {
        for (const second of set) {
          pairs.set(JSON.stringify([first, second]), [first, second]);
        }
      }
    }
    const entry = (side, kind, index) =>
      ({
        id: `{id: '${side[0]}${index}', label: 'Act', onActivate: f}`,
        none: `{label: '${side} ${index}', onActivate: f}`,
        name: `{id: SHARED_ID, label: '${side} ${index}', onActivate: f}`,
        spread: `{...shared, label: '${side} ${index}'}`,
        computed: `{[KEY]: 'x', label: '${side} ${index}', onActivate: f}`,
      })[kind];
    const literal = shape =>
      `{${sides
        .filter(side => shape[side].length > 0)
        .map(
          side =>
            `${side}: [${shape[side]
              .map((kind, index) => entry(side, kind, index))
              .join(', ')}]`,
        )
        .join(', ')}}`;
    const source = value => `import {ListItem} from '@astryxdesign/core/List';
import {f, shared} from './actions';
import {KEY, SHARED_ID} from './ids';
const a = <ListItem label="A" swipeActions={${value}} />;`;
    // The key the swipe layer compares for the deprecated props (`idsKeyOf`
    // in `SwipeActionsLayer.tsx`): each entry's id, or '' with none.
    const deprecatedKey = shape =>
      sides
        .map(side =>
          shape[side]
            .map((kind, index) => (kind === 'id' ? `${side[0]}${index}` : ''))
            .join('\u0000'),
        )
        .join('\u0001');
    const keyName = property => property.key?.name ?? property.key?.value;
    // The ids of each swipe the output defines, by name and side.
    const definitions = output => {
      const found = new Map();
      j(output)
        .find(j.VariableDeclarator, {init: {callee: {name: 'createSwipe'}}})
        .forEach(path => {
          const options = path.node.init.arguments[0];
          found.set(
            path.node.id.name,
            sides.map(side =>
              (
                options.properties.find(p => keyName(p) === side)?.value
                  ?.elements ?? []
              ).map(
                element =>
                  element.properties.find(p => keyName(p) === 'id').value.value,
              ),
            ),
          );
        });
      return found;
    };
    const keyOfIds = ids => ids.map(side => side.join('\u0000')).join('\u0001');
    const alone = new Map();
    const ownIds = async shape => {
      const text = literal(shape);
      if (!alone.has(text)) {
        const output = await applyTransform(source(text));
        const name = output.match(/swipe=\{(\w+)\}/)?.[1];
        alone.set(text, definitions(output).get(name) ?? [[], []]);
      }
      return alone.get(text);
    };
    const failures = [];
    for (const [first, second] of pairs.values()) {
      const value = `c ? ${literal(first)} : ${literal(second)}`;
      const raw = await applyTransform(source(value));
      if ((await applyTransform(raw)) !== raw) {
        failures.push(`${value}: a second run changes the output`);
        continue;
      }
      const kept =
        raw.includes(`swipeActions={${value}}`) &&
        raw.split(todo).length === 2 &&
        !raw.includes('createSwipe');
      const hidden = [first, second].some(shape =>
        sides.some(side => shape[side].some(kind => unreadable.includes(kind))),
      );
      const alike = deprecatedKey(first) === deprecatedKey(second);
      const counted = sides.every(
        side => first[side].length === second[side].length,
      );
      if (hidden || (alike && !counted)) {
        if (!kept) {
          failures.push(`${value}: expected the props kept with one TODO`);
        }
        continue;
      }
      const names = raw.match(/swipe=\{c \? (\w+) : (\w+)\}/);
      if (names == null || raw.includes(todo)) {
        failures.push(`${value}: expected the condition migrated`);
        continue;
      }
      const found = definitions(raw);
      const [ids, otherIds] = [found.get(names[1]), found.get(names[2])];
      if ((keyOfIds(ids) === keyOfIds(otherIds)) !== alike) {
        failures.push(`${value}: keys ${alike ? 'apart' : 'alike'} after`);
      } else if (
        !alike &&
        (JSON.stringify(ids) !== JSON.stringify(await ownIds(first)) ||
          JSON.stringify(otherIds) !== JSON.stringify(await ownIds(second)))
      ) {
        failures.push(`${value}: expected each branch its own ids`);
      }
    }
    expect({
      pairs: pairs.size,
      count: failures.length,
      first: failures.slice(0, 5),
    }).toEqual({pairs: 5920, count: 0, first: []});
  }, 300_000);

  it('hoists each object of a conditional value, leaving the condition on the row', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
import {remove} from './actions';
const a = <ListItem label="A" swipeActions={isPlain ? undefined : {trailing: [{label: 'Delete', onActivate: remove}]}} />;`);
    const output = flat(raw);
    expect(output).toMatch(
      /const deleteSwipe = createSwipe\(\{ ?trailing: \[\{ id: 'delete', label: 'Delete', onActivate: remove \}\] ?\}\);/,
    );
    expect(output).toContain('swipe={isPlain ? undefined : deleteSwipe}');
    await expectStable(raw);
  });

  it("reads the row from onActivate's itemKey when a handler closes over the ListItem's own itemKey, so one swipe serves every row", async () => {
    const raw = await applyTransform(`import {useState} from 'react';
import {List, ListItem} from '@astryxdesign/core/List';
function Rows() {
  const [rows, setRows] = useState(['a', 'b']);
  return (
    <List>
      {rows.map(label => (
        <ListItem key={label} itemKey={label} label={label} swipeActions={label === 'a' ? undefined : {trailing: [{label: 'Delete', onActivate: () => setRows(current => current.filter(row => row !== label))}]}} />
      ))}
    </List>
  );
}`);
    const output = flat(raw);
    expect(output).toMatch(
      /const deleteSwipe = useMemo\(\(\) => createSwipe\(\{ ?trailing: \[\{ id: 'delete', label: 'Delete', onActivate: \(\{ ?itemKey ?\}\) => setRows\(current => current\.filter\(row => row !== itemKey\)\) \}\] ?\}\), \[\]\);/,
    );
    expect(output).toContain("swipe={label === 'a' ? undefined : deleteSwipe}");
    await expectStable(raw);
  });

  it('leaves createSwipe on the row with a TODO when a handler reads a value it cannot move: a map row with no itemKey, or this', async () => {
    const raw =
      await applyTransform(`import {List, ListItem} from '@astryxdesign/core/List';
function Rows({rows, remove}) {
  return (
    <List>
      {rows.map(row => (
        <ListItem key={row.id} label={row.label} swipeActions={{trailing: [{label: 'Archive', onActivate: () => remove(row.id)}]}} />
      ))}
    </List>
  );
}
class Old extends Component {
  render() {
    return <ListItem label="A" swipeActions={{trailing: [{label: 'Delete', onActivate: this.remove}]}} />;
  }
}`);
    const output = flat(raw);
    expect(output.match(/swipe=\{createSwipe\(/g)).toHaveLength(2);
    expect(output.match(/define this swipe once/g)).toHaveLength(2);
    expect(output).toContain("id: 'archive'");
    expect(output).toContain("id: 'delete'");
    expect(output).not.toMatch(/useMemo\(|import \{[^}]*useMemo/);
    await expectStable(raw);
  });

  it('treats only a memo(…) or forwardRef(…) function as a component: a map or useCallback callback with a capitalized name keeps createSwipe on the row', async () => {
    const raw =
      await applyTransform(`import {memo, forwardRef, useCallback} from 'react';
import {List, ListItem} from '@astryxdesign/core/List';
function Rows({rows}) {
  const Mapped = rows.map(row => <ListItem key={row.id} label={row.label} swipeActions={{trailing: [{label: row.label, onActivate: row.remove}]}} />);
  const RenderRow = useCallback(row => <ListItem label={row.label} swipeActions={{trailing: [{label: row.label, onActivate: row.archive}]}} />, []);
  return <List>{Mapped}{rows.map(RenderRow)}</List>;
}
const Memoized = memo(({row}) => <ListItem label={row.label} swipeActions={{trailing: [{label: 'Delete', onActivate: row.remove}]}} />);
const Forwarded = forwardRef(({row}, ref) => <ListItem ref={ref} label={row.label} swipeActions={{trailing: [{label: 'Archive', onActivate: row.archive}]}} />);`);
    const output = flat(raw);
    // Two callbacks keep the call on the row: a hook there would run per row.
    expect(output.match(/swipe=\{createSwipe\(/g)).toHaveLength(2);
    expect(output.match(/define this swipe once/g)).toHaveLength(2);
    expect(output).not.toMatch(/Mapped = rows\.map\(row => \{/);
    // memo(…) and forwardRef(…) wrap components, which may call useMemo.
    expect(output).toMatch(
      /const Memoized = memo\(\(\{ ?row ?\}\) => \{ const deleteSwipe = useMemo\(\(\) => createSwipe\(/,
    );
    expect(output).toMatch(
      /const Forwarded = forwardRef\(\(\{ ?row ?\}, ref\) => \{ const archiveSwipe = useMemo\(\(\) => createSwipe\(/,
    );
    await expectStable(raw);
  });

  it("keeps a handler's closure when it passes the row's key on, not compares it, since itemKey may be undefined", async () => {
    const raw =
      await applyTransform(`import {List, ListItem} from '@astryxdesign/core/List';
function Rows({rows, remove}) {
  return (
    <List>
      {rows.map(row => (
        <ListItem key={row.id} itemKey={row.id} label={row.label} swipeActions={{trailing: [{label: 'Delete', onActivate: () => remove(row.id)}]}} />
      ))}
    </List>
  );
}`);
    const output = flat(raw);
    expect(output).not.toContain('itemKey }) =>');
    expect(output).toContain('onActivate: () => remove(row.id)');
    expect(output).toContain('swipe={createSwipe({');
    expect(output).toContain(
      'read the row from the itemKey that onActivate receives',
    );
    await expectStable(raw);
  });

  it('defines a swipe at module scope only when every value outside a handler is fixed at import: a literal, a JSX element, an import or a module const', async () => {
    const raw =
      await applyTransform(`import {Item} from '@astryxdesign/core/Item';
import * as actions from './actions';
import {ArchiveIcon} from './icons';
import {t} from './i18n';
const LABEL = 'Delete';
const fixed = <Item label="A" swipeActions={{trailing: [{label: LABEL, icon: <ArchiveIcon />, onActivate: actions.remove}]}} />;
const call = <Item label="B" swipeActions={{trailing: [{label: t('archive'), onActivate: actions.archive}]}} />;
const constructed = <Item label="C" swipeActions={{trailing: [{label: 'Snooze', isDisabled: new Date().getHours() > 20, onActivate: actions.snooze}]}} />;
const global = <Item label="D" swipeActions={{trailing: [{label: 'Wide', isDisabled: window.innerWidth < 600, onActivate: actions.archive}]}} />;
const handler = <Item label="E" swipeActions={{trailing: [{label: 'Log', onActivate: () => console.log(window.location.href)}]}} />;`);
    const output = flat(raw);
    // A literal, a module const, a JSX element and a namespace import's
    // member are fixed at import, and a handler's body runs on activation.
    expect(output).toMatch(/const removeSwipe = createSwipe\(/);
    expect(output).toContain('<Item label="A" swipe={removeSwipe} />');
    expect(output).toMatch(/const logSwipe = createSwipe\(/);
    expect(output).toContain('<Item label="E" swipe={logSwipe} />');
    // A call, a construction and a global read run at render.
    expect(output.match(/swipe=\{createSwipe\(/g)).toHaveLength(3);
    expect(
      output.match(/an Item passes no itemKey to onActivate/g),
    ).toHaveLength(3);
    await expectStable(raw);
  });

  it("defines a swipe in useMemo only when every value outside a handler stays the same there: a call on one of the owner's locals is a dependency, and any other call, construction or global read stays on the row", async () => {
    const raw =
      await applyTransform(`import {List, ListItem} from '@astryxdesign/core/List';
import {useTranslation} from './i18n-hooks';
import {t} from './i18n';
function Imported({id, remove}) {
  return <ListItem itemKey={id} label="A" swipeActions={{trailing: [{label: t('archive'), onActivate: () => remove(id)}]}} />;
}
function Hooked({id, remove}) {
  const {t: translate} = useTranslation();
  return <ListItem itemKey={id} label="B" swipeActions={{trailing: [{label: translate('archive'), onActivate: () => remove(id)}]}} />;
}
function Timed({id, remove}) {
  return <ListItem itemKey={id} label="C" swipeActions={{trailing: [{label: 'Snooze', isDisabled: new Date().getHours() > 20, onActivate: () => remove(id)}]}} />;
}
function Sized({id, remove}) {
  return <ListItem itemKey={id} label="D" swipeActions={{trailing: [{label: 'Wide', isDisabled: window.innerWidth < 600, onActivate: () => remove(id)}]}} />;
}`);
    const output = flat(raw);
    // The hook's translate is a local, so it is a dependency of the memo.
    expect(output).toMatch(
      /const removeSwipe = useMemo\(\(\) => createSwipe\(\{ ?trailing: \[\{ id: 'remove', label: translate\('archive'\), onActivate: \(\) => remove\(id\) \}\] ?\}\), \[translate, remove, id\]\);/,
    );
    // An imported t, a new Date() and window run or read at render.
    expect(output.match(/swipe=\{createSwipe\(/g)).toHaveLength(3);
    expect(output).toContain("label: t('archive')");
    expect(output.match(/useMemo\(/g)).toHaveLength(1);
    await expectStable(raw);
  });

  it("defines a swipe before a hoisted function's first possible call: after the last binding it reads, so code above that calls the function finds it", async () => {
    const raw =
      await applyTransform(`import {List, ListItem} from '@astryxdesign/core/List';
import {remove} from './actions';
const items = rows.map(renderRow);
function renderRow(row) {
  return <ListItem key={row.id} label={row.label} swipeActions={{trailing: [{label: 'Delete', onActivate: remove}]}} />;
}
export function Rows({rows, archive}) {
  const list = rows.map(renderItem);
  function renderItem(row) {
    return <ListItem key={row.id} label={row.label} swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />;
  }
  return <List>{list}</List>;
}`);
    const output = flat(raw);
    expect(output).not.toContain('TODO');
    // At module scope, after the imports and before the call above renderRow.
    expect(output.indexOf('const deleteSwipe = createSwipe(')).toBeGreaterThan(
      output.indexOf("from './actions';"),
    );
    expect(output.indexOf('const deleteSwipe = createSwipe(')).toBeLessThan(
      output.indexOf('const items = rows.map(renderRow)'),
    );
    // In the component, at the top of its body, before the call above renderItem.
    expect(output).toMatch(
      /export function Rows\(\{ ?rows, archive ?\}\) \{ const archiveSwipe = useMemo\(\(\) => createSwipe\([^;]*\), \[archive\]\); const list = rows\.map\(renderItem\);/,
    );
    await expectStable(raw);
  });

  it("keeps a hoisted function's row working when a binding its definition needs sits below a call: at module scope a handler's read does not move it, and in a component createSwipe stays on the row", async () => {
    const raw =
      await applyTransform(`import {List, ListItem} from '@astryxdesign/core/List';
import {makeApi, useRemove} from './api';
const items = rows.map(renderRow);
const api = makeApi();
function renderRow(row) {
  return <ListItem key={row.id} label={row.label} swipeActions={{trailing: [{label: 'Archive', onActivate: () => api.archive()}]}} />;
}
export function Rows({rows}) {
  const list = rows.map(renderItem);
  const remove = useRemove();
  function renderItem(row) {
    return <ListItem key={row.id} label={row.label} swipeActions={{trailing: [{label: 'Delete', onActivate: () => remove()}]}} />;
  }
  return <List>{list}</List>;
}`);
    const output = flat(raw);
    // The handler reads api when the action fires, after the module ran.
    expect(output.indexOf('const archiveSwipe = createSwipe(')).toBeGreaterThan(
      output.indexOf("from './api';"),
    );
    expect(output.indexOf('const archiveSwipe = createSwipe(')).toBeLessThan(
      output.indexOf('const items = rows.map(renderRow)'),
    );
    // useMemo would read remove at once, below the call to renderItem.
    expect(output).not.toMatch(/= useMemo\(/);
    expect(output.match(/swipe=\{createSwipe\(/g)).toHaveLength(1);
    expect(output).toMatch(/const remove = useRemove\(\);.*TODO/);
    await expectStable(raw);
  });

  it("gives a hoisted function's row its own definition when the same options were defined below a call to it", async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
import {archive} from './actions';
const items = rows.map(renderRow);
const first = <ListItem label="A" swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />;
function renderRow(row) {
  return <ListItem key={row.id} label={row.label} swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />;
}`);
    const output = flat(raw);
    const names = [
      ...output.matchAll(/const (archiveSwipe\d*) = createSwipe\(/g),
    ].map(match => match[1]);
    expect(names).toHaveLength(2);
    // The first definition in the file sits above the call, and renderRow uses it.
    expect(output.indexOf(`const ${names[0]} =`)).toBeLessThan(
      output.indexOf('const items = rows.map(renderRow)'),
    );
    expect(output).toMatch(
      new RegExp(`function renderRow\\(row\\) \\{.*swipe=\\{${names[0]}\\}`),
    );
    await expectStable(raw);
  });

  it("checks every function in the options but an entry's onActivate: a render-time callback that calls an imported t, or a ref's current, keeps createSwipe on the row", async () => {
    const raw = await applyTransform(`import {useRef} from 'react';
import {ListItem} from '@astryxdesign/core/List';
import {t} from './i18n';
function Tagged({tags, remove}) {
  return <ListItem label="A" swipeActions={{trailing: [{label: tags.map(tag => t(tag)).join(', '), onActivate: remove}]}} />;
}
function Reffed({remove}) {
  const labelRef = useRef('Delete');
  return <ListItem label="B" swipeActions={{trailing: [{label: labelRef.current, onActivate: remove}]}} />;
}
function Mapped({format, remove}) {
  return <ListItem label="C" swipeActions={{trailing: [{label: format(tag => tag.toUpperCase()), onActivate: remove}]}} />;
}`);
    const output = flat(raw);
    // The imported t and the ref's current run or read at render.
    expect(output.match(/swipe=\{createSwipe\(/g)).toHaveLength(2);
    // A callback's own parameter is part of the value; format is a
    // dependency.
    expect(output).toMatch(
      /function Mapped\(\{ ?format, remove ?\}\) \{ const removeSwipe = useMemo\(\(\) => createSwipe\([^;]*\), \[format, remove\]\);/,
    );
    await expectStable(raw);
  });

  it('shares one definition between rows when no local their options read is written after its declaration; a let reassigned between them keeps createSwipe on each row', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
function Reassigned({remove}) {
  let label = 'Delete';
  const first = <ListItem label="A" swipeActions={{trailing: [{label, onActivate: remove}]}} />;
  label = 'Remove';
  const second = <ListItem label="B" swipeActions={{trailing: [{label, onActivate: remove}]}} />;
  return <>{first}{second}</>;
}
function Constant({remove}) {
  const label = 'Delete';
  const first = <ListItem label="A" swipeActions={{trailing: [{label, onActivate: remove}]}} />;
  const second = <ListItem label="B" swipeActions={{trailing: [{label, onActivate: remove}]}} />;
  return <>{first}{second}</>;
}`);
    const output = flat(raw);
    const reassigned = output.slice(
      output.indexOf('function Reassigned'),
      output.indexOf('function Constant'),
    );
    const constant = output.slice(output.indexOf('function Constant'));
    expect(reassigned).not.toMatch(/= useMemo\(/);
    expect(reassigned.match(/swipe=\{createSwipe\(/g)).toHaveLength(2);
    expect(reassigned).toContain('TODO');
    expect(constant.match(/= useMemo\(/g)).toHaveLength(1);
    await expectStable(raw);
  });

  /** Each row stays inline with a TODO: no definition, which would keep a stale value. */
  const expectInlineWithTodo = (/** @type {string} */ output, rows) => {
    expect(output).not.toMatch(/= useMemo\(/);
    expect(output.match(/swipe=\{createSwipe\(/g)).toHaveLength(rows);
    expect(output).toContain('TODO');
  };

  it('keeps createSwipe on the row with a TODO when a let its options read is reassigned above a hoisted function', async () => {
    const raw =
      await applyTransform(`import {List, ListItem} from '@astryxdesign/core/List';
function Rows({rows, isAlt, remove}) {
  let label = 'Delete';
  if (isAlt) label = 'Remove';
  function renderRow(row) {
    return <ListItem key={row.id} label={row.label} swipeActions={{trailing: [{label, onActivate: remove}]}} />;
  }
  return <List>{rows.map(renderRow)}</List>;
}`);
    expectInlineWithTodo(flat(raw), 1);
    await expectStable(raw);
  });

  it('keeps createSwipe on the row with a TODO when a let its options read is reassigned in a loop before each row', async () => {
    const raw =
      await applyTransform(`import {List, ListItem} from '@astryxdesign/core/List';
function Rows({items, remove}) {
  const rows = [];
  let label;
  for (const item of items) {
    label = item.name;
    rows.push(<ListItem key={item.id} label={item.name} swipeActions={{trailing: [{label, onActivate: remove}]}} />);
  }
  return <List>{rows}</List>;
}`);
    expectInlineWithTodo(flat(raw), 1);
    await expectStable(raw);
  });

  it('keeps createSwipe on each row with a TODO when a parameter its options read is reassigned between two rows', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
function Rows({label, remove}) {
  const first = <ListItem label="A" swipeActions={{trailing: [{label, onActivate: remove}]}} />;
  label = label + '!';
  const second = <ListItem label="B" swipeActions={{trailing: [{label, onActivate: remove}]}} />;
  return <>{first}{second}</>;
}`);
    expectInlineWithTodo(flat(raw), 2);
    await expectStable(raw);
  });

  it('keeps createSwipe on the row with a TODO when a property of a local its options read is set above a hoisted function', async () => {
    const raw =
      await applyTransform(`import {List, ListItem} from '@astryxdesign/core/List';
function Rows({rows, isAlt, remove}) {
  const labels = {remove: 'Delete'};
  if (isAlt) labels.remove = 'Remove';
  function renderRow(row) {
    return <ListItem key={row.id} label={row.label} swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />;
  }
  return <List>{rows.map(renderRow)}</List>;
}`);
    expectInlineWithTodo(flat(raw), 1);
    await expectStable(raw);
  });

  it('keeps createSwipe on the row with a TODO when a method is called on a local its options read after an arrow helper', async () => {
    const raw =
      await applyTransform(`import {List, ListItem} from '@astryxdesign/core/List';
function Rows({rows, remove}) {
  const words = ['Delete'];
  const renderRow = row => <ListItem key={row.id} label={row.label} swipeActions={{trailing: [{label: words.join(' '), onActivate: remove}]}} />;
  words.push('all');
  return <List>{rows.map(renderRow)}</List>;
}`);
    expectInlineWithTodo(flat(raw), 1);
    await expectStable(raw);
  });

  it('keeps createSwipe on the row with a TODO when a property of a local its options read is set in a loop before each row', async () => {
    const raw =
      await applyTransform(`import {List, ListItem} from '@astryxdesign/core/List';
function Rows({items, remove}) {
  const rows = [];
  const labels = {remove: 'Delete'};
  for (const item of items) {
    labels.remove = item.name;
    rows.push(<ListItem key={item.id} label={item.name} swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />);
  }
  return <List>{rows}</List>;
}`);
    expectInlineWithTodo(flat(raw), 1);
    await expectStable(raw);
  });

  it('keeps createSwipe on each row with a TODO when a property of a local their options read is set between two rows', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
function Rows({remove}) {
  const labels = {remove: 'Delete'};
  const first = <ListItem label="A" swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />;
  labels.remove = 'Remove';
  const second = <ListItem label="B" swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />;
  return <>{first}{second}</>;
}`);
    expectInlineWithTodo(flat(raw), 2);
    await expectStable(raw);
  });

  it('keeps createSwipe on the row with a TODO when a local its options read is passed to Object.assign above a hoisted function', async () => {
    const raw =
      await applyTransform(`import {List, ListItem} from '@astryxdesign/core/List';
function Rows({rows, isAlt, remove}) {
  const labels = {remove: 'Delete'};
  if (isAlt) Object.assign(labels, {remove: 'Remove'});
  function renderRow(row) {
    return <ListItem key={row.id} label={row.label} swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />;
  }
  return <List>{rows.map(renderRow)}</List>;
}`);
    expectInlineWithTodo(flat(raw), 1);
    await expectStable(raw);
  });

  it('keeps createSwipe on each row with a TODO when a local their options read is passed to a helper between two rows', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
import {setRemove} from './labels';
function Rows({remove}) {
  const labels = {remove: 'Delete'};
  const first = <ListItem label="A" swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />;
  setRemove(labels, 'Remove');
  const second = <ListItem label="B" swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />;
  return <>{first}{second}</>;
}`);
    expectInlineWithTodo(flat(raw), 2);
    await expectStable(raw);
  });

  it('keeps createSwipe on each row with a TODO when an alias of a local their options read is written between two rows', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
function Rows({remove}) {
  const labels = {remove: 'Delete'};
  const alias = labels;
  const first = <ListItem label="A" swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />;
  alias.remove = 'Remove';
  const second = <ListItem label="B" swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />;
  return <>{first}{second}</>;
}`);
    expectInlineWithTodo(flat(raw), 2);
    await expectStable(raw);
  });

  it('keeps createSwipe on each row with a TODO when an object stores a local their options read and is written through between two rows', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
function Rows({remove}) {
  const labels = {remove: 'Delete'};
  const box = {labels};
  const first = <ListItem label="A" swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />;
  box.labels.remove = 'Remove';
  const second = <ListItem label="B" swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />;
  return <>{first}{second}</>;
}`);
    expectInlineWithTodo(flat(raw), 2);
    await expectStable(raw);
  });

  it('keeps createSwipe on each row with a TODO when a function returns a local their options read and its result is written through between two rows', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
function Rows({remove}) {
  const labels = {remove: 'Delete'};
  const get = () => labels;
  const first = <ListItem label="A" swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />;
  get().remove = 'Remove';
  const second = <ListItem label="B" swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />;
  return <>{first}{second}</>;
}`);
    expectInlineWithTodo(flat(raw), 2);
    await expectStable(raw);
  });

  it('keeps createSwipe on the row with a TODO when a conditional chooses a local its options read and a property is set through it above a hoisted function', async () => {
    const raw =
      await applyTransform(`import {List, ListItem} from '@astryxdesign/core/List';
function Rows({rows, isAlt, remove}) {
  const labels = {remove: 'Delete'};
  const altLabels = {remove: 'Erase'};
  (isAlt ? labels : altLabels).remove = 'Remove';
  function renderRow(row) {
    return <ListItem key={row.id} label={row.label} swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />;
  }
  return <List>{rows.map(renderRow)}</List>;
}`);
    expectInlineWithTodo(flat(raw), 1);
    await expectStable(raw);
  });

  it('keeps createSwipe on each row with a TODO when a logical expression chooses a local their options read and a property is set through it between two rows', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
function Rows({override, remove}) {
  const labels = {remove: 'Delete'};
  const first = <ListItem label="A" swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />;
  (override || labels).remove = 'Remove';
  const second = <ListItem label="B" swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />;
  return <>{first}{second}</>;
}`);
    expectInlineWithTodo(flat(raw), 2);
    await expectStable(raw);
  });

  it("keeps createSwipe on each row with a TODO when a sequence's last value is a local their options read and a property is set through it between two rows", async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
function Rows({remove}) {
  const labels = {remove: 'Delete'};
  const first = <ListItem label="A" swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />;
  (0, labels).remove = 'Remove';
  const second = <ListItem label="B" swipeActions={{trailing: [{label: labels.remove, onActivate: remove}]}} />;
  return <>{first}{second}</>;
}`);
    expectInlineWithTodo(flat(raw), 2);
    await expectStable(raw);
  });

  it("defines a swipe whose non-literal swipeBehavior the codemod merges into its options: a prop's in useMemo, and a module const's at module scope", async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
import {remove as removeAll} from './actions';
const MODE = 'commit';
function Rows({mode, remove}) {
  return <ListItem label="A" swipeBehavior={mode} swipeActions={{trailing: [{label: 'Delete', onActivate: remove}]}} />;
}
export function Fixed() {
  return <ListItem label="B" swipeBehavior={MODE} swipeActions={{trailing: [{label: 'Clear', onActivate: removeAll}]}} />;
}`);
    const output = flat(raw);
    expect(output).toContain(
      "const clearSwipe = createSwipe({ trailing: [{ id: 'clear', label: 'Clear', onActivate: removeAll }], swipeBehavior: MODE });",
    );
    expect(output).toMatch(
      /const deleteSwipe = useMemo\(\(\) => createSwipe\(\{ trailing: \[\{ id: 'delete', label: 'Delete', onActivate: remove \}\], swipeBehavior: mode \}\), \[remove, mode\]\);/,
    );
    expect(output).not.toContain('TODO');
    await expectStable(raw);
  });

  it("defines a swipe in useMemo when a local its options read sits in a hook's dependency list: the list only compares it", async () => {
    const raw = await applyTransform(`import {useCallback} from 'react';
import {ListItem} from '@astryxdesign/core/List';
import {useTranslation} from './i18n-hooks';
function Hooked({id, remove}) {
  const {t: translate} = useTranslation();
  const onArchive = useCallback(() => {}, [translate]);
  return <ListItem itemKey={id} label="B" onClick={onArchive} swipeActions={{trailing: [{label: translate('archive'), onActivate: () => remove(id)}]}} />;
}`);
    const output = flat(raw);
    expect(output).toMatch(
      /const removeSwipe = useMemo\(\(\) => createSwipe\(\{ ?trailing: \[\{ id: 'remove', label: translate\('archive'\), onActivate: \(\) => remove\(id\) \}\] ?\}\), \[translate, remove, id\]\);/,
    );
    expect(output).not.toContain('TODO');
    await expectStable(raw);
  });

  it('defines a swipe whose handler alone reads a local that is written through: the handler reads it when its action fires', async () => {
    const raw =
      await applyTransform(`import {ListItem} from '@astryxdesign/core/List';
import {makeStore} from './store';
const store = makeStore();
store.reset();
export function Rows({rows}) {
  return rows.map(row => <ListItem key={row.id} label={row.label} swipeActions={{trailing: [{label: 'Delete', onActivate: () => store.remove()}]}} />);
}`);
    const output = flat(raw);
    expect(output).toContain(
      "const deleteSwipe = createSwipe({trailing: [{ id: 'delete', label: 'Delete', onActivate: () => store.remove() }]});",
    );
    expect(output).not.toContain('TODO');
    await expectStable(raw);
  });

  it('gives an Item row its own TODO: an Item passes no itemKey to onActivate', async () => {
    const raw =
      await applyTransform(`import {Item} from '@astryxdesign/core/Item';
function Rows({rows, remove}) {
  return rows.map(row => <Item key={row.id} label={row.label} swipeActions={{trailing: [{label: 'Delete', onActivate: () => remove(row.id)}]}} />);
}`);
    const output = flat(raw);
    expect(output).toContain('swipe={createSwipe({');
    expect(output).toContain('an Item passes no itemKey to onActivate');
    expect(output).not.toContain('read the row from the itemKey');
    await expectStable(raw);
  });

  it('defines every swipe of an arrow component with an expression body in the one block it makes, sharing identical options, conditional branches included', async () => {
    // The id on Delete keys the branches apart, as the deprecated props key
    // them, so the condition migrates.
    const raw =
      await applyTransform(`import {List, ListItem} from '@astryxdesign/core/List';
const Rows = ({flag, archive, remove}) => (
  <List>
    <ListItem label="A" swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />
    <ListItem label="B" swipeActions={flag ? {trailing: [{id: 'delete', label: 'Delete', onActivate: remove}]} : {leading: [{label: 'Read', onActivate: archive}]}} />
    <ListItem label="C" swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} />
  </List>
);`);
    const output = flat(raw);
    expect(output).not.toContain('TODO');
    expect(output.match(/= useMemo\(/g)).toHaveLength(3);
    expect(output.match(/swipe=\{archiveSwipe\}/g)).toHaveLength(2);
    expect(output).toContain('swipe={flag ? deleteSwipe : readSwipe}');
    expect(output).toMatch(
      /const Rows = \(\{ ?flag, archive, remove ?\}\) => \{ const archiveSwipe = useMemo/,
    );
    await expectStable(raw);
  });

  it('leaves the ItemSwipe* types as they are: two are deprecated with the props, and two stay supported', async () => {
    const source = `import {Item, type ItemSwipeAction} from '@astryxdesign/core/Item';
import type {ItemSwipeActions, ItemSwipeActionVariant, ItemSwipeBehavior as Mode} from '@astryxdesign/core';
const archive: ItemSwipeAction = {label: 'Archive', onActivate: () => {}};
function rows(actions: ItemSwipeActions, variant: ItemSwipeActionVariant, mode: Mode) {}`;
    expect(await applyTransform(source)).toBe(source);
    await expectStable(source);
  });

  it('changes nothing in a file with no deprecated swipe props', async () => {
    const source = `import {Item} from '@astryxdesign/core/Item';
const a = <Item label="A" swipe={swipe} />;`;
    expect(await applyTransform(source)).toBe(source);
    await expectStable(source);
  });

  it('is idempotent, and its output parses', async () => {
    const once =
      await applyTransform(`import {Item, type ItemSwipeAction} from '@astryxdesign/core/Item';
const a = <Item label="A" swipeActions={{trailing: [{label: 'Archive', onActivate: archive}]}} swipeBehavior="commit" />;`);
    await expectStable(once);
  });
});
