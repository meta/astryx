// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The component inspector, library side (docs/showcase/inspector.md): the registry, the provider's idle and active
 * modes, delegation, the merged ref, measuring and culling, and the codemod's coverage rule (every public component
 * calls `useInspectable` first: `scripts/inspect/codemod.mjs --check`).
 */
import fs from 'fs';
import path from 'path';
import {spawnSync} from 'child_process';
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {baseTargetProps} from '../../internal/base';
import {themedElement} from '../../../test/render';
import {Icon} from '../../Icon/Icon';
import {ContextMenu} from '../../ContextMenu/ContextMenu';
import {Item} from '../../Item/Item';
import {
  InspectProvider,
  InspectSuppress,
  useInspectable,
  useIsInspecting,
} from './InspectProvider';
import {
  isHostHidden,
  isInUnfocusedScreen,
  isOnScreen,
  measureInspectables,
} from './measure';
import {parseInspectBridgeMessage} from './previewBridge';
import {
  createInspectRegistry,
  INSPECT_NO_HOST,
  liveTagCount,
  withInspectRef,
} from './registry';
import type {InspectHost, InspectRegistry} from './registry';

const packageRoot = path.resolve(__dirname, '../../..');

/** A host mock: a rect, and a parent for the DOM-style ancestry walk. */
interface FakeHost extends InspectHost {
  testID?: string;
  rect: [number, number, number, number];
  parentNode: FakeHost | null;
}

function nodeMock(
  rects: Record<string, [number, number, number, number]> = {},
) {
  return (element: React.ReactElement): FakeHost => {
    const props = element.props as {testID?: string};
    const rect = (props.testID && rects[props.testID]) || [0, 0, 100, 40];
    return {
      ...(props.testID ? {testID: props.testID} : null),
      rect,
      parentNode: null,
      measureInWindow(callback) {
        callback(...this.rect);
      },
    } as FakeHost;
  };
}

/** A bare host element, so the test renderer's node mock (not React Native's mocked View class) receives the ref. */
const Host = 'InspectTestHost' as unknown as React.ComponentType<
  Record<string, unknown> & {children?: React.ReactNode}
>;

/** A component in the library's shape: rest base props, spread through baseTargetProps on its host. */
function Box({
  variant = 'plain',
  children,
  ...base
}: {
  variant?: string;
  children?: React.ReactNode;
  id?: string;
}): React.JSX.Element {
  useInspectable('Box', base, variant);
  const props = baseTargetProps(base);
  return <Host {...props}>{children}</Host>;
}

/** Hands its base props on to another public component: drawn on Box's host. */
function Wrapper({
  children,
  ...base
}: {
  children?: React.ReactNode;
  id?: string;
}): React.JSX.Element {
  useInspectable('Wrapper', base);
  return (
    <Box variant="inner" {...base}>
      {children}
    </Box>
  );
}

/** A host with a ref of its own. */
function Anchored({...base}: {id?: string}): React.JSX.Element {
  useInspectable('Anchored', base);
  const own = React.useRef<unknown>(null);
  const props = baseTargetProps(base);
  return <Host {...props} ref={withInspectRef(props, own)} />;
}

function Provider({children}: {children?: React.ReactNode}): React.JSX.Element {
  useInspectable('Provider', INSPECT_NO_HOST);
  return <>{children}</>;
}

function mount(
  node: React.ReactElement,
  registry: InspectRegistry,
  isActive: boolean,
  rects?: Record<string, [number, number, number, number]>,
): ReactTestRenderer {
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      themedElement(
        <InspectProvider registry={registry} isActive={isActive}>
          {node}
        </InspectProvider>,
      ),
      {createNodeMock: nodeMock(rects) as never},
    );
  });
  return tree!;
}

