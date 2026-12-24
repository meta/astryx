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
import {parse as parseYaml} from 'yaml';
import {checkContracts, partTargets, recordRowIds} from './check-contracts.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const roots = [];

const fence = body => ['```astryx', body.trim(), '```'].join('\n');
const record = (kind, id, body) =>
  ['---', `kind: ${kind}`, `id: ${id}`, '---', '', body].join('\n');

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
capabilities:
  element-refs: true
props:
  ref: {type: "runtime(Ref<HTMLElement>)", needs: element-refs, doc: The element.}
`;

function root({
  component = COMPONENT,
  module = MODULE,
  shared = SHARED,
  platform = PLATFORM,
  extra = {},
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
      'kind: component',
      'id: component:Pick',
      '---',
      '',
      '| FR1 | One. |',
      '| FR2 | Two. |',
      '',
      fence(component),
    ].join('\n'),
  );
  write(
    'docs/specs/components/Pick/modules/choice.spec.md',
    record('module', 'module:Pick/choice', fence(module)),
  );
  write(
    'docs/families/fields.md',
    record('family', 'family:fields', fence(shared)),
  );
  write(
    'docs/architecture/platform-web.md',
    record('architecture', 'architecture:platform-web', fence(platform)),
  );
  for (const [rel, text] of Object.entries(extra)) write(rel, text);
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

  it('refuses a source of a kind a rule may not read', () => {
    for (const src of ['view.open', 'props.isDisabled', 'state.open']) {
      const p = problems({
        component: COMPONENT.replace('set: prop.isDisabled}', `set: ${src}}`),
      });
      expect(p.join('\n')).toMatch(
        new RegExp(
          `reads ${src.replace('.', '\\.')}, which is not a prop, module or const source`,
        ),
      );
    }
  });

  it('checks a block indented inside a list item', () => {
    const indented = [
      '- An item:',
      '',
      '  ```astryx',
      ...SHARED.trim()
        .replace('type: text', 'type: txt')
        .split('\n')
        .map(l => `  ${l}`),
      '  ```',
    ].join('\n');
    const p = problems({
      extra: {
        'docs/families/more.md': record(
          'family',
          'family:more',
          indented.replace('shared: field', 'shared: more'),
        ),
      },
    });
    expect(p.join('\n')).toMatch(/more\.md:\d+: .*props\.description\.type/);
  });

  it('checks a block in a four-backtick fence', () => {
    const four = [
      '````astryx',
      SHARED.trim()
        .replace('shared: field', 'shared: four')
        .replace('type: text', 'type: txt'),
      '````',
    ].join('\n');
    const p = problems({
      extra: {'docs/families/four.md': record('family', 'family:four', four)},
    });
    expect(p.join('\n')).toMatch(/four\.md:\d+: .*props\.description\.type/);
  });

  it('refuses a block outside the kind of record that governs it', () => {
    const cases = [
      [
        'component',
        COMPONENT,
        'family',
        /component block belongs in its component's spec record/,
      ],
      [
        'module',
        MODULE,
        'design',
        /module block belongs in the record that owns its behavior/,
      ],
      [
        'shared',
        SHARED,
        'component',
        /shared block belongs in a family record/,
      ],
      [
        'platform',
        PLATFORM,
        'family',
        /platform block belongs in its platform's own record/,
      ],
    ];
    for (const [kind, body, recordKind, message] of cases) {
      const renamed = body
        .replace('component: Pick', 'component: Pick')
        .replace(`${kind}: `, `${kind}: `);
      const p = problems({
        [kind]: '',
        extra: {
          [`docs/misplaced/${kind}.md`]: record(
            recordKind,
            `${recordKind}:x`,
            fence(renamed),
          ),
        },
      });
      expect(p.join('\n'), kind).toMatch(message);
    }
  });

  it('resolves the prop a timer waits on', () => {
    const timed = `${MODULE.trim()}\ntimers:\n  hold: {after: prop.value, fires: done}`;
    expect(problems({module: timed}).filter(x => /timer/.test(x))).toEqual([]);
    const missing = timed.replace('prop.value', 'until:prop.later');
    expect(problems({module: missing}).join('\n')).toMatch(
      /timer "hold" waits on prop\.later, which it does not have/,
    );
    const fixed = timed.replace('prop.value', '400');
    expect(problems({module: fixed}).filter(x => /timer/.test(x))).toEqual([]);
  });

  it('checks offers against the pairing block', () => {
    const pairing = [
      'pairing: device-candidates',
      'slots: {activation: union}',
      'candidates:',
      '  direct-press: {slot: activation, needs: {set: device.pointer}, doc: Press it where it is.}',
      '  spoken-name:',
      '    slot: activation',
      '    needs: {set: device.language}',
      '    doc: The accessible name is the target.',
    ].join('\n');
    const extra = {
      'docs/specs/AST-900/spec.md': record(
        'system-spec',
        'spec:AST-900',
        fence(pairing),
      ),
    };
    const offering = `${COMPONENT.trim()}\noffers:\n  activation: [direct-press, spoken-name]`;
    expect(
      problems({component: offering, extra}).filter(x =>
        /offers|candidate/.test(x),
      ),
    ).toEqual([]);
    const unknown = offering.replace('spoken-name', 'wink');
    expect(problems({component: unknown, extra}).join('\n')).toMatch(
      /offers "wink"/,
    );
    const badSlot = pairing.replace(
      'slot: activation, needs',
      'slot: wave, needs',
    );
    expect(
      problems({
        extra: {
          'docs/specs/AST-900/spec.md': record(
            'system-spec',
            'spec:AST-900',
            fence(badSlot),
          ),
        },
      }).join('\n'),
    ).toMatch(/candidate "direct-press" is in slot "wave"/);
    expect(
      problems({
        extra: {
          'docs/families/x.md': record('family', 'family:x', fence(pairing)),
        },
      }).join('\n'),
    ).toMatch(/pairing block belongs in the system spec/);
  });

  it('checks axes against the axes and pairing blocks', () => {
    const pairing = [
      'pairing: device-candidates',
      'slots: {activation: union}',
      'candidates:',
      '  direct-press: {slot: activation, needs: {set: device.pointer}, doc: Press it where it is.}',
    ].join('\n');
    const axes = [
      'axes: device-axes',
      'roles: {act: {axes: [targeting]}}',
      'slots: {activation: {label: activation}}',
      'dimensions:',
      '  targeting:',
      '    values: {point: {needs: {set: device.pointer}}, focus: {}}',
      'rules:',
      '  - {axis: targeting, when: {set: device.assistive-tech}, prefer: [focus], why: Assistive tech moves focus.}',
      'regions: {direct-press: {targeting: [point]}}',
    ].join('\n');
    const spec = body =>
      record(
        'system-spec',
        'spec:AST-900',
        [fence(pairing), fence(body)].join('\n\n'),
      );
    const using = `${COMPONENT.trim()}\noffers:\n  activation: [direct-press]\naxes:\n  - {label: activation, role: act, allow: {targeting: [point, focus]}}`;
    const ok = problems({
      component: using,
      extra: {'docs/specs/AST-900/spec.md': spec(axes)},
    });
    expect(ok.filter(x => /axis|axes|role|region/.test(x))).toEqual([]);
    const bad = problems({
      component: using
        .replace('role: act', 'role: wave')
        .replace('[point, focus]', '[point, gaze]'),
      extra: {
        'docs/specs/AST-900/spec.md': spec(
          axes.replace('[point]}}', '[stare]}}'),
        ),
      },
    }).join('\n');
    expect(bad).toMatch(/resolves role "wave"/);
    expect(bad).toMatch(/region "direct-press" names value "stare"/);
  });

  it('places a module block in the record that owns its behavior', () => {
    for (const [kind, id] of [
      ['architecture', 'architecture:listbox'],
      ['family', 'family:input-fields'],
      ['system-spec', 'spec:AST-085'],
      ['component', 'component:Pick'],
    ]) {
      const p = problems({
        module: '',
        extra: {'docs/owner/module.md': record(kind, id, fence(MODULE))},
      });
      expect(
        p.filter(x => /module block|module record/.test(x)),
        id,
      ).toEqual([]);
    }
  });

  it('refuses a module block in a module record named for another module', () => {
    const p = problems({
      module: '',
      extra: {
        'docs/misplaced/module.md': record(
          'module',
          'module:Pick/other',
          fence(MODULE),
        ),
      },
    });
    expect(p.join('\n')).toMatch(
      /a module record holds only its own module block/,
    );
  });

  it('places a component block in the module record named for it', () => {
    const p = problems({
      component: '',
      extra: {
        'docs/specs/components/Pick/modules/Pick.spec.md': record(
          'module',
          'module:Pick/Pick',
          fence(COMPONENT),
        ),
      },
    });
    expect(p.filter(x => /component block belongs/.test(x))).toEqual([]);
  });

  it('scopes a platform prop to the components it lists', () => {
    const shadow = PLATFORM.replace(
      'needs: element-refs, doc: The element.}',
      'needs: element-refs, doc: The element.}\n  isDisabled: {type: string, needs: element-refs, doc: Shadow., components: [Other]}',
    );
    const ok = problems({platform: shadow});
    expect(ok.filter(x => /a platform only adds/.test(x))).toEqual([]);
    const listed = problems({platform: shadow.replace('[Other]', '[Pick]')});
    expect(listed.join('\n')).toMatch(/a platform only adds/);
  });

  it("refuses a platform block outside the platform's own record", () => {
    const p = problems({
      platform: '',
      extra: {
        'docs/architecture/other.md': record(
          'architecture',
          'architecture:layer-runtime',
          fence(PLATFORM),
        ),
      },
    });
    expect(p.join('\n')).toMatch(
      /platform block belongs in its platform's own record/,
    );
  });

  it('resolves the sources of satisfiers, reachability and provided fields', () => {
    const withRules = `${COMPONENT.trim().replace('  name: visible-label', '  name: visible-label\n  reachable: when prop.isHiden')}
provides:
  pick-group: {value: prop.lable}
constraints:
  target:
    rule: FR1
    strength: floor
    requires: A large target.
    satisfiers:
      - {when: {set: prop.size}}`;
    const p = problems({component: withRules}).join('\n');
    expect(p).toMatch(
      /outcome\.reachable reads prop\.isHiden, which this component does not have/,
    );
    expect(p).toMatch(
      /provides pick-group\.value from prop\.lable, which this component does not have/,
    );
    expect(p).toMatch(
      /constraint "target" satisfier reads prop\.size, which this component does not have/,
    );
  });

  it('lets every block read the shared base props', () => {
    const base = COMPONENT.replace(
      'disabled: {set: prop.isDisabled}',
      'disabled: {set: prop.isHidden}',
    ).replace(
      '  name: visible-label',
      '  name: visible-label\n  reachable: when prop.id',
    );
    expect(problems({component: base})).toEqual([]);
  });

  it('resolves a shared set that takes another set', () => {
    const nested = `${SHARED.trim()}\n  _use: base`;
    const base =
      'shared: base\nprops:\n  name: {type: text, doc: Names the field.}';
    expect(problems({shared: nested}).join('\n')).toMatch(
      /shared set "field" takes "base", which no shared block declares/,
    );
    const ok = problems({
      shared: nested,
      component: COMPONENT.replace('set: prop.isDisabled}', 'set: prop.name}'),
      extra: {
        'docs/families/base.md': record('family', 'family:base', fence(base)),
      },
    });
    expect(ok).toEqual([]);
  });

  it('resolves a module field against the ports of the module', () => {
    const p = problems({
      component: COMPONENT.replace(
        'set: prop.isDisabled}',
        'set: module.choice.isOpen}',
      ),
    });
    expect(p.join('\n')).toMatch(
      /reads module\.choice\.isOpen, which module "choice" does not have/,
    );
    expect(
      problems({
        component: COMPONENT.replace(
          'set: prop.isDisabled}',
          'set: module.choice.value}',
        ),
      }),
    ).toEqual([]);
  });

  it('reports a platform prop that shadows a prop of a shared set', () => {
    const p = problems({
      platform: PLATFORM.replace('  ref:', '  description:'),
    });
    expect(p.join('\n')).toMatch(
      /prop "description" is portable here and also a web platform prop/,
    );
  });

  it('refuses keys the vocabulary does not name', () => {
    const cases = [
      COMPONENT.replace(
        'cites: [FR1, FR2]',
        'cites: [FR1, FR2]\nspec: component:Pick',
      ),
      COMPONENT.replace(
        '  name: visible-label',
        '  name: visible-label\n  adjustable: true',
      ),
      COMPONENT.replace(
        '    target: pick',
        '    target: pick\n    shown: painted',
      ),
      COMPONENT.replace(
        '    target: pick',
        '    target: pick\n    primary: true',
      ),
      `${COMPONENT.trim()}\navailability: {needs: [element-refs]}`,
      `${COMPONENT.trim()}\ntheme: {accent: {part: root}}`,
      COMPONENT.replace('type: boolean', 'type: opt-number'),
      COMPONENT.replace('type: boolean', 'type: "runtime(Ref)"'),
    ];
    for (const component of cases)
      expect(problems({component}).length, component).toBeGreaterThan(0);
  });

  it('runs in CI whenever the workspace dependencies are installed, not only for spec-only changes', () => {
    const ci = parseYaml(
      fs.readFileSync(path.join(REPO, '.github/workflows/ci.yml'), 'utf8'),
    );
    const steps = Object.values(ci.jobs).flatMap(job => job.steps ?? []);
    const check = steps.find(
      step => step.run === 'node scripts/check-contracts.mjs',
    );
    expect(check, 'a CI step runs the check').toBeTruthy();
    expect(check.if).not.toMatch(/spec_only == 'true'|decided/);
  });

  it('places a module block in each real module record, named as its id names it', () => {
    const records = [];
    const walk = dir => {
      for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith('.md')) {
          const text = fs.readFileSync(full, 'utf8');
          const id = /^id:\s*(module:\S+)\s*$/m.exec(text)?.[1];
          if (/^kind:\s*module\s*$/m.test(text) && id && !id.includes('<'))
            records.push(id);
        }
      }
    };
    walk(path.join(REPO, 'docs'));
    expect(records.length).toBeGreaterThanOrEqual(35);
    const extra = {};
    records.forEach((id, i) => {
      const name = id.split('/').pop();
      extra[`docs/real-modules/${i}.md`] = record(
        'module',
        id,
        fence(
          `module: ${name}\nports:\n  value: {type: string, doc: A value.}`,
        ),
      );
    });
    expect(problems({extra})).toEqual([]);
  });

  it('refuses a component block that names another component in a namespaced component record', () => {
    const p = problems({
      extra: {
        'docs/specs/swift/Pick.spec.md': record(
          'component',
          'component:swift/Pick',
          fence(
            COMPONENT.replace('component: Pick', 'component: Choose').replace(
              'cites: [FR1, FR2]',
              'cites: []',
            ),
          ),
        ),
      },
    });
    expect(p.join('\n')).toMatch(/describes Choose, but the record is Pick's/);
  });

  it('closes a fence on a longer or slightly indented closing fence', () => {
    const bad = SHARED.trim().replace('type: text', 'type: txt');
    for (const [name, body] of [
      [
        'longer',
        [
          '```astryx',
          bad.replace('shared: field', 'shared: longer'),
          '````',
        ].join('\n'),
      ],
      [
        'indented',
        [
          '```astryx',
          bad.replace('shared: field', 'shared: indented'),
          ' ```',
        ].join('\n'),
      ],
    ]) {
      const p = problems({
        extra: {
          [`docs/families/${name}.md`]: record(
            'family',
            `family:${name}`,
            body,
          ),
        },
      });
      expect(p.join('\n'), name).toMatch(
        new RegExp(`${name}\\.md:\\d+: .*props\\.description\\.type`),
      );
    }
  });

  it('reports an astryx fence that never closes', () => {
    const p = problems({
      extra: {
        'docs/families/open.md': record(
          'family',
          'family:open',
          [
            '```astryx',
            SHARED.trim().replace('shared: field', 'shared: open'),
          ].join('\n'),
        ),
      },
    });
    expect(p.join('\n')).toMatch(/open\.md:\d+: the astryx fence never closes/);
  });

  it('resolves the references in a module block', () => {
    const withParts = `${MODULE.trim()}
parts:
  track:
    reflects:
      disabled: {set: prop.isDisable}
events:
  press: knob`;
    const p = problems({module: withParts}).join('\n');
    expect(p).toMatch(
      /module "choice": part "track" reflects disabled and reads prop\.isDisable, which this module has no port for/,
    );
    expect(p).toMatch(
      /module "choice" lands press on part "knob", which it does not have/,
    );
    const kinds = problems({
      module: withParts.replace('prop.isDisable}', 'view.open}'),
    }).join('\n');
    expect(kinds).toMatch(
      /reads view\.open, which is not a prop or const source/,
    );
  });

  it('reports an event part for an event the module does not take', () => {
    const p = problems({
      module: `${MODULE.trim()}\nparts:\n  track: {}\nevents:\n  press: track`,
      component: COMPONENT.replace(
        '    part: root\n',
        '    part: root\n    event_parts: {tap: root}\n',
      ),
    });
    expect(p.join('\n')).toMatch(
      /module "choice" has no event "tap"; its events are press/,
    );
  });

  it('refuses module, platform and satisfier keys the vocabulary does not name, and misspelled type arguments', () => {
    const cases = [
      ['module', `${MODULE.trim()}\ndoc: A module.`],
      ['module', `${MODULE.trim()}\ncites: [FR1]`],
      ['module', `${MODULE.trim()}\nprovides: {pick-group: true}`],
      ['module', `${MODULE.trim()}\nreads: {pick-group: true}`],
      [
        'platform',
        PLATFORM.replace('element-refs: true', 'element-refs: {kind: runtime}'),
      ],
      [
        'platform',
        PLATFORM.replace(
          'needs: element-refs, doc: The element.}',
          'needs: element-refs, doc: The element., forwards: ref}',
        ),
      ],
      [
        'component',
        `${COMPONENT.trim()}\nconstraints:\n  target:\n    rule: FR1\n    strength: floor\n    requires: A large target.\n    satisfiers:\n      - {when: {always: true}, means: {}}`,
      ],
      ['component', COMPONENT.replace('type: boolean', 'type: "list[txt]"')],
      [
        'component',
        COMPONENT.replace('type: boolean', 'type: "record{a:txt}"'),
      ],
      [
        'component',
        COMPONENT.replace('type: boolean', 'type: "union[text,boolan]"'),
      ],
    ];
    for (const [kind, body] of cases)
      expect(problems({[kind]: body}).length, body).toBeGreaterThan(0);
    expect(
      problems({
        component: COMPONENT.replace(
          'type: boolean',
          'type: "union[text,list[record{a:text,b?:enum[x,y]}]]"',
        ),
      }),
    ).toEqual([]);
  });

  it('reads the front matter the way the knowledge check does', () => {
    const quoted = [
      '---',
      'kind: "family"',
      'id: family:quoted',
      '---',
      '',
      fence(SHARED.replace('shared: field', 'shared: quoted')),
    ].join('\n');
    expect(problems({extra: {'docs/families/quoted.md': quoted}})).toEqual([]);
  });

  it('accepts callback flags after the type and a function that returns a function', () => {
    for (const type of [
      'callback(text awaitable)',
      'callback(text awaitable preventable)',
      'callback(record{value:text} preventable)',
      'callback()',
      'function(text->function(text->boolean))',
      'function(text,number->list[text])',
    ])
      expect(
        problems({
          component: COMPONENT.replace('type: boolean', `type: "${type}"`),
        }),
        type,
      ).toEqual([]);
    expect(
      problems({
        component: COMPONENT.replace(
          'type: boolean',
          'type: "callback(text later)"',
        ),
      }).join('\n'),
    ).toMatch(/unknown flag/);
  });

  it('checks platform prop types, where runtime types are allowed', () => {
    for (const type of ['boolan', 'list[txt]', 'record{a:txt}'])
      expect(
        problems({
          platform: PLATFORM.replace(
            'type: "runtime(Ref<HTMLElement>)"',
            `type: "${type}"`,
          ),
        }).join('\n'),
        type,
      ).toMatch(/platform prop "ref" type/);
    expect(
      problems({
        platform: PLATFORM.replace(
          'type: "runtime(Ref<HTMLElement>)"',
          'type: "list[runtime(Ref)]"',
        ),
      }),
    ).toEqual([]);
  });

  it("resolves a module part's filled_by against the module's ports", () => {
    const p = problems({
      module: `${MODULE.trim()}\nparts:\n  track: {filled_by: vlaue}`,
    });
    expect(p.join('\n')).toMatch(
      /module "choice": part "track" is filled by "vlaue", which this module has no port for/,
    );
    expect(
      problems({
        module: `${MODULE.trim()}\nparts:\n  track: {filled_by: value}`,
      }),
    ).toEqual([]);
  });

  it('refuses platform and shared keys the vocabulary does not name', () => {
    expect(
      problems({platform: PLATFORM.replace('announces: web\n', '')}),
    ).toEqual([]);
    for (const [kind, body] of [
      [
        'platform',
        PLATFORM.replace('platform: web\n', 'platform: web\ndoc: The web.\n'),
      ],
      [
        'shared',
        SHARED.replace('shared: field\n', 'shared: field\ndoc: Field props.\n'),
      ],
    ])
      expect(
        problems({[kind]: body.replace('announces: web\n', '')}).length,
        body,
      ).toBeGreaterThan(0);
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
