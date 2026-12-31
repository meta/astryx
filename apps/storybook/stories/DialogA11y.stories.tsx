// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file DialogA11y.stories.tsx
 * @input Uses Dialog's shared modal-dialog state inventory and render map, and
 *   AlertDialog for the last-input focus fixture
 * @output One checked-in browser reproduction story for every bound state, plus
 *   PointerFocusVisibility, OpenOnLoad and OpenOnHydration
 * @position Stable real-browser fixtures required by AST-009 FR30 and AST-021.
 *
 * PointerFocusVisibility, OpenOnLoad and OpenOnHydration are the fixtures
 * outside that inventory: they back Dialog.a11y.browser.spec.ts, the Chromium
 * and WebKit proof that the focus moves of Dialog and the other layers follow
 * the last input (interaction-modality INV1).
 *
 * SYNC: A new row in Dialog.a11y.states.ts needs a named export here. The
 * Chromium binding catches a missing or renamed story by its stable storyId.
 */

import {useRef, useState} from 'react';
import {hydrateRoot} from 'react-dom/client';
import {renderToString} from 'react-dom/server';
import type {Meta, StoryObj} from '@storybook/react';
import {AlertDialog} from '../../../packages/core/src/AlertDialog';
import {Button} from '../../../packages/core/src/Button';
import {Dialog} from '../../../packages/core/src/Dialog';
import {Drawer} from '../../../packages/core/src/Drawer';
import {DropdownMenu} from '../../../packages/core/src/DropdownMenu';
import {Lightbox} from '../../../packages/core/src/Lightbox';
import {MobileNav} from '../../../packages/core/src/MobileNav';
import {Popover} from '../../../packages/core/src/Popover';
import {Selector} from '../../../packages/core/src/Selector';
import {TextInput} from '../../../packages/core/src/TextInput';
import {DIALOG_MODAL_BINDING_STATES} from '../../../packages/core/src/Dialog/__tests__/Dialog.a11y.states';
import {renderDialogModalState} from '../../../packages/core/src/Dialog/__tests__/Dialog.a11y.renders';

function storyFor(id: string): StoryObj {
  const state = DIALOG_MODAL_BINDING_STATES.find(
    candidate => candidate.id === id,
  );
  if (state == null) {
    throw new Error(`no Dialog modal binding state "${id}"`);
  }
  return {
    name: state.id,
    render: () => renderDialogModalState(state),
  };
}

const meta: Meta = {
  title: 'a11y/Dialog modal pattern',
  tags: ['no-visual'],
  parameters: {
    docs: {
      description: {
        component:
          'Stable browser states for Dialog’s shared modal-dialog accessibility contract. They are exercised interactively rather than used as visual baselines.',
      },
    },
  },
};

export default meta;

export const LabelledDescribedDefaultTitle = storyFor(
  'labelled-described-default-title',
);
export const ExplicitDescendantFocus = storyFor('explicit-descendant-focus');
export const ConditionalContentFocusRestoration = storyFor(
  'conditional-content-focus-restoration',
);
export const NoFocusableContent = storyFor('no-focusable-content');

/**
 * An AlertDialog opened from a button WebKit focuses on click. WebKit leaves a
 * plain clicked button unfocused, so the explicit `tabIndex` is what lets both
 * engines show where focus returns after a pointer close.
 */
export const PointerFocusVisibility: StoryObj = {
  render: function PointerFocusVisibilityStory() {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <button type="button" tabIndex={0} onClick={() => setIsOpen(true)}>
          Delete item
        </button>
        <AlertDialog
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          title="Delete item?"
          description="This action cannot be undone."
          actionLabel="Delete"
          onAction={() => setIsOpen(false)}
        />
      </>
    );
  },
};

type OpenOnLoadArgs = {
  content:
    | 'actions'
    | 'field'
    | 'alert'
    | 'popover'
    | 'sheet'
    | 'lightbox'
    | 'drawer'
    | 'nav'
    | 'menu'
    | 'selector';
  isOpenOnLoad: boolean;
  variant: 'standard' | 'fullscreen';
};

/** A layer the page opens. Its first focus lands on a control, not a title. */
export const OpenOnLoad: StoryObj<OpenOnLoadArgs> = {
  args: {content: 'actions', isOpenOnLoad: true, variant: 'standard'},
  render: function OpenOnLoadStory({content, isOpenOnLoad, variant}) {
    const [isOpen, setIsOpen] = useState(isOpenOnLoad);
    const close = () => setIsOpen(false);
    const openButton = <Button label="Open" onClick={() => setIsOpen(true)} />;
    const actions = (
      <>
        <Button label="Close" tooltip="Discards the draft" onClick={close} />
        <Button label="Invite" onClick={close} />
      </>
    );
    if (content === 'popover' || content === 'sheet') {
      return (
        <Popover
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          label="Invite teammates"
          presentation={content === 'sheet' ? 'bottom-sheet' : 'popover'}
          content={actions}>
          {openButton}
        </Popover>
      );
    }
    // These two open from their own trigger.
    if (content === 'menu') {
      return (
        <DropdownMenu
          button={{label: 'Open'}}
          items={[{label: 'Close', onClick: () => {}}]}
        />
      );
    }
    if (content === 'selector') {
      return (
        <Selector
          label="Open"
          variant="ghost"
          hasSearch
          options={[{label: 'Close', value: 'close'}]}
          onChange={() => {}}
        />
      );
    }
    return (
      <>
        {openButton}
        {content === 'drawer' ? (
          <Drawer isOpen={isOpen} onOpenChange={setIsOpen} label="Invite">
            <Button label="Close" onClick={close} data-autofocus />
            <Button label="Invite" onClick={close} />
          </Drawer>
        ) : content === 'nav' ? (
          <MobileNav isOpen={isOpen} onOpenChange={setIsOpen}>
            {actions}
          </MobileNav>
        ) : content === 'alert' ? (
          <AlertDialog
            isOpen={isOpen}
            onOpenChange={setIsOpen}
            title="Delete item?"
            description="This action cannot be undone."
            actionLabel="Delete"
            onAction={close}
          />
        ) : content === 'lightbox' ? (
          <Lightbox
            isOpen={isOpen}
            onOpenChange={setIsOpen}
            media={{
              src: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"/>',
              alt: 'Forest path',
            }}
          />
        ) : (
          <Dialog
            isOpen={isOpen}
            onOpenChange={setIsOpen}
            aria-label="Invite teammates"
            variant={variant}>
            {content === 'field' && (
              <TextInput label="Email" value="" onChange={() => {}} />
            )}
            {actions}
          </Dialog>
        )}
      </>
    );
  },
};

const hydratedLayer = (
  <Dialog isOpen onOpenChange={() => {}} aria-label="Invite teammates">
    <Button label="Close" />
  </Dialog>
);

/** Server markup that waits for its script: no Astryx code runs before Hydrate. */
export const OpenOnHydration: StoryObj = {
  render: function OpenOnHydrationStory() {
    const hostRef = useRef<HTMLDivElement>(null);
    const [html] = useState(() => renderToString(hydratedLayer));
    const [errors, setErrors] = useState(0);
    return (
      <>
        <button
          type="button"
          onClick={() => {
            if (hostRef.current != null) {
              hydrateRoot(hostRef.current, hydratedLayer, {
                onRecoverableError: () => setErrors(count => count + 1),
              });
            }
          }}>
          Hydrate
        </button>
        <output data-errors={errors} />
        <div ref={hostRef} dangerouslySetInnerHTML={{__html: html}} />
      </>
    );
  },
};
