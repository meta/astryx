// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * A floating surface opened under a nested theme (here a dark MediaTheme) draws its panel and its contents in that one
 * theme (Popover/internal/anchored useLayerPresentation), as core's layers keep the theme of the place they open from.
 * Each case opens a surface in a LayerProvider and reads, for every label it draws, the label's colour and the paint
 * behind it (the label's nearest painted ancestors, down to the app's page): the label must reach 4.5:1 in every
 * published theme, with the app in light and in dark mode. These tests check the styles the view tree sets, not what a
 * device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {composite, contrastOver} from '../../test/contrast';
import {useMenuLook} from '../../test/platform';
import {flattenedStyle, themedElement} from '../../test/render';
import {changeText, findByTestID, findByText, press} from '../../test/tree';
import {Card} from '../Card/Card';
import {DropdownMenu} from '../DropdownMenu/DropdownMenu';
import {HoverCard} from '../HoverCard/HoverCard';
import {Popover} from '../Popover/Popover';
import {Selector} from '../Selector/Selector';
import {Text} from '../Text/Text';
import {Tokenizer} from '../Tokenizer/Tokenizer';
import {Tooltip} from '../Tooltip/Tooltip';
import {TopNavMegaMenu} from '../TopNav/TopNavMegaMenu';
import {TopNavMegaMenuItem} from '../TopNav/TopNavMegaMenuItem';
import {MediaTheme} from '../theme/MediaTheme';
import {ASTRYX_THEMES, type AstryxThemeName} from '../theme/generated/themes';
import {LayerProvider} from './LayerProvider';

const WINDOW = {x: 0, y: 0, width: 390, height: 844};
// A phone window; the mega menu's case widens it (its panel floats only on a wide window).
const mockWindow = {width: 390};
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({
    width: mockWindow.width,
    height: 844,
    scale: 3,
    fontScale: 1,
  }),
}));
const ANCHOR = {x: 40, y: 120, width: 120, height: 44};

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;
/**
 * React Native's Jest mocks never call measureInWindow back: every view instance measures here, the layer host as the
 * whole window, anything else as the trigger.
 */
function stubMeasures(tree: ReactTestRenderer): void {
  for (const node of tree.root.findAll(
    candidate =>
      candidate.instance !== null &&
      typeof (candidate.instance as {measureInWindow?: unknown})
        .measureInWindow === 'function',
  )) {
    const rect = node.props.testID === 'astryx-layer-host' ? WINDOW : ANCHOR;
    (node.instance as {measureInWindow: Measure}).measureInWindow = callback =>
      callback(rect.x, rect.y, rect.width, rect.height);
  }
}

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  mockWindow.width = 390;
});

const darkMedia = (node: React.ReactElement) => (
  <MediaTheme mode="dark">{node}</MediaTheme>
);

/** Renders `surface` under a dark MediaTheme (or another theme scope) in an app in `mode` with a LayerProvider, then lays out every view. */
function open(
  surface: React.ReactElement,
  theme: AstryxThemeName,
  inLayer = true,
  interact?: (tree: ReactTestRenderer) => void,
  mode: 'light' | 'dark' = 'light',
  scope: (node: React.ReactElement) => React.ReactElement = darkMedia,
): ReactTestRenderer {
  const themed = scope(surface);
  let tree: ReactTestRenderer | undefined;
  act(() => {
    tree = renderer.create(
      themedElement(
        inLayer ? <LayerProvider id="layers">{themed}</LayerProvider> : themed,
        {theme, mode},
      ),
    );
  });
  const rendered = tree as ReactTestRenderer;
  mounted.push(rendered);
  // Two passes: the trigger's layout presents the surface, the surface's own layout places it.
  for (let pass = 0; pass < 3; pass += 1) {
    stubMeasures(rendered);
    if (pass === 1 && interact) {
      interact(rendered);
    }
    for (const node of rendered.root.findAll(
      candidate =>
        typeof candidate.type === 'string' &&
        typeof candidate.props.onLayout === 'function',
    )) {
      act(() =>
        node.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 240, height: 160}},
        }),
      );
    }
  }
  return rendered;
}

/** Inside a layer host (the surface really is the presented one, not an in-place copy). */
function inHost(node: ReactTestInstance): boolean {
  for (let at: ReactTestInstance | null = node; at; at = at.parent) {
    if (at.props.testID === 'astryx-layer-host') {
      return true;
    }
  }
  return false;
}

