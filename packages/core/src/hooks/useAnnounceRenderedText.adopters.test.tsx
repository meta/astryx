// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file useAnnounceRenderedText.adopters.test.tsx
 * @input Every core component that announces its own rendered content,
 *   Spinner, Tooltip's show() hold and the Comments family's failures and
 *   progress included, with the shared own-content module replaced by a
 *   recorder
 * @output architecture:react-component-runtime INV10 test: each adopter hands
 *   its own-content announcement to the shared module and announces none of it
 *   itself
 * @position Shared adopter test for the own-content announcement module
 *
 * With the module replaced by a recorder that never announces, an adopter that
 * still announced its own content would be holding an Effect, observer, timer
 * or listener of its own for it, which INV10 rules out. The registry check at
 * the end keeps this list in step with every file that imports the module, so
 * a new adopter cannot skip the test. The file loads each on-demand sheet
 * module before any test runs, so a sheet case's waits cover the open, not
 * the module's load.
 */

import fs from 'node:fs';
import path from 'node:path';
import {useEffect, useRef, type HTMLAttributes, type RefObject} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import type {AnnounceRenderedTextOptions} from './useAnnounceRenderedText';

interface ModuleCall {
  isShown: boolean;
  text: string;
}

const calls: ModuleCall[] = [];
const announce = vi.hoisted(() => vi.fn());

vi.mock('./useAnnounceRenderedText', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useAnnounceRenderedText: (
    ref: RefObject<HTMLElement | null>,
    isShown: boolean,
    _occasion: string,
    {fallbackText}: AnnounceRenderedTextOptions = {},
  ) => {
    // Read after commit, the way the real module does.
    useEffect(() => {
      calls.push({
        isShown,
        text: ref.current?.textContent || fallbackText || '',
      });
    });
  },
}));
vi.mock('./AnnounceRenderedText', () => ({
  AnnounceRenderedText: (props: HTMLAttributes<HTMLDivElement>) => {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
      calls.push({isShown: true, text: ref.current?.textContent ?? ''});
    });
    return <div ref={ref} {...props} />;
  },
}));
vi.mock('./useAnnounce', async importOriginal => ({
  ...(await importOriginal<Record<string, unknown>>()),
  useAnnounce: () => announce,
}));

const {EmptyState} = await import('../EmptyState');
const {ChatComposer} = await import('../Chat');
const {Selector} = await import('../Selector');
const {MultiSelector} = await import('../MultiSelector');
const {CommandPalette} = await import('../CommandPalette');
const {BaseTypeahead} = await import('../Typeahead/BaseTypeahead');
const {Tokenizer} = await import('../Tokenizer/Tokenizer');
const {PowerSearch} = await import('../PowerSearch/PowerSearch');
const {Spinner} = await import('../Spinner');
const {createStaticSource} = await import('../Typeahead/createStaticSource');
const {InfoTip} = await import('../InfoTip/InfoTip');
const {ToastSurface} = await import('../Toast/Toast');
const {TableSelectionToolbar} = await import('../Table/TableSelectionToolbar');
const {TransferList} = await import('../TransferList/TransferList');
const {CommentList} = await import('../Comments/CommentList');
const {Comment} = await import('../Comments/Comment');
// Tokenizer and PowerSearch load their sheets on demand. This file loads
// both sheet modules before any test runs, so the sheet cases' waits and
// time limits cover the open, not the module's load.
await import('../Tokenizer/TokenizerBottomSheet');
await import('../PowerSearch/PowerSearchBottomSheet');

const source = createStaticSource([{id: 'apple', label: 'Apple'}]);

beforeEach(() => {
  calls.length = 0;
  announce.mockClear();
  // jsdom does not implement the modal dialog methods CommandPalette uses.
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
});

afterEach(() => {
  vi.useRealTimers();
});

/**
 * The adopter showed `text` through the module, and announced none of it
 * through its own channel calls.
 */
async function expectDelegated(text: string) {
  await waitFor(() =>
    expect(calls.some(call => call.isShown && call.text.includes(text))).toBe(
      true,
    ),
  );
  const own = announce.mock.calls.filter(([message]) =>
    String(message).includes(text),
  );
  expect(own).toEqual([]);
}

