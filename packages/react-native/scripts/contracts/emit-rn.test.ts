// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Tests of scripts/contracts/emit-rn.ts: the type mapping of rn-library.md section 5 step 4 and the emitted
 * file's shape for contracts with and without platform props, content slots and icons.
 */
import {constantCase, contractConstName, emitContract, rnType} from './emit-rn';
import type {EmitInput} from './emit-rn';
import type {ComponentContract} from './rn-additions';

function input(
  contract: ComponentContract,
  overrides: Partial<EmitInput> = {},
): EmitInput {
  return {
    contract,
    docPath: 'upstream/core/src/X/X.doc.mjs',
    additionsPath: './X.additions.ts',
    commit: '0'.repeat(40),
    coreVersion: '0.0.0',
    defaults: {},
    paramNames: {},
    divergesFromUpstream: {},
    typeOverrides: {},
    warnings: [],
    ...overrides,
  };
}

describe('constantCase', () => {
  it('matches the doc site rule for <NAME>_CONTRACT', () => {
    expect(contractConstName('Button')).toBe('BUTTON_CONTRACT');
    expect(constantCase('TextInput')).toBe('TEXT_INPUT');
    expect(constantCase('HStack')).toBe('H_STACK');
    expect(constantCase('AvatarStatusDot')).toBe('AVATAR_STATUS_DOT');
    expect(constantCase('NavHeadingMenuItem')).toBe('NAV_HEADING_MENU_ITEM');
    expect(constantCase('DateRangeInput2')).toBe('DATE_RANGE_INPUT2');
  });
});

describe('rnType', () => {
  it('maps every portable kind', () => {
    expect(rnType({kind: 'string'})).toBe('string');
    expect(rnType({kind: 'number'})).toBe('number');
    expect(rnType({kind: 'boolean'})).toBe('boolean');
    expect(rnType({kind: 'enum', values: ['a', "it's"]})).toBe(
      "'a' | 'it\\'s'",
    );
    expect(rnType({kind: 'numberEnum', values: [0, 0.5, 1]})).toBe(
      '0 | 0.5 | 1',
    );
    expect(
      rnType({kind: 'array', of: {kind: 'named', name: 'SelectorOption'}}),
    ).toBe('ReadonlyArray<SelectorOption>');
    expect(
      rnType({
        kind: 'record',
        fields: {
          type: {type: {kind: 'enum', values: ['error']}},
          message: {type: {kind: 'string'}, optional: true},
        },
      }),
    ).toBe("{type: 'error'; message?: string}");
    expect(
      rnType({kind: 'fn', args: [{kind: 'string'}, {kind: 'number'}]}, [
        'value',
      ]),
    ).toBe('(value: string, arg1: number) => void');
    expect(rnType({kind: 'fn', args: []})).toBe('() => void');
    expect(rnType({kind: 'textOrBoolean'})).toBe('string | boolean');
    expect(rnType({kind: 'icon'})).toBe('IconName');
    expect(rnType({kind: 'content'})).toBe('React.ReactNode');
    expect(rnType({kind: 'named', name: 'SelectorOption'})).toBe(
      'SelectorOption',
    );
  });
});