/** The host Text node that draws `label` in a layer host (the presented surface, not an in-place copy). */
function labelNode(
  tree: ReactTestRenderer,
  label: string,
  inLayer = true,
): ReactTestInstance {
  const hosts = tree.root.findAll(
    node =>
      (node.type as unknown) === 'Text' &&
      node.children.length > 0 &&
      node.children.every(child => typeof child === 'string') &&
      node.children.join('') === label &&
      inHost(node) === inLayer,
  );
  expect(hosts.length).toBeGreaterThan(0);
  return hosts[hosts.length - 1] as ReactTestInstance;
}

/** The label's colour (the nearest Text ancestor that sets one) and the opaque paint behind it. */
function inkAndPaint(
  node: ReactTestInstance,
  page: string,
): {ink: string; paint: ReturnType<typeof composite>; panel: string} {
  let ink: string | undefined;
  const fills: string[] = [];
  for (let at: ReactTestInstance | null = node; at !== null; at = at.parent) {
    if (typeof at.type !== 'string') {
      continue;
    }
    const style = flattenedStyle(at);
    if (ink === undefined && typeof style.color === 'string') {
      ink = style.color;
    }
    if (
      typeof style.backgroundColor === 'string' &&
      style.backgroundColor !== 'transparent'
    ) {
      fills.push(style.backgroundColor);
    }
  }
  expect(ink).toBeDefined();
  expect(fills.length).toBeGreaterThan(0);
  return {
    ink: ink as string,
    paint: composite(page, ...fills.reverse()),
    panel: fills[fills.length - 1] as string,
  };
}

interface SurfaceCase {
  name: string;
  surface: () => React.ReactElement;
  labels: readonly string[];
  /** Opens the surface once the trigger has laid out (a press, typing). */
  interact?: (tree: ReactTestRenderer) => void;
  /** The window width the surface floats at (default: a phone's). */
  windowWidth?: number;
}

const MENU = (
  <DropdownMenu
    id="m"
    button={{label: 'Flash'}}
    items={[
      {label: 'Auto', icon: 'settings'},
      {label: 'On', icon: 'bell'},
      {label: 'Off', icon: 'info'},
    ]}
    isMenuOpen
  />
);

/** The Selector's control box: the Pressable around its trigger. */
function selectorBox(tree: ReactTestRenderer): ReactTestInstance {
  for (
    let node = findByTestID(tree.root, 's').parent;
    node;
    node = node.parent
  ) {
    if (
      typeof node.type !== 'string' &&
      'onLongPress' in node.props &&
      'hitSlop' in node.props
    ) {
      return node;
    }
  }
  throw new Error('no control box');
}

const CASES: readonly SurfaceCase[] = [
  {name: 'DropdownMenu', surface: () => MENU, labels: ['Auto', 'On', 'Off']},
  {
    name: 'Popover',
    surface: () => (
      <Popover id="p" content={<Text>Timer settings</Text>} isOpen>
        <Text>Timer</Text>
      </Popover>
    ),
    labels: ['Timer settings'],
  },
  {
    name: 'HoverCard',
    surface: () => (
      <HoverCard id="h" content={<Text>Taken at noon</Text>} isOpen>
        <Text>Photo</Text>
      </HoverCard>
    ),
    labels: ['Taken at noon'],
  },
  {
    name: 'Tooltip',
    surface: () => (
      <Tooltip id="t" content="Switch camera" isDefaultOpen>
        <Text>Flip</Text>
      </Tooltip>
    ),
    labels: ['Switch camera'],
  },
  {
    name: 'DropdownMenuSubMenu',
    surface: () => (
      <DropdownMenu
        id="m"
        button={{label: 'More'}}
        items={[{label: 'Timer', items: [{label: '3 seconds'}]}]}
        isMenuOpen
      />
    ),
    interact: tree => press(findByText(tree.root, 'Timer')),
    labels: ['Timer', '3 seconds'],
  },
  {
    name: 'Selector',
    surface: () => (
      <Selector
        id="s"
        label="Grid"
        options={[
          {value: 'off', label: 'No grid'},
          {value: 'thirds', label: 'Thirds'},
        ]}
        onChange={() => undefined}
      />
    ),
    interact: tree => act(() => selectorBox(tree).props.onPress?.()),
    labels: ['No grid', 'Thirds'],
  },
  {
    name: 'Tokenizer',
    surface: () => (
      <Tokenizer
        id="k"
        label="People"
        searchSource={{
          search: () => [
            {id: '1', label: 'Sam Rivera'},
            {id: '2', label: 'Ana Silva'},
          ],
        }}
        value={[]}
        onChange={() => undefined}
        debounceMs={0}
        presentation="popover"
      />
    ),
    interact: tree => {
      const field = findByTestID(tree.root, 'k');
      act(() => field.props.onFocus());
      changeText(field, 'a');
    },
    labels: ['Sam Rivera', 'Ana Silva'],
  },
  {
    name: 'TopNavMegaMenu',
    surface: () => (
      <TopNavMegaMenu
        id="mega"
        label="Modes"
        items={
          <>
            <TopNavMegaMenuItem title="Portrait" />
            <TopNavMegaMenuItem title="Night" />
          </>
        }
      />
    ),
    interact: tree => press(findByTestID(tree.root, 'mega')),
    windowWidth: 1024,
    labels: ['Portrait', 'Night'],
  },
];

