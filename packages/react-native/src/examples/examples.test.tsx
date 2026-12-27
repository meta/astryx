// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Pressable, Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {defineExamples, validateExamples} from './defineExamples';
import {ExampleRenderer, exampleProps} from './ExampleRenderer';
import {elementNames, renderElementTree} from './renderElementTree';
import {seed, seedReport} from './seed';
import type {
  ComponentExample,
  ComponentExamples,
  ExampleContract,
} from './types';
import {findByTestID, findByText, press} from '../../test/tree';
import * as library from '../index';

function Box({gap, children}: {gap?: number; children?: React.ReactNode}) {
  return <View testID={`box-${gap ?? 0}`}>{children}</View>;
}
function Label({children}: {children?: React.ReactNode}) {
  return <Text>{children}</Text>;
}
const registry = {VStack: Box, Heading: Label, Text: Label};

function mount(node: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(node);
  });
  return tree as ReactTestRenderer;
}

type DemoProps = {label: string; isOpen?: boolean};
const base: ComponentExamples<DemoProps> = {
  name: 'Dialog',
  status: 'implemented',
  gaps: [],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Default',
      props: {label: 'Hi'},
      render: props => <Label>{props.label}</Label>,
    },
  ],
};

describe('defineExamples', () => {
  it('returns a valid declaration unchanged', () => {
    expect(defineExamples(base)).toBe(base);
  });

  it.each([
    [
      'first example not default',
      {...base, examples: [{...base.examples[0]!, id: 'other'}]},
      /first example must have id 'default'/,
    ],
    [
      'duplicate ids',
      {...base, examples: [base.examples[0]!, base.examples[0]!]},
      /duplicate example id/,
    ],
    [
      'non-kebab id',
      {
        ...base,
        examples: [base.examples[0]!, {...base.examples[0]!, id: 'Not_Kebab'}],
      },
      /not kebab-case/,
    ],
    [
      'partial without gaps',
      {...base, status: 'partial' as const},
      /status 'partial' does not match its gaps, which give 'implemented'/,
    ],
    [
      'implemented with gaps',
      {...base, gaps: [{kind: 'missing' as const, text: 'x'}]},
      /status 'implemented' does not match its gaps, which give 'partial'/,
    ],
    [
      'partial with only platform gaps',
      {
        ...base,
        status: 'partial' as const,
        gaps: [{kind: 'platform' as const, text: 'x'}],
      },
      /which give 'platform-differences'/,
    ],
    [
      'platform differences with a missing gap',
      {
        ...base,
        status: 'platform-differences' as const,
        gaps: [
          {kind: 'platform' as const, text: 'x'},
          {kind: 'missing' as const, text: 'y'},
        ],
      },
      /which give 'partial'/,
    ],
    [
      'a gap without a kind',
      {
        ...base,
        status: 'partial' as const,
        gaps: [
          {kind: 'later', text: 'x'} as unknown as {
            kind: 'missing';
            text: string;
          },
        ],
      },
      /every gap needs kind 'platform' or 'missing'/,
    ],
    [
      'repeated native additions',
      {...base, nativeAdditions: ['inset-grouped', 'inset-grouped']},
      /nativeAdditions must be distinct/,
    ],
    [
      'mobile-only on a catalog name',
      {
        ...base,
        status: 'mobile-only' as const,
        gaps: [{kind: 'platform' as const, text: 'x'}],
      },
      /is for a library addition/,
    ],
    ['no platforms', {...base, platforms: []}, /at least one platform/],
    [
      'example on an unoffered platform',
      {
        ...base,
        platforms: ['ios' as const],
        examples: [{...base.examples[0]!, platforms: ['android' as const]}],
      },
      /does not offer/,
    ],
    [
      'duplicate story',
      {
        ...base,
        stories: [
          {id: 'open', label: 'Open'},
          {id: 'open', label: 'Open'},
        ],
      },
      /story id "open" repeats/,
    ],
    [
      'story id repeating an example id',
      {...base, stories: [{id: 'default', label: 'Default again'}]},
      /story id "default" repeats/,
    ],
    [
      'story on a missing example',
      {...base, stories: [{id: 'open', label: 'Open', example: 'nope'}]},
      /names no example "nope"/,
    ],
    [
      'story without a label',
      {...base, stories: [{id: 'open', label: ' '}]},
      /needs a label/,
    ],
    ['no examples', {...base, examples: []}, /at least one example/],
  ])('rejects %s', (_label, value, message) => {
    expect(
      validateExamples(value as ComponentExamples<unknown>).join('; '),
    ).toMatch(message);
    expect(() => defineExamples(value as ComponentExamples<unknown>)).toThrow(
      message,
    );
  });
});

