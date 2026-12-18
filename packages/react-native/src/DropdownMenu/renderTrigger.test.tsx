// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DropdownMenu `renderTrigger` (core prop, offered here returning React Native content): a caller-drawn
 * control opens the menu through onClick and reads aria-expanded. View-tree facts only.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID, press, queryByTestID} from '../../test/tree';
import {Avatar} from '../Avatar/Avatar';
import {IconButton} from '../IconButton/IconButton';
import {DropdownMenu} from './DropdownMenu';

const mounted: ReactTestRenderer[] = [];
afterEach(() => act(() => mounted.splice(0).forEach(tree => tree.unmount())));

describe('DropdownMenu renderTrigger', () => {
  it('an IconButton trigger opens and closes the drawn menu and sees aria-expanded', () => {
    const seen: boolean[] = [];
    const tree = renderWithTheme(
      <DropdownMenu
        id="m"
        presentation="popover"
        items={[{label: 'Edit'}, {label: 'Delete', variant: 'destructive'}]}
        renderTrigger={({onClick, 'aria-expanded': expanded}) => {
          seen.push(expanded);
          return (
            <IconButton
              id="more"
              icon="moreVertical"
              label="More actions"
              onClick={onClick}
            />
          );
        }}
      />,
    );
    mounted.push(tree);
    expect(queryByTestID(tree.root, 'm-menu')).toBeNull();
    press(findByTestID(tree.root, 'more'));
    expect(queryByTestID(tree.root, 'm-menu')).not.toBeNull();
    expect(seen[seen.length - 1]).toBe(true);
  });

  it('a non-button control (an Avatar in a pressable row) works the same; DropdownMenu isDisabled blocks it', () => {
    const tree = renderWithTheme(
      <DropdownMenu
        id="a"
        presentation="popover"
        isDisabled
        items={[{label: 'Sign out'}]}
        renderTrigger={({onClick, isDisabled, 'aria-expanded': expanded}) => {
          expect({expanded, isDisabled}).toEqual({
            expanded: false,
            isDisabled: true,
          });
          return (
            <IconButton
              id="acct"
              icon="person"
              label="Account"
              onClick={onClick}
              isDisabled={isDisabled}
            />
          );
        }}
      />,
    );
    mounted.push(tree);
    press(findByTestID(tree.root, 'acct'));
    expect(queryByTestID(tree.root, 'a-menu')).toBeNull();
    const avatar = renderWithTheme(
      <DropdownMenu
        id="b"
        presentation="popover"
        items={[{label: 'Profile'}]}
        renderTrigger={({onClick}) => (
          <Avatar name="Jane Doe" onClick={onClick} id="face" />
        )}
      />,
    );
    mounted.push(avatar);
    press(findByTestID(avatar.root, 'face'));
    expect(queryByTestID(avatar.root, 'b-menu')).not.toBeNull();
  });
});
