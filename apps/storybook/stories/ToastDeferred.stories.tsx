// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ToastDeferred.stories.tsx
 * @input useToast and a Button, with no static import of the toast viewport
 * @output One story whose first toast loads the viewport, for the deferred
 *   viewport's browser spec
 * @position Storybook. Toast.stories.tsx imports ToastViewport, so its
 *   stories load the viewport with the page; this file does not.
 */

import type {Meta, StoryObj} from '@storybook/react';
import {useToast} from '@astryxdesign/core/Toast';
import {Button} from '@astryxdesign/core/Button';

const meta: Meta = {
  title: 'Core/Toast deferred',
};
export default meta;

function ShowToast() {
  const toast = useToast();
  return (
    <Button
      label="Show toast"
      onClick={() => {
        toast({body: 'Saved', isAutoHide: false});
      }}
    />
  );
}

export const FirstToast: StoryObj = {
  name: 'First toast loads the viewport',
  render: () => <ShowToast />,
};
