// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file FocusReturnInFrameA11y.stories.tsx
 * @input Uses Dialog, Drawer, BottomSheet, BottomSheetSwitcher, Button and
 *   VStack from core, and React portals
 * @output Fixtures for where focus goes when a layer closes: a Dialog, a
 *   Drawer, a BottomSheet and a BottomSheetSwitcher flow in a same-origin
 *   iframe that a control in the page opens, a Dialog that mounts open in the
 *   frame, and a same-document switcher flow without its scrim whose step
 *   field focuses itself as the flow opens.
 * @position The reproduction path for the focus-return evidence on the
 *   overlay family (`docs/families/overlay-dismissal.md`): a browser claim is
 *   checked against a checked-in story, not a page a test builds and throws
 *   away.
 *
 * In each frame story, Open review in the page opens a layer in the iframe
 * whose Search field takes focus as it opens. Closing the layer with Escape
 * returns focus to Open review. In the same-document story, Start search
 * opens a flow whose Search field mounts as the flow opens; closing it with
 * Done returns focus to Start search.
 *
 * SYNC: Specs and card stills navigate to these story ids and find the frame
 *   and the controls by name. Nothing at compile time catches a rename.
 */

import {
  useCallback,
  useState,
  type ReactNode,
  type SyntheticEvent,
} from 'react';
import {createPortal} from 'react-dom';
import * as stylex from '@stylexjs/stylex';
import type {Meta, StoryObj} from '@storybook/react';
import {BottomSheet, BottomSheetSwitcher} from '@astryxdesign/core/BottomSheet';
import {Button} from '@astryxdesign/core/Button';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Drawer} from '@astryxdesign/core/Drawer';
import {VStack} from '@astryxdesign/core/Layout';

const meta: Meta = {
  title: 'a11y/Focus return in a frame',
  // These fixtures are driven, not photographed: what is under test is where
  // focus goes, which no frame of the page shows.
  tags: ['no-visual'],
};

export default meta;

const styles = stylex.create({
  frame: {
    width: 560,
    height: 400,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'currentColor',
  },
});

const FRAME_DOCUMENT = '<!doctype html><html><head></head><body></body></html>';

/** Copy the page's style sheets into a second document, as an app does. */
function adoptPageStyles(target: Document) {
  for (const sheet of Array.from(document.styleSheets)) {
    // A sheet from another origin cannot be read, so only that one is skipped.
    if (
      sheet.href != null &&
      new URL(sheet.href).origin !== window.location.origin
    ) {
      continue;
    }
    const style = target.createElement('style');
    style.textContent = Array.from(sheet.cssRules, rule => rule.cssText).join(
      '\n',
    );
    target.head.append(style);
  }
}

/** A same-origin iframe that renders `children` into its body. */
function Frame({children}: {children: ReactNode}) {
  const [body, setBody] = useState<HTMLElement | null>(null);
  const handleLoad = useCallback((event: SyntheticEvent<HTMLIFrameElement>) => {
    const frameDocument = event.currentTarget.contentDocument;
    if (frameDocument != null) {
      adoptPageStyles(frameDocument);
      setBody(frameDocument.body);
    }
  }, []);
  return (
    <>
      <iframe
        title="Embedded frame"
        srcDoc={FRAME_DOCUMENT}
        onLoad={handleLoad}
        {...stylex.props(styles.frame)}
      />
      {body != null && createPortal(children, body)}
    </>
  );
}

/** The field each layer focuses as it opens. */
function SearchField() {
  return <input aria-label="Search" placeholder="Search…" autoFocus />;
}

/** Open review in the page; a layer of `kind` in the frame. */
function OpenedByPage({kind}: {kind: 'dialog' | 'drawer' | 'sheet'}) {
  const [isOpen, setIsOpen] = useState(false);
  const field = isOpen ? <SearchField /> : null;
  return (
    <VStack gap={3} align="start">
      <Button label="Open review" onClick={() => setIsOpen(true)} />
      <Frame>
        {kind === 'dialog' ? (
          <Dialog isOpen={isOpen} onOpenChange={setIsOpen} aria-label="Review">
            {field}
          </Dialog>
        ) : kind === 'drawer' ? (
          <Drawer isOpen={isOpen} onOpenChange={setIsOpen} label="Review">
            {field}
          </Drawer>
        ) : (
          <BottomSheet isOpen={isOpen} onOpenChange={setIsOpen} label="Review">
            {field}
          </BottomSheet>
        )}
      </Frame>
    </VStack>
  );
}

/** Open review in the page; a Dialog in the frame that mounts already open. */
function MountsOpen() {
  const [isShown, setIsShown] = useState(false);
  return (
    <VStack gap={3} align="start">
      <Button label="Open review" onClick={() => setIsShown(true)} />
      <Frame>
        {isShown && (
          <Dialog
            isOpen
            onOpenChange={isOpen => {
              if (!isOpen) {
                setIsShown(false);
              }
            }}
            aria-label="Review">
            <SearchField />
          </Dialog>
        )}
      </Frame>
    </VStack>
  );
}

/** Open review in the page; a switcher flow in the frame. */
function SwitcherOpenedByPageDemo() {
  const [activeSheet, setActiveSheet] = useState<string | null>(null);
  return (
    <VStack gap={3} align="start">
      <Button label="Open review" onClick={() => setActiveSheet('step')} />
      <Frame>
        <BottomSheetSwitcher
          activeSheet={activeSheet}
          onActiveSheetChange={setActiveSheet}>
          <BottomSheet sheetId="step" label="Review">
            {activeSheet === 'step' && <SearchField />}
          </BottomSheet>
        </BottomSheetSwitcher>
      </Frame>
    </VStack>
  );
}

/**
 * A same-document switcher flow without its scrim. Its Search field mounts
 * as the flow opens; Done stays mounted through the close.
 */
function SwitcherFieldOnOpenDemo() {
  const [activeSheet, setActiveSheet] = useState<string | null>(null);
  return (
    <VStack gap={3} align="start">
      <Button label="Start search" onClick={() => setActiveSheet('step')} />
      <BottomSheetSwitcher
        activeSheet={activeSheet}
        onActiveSheetChange={setActiveSheet}
        hasScrim={false}>
        <BottomSheet sheetId="step" label="Search" height="hug">
          <VStack gap={3} align="start">
            {activeSheet === 'step' && <SearchField />}
            <Button
              label="Done"
              variant="secondary"
              onClick={() => setActiveSheet(null)}
            />
          </VStack>
        </BottomSheet>
      </BottomSheetSwitcher>
    </VStack>
  );
}

type Story = StoryObj;

export const DialogOpenedByPage: Story = {
  name: 'Dialog opened by the page',
  render: () => <OpenedByPage kind="dialog" />,
};

export const DialogMountsOpen: Story = {
  name: 'Dialog that mounts open',
  render: () => <MountsOpen />,
};

export const DrawerOpenedByPage: Story = {
  name: 'Drawer opened by the page',
  render: () => <OpenedByPage kind="drawer" />,
};

export const BottomSheetOpenedByPage: Story = {
  name: 'BottomSheet opened by the page',
  render: () => <OpenedByPage kind="sheet" />,
};

export const SwitcherOpenedByPage: Story = {
  name: 'Switcher opened by the page',
  render: () => <SwitcherOpenedByPageDemo />,
};

export const SwitcherFieldOnOpen: Story = {
  name: 'Switcher with a field that focuses itself as it opens',
  render: () => <SwitcherFieldOnOpenDemo />,
};
