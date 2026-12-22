// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The library's system menu host over the platform's view: the Astryx icon table (`SF_SYMBOL_DEFAULTS` from
 * `SYMBOL_NAMES`, one table with the Symbols engine), its audit against upstream's SF_SYMBOLS, and a library
 * DropdownMenu rendering through the host.
 */
import fs from 'fs';
import path from 'path';
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {toNativeMenu} from '../../../platform/src/host';
import {
  resetPlatformForTesting,
  setViewRegisteredForTesting,
  SYSTEM_MENU_COMPONENT_NAME,
} from '../../../platform/src/testing/index';
import {DropdownMenu} from '../../DropdownMenu/DropdownMenu';
import {SYMBOL_NAMES} from '../capabilities/symbolNames';
import {SystemMenuProvider} from '../systemMenu';
import {createAstryxSystemMenuHost, SF_SYMBOL_DEFAULTS} from './systemMenuHost';

jest.mock('../../../platform/src/specs/AstryxSystemMenuNativeComponent', () => {
  const ReactMock = jest.requireActual('react');
  const Native = ReactMock.forwardRef((props: object, ref: unknown) =>
    ReactMock.createElement(
      'AstryxSystemMenu',
      {...props, ref},
      (props as {children?: unknown}).children,
    ),
  );
  return {
    __esModule: true,
    default: Native,
    Commands: {presentMenu: jest.fn(), dismissMenu: jest.fn()},
  };
});

afterEach(() => {
  jest.restoreAllMocks();
  resetPlatformForTesting();
});

describe('the Astryx symbol table', () => {
  it('is the library’s SYMBOL_NAMES (one table with the Symbols engine); names without a faithful symbol map to no image', () => {
    const library = Object.fromEntries(
      Object.entries(SYMBOL_NAMES).map(([icon, names]) => [
        icon,
        names.ios ? names.ios.name : '',
      ]),
    );
    expect(SF_SYMBOL_DEFAULTS).toEqual(library);
    expect(Object.keys(SF_SYMBOL_DEFAULTS).length).toBeGreaterThan(20);
    expect(SF_SYMBOL_DEFAULTS.checkDouble).toBe('');
  });

  // Upstream's table is a vendored copy (upstream/); a checkout without it (the open repository reads Core from its
  // workspace) skips the audit.
  const upstreamDefaults = path.resolve(
    __dirname,
    '../../../upstream/native/src/icons/defaults.ts',
  );
  (fs.existsSync(upstreamDefaults) ? it : it.skip)(
    'on core’s names it differs from upstream SF_SYMBOLS only where upstream disagrees with the theme masks (M2 audit)',
    () => {
      const source = fs.readFileSync(upstreamDefaults, 'utf8');
      const block = /const SF_SYMBOLS[^{]*\{([^}]*)\}/.exec(source)?.[1] ?? '';
      const upstream: Record<string, string> = Object.fromEntries(
        [...block.matchAll(/(\w+):\s*'([^']+)'/g)].map(match => [
          match[1],
          match[2],
        ]),
      );
      const differences = Object.keys(upstream)
        .filter(
          icon => upstream[icon] !== (SF_SYMBOL_DEFAULTS[icon] || undefined),
        )
        .map(icon => [
          icon,
          upstream[icon],
          SF_SYMBOL_DEFAULTS[icon] || undefined,
        ]);
      expect(differences).toEqual([
        ['checkDouble', 'checkmark.message', undefined],
        ['stop', 'stop.fill', 'stop'],
      ]);
    },
  );

  it('maps Astryx icon names on the way to the native menu: stop outlined, archive → archivebox, additions included, no faithful glyph → no image', () => {
    const json = toNativeMenu(
      {
        title: 'Actions',
        children: [
          {type: 'action', id: 'stop', title: 'Stop', icon: 'stop'},
          {
            type: 'action',
            id: 'archive',
            title: 'Archive project',
            icon: 'archive',
          },
          {type: 'action', id: 'trash', title: 'Delete', icon: 'trash'},
          {type: 'action', id: 'reply', title: 'Reply', icon: 'reply'},
          {type: 'action', id: 'a', title: 'Mark read', icon: 'checkDouble'},
          {type: 'action', id: 'b', title: 'More', icon: 'moreVertical'},
        ],
      },
      SF_SYMBOL_DEFAULTS,
    );
    expect(
      json.children.map(child => ('image' in child ? child.image : undefined)),
    ).toEqual([
      'stop',
      'archivebox',
      'trash',
      'arrowshape.turn.up.left',
      undefined,
      undefined,
    ]);
  });
});

describe('the host', () => {
  it('through SystemMenuProvider a library DropdownMenu renders its trigger inside the native view, app symbols over the Astryx table', () => {
    jest.replaceProperty(require('react-native').Platform, 'OS', 'ios');
    setViewRegisteredForTesting(SYSTEM_MENU_COMPONENT_NAME, true);
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <SystemMenuProvider
          host={createAstryxSystemMenuHost({
            'app:share': 'square.and.arrow.up',
          })}>
          <DropdownMenu
            id="m"
            button={{label: 'Actions'}}
            items={[
              {label: 'Share', icon: 'app:share'},
              {label: 'Delete', variant: 'destructive', icon: 'trash'},
            ]}
          />
        </SystemMenuProvider>,
        {createNodeMock: () => ({})},
      );
    });
    const [native] = tree.root.findAll(
      node => String(node.type) === 'AstryxSystemMenu',
    );
    expect(native?.props.trigger).toBe('tap');
    expect(JSON.parse(native?.props.menu)).toEqual({
      title: 'Actions',
      children: [
        {t: 'action', id: 'm.0', title: 'Share', image: 'square.and.arrow.up'},
        {
          t: 'action',
          id: 'm.1',
          title: 'Delete',
          destructive: true,
          image: 'trash',
        },
      ],
    });
    act(() => tree.unmount());
  });
});
