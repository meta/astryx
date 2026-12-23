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
  // The room keeps the document, as a server does, so a client that joins
  // later gets what earlier clients wrote.
  const stored = new Y.Doc();
  return (doc: Y.Doc): Provider => {
    const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
    const emit = (type: string, ...args: unknown[]) => {
      listeners.get(type)?.forEach(listener => listener(...args));
    };
    const relay = (update: Uint8Array, origin: unknown) => {
      if (origin === provider) {
        return;
      }
      Y.applyUpdate(stored, update);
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
        Y.applyUpdate(doc, Y.encodeStateAsUpdate(stored), provider);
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
  onEditor,
}: {
  label: string;
  connect: (doc: Y.Doc) => Provider;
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
              shouldBootstrap={false}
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
  it('shares one seeded document between two editors, with the built-in history off', async () => {
    const connect = createRoom();

    // The shared document holds content before people edit it. A client
    // stands in for the server that seeds it, then leaves. A new document
    // gets nothing from an editor's own first paragraph.
    let seeder: Editor | null = null;
    const seeding = render(
      <Peer
        label="Seed"
        connect={connect}
        onEditor={editor => {
          seeder = editor;
        }}
      />,
    );
    await waitFor(() => expect(seeder).not.toBeNull());
    await act(async () => {
      seeder!.update(() => {
        const paragraph = $createParagraphNode();
        paragraph.append($createTextNode('Shared notes'));
        $getRoot().clear().append(paragraph);
      });
    });
    seeding.unmount();

    let first: Editor | null = null;
    let second: Editor | null = null;
    render(
      <>
        <Peer
          label="First"
          connect={connect}
          onEditor={editor => {
            first = editor;
          }}
        />
        <Peer
          label="Second"
          connect={connect}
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
    await waitFor(() => {
      expect(textOf(first!)).toBe('Shared notes');
      expect(textOf(second!)).toBe('Shared notes');
    });

    // Typing into the first paragraph reaches the other editor.
    await act(async () => {
      first!.update(() => {
        $getRoot()
          .getFirstChildOrThrow<ParagraphNode>()
          .append($createTextNode(' for Monday'));
      });
    });
    await waitFor(() =>
      expect(textOf(second!)).toBe('Shared notes for Monday'),
    );

    // So does a new paragraph.
    await act(async () => {
      first!.update(() => {
        const paragraph = $createParagraphNode();
        paragraph.append($createTextNode('Agenda'));
        $getRoot().append(paragraph);
      });
    });
    await waitFor(() => expect(blocksOf(second!)).toBe(2));
    expect(blocksOf(first!)).toBe(2);

    await act(async () => {
      second!.update(() => {
        $getRoot()
          .getFirstChildOrThrow<ParagraphNode>()
          .append($createTextNode(', edited by the second editor'));
      });
    });
    await waitFor(() =>
      expect(textOf(first!)).toBe(
        'Shared notes for Monday, edited by the second editor\n\nAgenda',
      ),
    );

    // Undo is the collaboration plugin's: it takes back only this editor's
    // own change, in both editors.
    await act(async () => {
      second!.dispatchCommand(UNDO_COMMAND, undefined);
    });
    await waitFor(() =>
      expect(textOf(first!)).toBe('Shared notes for Monday\n\nAgenda'),
    );
    expect(textOf(second!)).toBe('Shared notes for Monday\n\nAgenda');
  });
});