describe('InspectProvider and useInspectable', () => {
  it('records nothing while idle and nothing without a provider', () => {
    const registry = createInspectRegistry();
    const idle = mount(<Box id="a" />, registry, false);
    expect(registry.list()).toEqual([]);
    expect(idle.root.findByProps({testID: 'a'}).props.ref).toBeUndefined();
    act(() => idle.unmount());
    let bare: ReactTestRenderer | undefined;
    act(() => {
      bare = renderer.create(themedElement(<Box id="b" />));
    });
    expect(bare!.root.findByProps({testID: 'b'}).props.ref).toBeUndefined();
    act(() => bare!.unmount());
  });

  it('records each component with its name, variant and a host while active; ids survive re-renders', () => {
    const registry = createInspectRegistry();
    const tree = mount(<Box id="a" variant="primary" />, registry, true);
    const [first] = registry.list();
    expect(first).toMatchObject({
      name: 'Box',
      variant: 'primary',
      parentId: null,
    });
    expect((first!.ref.current as FakeHost).testID).toBe('a');
    act(() =>
      tree.update(
        themedElement(
          <InspectProvider registry={registry} isActive>
            <Box id="a" variant="secondary" />
          </InspectProvider>,
        ),
      ),
    );
    const [again] = registry.list();
    expect(again!.id).toBe(first!.id);
    expect(again!.variant).toBe('secondary');
    act(() => tree.unmount());
    expect(registry.list()).toEqual([]);
  });

  it("lists a ContextMenu once, on its area's host (its registration and its root share one target)", () => {
    const registry = createInspectRegistry();
    const tree = mount(
      <ContextMenu id="cm" items={[{label: 'Edit'}]}>
        <Item label="Row" />
      </ContextMenu>,
      registry,
      true,
    );
    const menus = registry.list().filter(entry => entry.name === 'ContextMenu');
    expect(menus).toHaveLength(1);
    expect(menus[0]!.ref.current).not.toBeNull();
    act(() => tree.unmount());
  });

  it('turns recording off and on without remounting the app', () => {
    const registry = createInspectRegistry();
    let probe = 0;
    function Counter(): null {
      React.useState(() => (probe += 1));
      return null;
    }
    const element = (isActive: boolean) =>
      themedElement(
        <InspectProvider registry={registry} isActive={isActive}>
          <Counter />
          <Box id="a" />
        </InspectProvider>,
      );
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(element(false), {
        createNodeMock: nodeMock() as never,
      });
    });
    act(() => tree!.update(element(true)));
    expect(registry.list().map(entry => entry.name)).toEqual(['Box']);
    act(() => tree!.update(element(false)));
    expect(registry.list()).toEqual([]);
    expect(probe).toBe(1);
    act(() => tree!.unmount());
  });

  it('draws a delegating component on the host of the component it hands its base props to, outer first', () => {
    const registry = createInspectRegistry();
    const tree = mount(<Wrapper id="w" />, registry, true);
    const list = registry.list();
    expect(list.map(entry => entry.name)).toEqual(['Wrapper', 'Box']);
    expect(list[1]!.parentId).toBe(list[0]!.id);
    expect(list[0]!.ref.current).toBe(list[1]!.ref.current);
    expect(list[1]!.variant).toBe('inner');
    act(() => tree.unmount());
  });

  it('nests by host ancestry', () => {
    const registry = createInspectRegistry();
    const tree = mount(
      <Box id="outer">
        <Box id="inner" />
      </Box>,
      registry,
      true,
    );
    const [outer, inner] = registry.list();
    // The test renderer's node mocks have no parents: link them the way React Native's DOM nodes are linked.
    (inner!.ref.current as FakeHost).parentNode = {
      rect: [0, 0, 0, 0],
      parentNode: outer!.ref.current as FakeHost,
    };
    expect(registry.list()[1]!.parentId).toBe(outer!.id);
    act(() => tree.unmount());
  });

  it('merges the inspector ref with a host ref of its own, and leaves the own ref alone when idle', () => {
    const registry = createInspectRegistry();
    const own = {current: null as unknown};
    expect(withInspectRef({}, own)).toBe(own);
    const tree = mount(<Anchored id="x" />, registry, true);
    expect(registry.list().map(entry => entry.name)).toEqual(['Anchored']);
    act(() => tree.unmount());
  });

  it('unmounting while recording drops every registration (nothing keeps unmounted hosts)', () => {
    const registry = createInspectRegistry();
    const before = liveTagCount();
    const tree = mount(
      <Box id="a">
        <Box id="b" />
      </Box>,
      registry,
      true,
    );
    expect(liveTagCount()).toBe(before + 2);
    act(() => tree.unmount());
    expect(liveTagCount()).toBe(before);
  });

  it('never lists a component without a view of its own', () => {
    const registry = createInspectRegistry();
    const tree = mount(
      <Provider>
        <Box id="a" />
      </Provider>,
      registry,
      true,
    );
    expect(registry.list().map(entry => entry.name)).toEqual(['Box']);
    act(() => tree.unmount());
  });

  it('accepts a ref object to the root host', () => {
    const registry = createInspectRegistry();
    function Held(): React.JSX.Element {
      const ref = React.useRef<unknown>(null);
      useInspectable('Held', ref);
      return <Host ref={ref} testID="held" />;
    }
    const tree = mount(<Held />, registry, true);
    expect(registry.list().map(entry => entry.name)).toEqual(['Held']);
    act(() => tree.unmount());
  });

  it('tells components whether a recording provider is above', () => {
    const seen: boolean[] = [];
    function Probe(): null {
      seen.push(useIsInspecting());
      return null;
    }
    const registry = createInspectRegistry();
    const tree = mount(<Probe />, registry, true);
    expect(seen[seen.length - 1]).toBe(true);
    act(() => tree.unmount());
  });

  it('notifies subscribers after a host attaches', () => {
    const registry = createInspectRegistry();
    const listener = jest.fn();
    registry.subscribe(listener);
    const tree = mount(<Box id="a" />, registry, true);
    act(() => {
      jest.runOnlyPendingTimers();
    });
    expect(listener).toHaveBeenCalled();
    act(() => tree.unmount());
  });
});