describe('renderElementTree', () => {
  it('converts nested manifest trees with keyed arrays', () => {
    const node = {
      __element: 'VStack',
      props: {gap: 2},
      children: [
        {__element: 'Heading', props: {level: 3}, children: 'Title'},
        {__element: 'Text', children: 'Body'},
      ],
    };
    const tree = mount(<>{renderElementTree(node, registry)}</>);
    expect(findByTestID(tree.root, 'box-2')).toBeTruthy();
    expect(findByText(tree.root, 'Title')).toBeTruthy();
    expect(findByText(tree.root, 'Body')).toBeTruthy();
    act(() => tree.unmount());
  });

  it('passes strings and numbers through and renders nothing for null or booleans', () => {
    expect(renderElementTree('words')).toBe('words');
    expect(renderElementTree(3)).toBe(3);
    expect(renderElementTree(null)).toBeNull();
    expect(renderElementTree(false)).toBeNull();
  });

  it('converts element trees inside props', () => {
    const element = renderElementTree(
      {
        __element: 'VStack',
        props: {gap: 1, children: {__element: 'Text', children: 'Inner'}},
      },
      registry,
    ) as React.ReactElement<{children: React.ReactElement}>;
    expect(React.isValidElement(element.props.children)).toBe(true);
  });

  it('throws on a name the library does not export (the default registry is the root barrel)', () => {
    expect(() =>
      renderElementTree({__element: 'NotAComponent'}, registry),
    ).toThrow(/unknown element "NotAComponent"/);
    // Synthetic names, so a later batch exporting a real catalog name cannot break this test: one built to be
    // absent from the root barrel, and one the barrel does export (proving the barrel is the default registry).
    const exported = Object.keys(library).filter(
      key =>
        /^[A-Z]/.test(key) &&
        typeof (library as Record<string, unknown>)[key] === 'function',
    );
    let absent = 'SyntheticNotExported';
    while (absent in library) {
      absent += 'X';
    }
    expect(() => renderElementTree({__element: absent})).toThrow(
      new RegExp(`unknown element "${absent}"`),
    );
    expect(exported.length).toBeGreaterThan(0);
    expect(
      React.isValidElement(renderElementTree({__element: exported[0]!})),
    ).toBe(true);
  });

  it('lists element names depth-first', () => {
    expect(
      elementNames({children: [{__element: 'A', children: {__element: 'B'}}]}),
    ).toEqual(['A', 'B']);
  });
});

describe('seed', () => {
  const dialogContract: ExampleContract = {
    core: {isOpen: {}, children: {}, width: {}},
    platforms: {ios: [], android: []},
    projections: {width: {fill: '100%'}},
  };

  it('keeps contract keys, drops web-only keys and unmapped projections, converts element trees', () => {
    const report = seedReport('Dialog', dialogContract, {elements: registry});
    expect(Object.keys(report.props).sort()).toEqual(['children', 'isOpen']);
    expect(report.props.isOpen).toBe(true);
    expect(React.isValidElement(report.props.children)).toBe(true);
    expect(report.dropped).toEqual([
      {
        key: 'isInline',
        reason: 'not in the RN contract (web-only or undeclared)',
      },
      {key: 'width', reason: 'web value 400 has no portable projection'},
    ]);
  });

  it('maps a projected web value to its RN value', () => {
    const contract: ExampleContract = {
      core: {label: {}, variant: {}},
      platforms: {ios: [], android: []},
      projections: {variant: {main: 'primary'}},
    };
    expect(seed<{label: string; variant: string}>('Button', contract)).toEqual({
      label: 'Click me',
      variant: 'main',
    });
  });

  it('accepts platform props declared by the contract', () => {
    const contract: ExampleContract = {
      core: {},
      platforms: {ios: ['label'], android: []},
      projections: {},
    };
    expect(seed('Button', contract)).toEqual({label: 'Click me'});
  });

  it('drops trees made of host or non-catalog elements as web playground content', () => {
    const contract: ExampleContract = {
      core: {label: {}, children: {}},
      platforms: {ios: [], android: []},
      projections: {},
    };
    const field = seedReport('Field', contract);
    expect(field.props).toEqual({label: 'Email address'});
    expect(
      field.dropped.find(entry => entry.key === 'children')?.reason,
    ).toMatch(/input, outside the catalog/);
    expect(
      seedReport('ClickableCard', contract).dropped.find(
        entry => entry.key === 'children',
      )?.reason,
    ).toMatch(/XDSVStack/);
  });

  it('throws when a catalog element is not exported yet, and on an unknown name', () => {
    // An empty element registry stands in for "not exported yet", so this holds whatever the root barrel exports.
    expect(() => seed('Dialog', dialogContract, {elements: {}})).toThrow(
      /unknown element "VStack"/,
    );
    expect(() => seed('NotInTheManifest', dialogContract)).toThrow(
      /not a manifest name/,
    );
  });
});

