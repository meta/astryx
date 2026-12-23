// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {ToastStage} from './internal/ToastStage';
import {Toast, type ToastProps} from './Toast';
import {TOAST_CONTRACT} from './Toast.contract';

const noop = () => undefined;

/** The default's body for each type, for its variant cells (an error toast says what failed); a written body is kept. */
const TYPE_BODY: Readonly<Record<NonNullable<ToastProps['type']>, string>> = {
  info: 'Changes saved',
  error: 'Could not save changes',
};
const typeBody = (props: Partial<ToastProps>) =>
  props.body === undefined || props.body === TYPE_BODY.info
    ? TYPE_BODY[props.type ?? 'info']
    : props.body;

export const examples = defineExamples<ToastProps>({
  name: 'Toast',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Swipe-to-dismiss is drawn by this library (responder handlers + Animated): its feel, the dp thresholds (core’s px numbers) and the native-driver motion are unverified on a device. The sideways swipe is this library’s addition; core swipes only toward the region’s edge. A screen reader dismisses with the dismiss button.',
    },
    {
      kind: 'missing',
      text: 'renderContent is web-only (a render function returning web UI), so a custom card layout is not offered.',
    },
    {
      kind: 'missing',
      text: 'Placements follow the LayerProvider’s toast config (position, maxVisible, inset in dp); the provider-level inset (numbers or CSS lengths) is not offered, so a bar floating over an edge is declared in toast.inset.',
    },
    {
      kind: 'missing',
      text: 'Auto-hide pauses while a finger is on the card, not on hover or focus (core does both) and not while a screen reader is reading the toast (core leaves timed content to WCAG 2.2.1; set isAutoHide={false} when a message must stay).',
    },
  ],
  nativeAdditions: ['swipe to dismiss'],
  platforms: ['ios', 'android'],
  grid: ['type'],
  examples: [
    {
      id: 'default',
      title: 'Changes saved',
      description:
        'Info toasts hide after 5 s (the contract default), from the dismiss button or by a swipe down or sideways; the clock pauses while a finger rests on the card.',
      props: {...seed<ToastProps>('Toast', TOAST_CONTRACT)},
      source: [
        '<>',
        '  <Button',
        '    label="Show again"',
        '    variant="secondary"',
        '    size="sm"',
        '    onClick={() => …}',
        '  />',
        '  <LayerProvider>',
        '    <Toast body="Changes saved" onDismiss={noop} />',
        '  </LayerProvider>',
        '</>',
      ].join('\n'),
      render: props => (
        <ToastStage>
          {round => (
            <Toast
              key={round}
              {...props}
              body={typeBody(props)}
              onDismiss={noop}
            />
          )}
        </ToastStage>
      ),
    },
    {
      id: 'with-action',
      title: 'With an undo action',
      description:
        'End content holds a short action; keep isAutoHide={false} when the action must stay available.',
      props: {body: 'Message archived', isAutoHide: false},
      source: [
        '<>',
        '  <Button',
        '    label="Show again"',
        '    variant="secondary"',
        '    size="sm"',
        '    onClick={() => …}',
        '  />',
        '  <LayerProvider>',
        '    <Toast',
        '      body="Message archived"',
        '      isAutoHide={false}',
        '      endContent={<Button label="Undo" variant="ghost" size="sm" />}',
        '      onDismiss={noop}',
        '    />',
        '  </LayerProvider>',
        '</>',
      ].join('\n'),
      render: props => (
        <ToastStage>
          {round => (
            <Toast
              key={round}
              body="Message archived"
              {...props}
              endContent={<Button label="Undo" variant="ghost" size="sm" />}
              onDismiss={noop}
            />
          )}
        </ToastStage>
      ),
    },
    {
      id: 'swipe',
      title: 'Swipe to dismiss',
      description:
        'Drag the card down or sideways, or flick it; a short drag springs back.',
      props: {body: 'Draft saved', isAutoHide: false},
      source: [
        '<>',
        '  <Button',
        '    label="Show again"',
        '    variant="secondary"',
        '    size="sm"',
        '    onClick={() => …}',
        '  />',
        '  <LayerProvider>',
        '    <Toast',
        '      body="Draft saved"',
        '      isAutoHide={false}',
        '      onDismiss={noop}',
        '    />',
        '  </LayerProvider>',
        '</>',
      ].join('\n'),
      render: props => (
        <ToastStage>
          {round => (
            <Toast key={round} body="Draft saved" {...props} onDismiss={noop} />
          )}
        </ToastStage>
      ),
    },
    {
      id: 'placements',
      title: 'Placements',
      description:
        'The LayerProvider’s toast.position puts the stack at the top or bottom edge, at the inline start or end, inside the safe area; a top toast swipes away upward.',
      props: {body: 'Copied to the clipboard', isAutoHide: false},
      source: [
        '<>',
        '  <Button',
        '    label="Show again"',
        '    variant="secondary"',
        '    size="sm"',
        '    onClick={() => …}',
        '  />',
        '  <Button',
        '    label="Move to bottom centre"',
        '    variant="secondary"',
        '    size="sm"',
        '    onClick={() => …}',
        '  />',
        '  <LayerProvider',
        '    toast={{position: "bottomEnd"}}',
        '  >',
        '    <Toast',
        '      body="Copied to the clipboard"',
        '      isAutoHide={false}',
        '      onDismiss={noop}',
        '    />',
        '  </LayerProvider>',
        '</>',
      ].join('\n'),
      render: props => (
        <ToastStage placements>
          {round => (
            <Toast
              key={round}
              body="Copied to the clipboard"
              {...props}
              onDismiss={noop}
            />
          )}
        </ToastStage>
      ),
    },
    {
      id: 'deduplicated',
      title: 'Repeated toasts shown once',
      description:
        'Two toasts share a uniqueID: with "overwrite" the newer replaces the older in place; with "ignore" the first stays.',
      props: {uniqueID: 'sync', isAutoHide: false},
      source: [
        '<>',
        '  <Button',
        '    label="Show again"',
        '    variant="secondary"',
        '    size="sm"',
        '    onClick={() => …}',
        '  />',
        '  <LayerProvider>',
        '    <Toast',
        '      body="Syncing…"',
        '      uniqueID="sync"',
        '      isAutoHide={false}',
        '      onDismiss={noop}',
        '    />',
        '    <Toast',
        '      body="Sync complete"',
        '      uniqueID="sync"',
        '      isAutoHide={false}',
        '      onDismiss={noop}',
        '    />',
        '  </LayerProvider>',
        '</>',
      ].join('\n'),
      render: props => (
        <ToastStage>
          {round => (
            <React.Fragment key={round}>
              <Toast body="Syncing…" {...props} onDismiss={noop} />
              <Toast body="Sync complete" {...props} onDismiss={noop} />
            </React.Fragment>
          )}
        </ToastStage>
      ),
    },
  ],
  stories: [
    {
      id: 'persistent',
      label: 'Stays until dismissed',
      props: {isAutoHide: false},
    },
    {
      id: 'deduplicated-ignore',
      label: 'Deduplicated, the first one stays',
      example: 'deduplicated',
      props: {collisionBehavior: 'ignore'},
    },
    {
      id: 'error-persistent',
      label: 'Error that stays',
      props: {type: 'error', body: 'Could not save changes', isAutoHide: false},
    },
    {
      id: 'short-auto-hide',
      label: 'Hides after one second',
      props: {autoHideDuration: 1000},
    },
    {
      id: 'long-body',
      label: 'Long message',
      props: {
        isAutoHide: false,
        body: 'Your changes to the quarterly planning document were saved, and everyone with access will see the new version the next time they open it.',
      },
    },
    {
      id: 'unbroken-body',
      label: 'One long unbroken link',
      props: {
        isAutoHide: false,
        body: 'https://example.com/documents/quarterly-planning/versions/2026-11-07-final-final',
      },
    },
    {
      id: 'arabic',
      label: 'Arabic message',
      props: {isAutoHide: false, body: 'تم حفظ التغييرات'},
    },
    {
      id: 'chinese',
      label: 'Chinese message',
      props: {isAutoHide: false, body: '更改已保存 · 李小龍'},
    },
    {
      id: 'error-long',
      label: 'Long error message',
      props: {
        type: 'error',
        isAutoHide: false,
        body: 'Could not save changes because the connection was lost; your edits are kept on this device and will be sent when you are back online.',
      },
    },
    {
      id: 'action-long-body',
      label: 'Long message with an action',
      example: 'with-action',
      props: {
        body: 'The conversation with the platform team and three other people was archived and moved out of your inbox.',
      },
    },
    {
      id: 'action-error',
      label: 'Error with an action',
      example: 'with-action',
      props: {type: 'error', body: 'Could not send the message'},
    },
    {
      id: 'long-action-label',
      label: 'Long action label',
      render: props => (
        <ToastStage>
          {round => (
            <Toast
              key={round}
              body="Message archived"
              {...props}
              isAutoHide={false}
              endContent={
                <Button
                  label="Undo and move it back to the inbox"
                  variant="ghost"
                  size="sm"
                />
              }
              onDismiss={noop}
            />
          )}
        </ToastStage>
      ),
    },
    {
      id: 'placements-long',
      label: 'Placements with a long message',
      example: 'placements',
      props: {
        body: 'The link to the quarterly planning document was copied to the clipboard and is ready to paste.',
      },
    },
    {
      id: 'five-toasts',
      label: 'Five toasts at once',
      render: props => (
        <ToastStage>
          {round => (
            <React.Fragment key={round}>
              {[
                'Changes saved',
                'Message archived',
                'Copied to the clipboard',
                'Draft saved',
                'Could not upload photo.png',
              ].map((body, index) => (
                <Toast
                  key={body}
                  {...props}
                  body={body}
                  type={index === 4 ? 'error' : 'info'}
                  isAutoHide={false}
                  uniqueID={`toast-${index}`}
                  onDismiss={noop}
                />
              ))}
            </React.Fragment>
          )}
        </ToastStage>
      ),
    },
  ],
});