describe('measureInspectables', () => {
  it('measures in window coordinates and culls what is off screen or empty', async () => {
    const registry = createInspectRegistry();
    const tree = mount(
      <>
        <Box id="on" />
        <Box id="off" />
        <Box id="empty" />
      </>,
      registry,
      true,
      {on: [10, 20, 100, 40], off: [10, 900, 100, 40], empty: [0, 0, 0, 0]},
    );
    const items = await measureInspectables(registry, {
      width: 390,
      height: 844,
    });
    expect(items).toEqual([
      expect.objectContaining({
        name: 'Box',
        x: 10,
        y: 20,
        width: 100,
        height: 40,
        variant: 'plain',
      }),
    ]);
    act(() => tree.unmount());
  });

  it('skips a host inside an unfocused screen (a navigation context value that is not focused)', () => {
    const navigation = (focused: boolean) => ({
      isFocused: () => focused,
      navigate: () => undefined,
    });
    const host = (focused: boolean) =>
      ({
        __internalInstanceHandle: {
          memoizedProps: {},
          return: {memoizedProps: {value: navigation(focused)}, return: null},
        },
      }) as unknown as InspectHost;
    expect(isInUnfocusedScreen(host(false))).toBe(true);
    expect(isInUnfocusedScreen(host(true))).toBe(false);
    expect(isInUnfocusedScreen({} as InspectHost)).toBe(false);
  });

  it('skips a host under a view with opacity 0 (a number or an Animated value at 0), and caches shared ancestors', () => {
    const fade = (opacity: unknown) => ({
      type: 'RCTView',
      memoizedProps: {style: [{opacity: 1}, {opacity}]},
      return: null,
    });
    const under = (parent: object) =>
      ({
        __internalInstanceHandle: {
          type: 'RCTImageView',
          memoizedProps: {style: {}},
          return: parent,
        },
      }) as unknown as InspectHost;
    expect(isHostHidden(under(fade(0)))).toBe(true);
    expect(isHostHidden(under(fade({__getValue: () => 0})))).toBe(true);
    expect(isHostHidden(under(fade(0.5)))).toBe(false);
    const cache = new Map<object, boolean>();
    const shared = fade(0);
    expect(isHostHidden(under(shared), cache)).toBe(true);
    expect(cache.get(shared)).toBe(true);
  });

  it('records nothing under InspectSuppress, nor an Item swipe panel’s entries (drawn behind the row at rest)', () => {
    const registry = createInspectRegistry();
    const tree = mount(
      <>
        <InspectSuppress>
          <Box id="hidden" />
        </InspectSuppress>
        <Item
          label="Row"
          swipeActions={{
            trailing: [
              {
                label: 'Delete',
                icon: <Icon icon="close" />,
                onActivate: () => undefined,
              },
            ],
          }}
        />
      </>,
      registry,
      true,
    );
    // The panels mount once the row has a width: lay every view out at 300 × 44.
    act(() => {
      for (const node of tree.root.findAll(
        each =>
          typeof each.type === 'string' &&
          typeof each.props.onLayout === 'function',
      )) {
        node.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
        });
      }
    });
    expect(
      tree.root.findAll(
        each =>
          typeof each.type === 'string' &&
          each.props.accessibilityLabel === undefined &&
          each.props.importantForAccessibility === 'no-hide-descendants' &&
          each.props.pointerEvents !== undefined,
      ).length,
    ).toBeGreaterThan(0);
    act(() => {
      jest.runOnlyPendingTimers();
    });
    const names = registry.list().map(entry => entry.name);
    expect(names).not.toContain('Box');
    expect(names).toContain('Item');
    expect(names).not.toContain('Icon');
    act(() => tree.unmount());
  });

  it('isOnScreen needs some area inside the bounds', () => {
    expect(
      isOnScreen(
        {x: -50, y: 0, width: 60, height: 10},
        {width: 100, height: 100},
      ),
    ).toBe(true);
    expect(
      isOnScreen(
        {x: 100, y: 0, width: 10, height: 10},
        {width: 100, height: 100},
      ),
    ).toBe(false);
  });
});