describe('emitContract', () => {
  const plain: ComponentContract = {
    name: 'Plain',
    baseTarget: 'root',
    types: {},
    core: {
      label: {
        type: {kind: 'string'},
        doc: 'Words. Never */ closes the comment.',
      },
      size: {type: {kind: 'enum', values: ['sm', 'md']}, optional: true},
    },
    platforms: {macos: {onlyMac: {type: {kind: 'boolean'}, optional: true}}},
    webOnly: [{name: 'className', reason: 'web styling input'}],
    projections: {},
  };

  it('imports only what it uses and never emits macOS/Windows props', () => {
    const text = emitContract(
      input(plain, {defaults: {size: 'md'}, warnings: ['Plain: a warning']}),
    );
    expect(text).not.toContain("from 'react'");
    expect(text).not.toContain('icons/registry');
    expect(text).not.toContain('onlyMac');
    expect(text).not.toMatch(/PlainIOSProps|PlainAndroidProps/);
    expect(text).toContain(
      '  /** Words. Never *\\/ closes the comment. */\n  label: string;\n',
    );
    expect(text).toContain(
      "size: {kind: 'enum', required: false, values: ['sm', 'md'], default: 'md'}",
    );
    expect(text).toContain('platforms: {ios: [], android: []}');
    expect(text).toContain(
      '// checkContract warnings:\n//   Plain: a warning\n',
    );
    expect(text).toContain('// forwarded handle: none\n');
  });

  it("names a component's own handle and what it acts on; InputHandle stays on the control", () => {
    expect(
      emitContract(
        input(plain, {
          handle: {
            name: 'PlainHandle',
            doc: "the plain's own   scroller:\n scrollTo",
          },
        }),
      ),
    ).toContain(
      "// forwarded handle: PlainHandle (the plain's own scroller: scrollTo)\n",
    );
    expect(
      emitContract(
        input({...plain, baseTarget: 'control'}, {handle: 'InputHandle'}),
      ),
    ).toContain(
      '// forwarded handle: InputHandle on the control (DECISIONS A6)\n',
    );
  });

  it('declares named types, content and icon imports, and the src prefix for nested folders', () => {
    const rich: ComponentContract = {
      ...plain,
      name: 'Rich',
      types: {
        RichOption: {
          value: {type: {kind: 'string'}},
          label: {type: {kind: 'string'}, optional: true},
        },
      },
      core: {
        options: {
          type: {kind: 'array', of: {kind: 'named', name: 'RichOption'}},
        },
        children: {type: {kind: 'content'}, optional: true},
        icon: {type: {kind: 'icon'}, optional: true},
      },
      platforms: {
        android: {
          density: {type: {kind: 'enum', values: ['compact']}, optional: true},
        },
      },
    };
    const text = emitContract(input(rich, {srcPrefix: '../../'}));
    expect(text).toContain("import type * as React from 'react';");
    expect(text).toContain(
      "import type {AstryxSharedBaseProps, ContractData} from '../../contract/base';",
    );
    expect(text).toContain(
      "import type {IconName} from '../../icons/registry';",
    );
    expect(text).toContain(
      'export interface RichOption {\n  value: string;\n  label?: string;\n}',
    );
    expect(text).toContain('  options: ReadonlyArray<RichOption>;');
    expect(text).toContain('export interface RichAndroidProps {');
    expect(text).not.toContain('RichIOSProps');
    expect(text).toContain("platforms: {ios: [], android: ['density']}");
  });

  it('emits a colliding contract type under its rename, in declarations and every reference', () => {
    const colliding: ComponentContract = {
      ...plain,
      name: 'Picker',
      types: {PickerOption: {value: {type: {kind: 'string'}}}},
      core: {
        options: {
          type: {kind: 'array', of: {kind: 'named', name: 'PickerOption'}},
        },
        onPick: {
          type: {kind: 'fn', args: [{kind: 'named', name: 'PickerOption'}]},
          optional: true,
        },
      },
    };
    const text = emitContract(
      input(colliding, {
        typeRenames: {PickerOption: 'PickerOptionData'},
        paramNames: {onPick: ['option']},
      }),
    );
    expect(text).toContain(
      'export interface PickerOptionData {\n  value: string;\n}',
    );
    expect(text).not.toMatch(/interface PickerOption\b/);
    expect(text).toContain('  options: ReadonlyArray<PickerOptionData>;');
    expect(text).toContain('  onPick?: (option: PickerOptionData) => void;');
    expect(text).toContain(
      '// contract types renamed:\n//   PickerOption → PickerOptionData (PickerOption is a catalog name; rn-library.md section 5)\n',
    );
  });
});
