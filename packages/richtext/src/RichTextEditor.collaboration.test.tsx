// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file RichTextEditor.collaboration.test.tsx
 * @input vitest (jsdom), Testing Library, RichTextEditor, Lexical's
 *   collaboration plugin and context, and Yjs with an in-memory provider
 * @output Tests that two editors share one document through the host's own
 *   collaboration setup, with the built-in undo history turned off through
 *   `plugins`, as the README's collaboration example shows
 * @position Testing for the README's collaboration example; RichTextEditor
 *   adds no collaboration API
 */

import {act, render, screen, waitFor} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {LexicalCollaboration} from '@lexical/react/LexicalCollaborationContext';
import {CollaborationPlugin} from '@lexical/react/LexicalCollaborationPlugin';
import {useLexicalComposerContext} from '@lexical/react/LexicalComposerContext';
import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  UNDO_COMMAND,
  type ParagraphNode,
} from 'lexical';
import * as Y from 'yjs';
import {useEffect, type ComponentProps} from 'react';
import {RichTextEditor} from './RichTextEditor';

type Provider = ReturnType<
  ComponentProps<typeof CollaborationPlugin>['providerFactory']
>;

/**
 * One in-memory room: each provider relays its document's updates to every
 * other connected document, as a network provider (such as y-websocket) does.
 */
function createRoom() {
  const docs = new Set<Y.Doc>();
  return (doc: Y.Doc): Provider => {
    const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
    const emit = (type: string, ...args: unknown[]) => {
      listeners.get(type)?.forEach(listener => listener(...args));
    };
    const relay = (update: Uint8Array, origin: unknown) => {
      if (origin === provider) {
        return;
      }
      for (const peer of docs) {
        if (peer !== doc) {
          Y.applyUpdate(peer, update, provider);
        }
      }
    };
    const states = new Map<number, Record<string, unknown>>();
    const provider = {
      awareness: {
        getLocalState: () => states.get(doc.clientID) ?? null,
        getStates: () => states,
        on: () => {},
        off: () => {},
        setLocalState: (state: Record<string, unknown> | null) => {
          if (state == null) {
            states.delete(doc.clientID);
          } else {
            states.set(doc.clientID, state);
          }
        },
        setLocalStateField: (field: string, value: unknown) => {
          states.set(doc.clientID, {
            ...states.get(doc.clientID),
            [field]: value,
          });
        },
      },
      connect() {
        for (const peer of docs) {
          Y.applyUpdate(doc, Y.encodeStateAsUpdate(peer), provider);
        }
        docs.add(doc);
        doc.on('update', relay);
        emit('status', {status: 'connected'});
        emit('sync', true);
      },
      disconnect() {
        docs.delete(doc);
        doc.off('update', relay);
      },
      on(type: string, listener: (...args: unknown[]) => void) {
        if (!listeners.has(type)) {
          listeners.set(type, new Set());
        }
        listeners.get(type)!.add(listener);
      },
      off(type: string, listener: (...args: unknown[]) => void) {
        listeners.get(type)?.delete(listener);
      },
    };
    return provider as unknown as Provider;
  };
}

type Editor = Parameters<
  NonNullable<ComponentProps<typeof RichTextEditor>['onChange']>
>[1];

function EditorRef({onEditor}: {onEditor: (editor: Editor) => void}) {
  const [editor] = useLexicalComposerContext();
  useEffect(() => onEditor(editor), [editor, onEditor]);
  return null;
}

function Peer({
  label,
  connect,
  shouldBootstrap,
  onEditor,
}: {
  label: string;
  connect: (doc: Y.Doc) => Provider;
  shouldBootstrap: boolean;
  onEditor: (editor: Editor) => void;
}) {
  return (
    <LexicalCollaboration>
      <RichTextEditor
        label={label}
        plugins={{
          // The collaboration plugin brings its own shared undo, so the
          // built-in undo history is left out.
          // eslint-disable-next-line @eslint-react/jsx-no-useless-fragment
          history: <></>,
          collaboration: (
            <CollaborationPlugin
              id="notes"
              providerFactory={(id, yjsDocMap) => {
                const doc = new Y.Doc();
                yjsDocMap.set(id, doc);
                return connect(doc);
              }}
              shouldBootstrap={shouldBootstrap}
            />
          ),
          editorRef: <EditorRef onEditor={onEditor} />,
        }}
      />
    </LexicalCollaboration>
  );
}

function textOf(editor: Editor): string {
  return editor.getEditorState().read(() => $getRoot().getTextContent());
}

function blocksOf(editor: Editor): number {
  return editor.getEditorState().read(() => $getRoot().getChildrenSize());
}

describe('RichTextEditor in a host collaboration setup', () => {
  it('shares one document between two editors, with the built-in history off', async () => {
    const connect = createRoom();
    let first: Editor | null = null;
    let second: Editor | null = null;
    render(
      <>
        <Peer
          label="First"
          connect={connect}
          shouldBootstrap
          onEditor={editor => {
            first = editor;
          }}
        />
        <Peer
          label="Second"
          connect={connect}
          shouldBootstrap={false}
          onEditor={editor => {
            second = editor;
          }}
        />
      </>,
    );
    expect(screen.getAllByRole('textbox')).toHaveLength(2);
    await waitFor(() => {
      expect(first).not.toBeNull();
      expect(second).not.toBeNull();
    });
    // Both start from the one shared document.
    await waitFor(() => expect(blocksOf(second!)).toBe(blocksOf(first!)));

    await act(async () => {
      first!.update(() => {
        const paragraph = $createParagraphNode();
        paragraph.append($createTextNode('Shared notes'));
        $getRoot().clear().append(paragraph);
      });
    });
    await waitFor(() => expect(textOf(second!)).toBe('Shared notes'));
    expect(blocksOf(first!)).toBe(blocksOf(second!));

    await act(async () => {
      second!.update(() => {
        $getRoot()
          .getFirstChildOrThrow<ParagraphNode>()
          .append($createTextNode(', edited by the second editor'));
      });
    });
    await waitFor(() =>
      expect(textOf(first!)).toBe('Shared notes, edited by the second editor'),
    );
    expect(blocksOf(first!)).toBe(blocksOf(second!));

    // Undo is the collaboration plugin's: it takes back only this editor's
    // own change, in both editors.
    await act(async () => {
      second!.dispatchCommand(UNDO_COMMAND, undefined);
    });
    await waitFor(() => expect(textOf(first!)).toBe('Shared notes'));
    expect(textOf(second!)).toBe('Shared notes');
  });
});
