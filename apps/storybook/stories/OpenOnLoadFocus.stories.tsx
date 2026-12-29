// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file OpenOnLoadFocus.stories.tsx
 * @input Core overlays, each open on load, or closed with `globals=start:closed`
 * @output Fixtures for the focus ring before any input
 * @position Prototype evidence for interaction-modality INV1
 */

import {useState, type ReactNode} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {AlertDialog} from '../../../packages/core/src/AlertDialog';
import {BottomSheet} from '../../../packages/core/src/BottomSheet';
import {Button} from '../../../packages/core/src/Button';
import {Dialog, DialogHeader} from '../../../packages/core/src/Dialog';
import {Drawer} from '../../../packages/core/src/Drawer';
import {
  DropdownMenu,
  DropdownMenuItem,
} from '../../../packages/core/src/DropdownMenu';
import {Lightbox} from '../../../packages/core/src/Lightbox';
import {MobileNav} from '../../../packages/core/src/MobileNav';
import {Popover} from '../../../packages/core/src/Popover';
import {TextInput} from '../../../packages/core/src/TextInput';

const meta: Meta = {
  title: 'a11y/Open on load focus',
  tags: ['no-visual'],
};

export default meta;

type OpenState = [boolean, (isOpen: boolean) => void];

function Fixture({children}: {children: (state: OpenState) => ReactNode}) {
  const [isOpen, setIsOpen] = useState(
    () => !new URLSearchParams(location.search).has('closed'),
  );
  // Lets a test close a layer without a key or a pointer press.
  Object.assign(window, {setLayerOpen: setIsOpen});
  return (
    <>
      <Button label="Open" onClick={() => setIsOpen(true)} />
      {children([isOpen, setIsOpen])}
    </>
  );
}

function storyOf(children: (state: OpenState) => ReactNode): StoryObj {
  return {render: () => <Fixture>{children}</Fixture>};
}

export const Controls = storyOf(([isOpen, setIsOpen]) => (
  <Dialog isOpen={isOpen} onOpenChange={setIsOpen} aria-label="Welcome">
    <p>Your workspace is ready.</p>
    <Button label="Close" onClick={() => setIsOpen(false)} />{' '}
    <Button label="Continue" onClick={() => setIsOpen(false)} />
  </Dialog>
));

/** The Dialog mounts with the press, so nothing tracked that press. */
export const MountedOpen: StoryObj = {
  render: function MountedOpenStory() {
    const [isOpen, setIsOpen] = useState(false);
    Object.assign(window, {setLayerOpen: setIsOpen});
    return (
      <>
        <button type="button" onClick={() => setIsOpen(true)}>
          Open
        </button>
        {isOpen && (
          <Dialog isOpen onOpenChange={setIsOpen} aria-label="Welcome">
            <Button label="Close" onClick={() => setIsOpen(false)} />
          </Dialog>
        )}
      </>
    );
  },
};

export const Header = storyOf(([isOpen, setIsOpen]) => (
  <Dialog isOpen={isOpen} onOpenChange={setIsOpen}>
    <DialogHeader title="Welcome" onOpenChange={setIsOpen} />
    <Button label="Continue" onClick={() => setIsOpen(false)} />
  </Dialog>
));

export const Field = storyOf(([isOpen, setIsOpen]) => (
  <Dialog isOpen={isOpen} onOpenChange={setIsOpen}>
    <DialogHeader title="Sign in" onOpenChange={setIsOpen} />
    <TextInput label="Name" value="" onChange={() => {}} hasAutoFocus />
  </Dialog>
));

export const NativeField = storyOf(([isOpen, setIsOpen]) => (
  <Dialog isOpen={isOpen} onOpenChange={setIsOpen} aria-label="Sign in">
    <TextInput label="Name" value="" onChange={() => {}} />
    <Button label="Close" onClick={() => setIsOpen(false)} />
  </Dialog>
));

export const Alert = storyOf(([isOpen, setIsOpen]) => (
  <AlertDialog
    isOpen={isOpen}
    onOpenChange={setIsOpen}
    title="Delete item?"
    description="This action cannot be undone."
    actionLabel="Delete"
    onAction={() => setIsOpen(false)}
  />
));

export const PopoverLayer = storyOf(([isOpen, setIsOpen]) => (
  <Popover
    isOpen={isOpen}
    onOpenChange={setIsOpen}
    label="Filters"
    content={<Button label="Apply" onClick={() => setIsOpen(false)} />}>
    <Button label="Filters" />
  </Popover>
));

export const Menu = storyOf(([isOpen, setIsOpen]) => (
  <DropdownMenu
    isMenuOpen={isOpen}
    onOpenChange={setIsOpen}
    button={{label: 'Actions'}}>
    <DropdownMenuItem label="Rename" />
    <DropdownMenuItem label="Archive" />
  </DropdownMenu>
));

export const Sheet = storyOf(([isOpen, setIsOpen]) => (
  <BottomSheet isOpen={isOpen} onOpenChange={setIsOpen} label="Details">
    <Button label="Done" onClick={() => setIsOpen(false)} />
  </BottomSheet>
));

export const DrawerLayer = storyOf(([isOpen, setIsOpen]) => (
  <Drawer isOpen={isOpen} onOpenChange={setIsOpen} label="Details">
    <Button label="Done" onClick={() => setIsOpen(false)} />
  </Drawer>
));

export const Nav = storyOf(([isOpen, setIsOpen]) => (
  <MobileNav isOpen={isOpen} onOpenChange={setIsOpen}>
    <Button label="Home" />
  </MobileNav>
));

export const Viewer = storyOf(([isOpen, setIsOpen]) => (
  <Lightbox
    isOpen={isOpen}
    onOpenChange={setIsOpen}
    media={{
      src: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="teal"/></svg>',
      alt: 'Teal',
    }}
  />
));