/** Each adopter, shown in the state where its own content appears. */
const ADOPTERS: Record<string, () => Promise<void>> = {
  'Table/TableSelectionToolbar.tsx': async () => {
    render(
      <TableSelectionToolbar
        selection={{
          selectedKeys: new Set(['a', 'b']),
          selectedCount: 2,
          hasSelection: true,
          clearSelection: () => {},
        }}
      />,
    );
    await expectDelegated('2 selected');
  },
  'Toast/Toast.tsx': async () => {
    // A body whose text only a component renders, read after commit.
    function UploadSummary() {
      return <>Upload complete</>;
    }
    render(
      <ToastSurface
        type="info"
        body={<UploadSummary />}
        isAutoHide={false}
        autoHideDuration={0}
        onDismiss={() => {}}
        gestureDirection={1}
        isRenderedBodyAnnouncement
        announce={announce}
        timerKey="upload"
      />,
    );
    await expectDelegated('Upload complete');
  },
  'Spinner/Spinner.tsx': async () => {
    const {rerender} = render(<Spinner />);
    await expectDelegated('Loading');
    rerender(<Spinner label={<span>Loading records</span>} />);
    await expectDelegated('Loading records');
    rerender(<Spinner aria-label="Waiting for results" />);
    await expectDelegated('Waiting for results');
    // App code silences a composed Spinner by hiding it.
    rerender(<Spinner aria-hidden />);
    expect(calls.at(-1)?.isShown).toBe(false);
    expect(announce).not.toHaveBeenCalled();
  },
  'TransferList/TransferList.tsx': async () => {
    render(
      <TransferList
        label="Columns"
        options={[{value: 'name', label: 'Name'}]}
        value={[]}
        onChange={() => {}}
        hasSearch
        emptySearchText={<span>No column matches</span>}
      />,
    );
    fireEvent.change(screen.getByRole('searchbox'), {target: {value: 'zzz'}});
    await expectDelegated('No column matches');
  },
  'Comments/CommentList.tsx': async () => {
    render(
      <CommentList
        layout="embedded"
        comments={[]}
        loadError="Server unreachable"
      />,
    );
    await expectDelegated('Server unreachable');
  },
  'Comments/CommentParts.tsx': async () => {
    // A failure Banner says its title and description; a comment still being
    // written says its progress label.
    const viewer = {id: 'avery', name: 'Avery Kim'};
    const {rerender} = render(
      <Comment
        comment={{
          id: 'failed',
          author: viewer,
          body: 'Kept text',
          createdAt: '2026-09-30T19:00:00Z',
          status: 'error',
          errorMessage: "Couldn't post this comment.",
        }}
        currentUser={viewer}
      />,
    );
    await expectDelegated("Couldn't post this comment.");
    rerender(
      <Comment
        comment={{
          id: 'agent',
          author: {id: 'assistant', name: 'Release Assistant', kind: 'agent'},
          body: '',
          createdAt: '2026-09-30T19:00:00Z',
          progress: {label: 'Checking the rollout…'},
        }}
        currentUser={viewer}
      />,
    );
    await expectDelegated('Checking the rollout…');
  },
  'EmptyState/EmptyState.tsx': async () => {
    render(<EmptyState title="Nothing here" description="Add an item" />);
    await expectDelegated('Nothing here');
  },
  'Chat/ChatComposer.tsx': async () => {
    const composer = (status?: {
      type: 'error' | 'warning';
      message: string;
    }) => <ChatComposer onSubmit={() => {}} input={<div />} status={status} />;
    const {rerender} = render(composer());
    rerender(composer({type: 'error', message: 'Send failed'}));
    await expectDelegated('Send failed');
    rerender(composer({type: 'warning', message: 'Offline'}));
    await expectDelegated('Offline');
  },
  'Selector/Selector.tsx': async () => {
    render(
      <Selector
        label="Fruit"
        options={[] as string[]}
        value=""
        onChange={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('combobox'));
    await expectDelegated('No options');
  },
  'MultiSelector/MultiSelector.tsx': async () => {
    render(
      <MultiSelector
        label="Fruits"
        options={[] as string[]}
        value={[]}
        onChange={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('combobox'));
    await expectDelegated('No options');
  },
  'CommandPalette/CommandPalette.tsx': async () => {
    render(
      <CommandPalette isOpen onOpenChange={() => {}} searchSource={source} />,
    );
    fireEvent.change(screen.getByRole('combobox'), {target: {value: 'zzz'}});
    await expectDelegated('No results');
  },
  'Typeahead/BaseTypeahead.tsx': async () => {
    render(
      <BaseTypeahead
        searchSource={source}
        value={null}
        onChange={() => {}}
        debounceMs={0}
      />,
    );
    fireEvent.change(screen.getByRole('combobox'), {target: {value: 'zzz'}});
    await expectDelegated('No results found');
  },
  'Tooltip/useTooltip.tsx': async () => {
    // A tooltip that show() holds says its own text (component:Tooltip FR12).
    render(
      <InfoTip
        content="Billed on the first of each month"
        label="About billing"
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'About billing'}));
    await expectDelegated('Billed on the first of each month');
  },
  'Tokenizer/TokenizerBottomSheet.tsx': async () => {
    // The sheet's own content is a caller's `emptySearchText` element; the
    // default EmptyState announces itself.
    render(
      <Tokenizer
        label="Tags"
        searchSource={source}
        value={[]}
        onChange={() => {}}
        debounceMs={0}
        emptySearchText={<em>Nothing called that</em>}
        presentation="bottom-sheet"
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Tags'}));
    fireEvent.change(await screen.findByLabelText('Search Tags'), {
      target: {value: 'zzz'},
    });
    await expectDelegated('Nothing called that');
  },
  'PowerSearch/PowerSearchBottomSheet.tsx': async () => {
    // The sheet's own content is its empty-result text — "No results found"
    // for the content search, "No filters match your search" for the field
    // search — and the value step's "This filter is no longer available";
    // all plain text the shared module reads from the rendered element. The
    // flow's `Added`, `Removed`, result-count and after-close messages are
    // not rendered content and go through `useAnnounce` directly.
    render(
      <PowerSearch
        config={{
          name: 'Issues',
          contentSearchFieldKey: 'author',
          fields: [
            {
              key: 'author',
              label: 'Author',
              isValueMatchAllowed: false,
              typeaheadMinQueryLength: 99,
              operators: [{key: 'is', label: 'is', value: {type: 'string'}}],
            },
          ],
        }}
        filters={[]}
        label="Filters"
        isLabelHidden={false}
        onChange={() => {}}
        presentation="bottom-sheet"
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: /^Filters/}));
    // A query equal to the field's label hides the free-text item, and the
    // field is below its min query length: nothing lists.
    fireEvent.change(await screen.findByRole('searchbox', {name: 'Search'}), {
      target: {value: 'Author'},
    });
    await expectDelegated('No results found');
  },
};

describe('own-content announcement adopters (react-component-runtime INV10)', () => {
  it.each(Object.entries(ADOPTERS))(
    '%s hands its own content to the shared module and announces none of it itself',
    async (_file, run) => {
      await run();
    },
  );

  it('covers every core file that imports the module', () => {
    const src = path.resolve(import.meta.dirname, '..');
    const importers: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (
          /\.tsx?$/.test(entry.name) &&
          !/\.(test|spec|stories)\.tsx?$/.test(entry.name) &&
          /from '[./]*(hooks\/)?(useAnnounceRenderedText|AnnounceRenderedText)'/.test(
            fs.readFileSync(full, 'utf8'),
          )
        ) {
          importers.push(path.relative(src, full));
        }
      }
    };
    walk(src);
    const modules = [
      'hooks/useAnnounceRenderedText.ts',
      'hooks/AnnounceRenderedText.tsx',
    ];
    expect(
      importers
        .filter(file => !modules.includes(file))
        .map(file => file.split(path.sep).join('/'))
        .sort(),
    ).toEqual(Object.keys(ADOPTERS).sort());
  });
});