const THEMES = ASTRYX_THEMES.map(entry => entry.name);
const MODES = ['light', 'dark'] as const;
const THEMES_AND_MODES = THEMES.flatMap(theme =>
  MODES.map(mode => [theme, mode] as const),
);
/** The app's page colour under `theme` in `mode` (what a translucent panel would show through to). */
const pageOf = (theme: AstryxThemeName, mode: 'light' | 'dark' = 'light') =>
  ASTRYX_THEMES.find(item => item.name === theme)!.theme[mode]!.color
    .backgroundBody as string;

for (const look of ['ios', 'android', 'web'] as const) {
  describe(`floating surfaces under a dark MediaTheme (${look} look)`, () => {
    useMenuLook(look);

    for (const surfaceCase of CASES) {
      it.each(THEMES_AND_MODES)(
        `${surfaceCase.name}: every label reaches 4.5:1 on the paint behind it (%s, %s app)`,
        (theme, mode) => {
          const page = pageOf(theme, mode);
          mockWindow.width = surfaceCase.windowWidth ?? 390;
          const tree = open(
            surfaceCase.surface(),
            theme,
            true,
            surfaceCase.interact,
            mode,
          );
          for (const label of surfaceCase.labels) {
            const node = labelNode(tree, label);
            const {ink, paint} = inkAndPaint(node, page);
            const contrast = contrastOver(ink, paint);
            // The label and its ratio in the failure message.
            expect([
              label,
              contrast >= 4.5 ? 'ok' : contrast.toFixed(2),
            ]).toEqual([label, 'ok']);
          }
        },
      );
    }
  });
}

describe('a drawn menu in a layer draws as the same menu drawn in place under that MediaTheme', () => {
  for (const look of ['ios', 'android'] as const) {
    describe(`${look} look`, () => {
      useMenuLook(look);

      it.each(THEMES)('panel and label colours (%s)', theme => {
        const page = pageOf(theme);
        const layered = open(MENU, theme);
        expect(inHost(findByTestID(layered.root, 'm-menu-surface'))).toBe(true);
        const inLayer = inkAndPaint(labelNode(layered, 'Auto'), page);
        const inPlace = inkAndPaint(
          labelNode(open(MENU, theme, false), 'Auto', false),
          page,
        );
        expect({ink: inLayer.ink, panel: inLayer.panel}).toEqual({
          ink: inPlace.ink,
          panel: inPlace.panel,
        });
      });
    });
  }
});

describe('a drawn menu inside a component token scope (a Card variant) draws as the same menu drawn in place', () => {
  useMenuLook('android');
  const VARIANTS = ['default', 'muted', 'blue', 'yellow', 'red'] as const;
  const inCard =
    (variant: (typeof VARIANTS)[number]) => (node: React.ReactElement) => (
      <Card variant={variant}>{node}</Card>
    );

  for (const variant of VARIANTS) {
    it.each(THEMES_AND_MODES)(
      `Card variant ${variant}: panel and label colours (%s, %s app)`,
      (theme, mode) => {
        const page = pageOf(theme, mode);
        const layered = open(
          MENU,
          theme,
          true,
          undefined,
          mode,
          inCard(variant),
        );
        expect(inHost(findByTestID(layered.root, 'm-menu-surface'))).toBe(true);
        const inLayer = inkAndPaint(labelNode(layered, 'Auto'), page);
        const inPlace = inkAndPaint(
          labelNode(
            open(MENU, theme, false, undefined, mode, inCard(variant)),
            'Auto',
            false,
          ),
          page,
        );
        expect({ink: inLayer.ink, panel: inLayer.panel}).toEqual({
          ink: inPlace.ink,
          panel: inPlace.panel,
        });
      },
    );
  }
});