describe('ExampleRenderer', () => {
  function Toggle({
    isOpen,
    onToggle,
    label,
  }: {
    isOpen: boolean;
    onToggle: (next: boolean) => void;
    label: string;
  }) {
    return (
      <Pressable testID={`toggle-${label}`} onPress={() => onToggle(!isOpen)}>
        <Text>{`${label}: ${isOpen ? 'open' : 'closed'}`}</Text>
      </Pressable>
    );
  }
  const example: ComponentExample<DemoProps> = {
    id: 'default',
    title: 'Default',
    props: {label: 'Sheet'},
    render: (props, state) => {
      const [isOpen, setOpen] = state.useValue('isOpen', false);
      return (
        <Toggle
          label={props.label ?? ''}
          isOpen={isOpen ?? false}
          onToggle={setOpen}
        />
      );
    },
  };

  it('merges extra props over example props', () => {
    expect(exampleProps(example, {isOpen: true})).toEqual({
      label: 'Sheet',
      isOpen: true,
    });
  });

  it('keeps a controlled value per instance and starts from the extra props', () => {
    const tree = mount(
      <View>
        <ExampleRenderer key="a" example={example} />
        <ExampleRenderer
          key="b"
          example={{...example, props: {label: 'Other'}}}
          stateProps={{isOpen: true}}
        />
      </View>,
    );
    expect(findByText(tree.root, 'Sheet: closed')).toBeTruthy();
    expect(findByText(tree.root, 'Other: open')).toBeTruthy();
    press(findByTestID(tree.root, 'toggle-Sheet'));
    expect(findByText(tree.root, 'Sheet: open')).toBeTruthy();
    expect(findByText(tree.root, 'Other: open')).toBeTruthy();
    act(() => tree.unmount());
  });
});

describe('examples barrel cycle', () => {
  type Barrel = typeof import('./index');
  type ExamplesFile = typeof import('../theme/SyntaxTheme.examples');
  const fs = jest.requireActual<typeof import('fs')>('fs');
  const path = jest.requireActual<typeof import('path')>('path');

  it('an examples file imports defineExamples and seed from their own modules, never the ../examples barrel', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(file);
        } else if (/\.examples\.tsx?$/.test(entry.name)) {
          files.push(file);
        }
      }
    };
    walk(path.join(__dirname, '..'));
    expect(files.length).toBeGreaterThan(0);
    // An import from the barrel (`../examples` or `../examples/index`), in either quoting.
    const barrel = /\bfrom\s*(['"])(\.\.\/)+examples(\/index)?\1/;
    expect(
      files.filter(file => barrel.test(fs.readFileSync(file, 'utf8'))),
    ).toEqual([]);
    expect(
      fs.readFileSync(
        path.join(__dirname, '../theme/SyntaxTheme.examples.tsx'),
        'utf8',
      ),
    ).toMatch(/\bfrom\s*(['"])\.\.\/examples\/defineExamples\1/);
  });

  it('loads when the barrel is required first', () => {
    jest.isolateModules(() => {
      const barrel = require('./index') as Barrel;
      for (const [name, entry] of Object.entries(barrel.examples)) {
        expect(entry.name).toBe(name);
      }
      expect(barrel.examples.SyntaxTheme?.examples[0]?.props).toHaveProperty(
        'theme',
      );
    });
  });

  it('loads when the examples file is required first', () => {
    jest.isolateModules(() => {
      const file = require('../theme/SyntaxTheme.examples') as ExamplesFile;
      const barrel = require('./index') as Barrel;
      expect(file.examples.name).toBe('SyntaxTheme');
      expect(barrel.examples.SyntaxTheme).toBe(file.examples);
      for (const [name, entry] of Object.entries(barrel.examples)) {
        expect(entry.name).toBe(name);
      }
    });
  });
});
