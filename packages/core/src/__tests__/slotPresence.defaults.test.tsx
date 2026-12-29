// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file slotPresence.defaults.test.tsx
 * @input Button, ToggleButton, MoreMenu, ChatSendButton, CommandPalette,
 *   CommandPaletteFooter, TopNav, Layout, SideNavCollapseButton and
 *   ResizeHandle slots that stand in for a default
 * @output Proves an empty slot value shows the same default as an omitted slot
 * @position Tests for `architecture:react-component-runtime` INV16
 *
 * A slot that replaces a default (an icon, a label, key hints, `children`)
 * keeps that default for `null`, `false`, `true` and `''`, exactly as when the
 * slot is omitted: the shared `isRenderable` test, not `??`, decides.
 */

import {beforeAll, describe, it, expect} from 'vitest';
import {cleanup, render} from '@testing-library/react';
import type {ReactNode} from 'react';
import {Button} from '../Button/Button';
import {ToggleButton} from '../ToggleButton/ToggleButton';
import {MoreMenu} from '../MoreMenu/MoreMenu';
import {ChatSendButton} from '../Chat/ChatSendButton';
import {CommandPalette} from '../CommandPalette/CommandPalette';
import {CommandPaletteFooter} from '../CommandPalette/CommandPaletteFooter';
import {createStaticSource} from '../Typeahead/createStaticSource';
import {TopNav} from '../TopNav/TopNav';
import {Layout} from '../Layout/Layout';
import {SideNavCollapseButton} from '../SideNav/SideNavCollapseButton';
import {ResizeHandle} from '../Resizable/ResizeHandle';
import {useResizable} from '../Resizable/useResizable';

// jsdom does not implement showModal/close on <dialog>; CommandPalette uses them.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal ||= function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close ||= function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});

const EMPTY_VALUES = [
  ['null', null],
  ['false', false],
  ['true', true],
  ['an empty string', ''],
] as const;

const source = createStaticSource([{id: 'home', label: 'Home'}]);

function Handle({children}: {children?: ReactNode}) {
  const region = useResizable({defaultSize: 200, minSize: 100, maxSize: 400});
  return (
    <ResizeHandle resizable={region.props} label="Resize">
      {children}
    </ResizeHandle>
  );
}

const collapsible = {isCollapsed: false, onCollapsedChange: () => {}};

/** One slot: its name, and how to render it with a value (`undefined` omits it). */
type SlotCase = [string, (value?: ReactNode) => ReactNode];

const SLOTS: ReadonlyArray<SlotCase> = [
  ['Button children', value => <Button label="Save">{value}</Button>],
  [
    'ToggleButton children',
    value => <ToggleButton label="Bold">{value}</ToggleButton>,
  ],
  [
    'MoreMenu icon',
    value => (
      <MoreMenu
        label="More"
        icon={value}
        items={[{label: 'Rename', onClick: () => {}}]}
      />
    ),
  ],
  [
    'ChatSendButton stopIcon',
    value => <ChatSendButton isStopShown stopIcon={value} />,
  ],
  [
    'CommandPaletteFooter children',
    value => <CommandPaletteFooter>{value}</CommandPaletteFooter>,
  ],
  [
    'CommandPalette footer',
    value => (
      <CommandPalette
        isOpen
        onOpenChange={() => {}}
        searchSource={source}
        footer={value}
      />
    ),
  ],
  [
    'TopNav startContent',
    value => (
      <TopNav startContent={value}>
        <span>Brand</span>
      </TopNav>
    ),
  ],
  [
    'Layout content',
    value => (
      <Layout content={value}>
        <span>Page</span>
      </Layout>
    ),
  ],
  [
    'SideNavCollapseButton children',
    value => (
      <SideNavCollapseButton collapsible={collapsible}>
        {value}
      </SideNavCollapseButton>
    ),
  ],
  ['ResizeHandle children', value => <Handle>{value}</Handle>],
];

/** The page's markup, with React's generated ids made stable across mounts. */
function markup(node: ReactNode): string {
  render(<>{node}</>);
  const html = document.body.innerHTML.replace(
    /_r_[0-9a-z]+_|[«:]r[0-9a-z]+[»:]/g,
    'ID',
  );
  cleanup();
  return html;
}

describe('a slot that replaces a default keeps it for empty values (INV16)', () => {
  for (const [name, renderSlot] of SLOTS) {
    describe(name, () => {
      it.each(EMPTY_VALUES)(
        'shows the default for %s, as when omitted',
        (_, value) => {
          expect(markup(renderSlot(value))).toBe(markup(renderSlot(undefined)));
        },
      );

      it('shows content in place of the default', () => {
        expect(markup(renderSlot(<span>Custom</span>))).not.toBe(
          markup(renderSlot(undefined)),
        );
      });
    });
  }
});
