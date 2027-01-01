// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useEffect, useRef, useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {
  AlertDialog,
  useImperativeAlertDialog,
} from '@astryxdesign/core/AlertDialog';
import {Button} from '@astryxdesign/core/Button';
import {Stack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {useToast} from '@astryxdesign/core/Toast';
import type {ToastDismissFn} from '@astryxdesign/core/Toast';

const meta: Meta<typeof AlertDialog> = {
  title: 'Core/AlertDialog',
  component: AlertDialog,
  tags: ['autodocs'],
  argTypes: {
    isOpen: {control: 'boolean'},
    width: {control: 'number'},
    actionVariant: {
      control: 'select',
      options: ['destructive', 'primary', 'secondary', 'ghost'],
    },
  },
};

export default meta;
type Story = StoryObj<typeof AlertDialog>;

/**
 * Delete confirmation — the most common alert dialog pattern.
 */
export const Delete: Story = {
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <Button
          label="Delete item"
          variant="destructive"
          onClick={() => setIsOpen(true)}
        />
        <AlertDialog
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          title="Delete item?"
          description="This action cannot be undone. The item and all its data will be permanently removed."
          actionLabel="Delete"
          onAction={() => setIsOpen(false)}
        />
      </>
    );
  },
};

/**
 * Async action with loading state.
 */
export const Async: Story = {
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);

    return (
      <>
        <Button
          label="Revoke access"
          variant="destructive"
          onClick={() => setIsOpen(true)}
        />
        <AlertDialog
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          title="Revoke access?"
          description="This user will immediately lose access to all shared resources."
          actionLabel="Revoke"
          isActionLoading={isLoading}
          onAction={async () => {
            setIsLoading(true);
            await new Promise(r => setTimeout(r, 2000));
            setIsLoading(false);
            setIsOpen(false);
          }}
        />
      </>
    );
  },
};

/**
 * Wide reference state. In a wide viewport, Dialog preserves AlertDialog's
 * preferred 400px surface and AlertDialog renders a horizontal action row.
 * On a compact window, with a mouse as under a finger, its two short actions
 * share a row in equal halves, Cancel leading. The theme defines compact: by
 * default narrower than 768px or shorter than 500px.
 */
export const DesktopFinePointer: Story = {
  args: {
    isOpen: true,
    isInline: true,
    title: 'Delete item?',
    description:
      'This action cannot be undone. The item and all its data will be permanently removed.',
    actionLabel: 'Delete',
    onOpenChange: () => {},
    onAction: () => {},
  },
};

/**
 * Narrow reference state. Use a compact viewport to see Dialog's width clamp
 * with AlertDialog's destructive-above-Cancel stacked action order: each of
 * these labels is too long for its half of the row, with a mouse as under a
 * finger.
 */
export const NarrowFinePointer: Story = {
  args: {
    isOpen: true,
    isInline: true,
    title: 'Permanently delete this workspace?',
    description:
      'Everyone will lose access to its dashboards, saved queries, and sharing links. This cannot be undone.',
    cancelLabel: 'Keep this workspace',
    actionLabel: 'Permanently delete workspace',
    onOpenChange: () => {},
    onAction: () => {},
  },
};

/**
 * Mobile reference state. On a compact screen these long labels keep the
 * destructive-above-Cancel stack under every pointer; this story does not
 * emulate pointer or hover capability.
 */
export const MobileTouch: Story = {
  args: NarrowFinePointer.args,
};

/**
 * Imperative API — no state management needed.
 */
export const Imperative: Story = {
  render: () => {
    const alert = useImperativeAlertDialog();
    return (
      <>
        <Button
          label="Delete item"
          variant="destructive"
          onClick={() =>
            alert.show({
              title: 'Delete item?',
              description: 'This action cannot be undone.',
              actionLabel: 'Delete',
              onAction: () => alert.hide(),
            })
          }
        />
        {alert.element}
      </>
    );
  },
};

/**
 * A task-specific cancel label. Override `cancelLabel` when "Cancel" reads as
 * ambiguous next to the action, for example when both choices are verbs.
 */
export const CustomCancelLabel: Story = {
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <Button
          label="Discard draft"
          variant="secondary"
          onClick={() => setIsOpen(true)}
        />
        <AlertDialog
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          title="Discard this draft?"
          description="Your unsaved edits will be lost."
          cancelLabel="Keep editing"
          actionLabel="Discard"
          onAction={() => setIsOpen(false)}
        />
      </>
    );
  },
};

/**
 * Long title and description. The dialog wraps rather than clipping, and the
 * footer buttons stay on screen; the body scrolls when the viewport is short.
 */
export const LongContent: Story = {
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <Button
          label="Delete workspace"
          variant="destructive"
          onClick={() => setIsOpen(true)}
        />
        <AlertDialog
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          title="Delete the entire Marketing Analytics workspace and everything inside it?"
          description="This removes 1,284 documents, 37 dashboards, every saved query, and all sharing links, for all 62 members of the workspace. Exports already scheduled will stop running. Anyone holding a link will get a 404 instead of the content. This cannot be undone, and support cannot restore it for you afterwards."
          actionLabel="Delete workspace"
          onAction={() => setIsOpen(false)}
        />
      </>
    );
  },
};

/**
 * The inline preview path (`isInline`). Renders the content in place without
 * `showModal()`, for documentation previews and showcases. It is not a modal:
 * it does not trap focus, block the page, or respond to Escape — so it exposes
 * `role="group"` rather than `role="alertdialog"`.
 */
export const Inline: Story = {
  args: {
    isOpen: true,
    isInline: true,
    title: 'Delete item?',
    description: 'This action cannot be undone.',
    actionLabel: 'Delete',
    onOpenChange: () => {},
    onAction: () => {},
  },
};

/**
 * An action that raises a toast. Under a finger the alert fades out above the
 * toast. The toast stays live meanwhile: its Undo button takes a tap during
 * the fade, and assistive technology reads it.
 */
export const AlertOverAToast: Story = {
  render: function AlertOverAToastStory() {
    const [isOpen, setIsOpen] = useState(false);
    const [undoCount, setUndoCount] = useState(0);
    const toast = useToast();
    // The story's one toast. A new delete replaces it, and leaving the story
    // dismisses it.
    const dismissRef = useRef<ToastDismissFn | null>(null);
    useEffect(() => () => dismissRef.current?.(), []);
    return (
      <Stack gap={2}>
        <Button
          label="Delete item"
          variant="destructive"
          onClick={() => setIsOpen(true)}
        />
        <Text>{`Undo taps: ${undoCount}`}</Text>
        <AlertDialog
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          title="Delete item?"
          description="This action cannot be undone. The item and all its data will be permanently removed."
          actionLabel="Delete"
          onAction={() => {
            dismissRef.current = toast({
              body: 'Item deleted.',
              uniqueID: 'alert-over-a-toast',
              isAutoHide: false,
              endContent: (
                <Button
                  label="Undo"
                  variant="secondary"
                  onClick={() => setUndoCount(count => count + 1)}
                />
              ),
            });
            setIsOpen(false);
          }}
        />
      </Stack>
    );
  },
};
