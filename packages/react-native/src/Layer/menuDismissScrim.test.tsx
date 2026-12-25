// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * M1 regression 4: with a menu open, a tap outside it closed the menu *and* activated the row under the finger
 * (reproduced with the doc site's Android category DropdownMenu; iOS's native UIMenu shows the same tap-through). A
 * native menu swallows its dismiss tap. M1 fixed it with a menu-only scrim; the LayerProvider's dismiss shield (R13,
 * dismissShield.test.tsx) supersedes it for every outside-dismissed surface: it takes the responder for any touch outside
 * the layers (the root still tells the menu to close), so nothing under it sees the tap. These are M1's cases against
 * the shield; a popover's light dismiss now swallows too. Responder-model and tree facts only.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {finger} from '../../test/responder';
import {findByTestID, queryByTestID} from '../../test/tree';
import {DropdownMenu} from '../DropdownMenu/DropdownMenu';
import {Item} from '../Item/Item';
import {Popover} from '../Popover/Popover';
import {LayerProvider} from './LayerProvider';

jest.useFakeTimers();

const scrim = (tree: ReactTestRenderer) =>
  queryByTestID(tree.root, 'astryx-layer-dismiss-shield');

function Screen({
  open,
  onOpenChange,
  onRow,
}: {
  open: boolean;
  onOpenChange: (next: boolean) => void;
  onRow: () => void;
}) {
  return (
    <LayerProvider id="layers">
      <Item id="row" label="IconButton" onClick={onRow} />
      <DropdownMenu
        id="menu"
        items={[{label: 'Chat', onClick: () => undefined}]}
        button={{label: 'Category'}}
        isMenuOpen={open}
        onOpenChange={onOpenChange}
      />
    </LayerProvider>
  );
}

describe('a menu swallows the tap that dismisses it', () => {
  it('while a DropdownMenu is open the dismiss shield fills the layer host under its surface; closed, there is none', () => {
    const closed = renderWithTheme(
      <Screen
        open={false}
        onOpenChange={() => undefined}
        onRow={() => undefined}
      />,
    );
    expect(scrim(closed)).toBeNull();
    act(() => closed.unmount());
    const open = renderWithTheme(
      <Screen open onOpenChange={() => undefined} onRow={() => undefined} />,
    );
    const node = scrim(open)!;
    expect(node).not.toBeNull();
    expect(flattenedStyle(node)).toMatchObject({
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      end: 0,
    });
    expect(node.props.onStartShouldSetResponder()).toBe(true);
    // The layer host's first drawn child (above the app content, under every layer the menu presents).
    const host = findByTestID(open.root, 'astryx-layer-host');
    expect(
      host.findAll(
        child => typeof child.type === 'string' && child !== host,
      )[0],
    ).toBe(node);
    act(() => open.unmount());
  });

  it('a tap outside lands on the shield: the menu closes and the row under it does not activate', () => {
    const onRow = jest.fn();
    const onOpenChange = jest.fn();
    const tree = renderWithTheme(
      <Screen open onOpenChange={onOpenChange} onRow={onRow} />,
    );
    const f = finger(scrim(tree)!, 40, 40, 0);
    expect(f.responder()).toBe(scrim(tree));
    // Timers advance inside act: the open menu's state (its first-frame hold's bounded fallback) updates on them.
    act(() => jest.advanceTimersByTime(50));
    f.release();
    act(() => jest.advanceTimersByTime(400));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onRow).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it('a popover’s light dismiss is swallowed as well (R13 supersedes M1’s pass-through popover)', () => {
    const tree = renderWithTheme(
      <LayerProvider>
        <Popover
          id="p"
          content="Details"
          isOpen
          onOpenChange={() => undefined}
          isModal={false}>
          <Item id="row" label="Row" />
        </Popover>
      </LayerProvider>,
    );
    expect(scrim(tree)).not.toBeNull();
    act(() => tree.unmount());
  });
});
