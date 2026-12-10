// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The component inspector's runtime coverage (docs/showcase/inspector.md): each public component's examples are
 * rendered under a recording InspectProvider, and the component must be listed with a host (its base target, or the
 * public component it delegates to). The ones that cannot be are named below with the reason; the list is exact (a
 * component that starts registering, or stops, fails the test), so the coverage figure in the docs stays true.
 */
import fs from 'fs';
import path from 'path';
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {examples, libraryAdditions} from '../../examples';
import {ExampleRenderer} from '../../examples/ExampleRenderer';
import type {AnyComponentExamples} from '../../examples/types';
import {themedElement} from '../../../test/render';
import {ActionSheet} from '../../ActionSheet/ActionSheet';
import {BottomSheet} from '../../BottomSheet/BottomSheet';
import {Drawer} from '../../Drawer/Drawer';
import {Lightbox} from '../../Lightbox/Lightbox';
import {MobileNav} from '../../MobileNav/MobileNav';
import {Text} from '../../Text/Text';
import {InspectProvider} from './InspectProvider';
import {createInspectRegistry} from './registry';

const coverage = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../../coverage.json'), 'utf8'),
) as {
  components: Record<string, {file: string | null; aliasOf: string | null}>;
  additions: Record<string, {file: string | null}>;
};
const PUBLIC = [
  ...Object.entries(coverage.components)
    .filter(([, row]) => row.file && !row.aliasOf)
    .map(([name]) => name),
  ...Object.keys(coverage.additions),
].sort();

/**
 * Public components no example can show outlined, and why. Context providers draw no view (`INSPECT_NO_HOST`);
 * the others render nothing until opened or have no example of their own that mounts them.
 */
export const NOT_OUTLINED: Readonly<Record<string, string>> = {
  InternationalizationProvider: 'context provider (INSPECT_NO_HOST)',
  LayerProvider:
    'the overlay host around a page (INSPECT_NO_HOST): infrastructure, a full-screen outline would be noise',
  LinkProvider: 'context provider (INSPECT_NO_HOST)',
  MediaTheme: 'context provider (INSPECT_NO_HOST)',
  SizeProvider: 'context provider (INSPECT_NO_HOST)',
  SyntaxTheme: 'context provider (INSPECT_NO_HOST)',
  Theme: 'context provider (INSPECT_NO_HOST)',
  BottomSheet:
    'closed in its examples (registers once open: see below); a native UIKit sheet is above the overlay',
  Drawer: 'closed in its examples (registers once open: see below)',
  Lightbox: 'closed in its examples (registers once open: see below)',
  MobileNav:
    'closed in its examples (its Drawer registers once open: see below)',
};

/** Every example of the component's own examples file, or of the file that covers it. */
function examplesFor(name: string): AnyComponentExamples | undefined {
  return (
    (examples as Record<string, AnyComponentExamples>)[name] ??
    (libraryAdditions as Record<string, AnyComponentExamples>)[name]
  );
}

function renderAll(entry: AnyComponentExamples): Set<string> {
  const seen = new Set<string>();
  for (const example of entry.examples) {
    const registry = createInspectRegistry();
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        themedElement(
          <InspectProvider registry={registry} isActive>
            <ExampleRenderer example={example} />
          </InspectProvider>,
        ),
      );
    });
    for (const registration of registry.list()) seen.add(registration.name);
    act(() => tree!.unmount());
  }
  return seen;
}

describe('every public component registers with the inspector', () => {
  const outlined = new Set<string>();
  const coveredBy = new Map<string, string>();
  beforeAll(() => {
    for (const [owner, entry] of [
      ...Object.entries(examples),
      ...Object.entries(libraryAdditions),
    ] as Array<[string, AnyComponentExamples]>) {
      for (const name of renderAll(entry)) {
        outlined.add(name);
        if (!coveredBy.has(name)) coveredBy.set(name, owner);
      }
    }
  });

  it('lists every public component with a host, except the named ones', () => {
    const missing = PUBLIC.filter(name => !outlined.has(name));
    expect(missing).toEqual(Object.keys(NOT_OUTLINED).sort());
  });

  it('registers only public component names', () => {
    const unknown = [...outlined].filter(name => !PUBLIC.includes(name));
    expect(unknown).toEqual([]);
  });

  it('has an examples entry for each public component', () => {
    expect(
      PUBLIC.filter(name => !examplesFor(name) && !coveredBy.has(name)),
    ).toEqual([]);
  });
});

describe('overlays register once open', () => {
  const cases: Array<[string, React.ReactElement, string[]]> = [
    [
      'ActionSheet',
      <ActionSheet
        isOpen
        onOpenChange={() => {}}
        title="Discard?"
        actions={[
          {label: 'Discard', variant: 'destructive', onClick: () => {}},
        ]}
      />,
      ['ActionSheet'],
    ],
    [
      'BottomSheet',
      <BottomSheet isOpen onOpenChange={() => {}} label="Sheet">
        <Text>Body</Text>
      </BottomSheet>,
      ['BottomSheet'],
    ],
    [
      'Drawer',
      <Drawer isOpen onOpenChange={() => {}} label="Drawer">
        <Text>Body</Text>
      </Drawer>,
      ['Drawer'],
    ],
    [
      'Lightbox',
      <Lightbox
        isOpen
        onOpenChange={() => {}}
        media={[{src: 'https://example.invalid/a.png', alt: 'A'}]}
      />,
      ['Lightbox'],
    ],
    [
      'MobileNav',
      <MobileNav isOpen onOpenChange={() => {}}>
        <Text>Nav</Text>
      </MobileNav>,
      ['MobileNav', 'Drawer'],
    ],
  ];
  it.each(cases)('%s', (_name, element, expected) => {
    const registry = createInspectRegistry();
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        themedElement(
          <InspectProvider registry={registry} isActive>
            {element}
          </InspectProvider>,
        ),
      );
    });
    const names = registry.list().map(registration => registration.name);
    for (const name of expected) expect(names).toContain(name);
    act(() => tree!.unmount());
  });
});
