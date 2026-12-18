// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Tests for the contract block check.
 * @input Temporary roots holding the real schema and small records.
 * @output Each cross-reference mistake is reported; a correct set is clean.
 * @position Proves `scripts/check-contracts.mjs`.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {afterEach, describe, expect, it} from 'vitest';
import {checkContracts, partTargets, recordRowIds} from './check-contracts.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const roots = [];

const fence = body => ['```astryx', body.trim(), '```'].join('\n');

const COMPONENT = `
component: Pick
cites: [FR1, FR2]
outcome:
  role: radiogroup
  name: visible-label
parts:
  root:
    target: pick
    reflects:
      disabled: {set: prop.isDisabled}
  label text: {filled_by: label, marks: [labels]}
props:
  label: {type: text, required: true, doc: Names the group.}
  isDisabled: {type: boolean, default: false, doc: Refuses every change.}
  _use: field
uses:
  choice:
    part: root
    bind: {value: prop.label, isDisabled: prop.isDisabled}
`;

const MODULE = `
module: choice
ports:
  value: {type: string, doc: The chosen value.}
  isDisabled: {type: boolean, doc: Refuses every change.}
`;

const SHARED = `
shared: field
props:
  description: {type: text, doc: Describes the field.}
`;

const PLATFORM = `
platform: web
announces: web
capabilities:
  element-refs: {doc: A caller may hold the element.}
props:
  ref: {type: "runtime(Ref<HTMLElement>)", needs: element-refs, doc: The element.}
`;

function root({
  component = COMPONENT,
  module = MODULE,
  shared = SHARED,
  platform = PLATFORM,
} = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'contracts-'));
  roots.push(dir);
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), {recursive: true});
    fs.writeFileSync(path.join(dir, rel), text);
  };
  write(
    'docs/schemas/contract/v1.json',
    fs.readFileSync(path.join(REPO, 'docs/schemas/contract/v1.json'), 'utf8'),
  );
  write(
    'docs/specs/components/Pick/Pick.spec.md',
    [
      '---',
      'id: component:Pick',
      '---',
      '',
      '| FR1 | One. |',
      '| FR2 | Two. |',
      '',
      fence(component),
    ].join('\n'),
  );
  write('docs/specs/components/Pick/modules/choice.spec.md', fence(module));
  write('docs/families/fields.md', fence(shared));
  write('docs/platforms/web.md', fence(platform));
  return dir;
}

afterEach(() => {
  for (const dir of roots.splice(0))
    fs.rmSync(dir, {recursive: true, force: true});
});

const problems = options => checkContracts(root(options)).problems;

describe('check-contracts', () => {
  it('passes a correct set of blocks', () => {
    expect(problems()).toEqual([]);
  });

  it('reports a rule that reads a prop the component does not have', () => {
    const p = problems({
      component: COMPONENT.replace(
        'set: prop.isDisabled}',
        'set: prop.isDisable}',
      ),
    });
    expect(p.join('\n')).toMatch(
      /reflects disabled from prop\.isDisable, which this component does not have/,
    );
  });

  it('reports a state the outcome repeats, since states are derived', () => {
    const p = problems({
      component: COMPONENT.replace(
        'name: visible-label',
        'name: visible-label\n  states: [disabled]',
      ),
    });
    expect(p.join('\n')).toMatch(/outcome\.states repeats "disabled"/);
  });

  it('reports a binding to a port the module does not have', () => {
    const p = problems({
      component: COMPONENT.replace(
        'isDisabled: prop.isDisabled}',
        'isReadonly: prop.isDisabled}',
      ),
    });
    expect(p.join('\n')).toMatch(/module "choice" has no port "isReadonly"/);
  });

  it('reports a cited row the record does not define', () => {
    const p = problems({
      component: COMPONENT.replace('[FR1, FR2]', '[FR1, FR41]'),
    });
    expect(p.join('\n')).toMatch(
      /cites FR41, which this record does not define/,
    );
  });

  it('reports a module that runs on a part the component does not have', () => {
    const p = problems({
      component: COMPONENT.replace('part: root', 'part: roots'),
    });
    expect(p.join('\n')).toMatch(/module "choice" runs on part "roots"/);
  });

  it('reports a key written twice, which would replace the first', () => {
    const p = problems({
      component: COMPONENT.replace(
        '  _use: field',
        '  label: {type: text, doc: Again.}\n  _use: field',
      ),
    });
    expect(p.join('\n')).toMatch(/does not parse/);
  });

  it('reports a schema problem with its path', () => {
    const p = problems({
      component: COMPONENT.replace('type: boolean', 'type: boolan'),
    });
    expect(p.join('\n')).toMatch(/props\.isDisabled\.type/);
  });

  it('reports a shared set no block declares', () => {
    const p = problems({
      component: COMPONENT.replace('_use: field', '_use: fields'),
    });
    expect(p.join('\n')).toMatch(/shared set "fields"/);
  });

  it('reports a platform prop that needs a capability the platform lacks', () => {
    const p = problems({
      platform: PLATFORM.replace('needs: element-refs', 'needs: refs'),
    });
    expect(p.join('\n')).toMatch(/needs "refs"/);
  });

  it('reports a platform prop that shadows a portable prop', () => {
    const p = problems({platform: PLATFORM.replace('  ref:', '  label:')});
    expect(p.join('\n')).toMatch(
      /prop "label" is portable here and also a web platform prop/,
    );
  });

  it('reports a block for a component its record does not govern', () => {
    const p = problems({
      component: COMPONENT.replace('component: Pick', 'component: Choose'),
    });
    expect(p.join('\n')).toMatch(/describes Choose, but the record is Pick's/);
  });

  it('reports a name two blocks declare', () => {
    const p = problems({
      shared: `${SHARED.trim()}\n\`\`\`\n\n\`\`\`astryx\n${SHARED.trim()}`,
    });
    expect(p.join('\n')).toMatch(/shared "field" is also declared/);
  });

  it('refuses a platform key in a component block', () => {
    const p = problems({component: `${COMPONENT.trim()}\nplatform: web`});
    expect(p.length).toBeGreaterThan(0);
  });

  it('lists the part targets the theme validates against', () => {
    expect(partTargets(root())).toEqual({pick: ['Pick/root']});
  });

  it('reads row ids from tables, bold list items and headings', () => {
    const ids = recordRowIds(
      '| FR1 | a |\n- **AR2 — b.**\n### DEC-3\n#### ORD1 c\n| Note | x |',
    );
    expect([...ids].sort()).toEqual(['AR2', 'DEC-3', 'FR1', 'ORD1']);
  });
});