describe('the preview bridge messages', () => {
  it('parses hello and snapshot messages and refuses anything else', () => {
    expect(parseInspectBridgeMessage('{"type":"hello","version":1}')).toEqual({
      type: 'hello',
      version: 1,
    });
    const snapshot = parseInspectBridgeMessage(
      JSON.stringify({
        type: 'snapshot',
        items: [
          {
            id: 1,
            name: 'Button',
            parentId: null,
            x: 0,
            y: 0,
            width: 10,
            height: 10,
          },
          {id: 'x'},
        ],
        window: {width: 390, height: 844},
      }),
    );
    expect(snapshot).toEqual({
      type: 'snapshot',
      items: [
        {
          id: 1,
          name: 'Button',
          parentId: null,
          x: 0,
          y: 0,
          width: 10,
          height: 10,
        },
      ],
      window: {width: 390, height: 844},
    });
    expect(parseInspectBridgeMessage('nope')).toBeNull();
    // An untrusted project: only the documented fields, with their types; an item with a mistyped field is dropped.
    const hostile = parseInspectBridgeMessage(
      JSON.stringify({
        type: 'snapshot',
        window: {width: 'x', height: 844},
        items: [
          {
            id: 1,
            name: 'Button',
            parentId: null,
            x: 0,
            y: 0,
            width: 10,
            height: 10,
            variant: 'primary',
            extra: {deep: true},
          },
          {
            id: 2,
            name: 'Card',
            parentId: 1,
            x: 0,
            y: 0,
            width: 10,
            height: 10,
            variant: {toString: 'boom'},
          },
          {
            id: 3,
            name: 'Text',
            parentId: '1',
            x: 0,
            y: 0,
            width: 10,
            height: 10,
          },
          {
            id: 4.5,
            name: 'Icon',
            parentId: null,
            x: 0,
            y: 0,
            width: 10,
            height: 10,
          },
          {id: 5, name: 'Icon', x: '0', y: 0, width: 10, height: 10},
        ],
      }),
    );
    expect(hostile).toEqual({
      type: 'snapshot',
      items: [
        {
          id: 1,
          name: 'Button',
          parentId: null,
          x: 0,
          y: 0,
          width: 10,
          height: 10,
          variant: 'primary',
        },
      ],
      window: {width: 0, height: 844},
    });
    expect(parseInspectBridgeMessage('{"type":"other"}')).toBeNull();
  });
});

describe('coverage rule (scripts/inspect/codemod.mjs --check)', () => {
  it('every public component calls useInspectable first with its own name', () => {
    const result = spawnSync(
      process.execPath,
      [path.join(packageRoot, 'scripts/inspect/codemod.mjs'), '--check'],
      {cwd: packageRoot, encoding: 'utf8'},
    );
    expect(`${result.stdout}${result.stderr}`).toMatch(
      /PASS \(198 public components/,
    );
    expect(result.status).toBe(0);
  });
});

describe('own refs survive recording', () => {
  // A host that sets `ref={own}` before spreading base props loses `own` while recording: baseTargetProps then carries
  // the inspector's ref, and the later spread replaces the earlier ref (focus targets, anchors, audits go null).
  it('no host puts its own ref before a spread of base props (it merges with withInspectRef after the spread)', () => {
    const ts = require(
      require.resolve('typescript', {paths: [packageRoot]}),
    ) as typeof import('typescript');
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(file);
        } else if (
          /\.tsx$/.test(entry.name) &&
          !/\.(test|examples|typecheck)\./.test(entry.name)
        ) {
          const source = ts.createSourceFile(
            file,
            fs.readFileSync(file, 'utf8'),
            ts.ScriptTarget.Latest,
            true,
            ts.ScriptKind.TSX,
          );
          const visit = (node: import('typescript').Node) => {
            if (
              ts.isJsxOpeningElement(node) ||
              ts.isJsxSelfClosingElement(node)
            ) {
              const attributes = node.attributes.properties;
              const refAt = attributes.findIndex(
                attribute =>
                  ts.isJsxAttribute(attribute) &&
                  attribute.name.getText() === 'ref' &&
                  !/withInspectRef/.test(attribute.getText()),
              );
              if (
                refAt >= 0 &&
                attributes.some(
                  (attribute, index) =>
                    index > refAt &&
                    ts.isJsxSpreadAttribute(attribute) &&
                    /^(base|baseProps|baseTarget|props\.baseProps)$/.test(
                      attribute.expression.getText(),
                    ),
                )
              ) {
                offenders.push(
                  `${path.relative(packageRoot, file)}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`,
                );
              }
            }
            ts.forEachChild(node, visit);
          };
          visit(source);
        }
      }
    };
    walk(path.join(packageRoot, 'src'));
    expect(offenders).toEqual([]);
  });
});
