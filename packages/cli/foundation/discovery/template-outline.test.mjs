// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Tests for the outline of a copied template: runs of imports, data,
 * styles, parts and the page, with their lines and names.
 */

import {describe, expect, it} from 'vitest';
import {templateOutline} from './template-outline.mjs';

const PAGE = `import * as stylex from '@stylexjs/stylex';
import {VStack} from '@astryxdesign/core/VStack';

type Row = {id: string};

const ROWS: Row[] = [{id: 'a'}];
const LABEL = 'Rows';
function count(rows: Row[]) {
  return rows.length;
}

const styles = stylex.create({column: {maxWidth: 720}});

function Header() {
  return <VStack />;
}

const TIP_WIDTH = 120;

const Footer = () => <VStack />;

export default function Page() {
  return <VStack>{count(ROWS)}{LABEL}<Header /><Footer /></VStack>;
}
`;

describe('templateOutline', () => {
  it('groups the top-level statements by kind, in file order, with their lines and names', () => {
    expect(templateOutline(PAGE)).toEqual([
      {kind: 'imports', start: 1, end: 2, names: []},
      {kind: 'data', start: 4, end: 10, names: ['ROWS', 'LABEL', 'count']},
      {kind: 'styles', start: 12, end: 12, names: ['styles']},
      {kind: 'parts', start: 14, end: 20, names: ['Header', 'Footer']},
      {kind: 'page', start: 22, end: 24, names: ['Page']},
    ]);
  });

  it('finds the page a later `export default` names', () => {
    const source = `const rows = [1];\nconst Page = () => <div>{rows}</div>;\nexport default Page;\n`;
    expect(templateOutline(source)).toEqual([
      {kind: 'data', start: 1, end: 1, names: ['rows']},
      {kind: 'page', start: 2, end: 2, names: ['Page']},
    ]);
  });

  it('keeps a long run of data between parts as its own run', () => {
    const data = Array.from({length: 10}, (_, i) => `const V${i} = ${i};`).join('\n');
    const source = `function A() { return null; }\n${data}\nfunction B() { return null; }\n`;
    expect(templateOutline(source).map(run => run.kind)).toEqual(['parts', 'data', 'parts']);
  });

  it('is empty for a file that does not parse', () => {
    expect(templateOutline('export default function Page( {')).toEqual([]);
  });
});
