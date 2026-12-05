// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Typeahead.test.tsx
 * @input Uses vitest, @testing-library/react, Typeahead, BaseTypeahead
 * @output Unit tests for Typeahead components
 * @position Testing; validates Typeahead.tsx and BaseTypeahead.tsx
 *
 * SYNC: When Typeahead components change, update tests to match
 */

import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  afterAll,
  beforeEach,
  afterEach,
  onTestFinished,
} from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
  cleanup,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as stylex from '@stylexjs/stylex';
import {__resetLiveRegionsForTest} from '../hooks/useAnnounce';
import {colorVars} from '../theme/tokens.stylex';
import {
  Component,
  createRef,
  Profiler,
  startTransition,
  StrictMode,
  Suspense,
  useLayoutEffect,
  useRef,
  useState,
  type ProfilerOnRenderCallback,
  type ReactNode,
} from 'react';
import {FormLayout} from '../FormLayout/FormLayout';
import {Dialog} from '../Dialog/Dialog';
import {Typeahead} from './Typeahead';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {BaseTypeahead} from './BaseTypeahead';
import {OpeningQueryContext} from './OpeningQueryContext';
import {
  BusyIndicatorLaneProvider,
  createBusyIndicatorLane,
} from './busyIndicatorLane';
import type {SearchSource, SearchableItem} from './types';
import {InternationalizationProvider} from '../i18n';
import {InputGroup, InputGroupText} from '../InputGroup';
import {getTooltip} from '../__tests__/tooltipDescription';

// Store original matches to restore later
const originalMatches = HTMLElement.prototype.matches;

// Track popover open state per element
const popoverOpenState = new WeakMap<HTMLElement, boolean>();

// Mock Popover API for jsdom
beforeAll(() => {
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    popoverOpenState.set(this, true);
    const event = new Event('toggle');
    Object.defineProperty(event, 'newState', {value: 'open'});
    this.dispatchEvent(event);
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    popoverOpenState.set(this, false);
    const event = new Event('toggle');
    Object.defineProperty(event, 'newState', {value: 'closed'});
    this.dispatchEvent(event);
  });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (HTMLElement.prototype as any).matches = function (
    selector: string,
  ): boolean {
    if (selector === ':popover-open') {
      return popoverOpenState.get(this) ?? false;
    }
    return originalMatches.call(this, selector);
  };
});

afterAll(() => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (HTMLElement.prototype as any).matches = originalMatches;
});

afterEach(() => {
  __resetLiveRegionsForTest();
});

// Test data
// The disabled focus ring a nested input's wrapper carries, by its StyleX class.
const NESTED_RING = stylex
  .props(
    stylex.create({
      ring: {
        boxShadow: {
          default: null,
          ':has(input[aria-disabled="true"]:focus-visible)': `inset 0px 0px 0px 2px ${colorVars['--color-accent-muted']}`,
        },
      },
    }).ring,
  )
  .className!.split(' ')
  .pop()!;

const fruits: SearchableItem[] = [
  {id: '1', label: 'Apple'},
  {id: '2', label: 'Banana'},
  {id: '3', label: 'Cherry'},
  {id: '4', label: 'Date'},
  {id: '5', label: 'Elderberry'},
];

// The token's value also sits in a hidden span its button is labelled by.
const VISIBLE = {selector: ':not([hidden])'};

const fruitSource: SearchSource = {
  search: (query: string) =>
    fruits.filter(f => f.label.toLowerCase().includes(query.toLowerCase())),
  bootstrap: () => fruits.slice(0, 3),
};

/**
 * The search Spinner: named but not live (family:input-fields FR7,
 * spec:AST-086 FR8), so it is found as an image named "Loading".
 */
function queryBusySpinner(): Element | null {
  return screen.queryByRole('img', {name: 'Loading'});
}
function getBusySpinner(): Element {
  return screen.getByRole('img', {name: 'Loading'});
}

describe('BaseTypeahead', () => {
  it('renders input with combobox role', () => {
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
      />,
    );
    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });

  it('renders placeholder text', () => {
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        placeholder="Pick a fruit..."
      />,
    );
    expect(screen.getByPlaceholderText('Pick a fruit...')).toBeInTheDocument();
  });

  it('sets aria-expanded=false initially', () => {
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
      />,
    );
    expect(screen.getByRole('combobox')).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('shows results on input change', async () => {
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
      />,
    );
    const input = screen.getByRole('combobox');
    fireEvent.change(input, {target: {value: 'App'}});

    await waitFor(() => {
      expect(screen.getByRole('listbox', {hidden: true})).toBeInTheDocument();
    });
  });

  it('announces the result count to a live region (comboboxes-6)', async () => {
    render(
      <InternationalizationProvider
        locale="fr"
        overrides={{
          fr: {
            '@astryx.typeahead.resultCount':
              '{count, number} {count, plural, one {résultat} other {résultats}}',
          },
        }}>
        <BaseTypeahead
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          debounceMs={0}
        />
      </InternationalizationProvider>,
    );
    const input = screen.getByRole('combobox');
    // "Ap" matches Apple only — the singular ICU branch.
    fireEvent.change(input, {target: {value: 'Ap'}});

    await waitFor(() => {
      const region = document.querySelector(
        '[data-astryx-live-region="polite"]',
      );
      // Exact, so the plural branch ("1 résultats") would fail.
      expect(region?.textContent).toBe('1 résultat');
    });
  });

  it('announces every match, not only the rows maxMenuItems shows', async () => {
    const projects = Array.from({length: 40}, (_, index) => ({
      id: `project-${index}`,
      label: `Project ${index}`,
    }));
    render(
      <BaseTypeahead
        searchSource={{search: () => projects, bootstrap: () => []}}
        value={null}
        onChange={() => {}}
        debounceMs={0}
      />,
    );
    fireEvent.change(screen.getByRole('combobox'), {
      target: {value: 'Project'},
    });

    await waitFor(() => {
      const region = document.querySelector(
        '[data-astryx-live-region="polite"]',
      );
      expect(region?.textContent).toBe('40 results');
    });
    // The list still shows only the first ten.
    expect(document.querySelectorAll('[role="option"]')).toHaveLength(10);
  });

  it('announces the plural result count', async () => {
    render(
      <InternationalizationProvider
        locale="fr"
        overrides={{
          fr: {
            '@astryx.typeahead.resultCount':
              '{count, number} {count, plural, one {résultat} other {résultats}}',
          },
        }}>
        <BaseTypeahead
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          debounceMs={0}
        />
      </InternationalizationProvider>,
    );
    const input = screen.getByRole('combobox');
    // "err" matches Cherry and Elderberry.
    fireEvent.change(input, {target: {value: 'err'}});

    await waitFor(() => {
      const region = document.querySelector(
        '[data-astryx-live-region="polite"]',
      );
      expect(region?.textContent).toBe('2 résultats');
    });
  });

  it('speaks the result count from a provider catalog', async () => {
    render(
      <InternationalizationProvider
        locale="fr"
        messages={{
          fr: {
            '@astryx.typeahead.resultCount': {
              defaultMessage:
                '{count, number} {count, plural, one {résultat} other {résultats}}',
            },
          },
        }}>
        <BaseTypeahead
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          debounceMs={0}
        />
      </InternationalizationProvider>,
    );
    const input = screen.getByRole('combobox');
    fireEvent.change(input, {target: {value: 'err'}});

    await waitFor(() => {
      const region = document.querySelector(
        '[data-astryx-live-region="polite"]',
      );
      // Same key through the catalog path rather than `overrides`.
      expect(region?.textContent).toBe('2 résultats');
    });
  });

  it('announces "no results found" when the search is empty (comboboxes-6)', async () => {
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        debounceMs={0}
        emptySearchText="No results found"
      />,
    );
    const input = screen.getByRole('combobox');
    fireEvent.change(input, {target: {value: 'zzzzz'}});

    await waitFor(() => {
      const region = document.querySelector(
        '[data-astryx-live-region="polite"]',
      );
      expect(region).toHaveTextContent('No results found');
    });
  });

  it('exposes the empty state as a themeable target', async () => {
    const {container} = render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        debounceMs={0}
        emptySearchText="No results found"
      />,
    );
    const input = screen.getByRole('combobox');
    fireEvent.change(input, {target: {value: 'zzzzz'}});

    await waitFor(() => {
      const emptyState = container.querySelector(
        '.astryx-typeahead-empty-state',
      );
      expect(emptyState).not.toBeNull();
      expect(emptyState).toHaveTextContent('No results found');
    });
  });

  describe('empty results active descendant (#4059)', () => {
    it('does not set aria-activedescendant when search has 0 results', async () => {
      render(
        <BaseTypeahead
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          debounceMs={0}
        />,
      );
      const input = screen.getByRole('combobox');
      fireEvent.change(input, {target: {value: 'zzzzz'}});

      await waitFor(() => {
        expect(input).not.toHaveAttribute('aria-activedescendant');
      });

      // Press ArrowDown — should NOT set aria-activedescendant to option-0
      fireEvent.keyDown(input, {key: 'ArrowDown'});
      expect(input).not.toHaveAttribute('aria-activedescendant');

      // Press Home — should NOT set aria-activedescendant
      fireEvent.keyDown(input, {key: 'Home'});
      expect(input).not.toHaveAttribute('aria-activedescendant');
    });
  });

  describe('IME composition guard (#4828)', () => {
    it('does not select the highlighted result on a composing Enter', async () => {
      const onChange = vi.fn();
      render(
        <BaseTypeahead
          searchSource={fruitSource}
          value={null}
          onChange={onChange}
          debounceMs={0}
        />,
      );
      const input = screen.getByRole('combobox');
      fireEvent.change(input, {target: {value: 'App'}});
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-expanded', 'true');
      });

      // The browser fires this composing keydown for the Enter that commits
      // an IME candidate (isComposing: true, or legacy keyCode 229) before
      // compositionend writes the pending syllable into the input. Without
      // the guard this both selects the highlighted result AND clears the
      // input via handleSelect, so the syllable that compositionend then
      // writes lands in an emptied field instead of being part of the word.
      fireEvent.keyDown(input, {key: 'Enter', isComposing: true});
      expect(onChange).not.toHaveBeenCalled();
      expect(input).toHaveValue('App');

      fireEvent.keyDown(input, {key: 'Enter', keyCode: 229});
      expect(onChange).not.toHaveBeenCalled();
      expect(input).toHaveValue('App');

      // A real, non-composing Enter still selects normally.
      fireEvent.keyDown(input, {key: 'Enter'});
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({label: 'Apple'}),
      );
    });
  });

  it('disables input when isDisabled', () => {
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        isDisabled
      />,
    );
    expect(screen.getByRole('combobox')).toBeDisabled();
  });

  it('uses anchorRef for dropdown positioning', () => {
    const anchorRef = {current: document.createElement('div')};
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        anchorRef={anchorRef}
      />,
    );
    // Component renders without error — anchor is wired up internally
    expect(screen.getByRole('combobox')).toBeInTheDocument();
  });

  it('does not select every result when items lack ids', async () => {
    const idlessItems = [
      {label: 'Alpha'},
      {label: 'Beta'},
    ] as unknown as SearchableItem[];
    const idlessSource: SearchSource = {
      search: () => idlessItems,
      bootstrap: () => idlessItems,
    };

    render(
      <BaseTypeahead
        searchSource={idlessSource}
        value={idlessItems[0]}
        onChange={() => {}}
        hasEntriesOnFocus
        debounceMs={0}
      />,
    );

    fireEvent.focus(screen.getByRole('combobox'));

    await waitFor(() => {
      expect(screen.getAllByRole('option', {hidden: true})).toHaveLength(2);
    });

    const options = screen.getAllByRole('option', {hidden: true});
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(options[1]).toHaveAttribute('aria-selected', 'false');
  });
});

// component:BaseTypeahead FR12: a press on the field or in the list is inside.
describe('BaseTypeahead press inside and outside', () => {
  function press(target: Element) {
    fireEvent.pointerDown(target, {composed: true});
    fireEvent.pointerUp(target, {composed: true});
  }

  async function openList(container?: HTMLElement) {
    render(
      <>
        <BaseTypeahead
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          debounceMs={0}
        />
        <p>Elsewhere</p>
      </>,
      container ? {container} : undefined,
    );
    const root = container ?? document.body;
    const input = root.querySelector('[role="combobox"]') as HTMLInputElement;
    input.focus();
    fireEvent.change(input, {target: {value: 'App'}});
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });
    return input;
  }

  it('keeps the list open on a press in its own input', async () => {
    const input = await openList();
    press(input);
    fireEvent.click(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');
    // The list is a manual popover, so the browser does not light-dismiss it.
    const list = document.getElementById(input.getAttribute('aria-controls')!);
    expect(list?.closest('[popover]')).toHaveAttribute('popover', 'manual');
  });

  it('keeps the list open on a press in the list', async () => {
    const input = await openList();
    press(screen.getAllByRole('option', {hidden: true})[0]);
    expect(input).toHaveAttribute('aria-expanded', 'true');
  });

  it('closes the list on a press outside the field and the list', async () => {
    const input = await openList();
    press(screen.getByText('Elsewhere'));
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'false');
    });
  });

  it('keeps the list open when a scroll starts outside (pointercancel)', async () => {
    const input = await openList();
    const elsewhere = screen.getByText('Elsewhere');
    fireEvent.pointerDown(elsewhere, {composed: true});
    fireEvent.pointerCancel(elsewhere, {composed: true});
    expect(input).toHaveAttribute('aria-expanded', 'true');
  });

  it('inside a Dialog, keeps the list on an input press and closes only the list on a press elsewhere in the dialog', async () => {
    // jsdom has no showModal/close; stand-ins like Dialog's own tests use.
    const {showModal, close} = HTMLDialogElement.prototype;
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
    onTestFinished(() => {
      HTMLDialogElement.prototype.showModal = showModal;
      HTMLDialogElement.prototype.close = close;
    });
    const onDialogChange = vi.fn();
    render(
      <Dialog isOpen={true} onOpenChange={onDialogChange}>
        <BaseTypeahead
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          debounceMs={0}
        />
        <p>Dialog text</p>
      </Dialog>,
    );
    const input = screen.getByRole('combobox');
    input.focus();
    fireEvent.change(input, {target: {value: 'App'}});
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });
    press(input);
    expect(input).toHaveAttribute('aria-expanded', 'true');
    press(screen.getByText('Dialog text'));
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'false');
    });
    expect(onDialogChange).not.toHaveBeenCalled();
  });

  it('removes its document listeners when the field unmounts with the list open', async () => {
    const input = await openList();
    expect(input).toHaveAttribute('aria-expanded', 'true');
    const remove = vi.spyOn(document, 'removeEventListener');
    cleanup();
    for (const type of ['pointerdown', 'pointerup', 'pointercancel']) {
      expect(remove).toHaveBeenCalledWith(type, expect.any(Function), true);
    }
    remove.mockRestore();
  });

  it('keeps the list open on a press in its input inside a shadow root', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const container = document.createElement('div');
    host.attachShadow({mode: 'open'}).appendChild(container);
    try {
      const input = await openList(container);
      press(input);
      expect(input).toHaveAttribute('aria-expanded', 'true');
      press(container.querySelector('p')!);
      await waitFor(() => {
        expect(input).toHaveAttribute('aria-expanded', 'false');
      });
    } finally {
      host.remove();
    }
  });
});

describe('BaseTypeahead focus-out', () => {
  it('closes the dropdown when focus leaves the input', async () => {
    render(
      <>
        <BaseTypeahead
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          debounceMs={0}
        />
        <button type="button">Outside</button>
      </>,
    );
    const input = screen.getByRole('combobox');
    fireEvent.change(input, {target: {value: 'App'}});

    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    // Focus moves to an element outside the field/dropdown → menu closes.
    const outside = screen.getByRole('button', {name: 'Outside'});
    fireEvent.blur(input, {relatedTarget: outside});

    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'false');
    });
  });

  it('closes the list on the Tab keydown, before the blur it produces', async () => {
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');
    input.focus();
    fireEvent.change(input, {target: {value: 'App'}});
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    // No blur is fired here on purpose: dismissing from the blur instead lets
    // the popover close mid-focus-move, which Chrome answers by dropping
    // focus to <body>.
    fireEvent.keyDown(input, {key: 'Tab'});
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'false');
    });
  });

  it('Tab from the input with the list open moves focus to the next control', async () => {
    const user = userEvent.setup();
    render(
      <>
        <BaseTypeahead
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          debounceMs={0}
        />
        <button type="button">Next</button>
      </>,
    );
    const input = screen.getByRole('combobox');
    input.focus();
    fireEvent.change(input, {target: {value: 'App'}});
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    await user.keyboard('{Tab}');
    expect(screen.getByRole('button', {name: 'Next'})).toHaveFocus();
  });

  it('keeps the dropdown open when focus moves into the anchor wrapper', async () => {
    const anchor = document.createElement('div');
    document.body.appendChild(anchor);
    const anchorRef = {current: anchor};
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        anchorRef={anchorRef}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');
    // The input lives inside the wrapper we hand to anchorRef.
    anchor.appendChild(input.closest('div') ?? input);
    fireEvent.change(input, {target: {value: 'App'}});

    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    // A sibling control inside the field (e.g. a clear button) receives focus.
    const sibling = document.createElement('button');
    anchor.appendChild(sibling);
    fireEvent.blur(input, {relatedTarget: sibling});

    // Menu stays open because focus is still within the field.
    expect(input).toHaveAttribute('aria-expanded', 'true');
    document.body.removeChild(anchor);
  });

  it('does not close when a dropdown option receives focus', async () => {
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');
    fireEvent.change(input, {target: {value: 'App'}});

    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    const option = screen.getByRole('option', {hidden: true});
    fireEvent.blur(input, {relatedTarget: option});

    expect(input).toHaveAttribute('aria-expanded', 'true');
  });
});

describe('Typeahead', () => {
  it('asks a touch keyboard for its Search key and no autocorrection, and Enter still picks the highlighted result', async () => {
    const onChange = vi.fn();
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={onChange}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox', {name: 'Fruit'});
    expect(input).toHaveAttribute('enterkeyhint', 'search');
    expect(input).toHaveAttribute('autocorrect', 'off');

    fireEvent.change(input, {target: {value: 'App'}});
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });
    fireEvent.keyDown(input, {key: 'Enter'});
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({label: 'Apple'}),
    );
  });

  describe('out-of-order async results', () => {
    it('discards a stale response that resolves after a newer query', async () => {
      const resolvers = new Map<string, (items: SearchableItem[]) => void>();
      const rawSource: SearchSource = {
        search: async (query: string) =>
          new Promise<SearchableItem[]>(resolve => {
            resolvers.set(query, resolve);
          }),
        bootstrap: () => [],
      };

      render(
        <Typeahead
          label="Fruit"
          searchSource={rawSource}
          value={null}
          onChange={() => {}}
          debounceMs={0}
        />,
      );

      const input = screen.getByRole('combobox');
      fireEvent.change(input, {target: {value: 'a'}});
      fireEvent.change(input, {target: {value: 'ap'}});
      expect(input).toHaveAttribute('aria-busy', 'true');

      // The newer query resolves first…
      await act(async () => {
        resolvers.get('ap')!([{id: 'apple', label: 'Apple'}]);
      });
      expect(screen.getByText('Apple')).toBeInTheDocument();
      expect(input).not.toHaveAttribute('aria-busy');

      // …then the abandoned query's slow response arrives and must be
      // discarded rather than overwriting the current results.
      await act(async () => {
        resolvers.get('a')!([
          {id: 'avocado', label: 'Avocado'},
          {id: 'apricot', label: 'Apricot'},
        ]);
      });
      expect(screen.getByText('Apple')).toBeInTheDocument();
      expect(screen.queryByText('Avocado')).not.toBeInTheDocument();
      expect(input).not.toHaveAttribute('aria-busy');
    });

    it('discards a response from a source that was replaced while it was in flight', async () => {
      let resolveOld: ((items: SearchableItem[]) => void) | null = null;
      const oldSource: SearchSource = {
        search: async () =>
          new Promise<SearchableItem[]>(resolve => {
            resolveOld = resolve;
          }),
        bootstrap: () => [],
      };
      const newSource: SearchSource = {
        search: () => [{id: 'banana', label: 'Banana'}],
        bootstrap: () => [],
      };

      const {rerender} = render(
        <Typeahead
          label="Fruit"
          searchSource={oldSource}
          value={null}
          onChange={() => {}}
          debounceMs={0}
        />,
      );

      const input = screen.getByRole('combobox');
      fireEvent.change(input, {target: {value: 'a'}});
      await waitFor(() => expect(resolveOld).not.toBeNull());

      // The source is swapped while the old search is still pending and no
      // new query is typed. The stale response must not populate a menu that
      // now reads from a different source.
      rerender(
        <Typeahead
          label="Fruit"
          searchSource={newSource}
          value={null}
          onChange={() => {}}
          debounceMs={0}
        />,
      );

      await act(async () => {
        resolveOld!([{id: 'apple', label: 'Apple'}]);
      });
      expect(screen.queryByText('Apple')).not.toBeInTheDocument();

      // Work started against the new source still lands normally.
      fireEvent.change(input, {target: {value: 'ba'}});
      await waitFor(() =>
        expect(screen.getByText('Banana')).toBeInTheDocument(),
      );
    });
  });

  it('renders with label', () => {
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
      />,
    );
    expect(screen.getByLabelText('Fruit')).toBeInTheDocument();
  });

  it('renders description text', () => {
    render(
      <Typeahead
        label="Fruit"
        description="Pick your favorite fruit"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
      />,
    );
    expect(screen.getByText('Pick your favorite fruit')).toBeInTheDocument();
  });

  it('shows required indicator', () => {
    render(
      <Typeahead
        label="Fruit"
        isRequired
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
      />,
    );
    expect(screen.getByText(/Required/)).toBeInTheDocument();
  });

  it('names the token button, the Tab stop while a value shows, by the field label and the value', async () => {
    const user = userEvent.setup();
    render(
      <Typeahead
        label="Fruit"
        description="Pick your favorite fruit"
        status={{type: 'error', message: 'Pick a ripe one'}}
        searchSource={fruitSource}
        value={{id: 'apple', label: 'Apple'}}
        onChange={() => {}}
      />,
    );
    await user.tab();
    const tabStop = document.activeElement as HTMLElement;
    expect(tabStop).toHaveAccessibleName('Fruit Apple');
    expect(tabStop).toHaveAccessibleDescription(/Pick your favorite fruit/);
    expect(tabStop).toHaveAccessibleDescription(/Pick a ripe one/);
  });

  it('names the token button with a caller aria-labelledby as the input is named', async () => {
    const user = userEvent.setup();
    render(
      <>
        <span id="section-title">Lunch</span>
        <Typeahead
          label="Fruit"
          aria-labelledby="section-title"
          searchSource={fruitSource}
          value={{id: 'apple', label: 'Apple'}}
          onChange={() => {}}
        />
      </>,
    );
    await user.tab();
    expect(document.activeElement).toHaveAccessibleName('Fruit Lunch Apple');
  });

  it('exposes the resolved required state on the combobox (FormLayout FR5, AR2)', () => {
    const field = (props: {
      isRequired?: boolean;
      isOptional?: boolean;
      label: string;
    }) => (
      <Typeahead
        {...props}
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
      />
    );
    render(
      <>
        {field({label: 'Plain'})}
        {field({label: 'Explicit', isRequired: true})}
        <FormLayout defaultOptionality="required">
          {field({label: 'By default'})}
          {field({label: 'Opted out', isOptional: true})}
        </FormLayout>
      </>,
    );
    const required = (name: string) =>
      screen
        .getByRole('combobox', {name: new RegExp(`^${name}`)})
        .getAttribute('aria-required');
    expect(required('Plain')).toBeNull();
    expect(required('Explicit')).toBe('true');
    // The form default hides the visible marker, so assistive technology
    // must still hear the field as required.
    expect(required('By default')).toBe('true');
    expect(required('Opted out')).toBeNull();
  });

  it('marks the combobox invalid for an error status only (WCAG 4.1.2)', () => {
    const field = (
      label: string,
      status?: {type: 'error' | 'warning'; message: string},
    ) => (
      <Typeahead
        label={label}
        status={status}
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
      />
    );
    render(
      <>
        {field('None')}
        {field('Warned', {type: 'warning', message: 'Check this'})}
        {field('Failed', {type: 'error', message: 'Pick one'})}
      </>,
    );
    const invalid = (name: string) =>
      screen.getByRole('combobox', {name}).getAttribute('aria-invalid');
    expect(invalid('None')).toBeNull();
    expect(invalid('Warned')).toBeNull();
    expect(invalid('Failed')).toBe('true');
  });

  it("keeps a caller's own aria-invalid and aria-required when the field's own state is off", () => {
    render(
      <Typeahead
        label="Caller"
        aria-invalid="true"
        aria-required="true"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
      />,
    );
    const combobox = screen.getByRole('combobox', {name: 'Caller'});
    expect(combobox).toHaveAttribute('aria-invalid', 'true');
    expect(combobox).toHaveAttribute('aria-required', 'true');
  });

  it('renders error status message', () => {
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        status={{type: 'error', message: 'Selection required'}}
      />,
    );
    expect(screen.getByText('Selection required')).toBeInTheDocument();
  });

  it('shows selected value as a token', () => {
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={() => {}}
      />,
    );
    expect(screen.getByText(fruits[0].label, VISIBLE)).toBeInTheDocument();
  });

  it('shows clear button when hasClear and value is selected', () => {
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={() => {}}
        hasClear
      />,
    );
    expect(
      screen.getByRole('button', {name: 'Clear selection'}),
    ).toBeInTheDocument();
  });

  it('does not show clear button when hasClear is false', () => {
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={() => {}}
        hasClear={false}
      />,
    );
    expect(
      screen.queryByRole('button', {name: 'Clear selection'}),
    ).not.toBeInTheDocument();
  });

  it('calls onChange with null when clear button is clicked', () => {
    const onChange = vi.fn();
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={onChange}
        hasClear
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Clear selection'}));
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('forwards DOM props and ref to the combobox input while preserving edit and blur behavior', async () => {
    const ref = createRef<HTMLInputElement>();
    const onClick = vi.fn();
    const onBlur = vi.fn();
    const onChange = vi.fn();
    const {container} = render(
      <Typeahead
        ref={ref}
        id="fruit-field"
        data-tracking="fruit-picker"
        data-testid="fruit-input"
        containerClassName="custom-typeahead"
        containerStyle={{marginTop: 7}}
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={onChange}
        onClick={onClick}
        onBlur={onBlur}
        debounceMs={0}
      />,
    );
    const surface = container.querySelector<HTMLElement>('.astryx-typeahead')!;
    const input = screen.getByRole('combobox');

    expect(ref.current).toBe(input);
    expect(screen.getByTestId('fruit-input')).toBe(input);
    expect(input).toHaveAttribute('id', 'fruit-field');
    expect(input).toHaveAttribute('data-tracking', 'fruit-picker');
    expect(input).toHaveAccessibleName('Fruit');
    const fieldRoot = container.querySelector('.custom-typeahead');
    expect(fieldRoot).toHaveClass('astryx-field');
    expect(fieldRoot).toHaveStyle({marginTop: '7px'});

    fireEvent.click(surface);
    await waitFor(() => expect(input).toHaveFocus());
    expect(input).toHaveValue('Apple');
    fireEvent.click(input);
    expect(onClick).toHaveBeenCalledOnce();

    fireEvent.blur(input);
    expect(onBlur).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('forwards DOM props and ref to the input inside InputGroup, with control* on the surface', async () => {
    const ref = createRef<HTMLInputElement>();
    const onClick = vi.fn();
    const onBlur = vi.fn();
    const onChange = vi.fn();
    const {container} = render(
      <InputGroup label="Produce">
        <Typeahead
          ref={ref}
          id="fruit-field"
          data-tracking="fruit-picker"
          controlClassName="custom-typeahead"
          controlStyle={{marginTop: 7}}
          label="Fruit"
          searchSource={fruitSource}
          value={fruits[0]}
          onChange={onChange}
          onClick={onClick}
          onBlur={onBlur}
          debounceMs={0}
        />
      </InputGroup>,
    );
    const surface = container.querySelector<HTMLElement>('.astryx-typeahead')!;
    const input = screen.getByRole('combobox');

    expect(ref.current).toBe(input);
    expect(input).toHaveAttribute('id', 'fruit-field');
    expect(input).toHaveAttribute('data-tracking', 'fruit-picker');
    expect(surface).toHaveClass('custom-typeahead');
    expect(surface).toHaveStyle({marginTop: '7px'});
    expect(input).toHaveAccessibleName('Produce Fruit');

    fireEvent.click(surface);
    await waitFor(() => expect(input).toHaveFocus());
    expect(input).toHaveValue('Apple');
    fireEvent.click(input);
    expect(onClick).toHaveBeenCalledOnce();

    fireEvent.blur(input);
    expect(onBlur).toHaveBeenCalledOnce();
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Typeahead size', () => {
  it('renders with size="lg"', () => {
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        size="lg"
      />,
    );
    expect(screen.getByLabelText('Fruit')).toBeInTheDocument();
  });
});

describe('BaseTypeahead hasEntriesOnFocus', () => {
  it('does not commit a loading cycle for an empty synchronous bootstrap', async () => {
    const bootstrap = vi.fn((): SearchableItem[] => []);
    const onRender = vi.fn<ProfilerOnRenderCallback>();
    render(
      <Profiler id="typeahead" onRender={onRender}>
        <BaseTypeahead
          searchSource={{search: () => [], bootstrap}}
          value={null}
          onChange={() => {}}
          hasEntriesOnFocus
        />
      </Profiler>,
    );
    const input = screen.getByRole('combobox');
    onRender.mockClear();

    await act(async () => {
      fireEvent.focus(input);
      await Promise.resolve();
    });

    expect(bootstrap).toHaveBeenCalledOnce();
    expect(onRender).not.toHaveBeenCalled();
  });

  it('does not report loading for synchronous bootstrap results', async () => {
    const lane = createBusyIndicatorLane();
    const onLoadingChange = vi.fn(lane.onBusyChange);
    render(
      <BusyIndicatorLaneProvider
        value={{...lane, onBusyChange: onLoadingChange}}>
        <BaseTypeahead
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          hasEntriesOnFocus
        />
      </BusyIndicatorLaneProvider>,
    );
    const input = screen.getByRole('combobox');

    fireEvent.focus(input);
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    expect(onLoadingChange).not.toHaveBeenCalled();
  });

  it('clears a pending search loading state before synchronous bootstrap', async () => {
    let settleSearch: (items: SearchableItem[]) => void = () => {};
    const searchSource: SearchSource = {
      search: async () =>
        new Promise<SearchableItem[]>(resolve => {
          settleSearch = resolve;
        }),
      bootstrap: () => [],
    };
    render(
      <BaseTypeahead
        searchSource={searchSource}
        value={null}
        onChange={() => {}}
        hasEntriesOnFocus
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');

    fireEvent.change(input, {target: {value: 'a'}});
    await waitFor(() => {
      expect(getBusySpinner()).toBeInTheDocument();
    });

    fireEvent.change(input, {target: {value: ''}});
    await waitFor(() => {
      expect(queryBusySpinner()).not.toBeInTheDocument();
    });

    await act(async () => {
      settleSearch(fruits.slice(0, 1));
      await Promise.resolve();
    });
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('keeps the loading state for an asynchronous bootstrap', async () => {
    let settle: (items: SearchableItem[]) => void = () => {};
    const bootstrap = vi.fn(
      async () =>
        new Promise<SearchableItem[]>(resolve => {
          settle = resolve;
        }),
    );
    render(
      <BaseTypeahead
        searchSource={{search: () => [], bootstrap}}
        value={null}
        onChange={() => {}}
        hasEntriesOnFocus
      />,
    );
    const input = screen.getByRole('combobox');

    fireEvent.focus(input);
    await waitFor(() => {
      expect(getBusySpinner()).toBeInTheDocument();
    });

    await act(async () => {
      settle([]);
      await Promise.resolve();
    });
    expect(queryBusySpinner()).not.toBeInTheDocument();
  });

  it('clears the loading state when the search source is replaced during an in-flight load', async () => {
    let settle: (items: SearchableItem[]) => void = () => {};
    const bootstrap = vi.fn(
      async () =>
        new Promise<SearchableItem[]>(resolve => {
          settle = resolve;
        }),
    );
    const initialSource: SearchSource = {search: () => [], bootstrap};
    const replacementSource: SearchSource = {
      search: () => [],
      bootstrap: () => [],
    };

    const {rerender} = render(
      <BaseTypeahead
        searchSource={initialSource}
        value={null}
        onChange={() => {}}
        hasEntriesOnFocus
      />,
    );
    const input = screen.getByRole('combobox');

    fireEvent.focus(input);
    await waitFor(() => {
      expect(getBusySpinner()).toBeInTheDocument();
    });

    rerender(
      <BaseTypeahead
        searchSource={replacementSource}
        value={null}
        onChange={() => {}}
        hasEntriesOnFocus
      />,
    );

    await waitFor(() => {
      expect(queryBusySpinner()).not.toBeInTheDocument();
    });

    await act(async () => {
      settle([]);
      await Promise.resolve();
    });
    expect(queryBusySpinner()).not.toBeInTheDocument();
  });

  it('keeps the loading state under StrictMode for a pending autofocus bootstrap', async () => {
    let settle: (items: SearchableItem[]) => void = () => {};
    const bootstrap = vi.fn(
      async () =>
        new Promise<SearchableItem[]>(resolve => {
          settle = resolve;
        }),
    );
    render(
      <StrictMode>
        <Typeahead
          label="Test"
          searchSource={{search: () => [], bootstrap}}
          value={null}
          onChange={() => {}}
          hasAutoFocus
          hasEntriesOnFocus
        />
      </StrictMode>,
    );

    expect(getBusySpinner()).toBeInTheDocument();

    await act(async () => {
      settle([]);
      await Promise.resolve();
    });
    expect(queryBusySpinner()).not.toBeInTheDocument();
  });

  let settlePendingTransitionA: (items: SearchableItem[]) => void = () => {};
  const stableTransitionSourceA: SearchSource = {
    search: vi.fn(
      async () =>
        new Promise<SearchableItem[]>(resolve => {
          settlePendingTransitionA = resolve;
        }),
    ),
    bootstrap: () => [],
  };
  const stableTransitionSourceB: SearchSource = {
    search: vi.fn(async () => []),
    bootstrap: () => [],
  };

  it('clears loading and aria-busy when source is replaced in a transition that suspends and retries', async () => {
    let isSuspended = false;
    let resolveSuspension: () => void = () => {};
    let pendingSuspension: Promise<void> | null = null;

    function SuspendingSibling({shouldSuspend}: {shouldSuspend: boolean}) {
      if (shouldSuspend && isSuspended && pendingSuspension) {
        // eslint-disable-next-line @typescript-eslint/only-throw-error
        throw pendingSuspension;
      }
      return null;
    }

    let updateState!: (source: SearchSource, shouldSuspend: boolean) => void;

    function TransitionContainer() {
      const [source, setSource] = useState<SearchSource>(
        stableTransitionSourceA,
      );
      const [shouldSuspend, setShouldSuspend] = useState(false);
      updateState = (newSource, suspend) => {
        setSource(newSource);
        setShouldSuspend(suspend);
      };

      return (
        <Suspense fallback={<div>Suspended...</div>}>
          <Typeahead
            label="Test"
            searchSource={source}
            value={null}
            onChange={() => {}}
            debounceMs={0}
          />
          <SuspendingSibling shouldSuspend={shouldSuspend} />
        </Suspense>
      );
    }

    render(<TransitionContainer />);
    const input = screen.getByRole('combobox');

    // Trigger a load so aria-busy="true" is set on the combobox
    fireEvent.change(input, {target: {value: 'query'}});
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-busy', 'true');
    });
    expect(getBusySpinner()).toBeInTheDocument();

    // Create the pending promise for suspension
    isSuspended = true;
    pendingSuspension = new Promise<void>(resolve => {
      resolveSuspension = () => {
        isSuspended = false;
        resolve();
      };
    });

    // Inside startTransition, switch from source A to source B while sibling suspends
    act(() => {
      startTransition(() => {
        updateState(stableTransitionSourceB, true);
      });
    });

    // The render suspended, so the previous committed state remains
    expect(input).toHaveAttribute('aria-busy', 'true');

    // Resolve the pending promise and let the transition commit
    await act(async () => {
      resolveSuspension();
      await pendingSuspension;
    });

    // Settle the abandoned load
    await act(async () => {
      settlePendingTransitionA([]);
      await Promise.resolve();
    });

    // The combobox must not keep aria-busy and the spinner must be gone
    expect(input).not.toHaveAttribute('aria-busy');
    expect(queryBusySpinner()).not.toBeInTheDocument();
  });

  it('keeps the in-flight search when a replacement source renders in a transition that never commits', async () => {
    let settleSearch: (items: SearchableItem[]) => void = () => {};
    const committedSource: SearchSource = {
      search: async () =>
        new Promise<SearchableItem[]>(resolve => {
          settleSearch = resolve;
        }),
      bootstrap: () => [],
    };
    const discardedSource: SearchSource = {
      search: async () => [],
      bootstrap: () => [],
    };
    const neverSettles = new Promise<void>(() => {});

    function SuspendingSibling({shouldSuspend}: {shouldSuspend: boolean}) {
      if (shouldSuspend) {
        // eslint-disable-next-line @typescript-eslint/only-throw-error
        throw neverSettles;
      }
      return null;
    }

    let updateState!: (source: SearchSource, shouldSuspend: boolean) => void;

    function TransitionContainer() {
      const [source, setSource] = useState<SearchSource>(committedSource);
      const [shouldSuspend, setShouldSuspend] = useState(false);
      updateState = (newSource, suspend) => {
        setSource(newSource);
        setShouldSuspend(suspend);
      };

      return (
        <Suspense fallback={<div>Suspended...</div>}>
          <Typeahead
            label="Test"
            searchSource={source}
            value={null}
            onChange={() => {}}
            debounceMs={0}
          />
          <SuspendingSibling shouldSuspend={shouldSuspend} />
        </Suspense>
      );
    }

    render(<TransitionContainer />);
    const input = screen.getByRole('combobox');
    fireEvent.change(input, {target: {value: 'query'}});
    expect(input).toHaveAttribute('aria-busy', 'true');

    // React renders the replacement source, the render suspends, and a newer
    // transition replaces it before it commits: the committed source stays.
    act(() => {
      startTransition(() => {
        updateState(discardedSource, true);
      });
    });
    act(() => {
      startTransition(() => {
        updateState(committedSource, false);
      });
    });
    expect(input).toHaveAttribute('aria-busy', 'true');

    // The search still belongs to the committed source, so its answer lists
    // and settles the busy state.
    await act(async () => {
      settleSearch([{id: 'q', label: 'Query result'}]);
      await Promise.resolve();
    });
    expect(input).not.toHaveAttribute('aria-busy');
    expect(queryBusySpinner()).not.toBeInTheDocument();
    expect(
      screen.getByRole('option', {name: 'Query result', hidden: true}),
    ).toBeInTheDocument();
  });

  it('keeps a read that the replacement source starts earlier in the commit that replaces it', async () => {
    let settleBootstrap: (items: SearchableItem[]) => void = () => {};
    // Both sources share one request controller, so cancelling the replaced
    // source aborts whatever request is pending.
    let abortPending: (() => void) | null = null;
    const cancel = () => {
      abortPending?.();
      abortPending = null;
    };
    const firstSource: SearchSource = {
      search: () => [],
      bootstrap: () => [],
      cancel,
    };
    const replacementSource: SearchSource = {
      search: () => [],
      bootstrap: async () =>
        new Promise<SearchableItem[]>((resolve, reject) => {
          settleBootstrap = resolve;
          abortPending = () => reject(new Error('aborted'));
        }),
      cancel,
    };

    // A component committed before the field focuses it when the scope
    // changes, in the same commit that hands the field its new source.
    function FocusOnScopeChange({scope}: {scope: string}) {
      const isFirstRef = useRef(true);
      useLayoutEffect(() => {
        if (isFirstRef.current) {
          isFirstRef.current = false;
          return;
        }
        screen.getByRole('combobox').focus();
      }, [scope]);
      return null;
    }
    function ScopedField({scope}: {scope: string}) {
      return (
        <>
          <FocusOnScopeChange scope={scope} />
          <Typeahead
            label="Test"
            searchSource={scope === 'first' ? firstSource : replacementSource}
            value={null}
            onChange={() => {}}
            hasEntriesOnFocus
          />
        </>
      );
    }

    const {rerender} = render(<ScopedField scope="first" />);
    const input = screen.getByRole('combobox');
    rerender(<ScopedField scope="replacement" />);
    expect(input).toHaveFocus();
    expect(input).toHaveAttribute('aria-busy', 'true');

    await act(async () => {
      settleBootstrap([{id: 'entry', label: 'Entry'}]);
      await Promise.resolve();
    });
    expect(input).not.toHaveAttribute('aria-busy');
    expect(queryBusySpinner()).not.toBeInTheDocument();
    expect(
      screen.getByRole('option', {name: 'Entry', hidden: true}),
    ).toBeInTheDocument();
  });

  it('shows bootstrap results on mouse click', async () => {
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        hasEntriesOnFocus
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');

    // Simulate full mouse click sequence (pointerdown → focus → pointerup → click)
    fireEvent.pointerDown(input);
    fireEvent.focus(input);
    fireEvent.pointerUp(input);
    fireEvent.click(input);

    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });
  });

  it('shows bootstrap results on keyboard focus', async () => {
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        hasEntriesOnFocus
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');

    // Keyboard focus — no pointer events
    fireEvent.focus(input);

    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });
  });

  it('re-shows results on refocus when results already exist', async () => {
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        hasEntriesOnFocus
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');

    // Initial focus to load bootstrap results
    fireEvent.focus(input);
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    // Blur to close, then refocus
    fireEvent.blur(input);
    fireEvent.focus(input);

    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });
  });

  it('reopens on click when the input was already focused and the dropdown closed without a blur (#6845)', async () => {
    const user = userEvent.setup();
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        hasEntriesOnFocus
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');

    // A real click focuses the input (justFocusedRef suppresses the click
    // handler's own open logic here, since handleFocus already opened it).
    await user.click(input);
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    // Escape closes the dropdown via popover.hide() alone — same as
    // selecting a result (which also re-focuses the input internally) or a
    // composing field re-focusing this input after committing something
    // elsewhere, the input is never actually blurred.
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'false');
    });
    expect(input).toHaveFocus();

    // Clicking the still-focused input must reopen it — before the fix,
    // this click dispatched no focus event (the input never lost focus) and
    // nothing else reopened the dropdown.
    await user.click(input);
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });
  });

  it('does not double-fire an async bootstrap source on a single first click (#6848 review)', async () => {
    // A microtask-based "did a focus event just run" flag, tried first,
    // cleared before the click event arrived for an async source — the
    // click path then ran openIfEligible a second time while the first
    // bootstrap call was still in flight. The fix reads document.activeElement
    // at pointerdown instead, which has no event-loop timing dependency.
    const user = userEvent.setup();
    const bootstrap = vi.fn(async (): Promise<SearchableItem[]> => {
      await Promise.resolve();
      return fruits.slice(0, 3);
    });
    render(
      <BaseTypeahead
        searchSource={{search: () => [], bootstrap}}
        value={null}
        onChange={() => {}}
        hasEntriesOnFocus
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');

    await user.click(input);
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    expect(bootstrap).toHaveBeenCalledTimes(1);
  });
});

describe('BaseTypeahead minQueryLength', () => {
  it('does not search or open the menu below the threshold', async () => {
    const search = vi.fn((query: string) =>
      fruits.filter(f => f.label.toLowerCase().includes(query.toLowerCase())),
    );
    render(
      <BaseTypeahead
        searchSource={{search, bootstrap: () => []}}
        value={null}
        onChange={() => {}}
        minQueryLength={3}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');

    fireEvent.change(input, {target: {value: 'Ap'}});
    await act(async () => {
      await Promise.resolve();
    });

    expect(search).not.toHaveBeenCalled();
    expect(input).toHaveAttribute('aria-expanded', 'false');

    // Positive control: the third character crosses the threshold, so the
    // same harness does see the search and the open menu.
    fireEvent.change(input, {target: {value: 'App'}});
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });
    expect(search).toHaveBeenCalledExactlyOnceWith('App', expect.anything());
  });

  it('closes the menu again when the query falls back below the threshold', async () => {
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        minQueryLength={3}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');

    fireEvent.change(input, {target: {value: 'App'}});
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    fireEvent.change(input, {target: {value: 'Ap'}});
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'false');
    });
  });

  it('does not fall back to bootstrap entries on ArrowDown below the threshold', async () => {
    const bootstrap = vi.fn(() => fruits.slice(0, 3));
    render(
      <BaseTypeahead
        searchSource={{search: () => [], bootstrap}}
        value={null}
        onChange={() => {}}
        hasEntriesOnFocus
        minQueryLength={3}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');

    fireEvent.focus(input);
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });
    bootstrap.mockClear();

    // Typing below the threshold closes the bootstrap menu...
    fireEvent.change(input, {target: {value: 'Ap'}});
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'false');
    });

    // ...and ArrowDown must not re-open it with entries that ignore the
    // two characters already typed.
    fireEvent.keyDown(input, {key: 'ArrowDown'});
    await act(async () => {
      await Promise.resolve();
    });
    expect(bootstrap).not.toHaveBeenCalled();
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('searches on the first character when minQueryLength is not set', async () => {
    const search = vi.fn(() => fruits.slice(0, 1));
    render(
      <BaseTypeahead
        searchSource={{search, bootstrap: () => []}}
        value={null}
        onChange={() => {}}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');

    fireEvent.change(input, {target: {value: 'A'}});
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });
    expect(search).toHaveBeenCalledExactlyOnceWith('A', expect.anything());
  });

  it('stops reporting "Loading" when the query falls below the threshold mid-search', async () => {
    // Falling below the threshold abandons the in-flight search by bumping the
    // search generation, which also makes that search decline to clear the
    // loading flag on its way out. Backspacing from three characters to two on
    // a remote source is the everyday way to hit it, and the field would
    // otherwise report "Loading" to a screen reader until the third character
    // went back in.
    let settle: (items: SearchableItem[]) => void = () => {};
    const search = vi.fn(
      async () =>
        new Promise<SearchableItem[]>(resolve => {
          settle = resolve;
        }),
    );
    render(
      <BaseTypeahead
        searchSource={{search, bootstrap: () => []}}
        value={null}
        onChange={() => {}}
        minQueryLength={3}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');

    fireEvent.change(input, {target: {value: 'App'}});
    await waitFor(() => {
      expect(getBusySpinner()).toBeInTheDocument();
    });
    expect(input).toHaveAttribute('aria-busy', 'true');

    fireEvent.change(input, {target: {value: 'Ap'}});
    await act(async () => {
      settle(fruits.slice(0, 1));
      await Promise.resolve();
    });

    expect(queryBusySpinner()).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute('aria-busy');
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('BaseTypeahead hasSearched reset', () => {
  it('does not show "No results found" after selecting an item and re-entering', async () => {
    const onChange = vi.fn();
    const {rerender} = render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={onChange}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');

    // Type a query that returns results
    fireEvent.change(input, {target: {value: 'Apple'}});
    await waitFor(() => {
      expect(screen.getByText('Apple')).toBeInTheDocument();
    });

    // Select the item
    fireEvent.click(screen.getByText('Apple'));
    expect(onChange).toHaveBeenCalledWith(fruits[0]);

    // Re-render with the selected value
    rerender(
      <BaseTypeahead
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={onChange}
        debounceMs={0}
      />,
    );

    // Focus the input again — "No results found" should NOT appear
    fireEvent.focus(input);

    // The empty state text should not be visible since hasSearched was reset
    expect(screen.queryByText('No results found')).not.toBeInTheDocument();
  });

  it('resets hasSearched when query is cleared without hasEntriesOnFocus', async () => {
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');

    // Type a query that returns no results
    fireEvent.change(input, {target: {value: 'xyz'}});
    await waitFor(() => {
      expect(screen.getByText('No results found')).toBeInTheDocument();
    });

    // Clear the query
    fireEvent.change(input, {target: {value: ''}});

    // "No results found" should disappear since hasSearched is reset
    expect(screen.queryByText('No results found')).not.toBeInTheDocument();
  });

  it('resets hasSearched and does not announce "No results found" when search source is replaced during a pending search', async () => {
    let settle: (items: SearchableItem[]) => void = () => {};
    const initialSource: SearchSource = {
      search: vi.fn(
        async () =>
          new Promise<SearchableItem[]>(resolve => {
            settle = resolve;
          }),
      ),
      bootstrap: () => [],
    };
    const replacementSource: SearchSource = {
      search: vi.fn(async () => []),
      bootstrap: () => [],
    };

    const {rerender} = render(
      <BaseTypeahead
        searchSource={initialSource}
        value={null}
        onChange={() => {}}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');

    // Type a query that starts an asynchronous search
    fireEvent.change(input, {target: {value: 'abc'}});
    expect(initialSource.search).toHaveBeenCalledWith('abc', expect.anything());

    // Replace the search source while the search is still pending
    rerender(
      <BaseTypeahead
        searchSource={replacementSource}
        value={null}
        onChange={() => {}}
        debounceMs={0}
      />,
    );

    // Settle the abandoned search
    await act(async () => {
      settle([]);
      await Promise.resolve();
    });

    await act(
      async () =>
        new Promise<void>(resolve => requestAnimationFrame(() => resolve())),
    );
    expect(
      document.querySelector('[data-astryx-live-region="polite"]')
        ?.textContent ?? '',
    ).not.toContain('No results found');
    expect(screen.queryByText('No results found')).not.toBeInTheDocument();
  });
});

describe('BaseTypeahead popover after selection', () => {
  it('does not show an empty popover after selecting an item with hasEntriesOnFocus', async () => {
    const onChange = vi.fn();
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={onChange}
        hasEntriesOnFocus
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');

    // Focus to open bootstrap results
    fireEvent.focus(input);
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    // Select an item — popover should close
    fireEvent.click(screen.getByText('Apple'));
    expect(onChange).toHaveBeenCalledWith(fruits[0]);

    // After selection, input is refocused but popover should NOT reopen
    // with an empty menu. The handleFocus handler should be suppressed.
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'false');
    });
  });
});

describe('Typeahead edit mode', () => {
  // iOS raises the software keyboard only for a focus made while the browser
  // still dispatches the person's tap, so the focus must not wait for a frame.
  it.each([
    ['the token', () => screen.getByText(fruits[0].label, VISIBLE)],
    [
      'the field around it',
      () => screen.getByText(fruits[0].label, VISIBLE).closest('div')!,
    ],
  ])(
    'focuses the input with the label selected inside the tap on %s',
    (_name, target) => {
      const onChangeQuery = vi.fn();
      render(
        <Typeahead
          label="Fruit"
          searchSource={fruitSource}
          value={fruits[0]}
          onChange={vi.fn()}
          onChangeQuery={onChangeQuery}
        />,
      );
      const input = screen.getByRole<HTMLInputElement>('combobox');
      // The event the browser is dispatching when focus() runs.
      const focusedDuring: (string | undefined)[] = [];
      // An own property: some test setups make `focus` an accessor on the
      // prototype, which a plain assignment cannot shadow.
      const focus = HTMLElement.prototype.focus;
      Object.defineProperty(input, 'focus', {
        configurable: true,
        value(options?: FocusOptions) {
          focusedDuring.push(window.event?.type);
          focus.call(input, options);
        },
      });

      fireEvent.click(target());

      // No frame has run: the focus, the text and its selection are all in
      // place by the time the tap's own dispatch returns.
      expect(input).toHaveFocus();
      expect(input.value).toBe(fruits[0].label);
      expect(input.selectionStart).toBe(0);
      expect(input.selectionEnd).toBe(fruits[0].label.length);
      expect(focusedDuring.length).toBeGreaterThan(0);
      expect(focusedDuring.every(type => type === 'click')).toBe(true);
      expect(onChangeQuery).toHaveBeenLastCalledWith(fruits[0].label);
    },
  );

  // The base sees the label as its query by the time the focus lands, so a
  // hasEntriesOnFocus field searches the label instead of opening its
  // bootstrap entries, and Enter cannot commit a bootstrap item.
  it('with hasEntriesOnFocus, editing the value searches its label instead of opening the bootstrap entries', async () => {
    const onChange = vi.fn();
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[3]}
        onChange={onChange}
        hasEntriesOnFocus
        debounceMs={0}
      />,
    );
    const input = screen.getByRole<HTMLInputElement>('combobox');

    fireEvent.click(screen.getByText(fruits[3].label, VISIBLE));

    expect(input).toHaveFocus();
    expect(input.value).toBe(fruits[3].label);
    // Let any bootstrap or search settle (debounceMs is 0).
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 20));
    });

    // Apple is the first bootstrap entry, which the label does not match.
    fireEvent.keyDown(input, {key: 'Enter'});
    expect(onChange).not.toHaveBeenCalledWith(fruits[0]);
  });

  it('enters edit mode on token container click', () => {
    const onChange = vi.fn();
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={onChange}
      />,
    );
    screen.getByRole('combobox');

    // Click the token text to enter edit mode
    const tokenText = screen.getByText(fruits[0].label, VISIBLE);
    const tokenContainer = tokenText.closest('div')!;
    fireEvent.click(tokenContainer);

    // onChange should NOT have been called (value is preserved for restore)
    expect(onChange).not.toHaveBeenCalled();
  });

  it('empties the input when cleared while editing the selected value (#7038)', async () => {
    const onChangeQuery = vi.fn();
    function Controlled() {
      const [value, setValue] = useState<SearchableItem | null>(fruits[0]);
      return (
        <Typeahead
          label="Fruit"
          searchSource={fruitSource}
          value={value}
          onChange={setValue}
          onChangeQuery={onChangeQuery}
          hasClear
        />
      );
    }
    render(<Controlled />);
    const input = screen.getByRole<HTMLInputElement>('combobox');

    // Enter edit mode: the token gives way to the label as editable text
    fireEvent.click(screen.getByText(fruits[0].label, VISIBLE).closest('div')!);
    await waitFor(() => expect(input.value).toBe(fruits[0].label));

    fireEvent.click(screen.getByRole('button', {name: 'Clear selection'}));

    // The value and the visible text agree: nothing selected, nothing typed
    await waitFor(() => expect(input.value).toBe(''));
    expect(onChangeQuery).toHaveBeenLastCalledWith('');
    expect(input).toHaveFocus();
  });

  // Escape and blur restore the token but leave the edit-mode label in the
  // base's query, so a clear from the restored token faces the same stale text.
  it.each([
    [
      'Escape',
      (input: HTMLElement) => fireEvent.keyDown(input, {key: 'Escape'}),
    ],
    ['blur', (input: HTMLElement) => fireEvent.blur(input)],
  ])(
    'empties the input when cleared after %s restored the token (#7038)',
    async (_name, leaveEditMode) => {
      const onChangeQuery = vi.fn();
      function Controlled() {
        const [value, setValue] = useState<SearchableItem | null>(fruits[0]);
        return (
          <Typeahead
            label="Fruit"
            searchSource={fruitSource}
            value={value}
            onChange={setValue}
            onChangeQuery={onChangeQuery}
            hasClear
          />
        );
      }
      render(<Controlled />);
      const input = screen.getByRole<HTMLInputElement>('combobox');

      fireEvent.click(
        screen.getByText(fruits[0].label, VISIBLE).closest('div')!,
      );
      await waitFor(() => expect(input.value).toBe(fruits[0].label));

      leaveEditMode(input);
      await screen.findByRole('button', {name: 'Clear selection'});

      fireEvent.click(screen.getByRole('button', {name: 'Clear selection'}));

      await waitFor(() => expect(input.value).toBe(''));
      expect(onChangeQuery).toHaveBeenLastCalledWith('');
    },
  );

  it('does not report a query change when cleared outside edit mode', () => {
    const onChangeQuery = vi.fn();
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={vi.fn()}
        onChangeQuery={onChangeQuery}
        hasClear
      />,
    );

    fireEvent.click(screen.getByRole('button', {name: 'Clear selection'}));

    expect(onChangeQuery).not.toHaveBeenCalled();
  });

  it('restores token on blur without action', async () => {
    const onChange = vi.fn();
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={onChange}
      />,
    );
    const input = screen.getByRole('combobox');

    // Enter edit mode
    const tokenText = screen.getByText(fruits[0].label, VISIBLE);
    fireEvent.click(tokenText.closest('div')!);

    // Blur without selecting anything
    fireEvent.blur(input);

    // onChange should not have been called — value restored
    expect(onChange).not.toHaveBeenCalled();
  });

  // FR8: Escape with the list shown hides the list and edit mode stays; with
  // the list hidden it restores the Token and focuses its button, so focus
  // never falls to the page body.
  it('hides the list on the first Escape, then restores the Token and focuses its button', async () => {
    const user = userEvent.setup();
    function Controlled() {
      const [value, setValue] = useState<SearchableItem | null>(fruits[0]);
      return (
        <Typeahead
          label="Fruit"
          searchSource={fruitSource}
          value={value}
          onChange={setValue}
        />
      );
    }
    render(<Controlled />);
    const input = screen.getByRole<HTMLInputElement>('combobox');

    await user.click(screen.getByText(fruits[0].label, VISIBLE));
    await waitFor(() => {
      expect(input.value).toBe(fruits[0].label);
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    await user.keyboard('{Escape}');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(input).toHaveFocus();
    expect(input).not.toHaveAttribute('tabindex', '-1');

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(
        screen.getByRole('button', {name: new RegExp(fruits[0].label)}),
      ).toHaveFocus();
    });
    expect(input).toHaveAttribute('tabindex', '-1');
    expect(document.activeElement).not.toBe(document.body);
  });

  it('does not exit edit mode on a composing Escape (IME)', async () => {
    const onChange = vi.fn();
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={onChange}
      />,
    );

    // Enter edit mode by clicking the token; the input uncollapses and
    // rejoins the Tab order (tabindex is cleared).
    const tokenText = screen.getByText(fruits[0].label, VISIBLE);
    fireEvent.click(tokenText.closest('div')!);
    await act(async () => {
      await new Promise(r => requestAnimationFrame(r));
    });
    const input = screen.getByRole('combobox');
    expect(input).not.toHaveAttribute('tabindex', '-1');

    // BaseTypeahead invokes this external handler before its own IME guard, so
    // a composing Escape (isComposing / legacy keyCode 229) — which an IME uses
    // to cancel the pending candidate — must not exit edit mode here.
    fireEvent.keyDown(input, {key: 'Escape', isComposing: true});
    expect(screen.getByRole('combobox')).not.toHaveAttribute('tabindex', '-1');
    fireEvent.keyDown(input, {key: 'Escape', keyCode: 229});
    expect(screen.getByRole('combobox')).not.toHaveAttribute('tabindex', '-1');

    // A real, non-composing Escape still exits edit mode: the token is
    // restored and the collapsed input drops back out of the Tab order.
    fireEvent.keyDown(input, {key: 'Escape'});
    expect(screen.getByRole('combobox')).toHaveAttribute('tabindex', '-1');
  });
});

describe('Typeahead Backspace and Delete on the token', () => {
  function tokenButton() {
    return screen.getByRole('button', {
      name: new RegExp(`${fruits[0].label}$`),
    });
  }

  it.each(['Backspace', 'Delete'])(
    '%s on the token clears the value as the clear button does, announces it, and focuses the empty input',
    async key => {
      const onChange = vi.fn();
      render(
        <Typeahead
          label="Fruit"
          searchSource={fruitSource}
          value={fruits[0]}
          onChange={onChange}
        />,
      );
      tokenButton().focus();
      fireEvent.keyDown(tokenButton(), {key});
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith(null);
      const input = screen.getByRole<HTMLInputElement>('combobox');
      expect(input).toHaveFocus();
      expect(input.value).toBe('');
      await waitFor(() => {
        expect(
          document.querySelector('[data-astryx-live-region="polite"]')
            ?.textContent,
        ).toBe(`Cleared ${fruits[0].label}`);
      });
    },
  );

  it('Backspace on the token starts editing when there is no clear button', () => {
    const onChange = vi.fn();
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={onChange}
        hasClear={false}
      />,
    );
    tokenButton().focus();
    fireEvent.keyDown(tokenButton(), {key: 'Backspace'});
    expect(onChange).not.toHaveBeenCalled();
    const input = screen.getByRole<HTMLInputElement>('combobox');
    expect(input).toHaveFocus();
    expect(input.value).toBe(fruits[0].label);
  });

  it('other keys and a disabled field leave the value alone', () => {
    const onChange = vi.fn();
    const {rerender} = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={onChange}
      />,
    );
    fireEvent.keyDown(tokenButton(), {key: 'a'});
    rerender(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={onChange}
        isDisabled
      />,
    );
    fireEvent.keyDown(tokenButton(), {key: 'Backspace'});
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe('Typeahead collapsed input tab order', () => {
  it('removes the invisible input from the Tab order while a token is shown', () => {
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={() => {}}
      />,
    );
    // While the token is shown the input is collapsed (width 0 / opacity 0);
    // it must stay programmatically focusable for token interactions but must
    // not be an invisible Tab stop (WCAG 2.4.3 / 2.4.7).
    expect(screen.getByRole('combobox')).toHaveAttribute('tabindex', '-1');
  });

  it('Tab from the token skips the invisible input', async () => {
    const user = userEvent.setup();
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={() => {}}
      />,
    );
    // Focus the token's internal button, then Tab away — focus must not land
    // on the visually hidden combobox input.
    const tokenButton = screen.getByRole('button', {
      name: new RegExp(`${fruits[0].label}$`),
    });
    tokenButton.focus();
    await user.tab();
    expect(screen.getByRole('combobox')).not.toHaveFocus();
  });

  it('hands focus to the input when the parent clears the value under a focused token', () => {
    const at = (value: SearchableItem | null) => (
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={value}
        onChange={() => {}}
      />
    );
    const view = render(at(fruits[0]));
    screen.getByRole('button', {name: /Apple/}).focus();
    // The token leaves with the value; focus goes to the input that takes its
    // place rather than falling to the document.
    view.rerender(at(null));
    expect(screen.getByRole('combobox')).toHaveFocus();
  });

  it('opens no suggestions when the handoff focuses a hasEntriesOnFocus input', () => {
    const bootstrap = vi.fn(() => fruits.slice(0, 3));
    const onOpenChange = vi.fn();
    const at = (value: SearchableItem | null) => (
      <Typeahead
        label="Fruit"
        searchSource={{...fruitSource, bootstrap}}
        value={value}
        onChange={() => {}}
        onOpenChange={onOpenChange}
        hasEntriesOnFocus
      />
    );
    const view = render(at(fruits[0]));
    screen.getByRole('button', {name: /Apple/}).focus();
    view.rerender(at(null));
    const input = screen.getByRole('combobox');
    expect(input).toHaveFocus();
    expect(bootstrap).not.toHaveBeenCalled();
    expect(onOpenChange).not.toHaveBeenCalledWith(true);
    expect(input).not.toHaveAttribute('aria-expanded', 'true');
  });

  it('keeps the input in the Tab order when no token is shown', () => {
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
      />,
    );
    expect(screen.getByRole('combobox')).not.toHaveAttribute('tabindex');
  });

  it('restores the input to the Tab order in edit mode', () => {
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={() => {}}
      />,
    );
    // Entering edit mode removes the token and uncollapses the input
    const tokenText = screen.getByText(fruits[0].label, VISIBLE);
    fireEvent.click(tokenText.closest('div')!);
    expect(screen.getByRole('combobox')).not.toHaveAttribute('tabindex');
  });
});

describe('BaseTypeahead paste behavior', () => {
  it('pasting text triggers search results like typing', async () => {
    const user = userEvent.setup();
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        debounceMs={0}
      />,
    );

    const input = screen.getByRole('combobox');
    await user.click(input);
    await user.paste('App');

    await waitFor(() => {
      expect(screen.getByText('Apple')).toBeInTheDocument();
    });
  });

  it('pasting non-matching text shows no results', async () => {
    const user = userEvent.setup();
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        debounceMs={0}
      />,
    );

    const input = screen.getByRole('combobox');
    await user.click(input);
    await user.paste('xyz');

    await waitFor(() => {
      expect(screen.getByText('No results found')).toBeInTheDocument();
    });
  });

  it('scrolls the highlighted option into view during arrow navigation', async () => {
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    });
    try {
      const user = userEvent.setup();
      render(
        <BaseTypeahead
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          debounceMs={0}
        />,
      );

      const input = screen.getByRole('combobox');
      await user.click(input);
      await user.paste('e'); // matches multiple fruits, opens listbox
      await waitFor(() => {
        expect(screen.getByRole('listbox', {hidden: true})).toBeInTheDocument();
      });

      scrollIntoView.mockClear();
      await user.keyboard('{ArrowDown}');
      await user.keyboard('{ArrowDown}');

      expect(scrollIntoView).toHaveBeenCalledWith({block: 'nearest'});
    } finally {
      delete (HTMLElement.prototype as unknown as {scrollIntoView?: unknown})
        .scrollIntoView;
    }
  });

  it('highlights on hover without scrolling, keyboard still scrolls (#6077)', async () => {
    // Hover must highlight only: scrollIntoView under a stationary pointer
    // moves the next option under it, re-highlighting and scrolling again —
    // a runaway auto-scroll loop with no user input.
    const scrollIntoView = vi.fn();
    Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
      configurable: true,
      value: scrollIntoView,
    });
    try {
      const user = userEvent.setup();
      render(
        <BaseTypeahead
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          debounceMs={0}
        />,
      );

      const input = screen.getByRole('combobox');
      await user.click(input);
      await user.paste('e'); // matches Cherry, Date, Elderberry
      await waitFor(() => {
        expect(screen.getByRole('listbox', {hidden: true})).toBeInTheDocument();
      });

      scrollIntoView.mockClear();
      const options = screen.getAllByRole('option', {hidden: true});
      fireEvent.pointerMove(options[1], {screenX: 156, screenY: 156});
      fireEvent.mouseMove(options[1]);

      expect(input.getAttribute('aria-activedescendant')).toBe(options[1].id);
      expect(scrollIntoView).not.toHaveBeenCalled();

      await user.keyboard('{ArrowDown}');
      expect(scrollIntoView).toHaveBeenCalledWith({block: 'nearest'});
    } finally {
      delete (HTMLElement.prototype as unknown as {scrollIntoView?: unknown})
        .scrollIntoView;
    }
  });
});

describe('BaseTypeahead highlight under a resting pointer', () => {
  it('keeps the keyboard highlight when an option appears under the pointer, and follows pointer movement', async () => {
    // A menu that opens or reflows under a pointer the user is not moving
    // fires mouseenter on the option that lands beneath it. Taking the
    // highlight from that would make Enter pick an option the user never
    // pointed at; only real pointer movement moves the highlight.
    const user = userEvent.setup();
    render(
      <BaseTypeahead
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        debounceMs={0}
      />,
    );

    const input = screen.getByRole('combobox');
    await user.click(input);
    await user.paste('e'); // matches Cherry, Date, Elderberry
    await waitFor(() => {
      expect(screen.getByRole('listbox', {hidden: true})).toBeInTheDocument();
    });
    const options = screen.getAllByRole('option', {hidden: true});
    expect(input.getAttribute('aria-activedescendant')).toBe(options[0].id);

    fireEvent.mouseEnter(options[2]);
    fireEvent.pointerMove(options[2], {screenX: 163, screenY: 163});
    expect(input.getAttribute('aria-activedescendant')).toBe(options[0].id);

    fireEvent.pointerMove(options[2], {screenX: 170, screenY: 170});
    fireEvent.mouseMove(options[2]);
    expect(input.getAttribute('aria-activedescendant')).toBe(options[2].id);
  });
});

describe('Typeahead disabledMessage', () => {
  // jsdom does not implement the Popover API used by the tooltip, so mock
  // showPopover/hidePopover to toggle a `popover-open` attribute the tests
  // can assert on.
  beforeEach(() => {
    HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
      this.setAttribute('popover-open', '');
    });
    HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
      this.removeAttribute('popover-open');
    });
  });

  // jsdom popover content is in the DOM but not "visible" in the
  // accessibility tree; use hidden: true to find it.
  const h = {hidden: true} as const;

  it('shows the reason tooltip on hover when disabled with a reason', async () => {
    render(
      <Typeahead
        label="Assignee"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        isDisabled
        disabledMessage="You need the Editor role"
      />,
    );

    // The field itself, by its own class: the input no longer sits directly
    // inside it — it is in the content lane that bounds the value — and
    // `mouseEnter` does not bubble, so the hover has to land on the element
    // the tooltip is actually bound to.
    const container = document.querySelector(
      '.astryx-typeahead',
    ) as HTMLElement;
    const tooltip = () => getTooltip();
    expect(tooltip()).toHaveTextContent('You need the Editor role');

    fireEvent.mouseEnter(container);
    fireEvent.pointerMove(container);
    await waitFor(() => {
      expect(tooltip()).toHaveAttribute('popover-open');
    });

    fireEvent.mouseLeave(container);
    await waitFor(() => {
      expect(tooltip()).not.toHaveAttribute('popover-open');
    });
  });

  it('shows the reason tooltip on keyboard focus', async () => {
    const user = userEvent.setup();
    render(
      <Typeahead
        label="Assignee"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        isDisabled
        disabledMessage="You need the Editor role"
      />,
    );

    const tooltip = () => getTooltip();
    await user.tab();
    expect(screen.getByRole('combobox')).toHaveFocus();
    await waitFor(() => {
      expect(tooltip()).toHaveAttribute('popover-open');
    });
  });

  it('does not render a tooltip when not disabled', () => {
    render(
      <Typeahead
        label="Assignee"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        disabledMessage="You need the Editor role"
      />,
    );
    expect(screen.queryByRole('tooltip', h)).not.toBeInTheDocument();
  });

  it('does not render a tooltip when disabled without a reason', () => {
    render(
      <Typeahead
        label="Assignee"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        isDisabled
      />,
    );
    expect(screen.queryByRole('tooltip', h)).not.toBeInTheDocument();
  });

  it('keeps the input focusable via aria-disabled when a reason is provided', () => {
    render(
      <Typeahead
        label="Assignee"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        isDisabled
        disabledMessage="You need the Editor role"
      />,
    );
    const input = screen.getByRole('combobox');
    expect(input).not.toBeDisabled();
    expect(input).toHaveAttribute('aria-disabled', 'true');
    expect(input).toHaveAttribute('readonly');
  });

  it('links the reason tooltip from the input via aria-describedby', () => {
    render(
      <Typeahead
        label="Assignee"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        isDisabled
        disabledMessage="You need the Editor role"
      />,
    );
    const input = screen.getByRole('combobox');
    const tooltip = getTooltip();
    expect(input.getAttribute('aria-describedby')).toContain(tooltip.id);
  });

  it('blocks typing and selection while focusable-disabled', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Typeahead
        label="Assignee"
        searchSource={fruitSource}
        value={null}
        onChange={onChange}
        isDisabled
        disabledMessage="You need the Editor role"
      />,
    );

    const input = screen.getByRole('combobox');
    await user.click(input);
    await user.type(input, 'App');
    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('opens no list and picks nothing while focusable-disabled (spec:AST-085 FR2)', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Typeahead
        label="Assignee"
        searchSource={fruitSource}
        value={null}
        onChange={onChange}
        hasEntriesOnFocus
        isDisabled
        disabledMessage="You need the Editor role"
      />,
    );
    const input = screen.getByRole('combobox');
    await user.click(input);
    await user.click(input);
    await user.keyboard('{ArrowDown}{Enter}');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('option', {hidden: true})).toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('does not reopen on a click into the still-focused input once disabled', async () => {
    const user = userEvent.setup();
    const field = (isDisabled: boolean) => (
      <Typeahead
        label="Assignee"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        hasEntriesOnFocus
        isDisabled={isDisabled}
        disabledMessage={isDisabled ? 'You need the Editor role' : undefined}
      />
    );
    const {rerender} = render(field(false));
    const input = screen.getByRole('combobox');
    await user.click(input);
    await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'true'));
    // A pick closes the list and leaves focus in the input.
    await user.click(screen.getAllByRole('option', {hidden: true})[0]);
    await waitFor(() =>
      expect(input).toHaveAttribute('aria-expanded', 'false'),
    );
    rerender(field(true));
    const disabled = screen.getByRole('combobox');
    await user.click(disabled);
    await user.click(disabled);
    expect(disabled).toHaveAttribute('aria-expanded', 'false');
  });

  it('picks nothing from a list opened before the field became disabled, and lets it close', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const field = (isDisabled: boolean) => (
      <form onSubmit={onSubmit}>
        <Typeahead
          label="Assignee"
          searchSource={fruitSource}
          value={null}
          onChange={onChange}
          hasEntriesOnFocus
          isDisabled={isDisabled}
          disabledMessage="You need the Editor role"
        />
      </form>
    );
    const {rerender} = render(field(false));
    const input = screen.getByRole('combobox');
    await user.click(input);
    await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'true'));
    await user.keyboard('{ArrowDown}');

    rerender(field(true));
    // The open list stays in the DOM (hidden from the accessibility tree).
    await user.keyboard('{Enter}');
    fireEvent.click(screen.getAllByRole('option', {hidden: true})[0]);
    expect(onChange).not.toHaveBeenCalled();
    // Enter on the still-open list does not submit the form.
    expect(onSubmit).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    expect(input).toHaveAttribute('aria-expanded', 'false');
  });

  it('does not open a list for a search that settles after the field became disabled', async () => {
    let resolveSearch: (items: SearchableItem[]) => void = () => {};
    const pendingSource: SearchSource = {
      search: async () =>
        new Promise(resolve => {
          resolveSearch = resolve;
        }),
      bootstrap: () => [],
    };
    const user = userEvent.setup();
    const field = (isDisabled: boolean) => (
      <Typeahead
        label="Assignee"
        searchSource={pendingSource}
        value={null}
        onChange={() => {}}
        debounceMs={0}
        isDisabled={isDisabled}
        disabledMessage={isDisabled ? 'You need the Editor role' : undefined}
      />
    );
    const {rerender} = render(field(false));
    const input = screen.getByRole('combobox');
    await user.type(input, 'ap');
    rerender(field(true));
    await act(async () => {
      resolveSearch(fruits);
    });
    expect(screen.getByRole('combobox')).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('keeps its tab stop when disabled without a reason', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <>
        <button type="button">Before</button>
        <Typeahead
          label="Assignee"
          searchSource={fruitSource}
          value={null}
          onChange={onChange}
          hasEntriesOnFocus
          isDisabled
        />
      </>,
    );
    const input = screen.getByRole('combobox');
    expect(input).not.toBeDisabled();
    expect(input).toHaveAttribute('aria-disabled', 'true');
    expect(input).toHaveAttribute('readonly');

    screen.getByRole('button', {name: 'Before'}).focus();
    await user.tab();
    expect(input).toHaveFocus();
    await user.keyboard('Apple{Enter}');
    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(onChange).not.toHaveBeenCalled();
    // jsdom cannot match :focus-visible: the field's wrapper carries the
    // disabled focus ring's class (spec:AST-085 FR6).
    expect(input.closest(`.${NESTED_RING}`)).not.toBeNull();
  });

  it('drops a search answer that arrives after the field became disabled', async () => {
    let settle: (items: SearchableItem[]) => void = () => {};
    const searchSource: SearchSource = {
      search: async () =>
        new Promise<SearchableItem[]>(resolve => {
          settle = resolve;
        }),
      bootstrap: () => [],
    };
    const props = {
      label: 'Assignee',
      searchSource,
      value: null,
      onChange: () => {},
      debounceMs: 0,
    };
    const {rerender} = render(<Typeahead {...props} />);
    const input = screen.getByRole('combobox');
    fireEvent.change(input, {target: {value: 'Ap'}});
    await waitFor(() => {
      expect(getBusySpinner()).toBeInTheDocument();
    });

    rerender(<Typeahead {...props} isDisabled />);
    expect(queryBusySpinner()).not.toBeInTheDocument();
    await act(async () => {
      settle(fruits.slice(0, 1));
      await Promise.resolve();
    });

    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(
      document.querySelector('[data-astryx-live-region="polite"]')
        ?.textContent ?? '',
    ).toBe('');
    // The dropped query has no outcome: no empty state either.
    expect(screen.queryByText('No results found')).not.toBeInTheDocument();
  });
});

describe('Typeahead statusVariant forwarding', () => {
  it('defaults to attached (status renders with data-variant="attached")', () => {
    const {container} = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        status={{type: 'error', message: 'Required'}}
      />,
    );
    expect(container.querySelector('.astryx-field-status')).toHaveAttribute(
      'data-variant',
      'attached',
    );
  });

  it('forwards statusVariant="detached" to the underlying Field status', () => {
    const {container} = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        status={{type: 'error', message: 'Required'}}
        statusVariant="detached"
      />,
    );
    expect(container.querySelector('.astryx-field-status')).toHaveAttribute(
      'data-variant',
      'detached',
    );
  });
});

describe('busy indicator ownership', () => {
  /** A source that stays in flight until the test settles it. */
  const pendingSource = () => {
    let settle: (items: SearchableItem[]) => void = () => {};
    return {
      source: {
        search: async () =>
          new Promise<SearchableItem[]>(resolve => {
            settle = resolve;
          }),
        bootstrap: () => [],
      },
      settle: (items: SearchableItem[] = []) => settle(items),
    };
  };

  it('renders its own indicator for a direct caller', async () => {
    // BaseTypeaheadProps is re-exported from the package entry point, so the
    // base has direct callers this repo cannot see. They painted no indicator
    // of their own — the base did it for them — so it keeps doing it. The
    // Spinner is decorative and the base announces the search's busy start
    // through the shared channel (spec:AST-086 FR8).
    const {source, settle} = pendingSource();
    render(
      <BaseTypeahead
        searchSource={source}
        value={null}
        onChange={() => {}}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');

    fireEvent.change(input, {target: {value: 'App'}});
    await waitFor(() => {
      expect(getBusySpinner()).toBeInTheDocument();
    });
    // A Spinner, not the static clock glyph this used to render: `clock`
    // means *time* everywhere else in core, and nothing about it moved while
    // a search was out.
    expect(getBusySpinner().querySelector('svg')).toBeInTheDocument();

    await act(async () => {
      settle();
      await Promise.resolve();
    });
    expect(queryBusySpinner()).not.toBeInTheDocument();
  });

  it('hands the indicator over to a field that takes it, and renders none itself', async () => {
    // Typeahead and Tokenizer paint the spinner in the one inline-end lane
    // they already own. Two indicators in one field is the defect this PR
    // exists to fix, so the base must yield rather than add to it.
    const {source, settle} = pendingSource();
    // A real lane with its notify spied, rather than a hand-built object: the
    // lane is a store now, and the base must drive the store the wrappers use.
    const lane = createBusyIndicatorLane();
    const onLoadingChange = vi.fn(lane.onBusyChange);
    render(
      <BusyIndicatorLaneProvider
        value={{...lane, onBusyChange: onLoadingChange}}>
        <BaseTypeahead
          searchSource={source}
          value={null}
          onChange={() => {}}
          debounceMs={0}
        />
      </BusyIndicatorLaneProvider>,
    );
    const input = screen.getByRole('combobox');

    fireEvent.change(input, {target: {value: 'App'}});
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-busy', 'true');
    });
    // Scoped by name: the announcer for result counts is a role="status"
    // live region too, and it is not the indicator.
    expect(queryBusySpinner()).not.toBeInTheDocument();
    expect(onLoadingChange).toHaveBeenLastCalledWith(true);

    await act(async () => {
      settle();
      await Promise.resolve();
    });
    expect(onLoadingChange).toHaveBeenLastCalledWith(false);
  });

  it('keeps the busy handoff out of the exported prop surface', async () => {
    // The handoff used to be `__onLoadingChange` on BaseTypeaheadProps, which
    // the package entry point re-exports — so a builder reading the exported
    // declaration would find it and could reasonably wire it, pinning a detail
    // between two wrappers and their base as permanent API. An `@internal` tag
    // is a note to a reader; a module boundary is the actual seam.
    const entry = await import('./index');
    expect(Object.keys(entry)).not.toContain('BusyIndicatorLaneProvider');
    expect(Object.keys(entry)).not.toContain('useBusyIndicatorLane');

    const source = await readFile(
      resolve(__dirname, 'BaseTypeahead.tsx'),
      'utf8',
    );
    expect(source).not.toContain('__onLoadingChange');
  });

  it('reports each transition once, and reports nothing when nothing changed', async () => {
    // Edge-triggered on purpose. Every keystroke below the query threshold
    // clears the flag, and an unconditional report would hand the wrapper a
    // `false` per character — each one a state write, and on a field that is
    // re-rendering as the user types.
    const {source, settle} = pendingSource();
    // A real lane with its notify spied, rather than a hand-built object: the
    // lane is a store now, and the base must drive the store the wrappers use.
    const lane = createBusyIndicatorLane();
    const onLoadingChange = vi.fn(lane.onBusyChange);
    render(
      <BusyIndicatorLaneProvider
        value={{...lane, onBusyChange: onLoadingChange}}>
        <BaseTypeahead
          searchSource={source}
          value={null}
          onChange={() => {}}
          minQueryLength={3}
          debounceMs={0}
        />
      </BusyIndicatorLaneProvider>,
    );
    const input = screen.getByRole('combobox');

    // Below the threshold: no search, so nothing to report.
    fireEvent.change(input, {target: {value: 'A'}});
    fireEvent.change(input, {target: {value: 'Ap'}});
    await act(async () => {
      await Promise.resolve();
    });
    expect(onLoadingChange).not.toHaveBeenCalled();

    fireEvent.change(input, {target: {value: 'App'}});
    await waitFor(() => {
      expect(onLoadingChange).toHaveBeenCalledTimes(1);
    });
    expect(onLoadingChange).toHaveBeenCalledWith(true);

    // Back below the threshold: one report out, not one per keystroke.
    fireEvent.change(input, {target: {value: 'Ap'}});
    fireEvent.change(input, {target: {value: 'A'}});
    fireEvent.change(input, {target: {value: ''}});
    await act(async () => {
      settle();
      await Promise.resolve();
    });
    expect(onLoadingChange).toHaveBeenCalledTimes(2);
    expect(onLoadingChange).toHaveBeenLastCalledWith(false);
  });
});

describe('end controls stay in flow', () => {
  // The fix for the transform bug, expressed as a rule rather than a
  // measurement: these controls are ordinary flex siblings of the input, so
  // they take up room and nothing has to reserve it for them. jsdom performs
  // no layout, so what is asserted is the absence of the two things that
  // stopped that being true — an out-of-flow lane, and a padding reserve fed
  // by a measured width. The geometry itself is browser-verified in the PR.
  it('renders the clear button without taking it out of flow', () => {
    const {container} = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={() => {}}
      />,
    );
    const field = container.querySelector('.astryx-typeahead');
    const clear = screen.getByRole('button', {name: /clear/i});
    expect(field).toContainElement(clear);
    // The controls sit in a lane that is itself an ordinary in-flow child of
    // the field — not a box positioned over it, which is what reserved no
    // room and put the input underneath.
    const lane = clear.parentElement as HTMLElement;
    expect(lane.parentElement).toBe(field);
    expect(getComputedStyle(lane).position).not.toBe('absolute');
  });

  it('never reserves room with a measured width', () => {
    // The custom property is Tokenizer's mechanism and must not reappear
    // here: a width measured in viewport space and spent as local padding is
    // wrong under any CSS transform (measured on Tokenizer's 123px lane,
    // scale(.5) covered 14px of the query and scale(2) left a 125.95px gap).
    const {container} = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={() => {}}
      />,
    );
    expect(
      container.querySelector('[style*="--_tokenizer-end-lane-width"]'),
    ).toBeNull();
  });

  it('holds the controls at the inline end when a token shows', () => {
    // `auto` gives free space to the margin rather than to a sibling, so the
    // controls stay in the corner in the states where the content lane is not
    // the only flexible item in the row. Without it the clear button sat
    // against the token in mid-field instead of in the corner (measured:
    // x=39 in a 300px field, against TextInput's 281).
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={() => {}}
      />,
    );
    const clear = screen.getByRole('button', {name: /clear/i});
    const lane = clear.parentElement as HTMLElement;
    expect(getComputedStyle(lane).marginInlineStart).toBe('auto');
  });

  it('keeps the field on one row so the controls cannot be pushed off it', () => {
    // `flex-wrap` moves an item to a new line rather than shrinking it, so a
    // wrapping field put the controls on a row of their own once the token
    // got long. The shared field base does not wrap; this must not either.
    const {container} = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={() => {}}
      />,
    );
    const field = container.querySelector('.astryx-typeahead') as HTMLElement;
    expect(getComputedStyle(field).flexWrap).not.toBe('wrap');
  });

  it('keeps the input in flow while a token shows, so the field keeps its width', () => {
    // A field's width must not depend on its value. Every other field in the
    // family gets that for free: the `<input>` stays in flow and the field is
    // as wide as the input's own intrinsic width. This one used to take the
    // input out of flow and zero its width when a token showed, leaving the
    // field measuring the token — in a shrink-to-fit parent it snapped to the
    // value's length (199px to 57px in Chromium, #5560). Block parents hid it,
    // which is why no story caught it. jsdom resolves no layout, so assert the
    // mechanism: the input still occupies the row.
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={() => {}}
      />,
    );
    const input = screen.getByRole('combobox');
    const style = getComputedStyle(input);
    expect(style.position).not.toBe('absolute');
    expect(style.width).not.toBe('0px');
    expect(style.flex).not.toBe('0 0 0');
  });

  it('paints the token over the input rather than beside it', () => {
    // In flow the token would add its own width to the row — the same
    // value-dependent sizing from the other direction, where a long value
    // grows the field instead of collapsing it.
    const {container} = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={() => {}}
      />,
    );
    const token = container.querySelector('.astryx-token') as HTMLElement;
    expect(getComputedStyle(token).position).toBe('absolute');
  });

  it('lets the token take the pointer that the hidden input would swallow', () => {
    // The input still covers that space, so it has to stop intercepting the
    // clicks that enter edit mode.
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={() => {}}
      />,
    );
    expect(getComputedStyle(screen.getByRole('combobox')).pointerEvents).toBe(
      'none',
    );
  });
});

describe('the value is bounded by the content lane', () => {
  // Keeping the input in flow fixed the field's width, but it left the token
  // positioned against the whole field, which has no idea where the end
  // controls start. A value longer than the input then ran under the clear
  // button and out past the field's own border — measured in Chromium at
  // 28-33px of overlap and up to 4px outside the border, worse than the 12px
  // of overlap on main. The lane is the box the value may occupy: an ordinary
  // flex item that ends exactly where the end lane begins.
  //
  // jsdom resolves no layout, so what is asserted here is the mechanism. The
  // geometry is browser-verified in the PR.
  const renderWithValue = () =>
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={() => {}}
        hasClear
      />,
    );

  it('puts the input and the token in one lane, inside the field', () => {
    const {container} = renderWithValue();
    const field = container.querySelector('.astryx-typeahead');
    const input = screen.getByRole('combobox');
    const token = container.querySelector('.astryx-token') as HTMLElement;

    const lane = input.parentElement as HTMLElement;
    expect(lane).not.toBe(field);
    expect(lane.parentElement).toBe(field);
    // The token's containing block is the lane, which is what bounds it.
    expect(token.parentElement).toBe(lane);
    expect(getComputedStyle(lane).position).toBe('relative');
  });

  it('lets the lane yield its whole width, so a narrow field cannot overflow', () => {
    // `min-width: 0` is the half of this that the earlier `200px` floor got
    // wrong: the field states no width of its own, so it still shrinks to
    // whatever a narrow parent or an InputGroup gives it.
    const {container} = renderWithValue();
    const lane = screen.getByRole('combobox').parentElement as HTMLElement;
    const style = getComputedStyle(lane);
    expect(style.minWidth).toBe('0');
    expect(style.flexGrow).toBe('1');
    // Nothing states a width: a narrow parent gets all of it back.
    expect(
      (container.querySelector('.astryx-typeahead') as HTMLElement).style
        .minWidth,
    ).toBe('');
  });

  it("anchors the token at the lane's end, not just its start", () => {
    // The bound that stops the value reaching the end controls. Anchored at
    // one end only, the token is capped by the field's own padding box, which
    // is past the clear button.
    const {container} = renderWithValue();
    const token = container.querySelector('.astryx-token') as HTMLElement;
    const style = getComputedStyle(token);
    expect(style.insetInlineEnd).toBe('0');
    // `fit-content` against that pair of insets is what shrink-wraps the
    // label yet still caps it at the lane; the `auto` end margin is what
    // keeps the pair from being over-constrained and dropping the end inset.
    expect(style.width).toBe('fit-content');
    expect(style.marginInlineEnd).toBe('auto');
  });
});

// `emptySearchResultsText` was renamed to `emptySearchText` and widened from
// `string` to `ReactNode` (`spec:AST-056` FR1). The overlap ended in a minor
// release (`CLN-0001`–`CLN-0004`, `spec:AST-017` FR31): the old name is no
// longer part of the type and is no longer read.
describe('emptySearchText rename', () => {
  function searchForNothing() {
    fireEvent.change(screen.getByRole('combobox'), {
      target: {value: 'zzzzz'},
    });
  }

  describe('Typeahead', () => {
    it('renders an element, which the old string type could not express', async () => {
      render(
        <Typeahead
          label="Fruit"
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          debounceMs={0}
          emptySearchText={
            <span>
              Nothing ripe. <a href="/add">Add a fruit</a>
            </span>
          }
        />,
      );
      searchForNothing();

      await waitFor(() => {
        expect(screen.getByText('Add a fruit')).toBeInTheDocument();
      });
    });

    it('no longer reads the removed emptySearchResultsText (CLN-0002)', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      // The unknown prop reaches the root element, which React reports.
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      render(
        <Typeahead
          label="Fruit"
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          debounceMs={0}
          // @ts-expect-error -- removed in the minor release (CLN-0002)
          emptySearchResultsText="Nothing ripe"
        />,
      );
      searchForNothing();

      await waitFor(() => {
        expect(screen.getByText('No results found')).toBeInTheDocument();
      });
      expect(screen.queryByText('Nothing ripe')).not.toBeInTheDocument();
      expect(warn).not.toHaveBeenCalledWith(
        expect.stringContaining('is deprecated'),
      );
      warn.mockRestore();
      error.mockRestore();
    });
  });

  describe('BaseTypeahead', () => {
    it('announces the text of an element, not the catalog default', async () => {
      render(
        <BaseTypeahead
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          debounceMs={0}
          emptySearchText={
            <span>
              Nothing ripe. <a href="/add">Add a fruit</a>
            </span>
          }
        />,
      );
      searchForNothing();

      // Widening to ReactNode without this would hand the live region an
      // object: the AR1 defect, spread to a fourth component.
      await waitFor(() => {
        expect(
          document.querySelector('[data-astryx-live-region="polite"]'),
        ).toHaveTextContent('Nothing ripe. Add a fruit');
      });
    });

    it('no longer announces the removed emptySearchResultsText (CLN-0003)', async () => {
      // The unknown prop reaches the root element, which React reports.
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      render(
        <BaseTypeahead
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          debounceMs={0}
          // @ts-expect-error -- removed in the minor release (CLN-0003)
          emptySearchResultsText="Nothing ripe"
        />,
      );
      searchForNothing();

      await waitFor(() => {
        expect(
          document.querySelector('[data-astryx-live-region="polite"]'),
        ).toHaveTextContent('No results found');
      });
      expect(
        document.querySelector('[data-astryx-live-region="polite"]')
          ?.textContent,
      ).not.toContain('Nothing ripe');
      error.mockRestore();
    });
  });
});

describe('Typeahead consumer key handler order', () => {
  it('runs onKeyDown on the input after built-in key handling, so it cannot cancel navigation', async () => {
    let currentTarget: EventTarget | null = null;
    const onKeyDown = vi.fn((event: React.KeyboardEvent) => {
      currentTarget = event.currentTarget;
      event.preventDefault();
    });
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        debounceMs={0}
        hasEntriesOnFocus
        onKeyDown={onKeyDown}
      />,
    );
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);
    await waitFor(() => {
      expect(
        screen.getAllByRole('option', {hidden: true}).length,
      ).toBeGreaterThan(0);
    });
    fireEvent.keyDown(input, {key: 'ArrowDown'});
    expect(onKeyDown).toHaveBeenCalledOnce();
    expect(currentTarget).toBe(screen.getByRole('combobox'));
    expect(input).toHaveAttribute('aria-activedescendant');
  });
});

describe('Typeahead consumer key handler target', () => {
  it('still runs onKeyDown for keys on the clear button', () => {
    const onKeyDown = vi.fn();
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={fruits[0]}
        onChange={() => {}}
        onKeyDown={onKeyDown}
      />,
    );
    fireEvent.keyDown(screen.getByRole('button', {name: /clear/i}), {
      key: 'Enter',
    });
    expect(onKeyDown).toHaveBeenCalledOnce();
  });

  it('runs onKeyDown once for a key on the input', () => {
    const onKeyDown = vi.fn();
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        onKeyDown={onKeyDown}
      />,
    );
    fireEvent.keyDown(screen.getByRole('combobox'), {key: 'a'});
    expect(onKeyDown).toHaveBeenCalledOnce();
  });
});

describe('Typeahead caller aria-labelledby', () => {
  it('names the input by its label and a caller aria-labelledby', () => {
    render(
      <>
        <span id="billing-heading">Billing</span>
        <Typeahead
          label="Fruit"
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          aria-labelledby="billing-heading"
        />
      </>,
    );
    expect(
      screen.getByRole('combobox', {name: 'Fruit Billing'}),
    ).toBeInTheDocument();
  });

  it('names a grouped input by the group, its label, and a caller aria-labelledby', () => {
    render(
      <>
        <span id="billing-heading">Billing</span>
        <InputGroup label="Contact">
          <Typeahead
            label="Fruit"
            searchSource={fruitSource}
            value={null}
            onChange={() => {}}
            aria-labelledby="billing-heading"
          />
        </InputGroup>
      </>,
    );
    expect(
      screen.getByRole('combobox', {name: 'Contact Fruit Billing'}),
    ).toBeInTheDocument();
  });
});

describe('input busy: isLoading and changeAction', () => {
  // The input-field family's second busy meaning (docs/families/input-fields.md,
  // FR5–FR7): `isLoading` and a pending `changeAction` say the field VALUE is
  // resolving or being saved. A search in flight is the other meaning, owned by
  // BaseTypeahead. Both surface as the one Spinner in the end lane and one
  // `aria-busy` on the combobox, never two.
  const apple = fruits[0];

  /** A source that stays in flight until the test settles it. */
  const pendingSource = () => {
    let settle: (items: SearchableItem[]) => void = () => {};
    return {
      source: {
        search: async () =>
          new Promise<SearchableItem[]>(resolve => {
            settle = resolve;
          }),
        bootstrap: () => [],
      },
      settle: (items: SearchableItem[] = []) => settle(items),
    };
  };

  const selectApple = async (input: HTMLElement) => {
    fireEvent.change(input, {target: {value: 'App'}});
    const option = await screen.findByRole('option', {
      name: 'Apple',
      hidden: true,
    });
    fireEvent.click(option);
  };

  const token = (container: HTMLElement) =>
    container.querySelector('.astryx-token');

  /**
   * Every Action a test leaves pending. React entangles all async actions in
   * one instance-wide scope (ReactFiberAsyncAction), so an Action one test
   * never settles keeps every later test's transition from ever completing.
   * Settling them here keeps each test's settlement its own.
   */
  const pendingActions: (() => void)[][] = [];

  /** Settle a deferred Action and let React finish its transition. */
  const settleAction = async (resolve: () => void) => {
    await act(async () => {
      resolve();
      // A macrotask rather than a fixed count of microtask hops: two
      // entangled Actions take more hops to settle than one.
      await new Promise(r => setTimeout(r, 0));
    });
  };

  /** An Action that stays pending until the test settles it, one resolver per call. */
  const deferredAction = () => {
    const resolvers: (() => void)[] = [];
    pendingActions.push(resolvers);
    const changeAction = vi.fn<(item: SearchableItem | null) => Promise<void>>(
      async () =>
        new Promise<void>(resolve => {
          resolvers.push(resolve);
        }),
    );
    return {changeAction, resolvers};
  };

  afterEach(async () => {
    const outstanding = pendingActions.splice(0);
    await settleAction(() => {
      outstanding.flat().forEach(resolve => resolve());
    });
  });

  it('isLoading marks the value busy without touching the search (FR5)', async () => {
    const onChange = vi.fn();
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={onChange}
        debounceMs={0}
        isLoading
      />,
    );
    const input = screen.getByRole('combobox');
    expect(input).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByRole('img', {name: 'Loading'})).toHaveLength(1);
    // Busy is a presentation, not a lock: the field stays editable and the
    // source's results stay reachable and selectable.
    expect(input).not.toBeDisabled();
    expect(input).not.toHaveAttribute('readonly');

    await selectApple(input);
    expect(onChange).toHaveBeenCalledWith(apple);
  });

  it('changes nothing for a caller that passes neither prop', async () => {
    const onChange = vi.fn();
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={onChange}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');
    await selectApple(input);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(apple);
    expect(input).not.toHaveAttribute('aria-busy');
    expect(
      screen.queryByRole('img', {name: 'Loading'}),
    ).not.toBeInTheDocument();
  });

  it('runs onChange first, then changeAction with the same proposed value (FR6)', async () => {
    const order: string[] = [];
    const onChange = vi.fn((item: SearchableItem | null) => {
      order.push(`onChange:${item?.id}`);
    });
    const changeAction = vi.fn((item: SearchableItem | null) => {
      order.push(`changeAction:${item?.id}`);
    });
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={onChange}
        changeAction={changeAction}
        debounceMs={0}
      />,
    );
    await selectApple(screen.getByRole('combobox'));
    await waitFor(() => {
      expect(changeAction).toHaveBeenCalledWith(apple);
    });
    expect(order).toEqual(['onChange:1', 'changeAction:1']);
  });

  it('shows the proposed value and busy state until the Action settles, then yields to the prop', async () => {
    let resolveAction: (() => void) | undefined;
    const changeAction = vi.fn(
      async () =>
        new Promise<void>(resolve => {
          resolveAction = resolve;
        }),
    );
    // The parent never accepts the value: the proposed token must show while
    // the Action is pending and give way to the prop once it settles.
    const {container} = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        changeAction={changeAction}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');
    await selectApple(input);

    await waitFor(() => {
      expect(token(container)).toHaveTextContent('Apple');
    });
    expect(input).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByRole('img', {name: 'Loading'})).toHaveLength(1);

    await act(async () => {
      resolveAction?.();
      await Promise.resolve();
    });
    expect(token(container)).toBeNull();
    expect(input).not.toHaveAttribute('aria-busy');
    expect(
      screen.queryByRole('img', {name: 'Loading'}),
    ).not.toBeInTheDocument();
  });

  it('keeps the value once the parent accepts it', async () => {
    let resolveAction: (() => void) | undefined;
    const changeAction = vi.fn(
      async () =>
        new Promise<void>(resolve => {
          resolveAction = resolve;
        }),
    );
    function Harness() {
      const [value, setValue] = useState<SearchableItem | null>(null);
      return (
        <Typeahead
          label="Fruit"
          searchSource={fruitSource}
          value={value}
          onChange={setValue}
          changeAction={changeAction}
          debounceMs={0}
        />
      );
    }
    const {container} = render(<Harness />);
    const input = screen.getByRole('combobox');
    await selectApple(input);
    await waitFor(() => {
      expect(token(container)).toHaveTextContent('Apple');
    });

    await act(async () => {
      resolveAction?.();
      await Promise.resolve();
    });
    expect(token(container)).toHaveTextContent('Apple');
    expect(input).not.toHaveAttribute('aria-busy');
    expect(
      screen.queryByRole('img', {name: 'Loading'}),
    ).not.toBeInTheDocument();
  });

  it('routes the clear button through the Action too (FR6, no clear-path gap)', async () => {
    const order: string[] = [];
    const onChange = vi.fn((item: SearchableItem | null) => {
      order.push(`onChange:${item?.id ?? 'null'}`);
    });
    const changeAction = vi.fn((item: SearchableItem | null) => {
      order.push(`changeAction:${item?.id ?? 'null'}`);
    });
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={apple}
        onChange={onChange}
        changeAction={changeAction}
        hasClear
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Clear selection'}));
    await waitFor(() => {
      expect(changeAction).toHaveBeenCalledWith(null);
    });
    expect(order).toEqual(['onChange:null', 'changeAction:null']);
  });

  it('enters edit mode with the proposed value, not the stale prop', async () => {
    const {changeAction} = deferredAction();
    const {container} = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        changeAction={changeAction}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');
    await selectApple(input);
    await waitFor(() => {
      expect(token(container)).toHaveTextContent('Apple');
    });

    fireEvent.click(token(container) as HTMLElement);
    await waitFor(() => {
      expect(input).toHaveValue('Apple');
    });
  });

  it('paints one Spinner and one aria-busy when a search and the value are busy at once (FR7)', async () => {
    const {source, settle} = pendingSource();
    render(
      <Typeahead
        label="Fruit"
        searchSource={source}
        value={null}
        onChange={() => {}}
        debounceMs={0}
        isLoading
      />,
    );
    const input = screen.getByRole('combobox');
    fireEvent.change(input, {target: {value: 'App'}});
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-busy', 'true');
    });
    expect(screen.getAllByRole('img', {name: 'Loading'})).toHaveLength(1);

    // The search settles; the value is still busy, so the one indicator stays.
    await act(async () => {
      settle();
      await Promise.resolve();
    });
    expect(screen.getAllByRole('img', {name: 'Loading'})).toHaveLength(1);
    expect(input).toHaveAttribute('aria-busy', 'true');
  });

  /** Click the token, then wait for edit mode to seed the input with its label. */
  const enterEditMode = async (
    container: HTMLElement,
    input: HTMLElement,
    label: string,
  ) => {
    fireEvent.click(token(container) as HTMLElement);
    await waitFor(() => {
      expect(input).toHaveValue(label);
    });
  };

  // In edit mode the label's search opens the list: the first Escape hides
  // it, and the second leaves edit mode.
  const escapeEditMode = async (input: HTMLElement) => {
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });
    fireEvent.keyDown(input, {key: 'Escape'});
    expect(input).toHaveAttribute('aria-expanded', 'false');
    fireEvent.keyDown(input, {key: 'Escape'});
  };

  it('runs a second selection at once while the first Action is pending and stays busy until both settle', async () => {
    const onChange = vi.fn<(item: SearchableItem | null) => void>();
    const {changeAction, resolvers} = deferredAction();
    const {container} = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={onChange}
        changeAction={changeAction}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');
    await selectApple(input);
    await waitFor(() => {
      expect(token(container)).toHaveTextContent('Apple');
    });

    // Re-open from the proposed token and pick something else before the
    // first Action has settled.
    await enterEditMode(container, input, 'Apple');
    fireEvent.change(input, {target: {value: 'Ban'}});
    fireEvent.click(
      await screen.findByRole('option', {name: 'Banana', hidden: true}),
    );
    await waitFor(() => {
      expect(token(container)).toHaveTextContent('Banana');
    });
    // The second Action does not wait behind the first.
    expect(changeAction.mock.calls.map(call => call[0])).toEqual([
      apple,
      fruits[1],
    ]);
    expect(onChange.mock.calls.map(call => call[0])).toEqual([
      apple,
      fruits[1],
    ]);
    expect(input).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByRole('img', {name: 'Loading'})).toHaveLength(1);

    // One of two pending Actions settling is not "settled": the latest
    // proposal stays and so does busy.
    await settleAction(resolvers[0]);
    expect(token(container)).toHaveTextContent('Banana');
    expect(input).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByRole('img', {name: 'Loading'})).toHaveLength(1);

    await settleAction(resolvers[1]);
    expect(token(container)).toBeNull();
    expect(input).not.toHaveAttribute('aria-busy');
    expect(
      screen.queryByRole('img', {name: 'Loading'}),
    ).not.toBeInTheDocument();
  });

  it('clears at once while a selection Action is still pending, running changeAction(null) immediately', async () => {
    const {changeAction, resolvers} = deferredAction();
    function Harness() {
      const [value, setValue] = useState<SearchableItem | null>(null);
      return (
        <Typeahead
          label="Fruit"
          searchSource={fruitSource}
          value={value}
          onChange={setValue}
          changeAction={changeAction}
          debounceMs={0}
          hasClear
        />
      );
    }
    const {container} = render(<Harness />);
    const input = screen.getByRole('combobox');
    await selectApple(input);
    await waitFor(() => {
      expect(token(container)).toHaveTextContent('Apple');
    });

    fireEvent.click(screen.getByRole('button', {name: 'Clear selection'}));
    expect(changeAction.mock.calls.map(call => call[0])).toEqual([apple, null]);
    expect(token(container)).toBeNull();
    expect(input).toHaveFocus();
    // The parent accepted the clear synchronously, so nothing diverges.
    expect(input).not.toHaveAttribute('aria-busy');
    expect(
      screen.queryByRole('img', {name: 'Loading'}),
    ).not.toBeInTheDocument();

    await settleAction(() => {
      resolvers[0]();
      resolvers[1]();
    });
    expect(token(container)).toBeNull();
    expect(input).not.toHaveAttribute('aria-busy');
  });

  it('gates the clear button on the accepted value, not the proposed one, on both Action paths', async () => {
    const {changeAction} = deferredAction();
    // Selection path: a proposal the parent has not accepted offers no clear.
    const first = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        changeAction={changeAction}
        debounceMs={0}
        hasClear
      />,
    );
    const input = screen.getByRole('combobox');
    await selectApple(input);
    await waitFor(() => {
      expect(token(first.container)).toHaveTextContent('Apple');
    });
    expect(input).toHaveAttribute('aria-busy', 'true');
    expect(
      screen.queryByRole('button', {name: 'Clear selection'}),
    ).not.toBeInTheDocument();
    // Once the parent accepts it, the clear button follows the prop.
    first.rerender(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={apple}
        onChange={() => {}}
        changeAction={changeAction}
        debounceMs={0}
        hasClear
      />,
    );
    expect(
      screen.getByRole('button', {name: 'Clear selection'}),
    ).toBeInTheDocument();
    expect(input).not.toHaveAttribute('aria-busy');
    first.unmount();

    // Clear path: the token leaves with the proposal, the clear button stays
    // with the prop (Selector parity).
    const second = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={apple}
        onChange={() => {}}
        changeAction={changeAction}
        hasClear
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: 'Clear selection'}));
    await waitFor(() => {
      expect(token(second.container)).toBeNull();
    });
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByRole('img', {name: 'Loading'})).toHaveLength(1);
    expect(
      screen.getByRole('button', {name: 'Clear selection'}),
    ).toBeInTheDocument();
  });

  it('marks the proposed item selected in the listbox while its Action is pending', async () => {
    const {changeAction} = deferredAction();
    const {container} = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        changeAction={changeAction}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');
    await selectApple(input);
    await waitFor(() => {
      expect(token(container)).toHaveTextContent('Apple');
    });

    await enterEditMode(container, input, 'Apple');
    // Widen the query so the list holds more than the proposed item.
    fireEvent.change(input, {target: {value: 'a'}});
    const proposed = await screen.findByRole('option', {
      name: 'Apple',
      hidden: true,
    });
    expect(proposed).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.getByRole('option', {name: 'Banana', hidden: true}),
    ).toHaveAttribute('aria-selected', 'false');
    expect(input).toHaveAttribute('aria-busy', 'true');
  });

  it('holds busy while either isLoading or a pending Action is active, and releases only when both do', async () => {
    const {changeAction, resolvers} = deferredAction();
    const at = (isLoading: boolean) => (
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        changeAction={changeAction}
        debounceMs={0}
        isLoading={isLoading}
      />
    );
    const view = render(at(false));
    const input = screen.getByRole('combobox');
    await selectApple(input);
    await waitFor(() => {
      expect(token(view.container)).toHaveTextContent('Apple');
    });
    expect(input).toHaveAttribute('aria-busy', 'true');

    view.rerender(at(true));
    expect(input).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByRole('img', {name: 'Loading'})).toHaveLength(1);

    // The Action settles (the parent never accepted, so the proposal leaves)
    // but isLoading still holds: still busy, still one indicator.
    await settleAction(resolvers[0]);
    expect(token(view.container)).toBeNull();
    expect(input).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByRole('img', {name: 'Loading'})).toHaveLength(1);

    view.rerender(at(false));
    expect(input).not.toHaveAttribute('aria-busy');
    expect(
      screen.queryByRole('img', {name: 'Loading'}),
    ).not.toBeInTheDocument();
  });

  it('keeps the one Spinner and aria-busy when isLoading turns off while a search is still in flight (FR7)', async () => {
    const {source, settle} = pendingSource();
    const at = (isLoading: boolean) => (
      <Typeahead
        label="Fruit"
        searchSource={source}
        value={null}
        onChange={() => {}}
        debounceMs={0}
        isLoading={isLoading}
      />
    );
    const view = render(at(true));
    const input = screen.getByRole('combobox');
    fireEvent.change(input, {target: {value: 'App'}});
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-busy', 'true');
    });

    // The value settles first; the search-busy half alone keeps the indicator.
    view.rerender(at(false));
    expect(input).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByRole('img', {name: 'Loading'})).toHaveLength(1);

    await act(async () => {
      settle();
      await Promise.resolve();
    });
    expect(input).not.toHaveAttribute('aria-busy');
    expect(
      screen.queryByRole('img', {name: 'Loading'}),
    ).not.toBeInTheDocument();
  });

  it('restores the proposed token on Escape while the Action is pending, and none once it is withdrawn', async () => {
    const onChange = vi.fn();
    const {changeAction, resolvers} = deferredAction();
    const {container} = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={onChange}
        changeAction={changeAction}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');
    await selectApple(input);
    await waitFor(() => {
      expect(token(container)).toHaveTextContent('Apple');
    });

    // Escape in edit mode restores the pre-edit presentation: the proposed
    // token, not the stale prop, and the Action is still the one pending.
    await enterEditMode(container, input, 'Apple');
    await escapeEditMode(input);
    expect(token(container)).toHaveTextContent('Apple');
    expect(input).toHaveAttribute('tabindex', '-1');
    expect(input).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByRole('img', {name: 'Loading'})).toHaveLength(1);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(changeAction).toHaveBeenCalledTimes(1);

    // Withdrawn while editing (the parent never accepted it): leaving edit
    // mode has no token to restore and resurrects none from the edit state.
    await enterEditMode(container, input, 'Apple');
    await settleAction(resolvers[0]);
    await escapeEditMode(input);
    expect(token(container)).toBeNull();
    expect(input).not.toHaveAttribute('tabindex', '-1');
    expect(input).not.toHaveAttribute('aria-busy');
    expect(
      screen.queryByRole('img', {name: 'Loading'}),
    ).not.toBeInTheDocument();
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("shows a controlled replacement at once while the Action is pending and ends that proposal's busy state", async () => {
    const {changeAction, resolvers} = deferredAction();
    const at = (value: SearchableItem | null) => (
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={value}
        onChange={() => {}}
        changeAction={changeAction}
        debounceMs={0}
      />
    );
    const view = render(at(null));
    const input = screen.getByRole('combobox');
    await selectApple(input);
    await waitFor(() => {
      expect(token(view.container)).toHaveTextContent('Apple');
    });
    expect(input).toHaveAttribute('aria-busy', 'true');

    // A different item from the parent mid-flight (external validation,
    // another controlled update) replaces the proposal at once, before the
    // old Action settles, and that proposal no longer holds the field busy:
    // optimism ends when the controlled value accepts or replaces it
    // (input-fields.md FR6).
    view.rerender(at(fruits[1]));
    expect(token(view.container)).toHaveTextContent('Banana');
    expect(input).not.toHaveAttribute('aria-busy');
    expect(
      screen.queryByRole('img', {name: 'Loading'}),
    ).not.toBeInTheDocument();
    expect(changeAction).toHaveBeenCalledTimes(1);

    // The old Action settling later changes nothing the user can see.
    await settleAction(resolvers[0]);
    expect(token(view.container)).toHaveTextContent('Banana');
    expect(input).not.toHaveAttribute('aria-busy');
    // Edit mode reads the replacement, not the superseded proposal.
    await enterEditMode(view.container, input, 'Banana');
  });

  it('keeps the proposal and busy state when the parent re-renders the same item as a fresh object', async () => {
    const {changeAction, resolvers} = deferredAction();
    // A parent mapping its rows (`{id: row.id, label: row.name}`) passes a
    // new object for the same item on every render. That is not a
    // replacement: item identity is its `id`, as for the listbox selection.
    const at = (value: SearchableItem | null) => (
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={value}
        onChange={() => {}}
        changeAction={changeAction}
        debounceMs={0}
      />
    );
    const view = render(at({...fruits[1]}));
    const input = screen.getByRole('combobox');
    await enterEditMode(view.container, input, 'Banana');
    await selectApple(input);
    await waitFor(() => {
      expect(token(view.container)).toHaveTextContent('Apple');
    });

    view.rerender(at({...fruits[1]}));
    expect(token(view.container)).toHaveTextContent('Apple');
    expect(input).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByRole('img', {name: 'Loading'})).toHaveLength(1);
    expect(changeAction).toHaveBeenCalledTimes(1);

    // Not accepted: the proposal leaves as its Action settles.
    await settleAction(resolvers[0]);
    expect(token(view.container)).toHaveTextContent('Banana');
    expect(input).not.toHaveAttribute('aria-busy');
  });

  it('returns focus to the input when an unaccepted selection Action withdraws the focused token', async () => {
    const {changeAction, resolvers} = deferredAction();
    const {container} = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        changeAction={changeAction}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');
    await selectApple(input);
    // The post-selection frame hands focus to the proposed token.
    await act(async () => {
      await new Promise(r => requestAnimationFrame(r));
    });
    expect(screen.getByRole('button', {name: /Apple/})).toHaveFocus();

    // Not accepted: the token leaves with its proposal, and focus moves to
    // the input that takes its place instead of falling to the document.
    await settleAction(resolvers[0]);
    expect(token(container)).toBeNull();
    expect(input).toHaveFocus();
  });

  it('opens no suggestions when an unaccepted Action hands focus to a hasEntriesOnFocus input', async () => {
    const {changeAction, resolvers} = deferredAction();
    const onOpenChange = vi.fn();
    const {container} = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        changeAction={changeAction}
        onOpenChange={onOpenChange}
        hasEntriesOnFocus
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');
    await selectApple(input);
    await act(async () => {
      await new Promise(r => requestAnimationFrame(r));
    });
    expect(screen.getByRole('button', {name: /Apple/})).toHaveFocus();
    expect(input).not.toHaveAttribute('aria-expanded', 'true');
    onOpenChange.mockClear();

    await settleAction(resolvers[0]);
    expect(token(container)).toBeNull();
    expect(input).toHaveFocus();
    await act(async () => {
      await new Promise(r => setTimeout(r, 20));
    });
    expect(onOpenChange).not.toHaveBeenCalledWith(true);
    expect(input).not.toHaveAttribute('aria-expanded', 'true');
  });

  it('moves focus to the restored token when a clear Action is not accepted', async () => {
    const {changeAction, resolvers} = deferredAction();
    const {container} = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={apple}
        onChange={() => {}}
        changeAction={changeAction}
        hasClear
      />,
    );
    const input = screen.getByRole('combobox');
    fireEvent.click(screen.getByRole('button', {name: 'Clear selection'}));
    await waitFor(() => {
      expect(token(container)).toBeNull();
    });
    expect(input).toHaveFocus();

    // Not accepted: the token comes back over the input, which is hidden and
    // out of the Tab order again, so focus moves to the token.
    await settleAction(resolvers[0]);
    expect(token(container)).toHaveTextContent('Apple');
    expect(input).toHaveAttribute('tabindex', '-1');
    expect(screen.getByRole('button', {name: /Apple/})).toHaveFocus();
    expect(input).not.toHaveFocus();
  });

  it('keeps busy feedback while focusable-disabled and blocks every Action path', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const changeAction = vi.fn();
    const {container, unmount} = render(
      <Typeahead
        label="Assignee"
        description="Pick a fruit"
        status={{type: 'error', message: 'Selection required'}}
        searchSource={fruitSource}
        value={apple}
        onChange={onChange}
        changeAction={changeAction}
        isDisabled
        disabledMessage="You need the Editor role"
        isLoading
        hasClear
        hasEntriesOnFocus
      />,
    );
    const input = screen.getByRole('combobox');
    // Busy is presentation, not a lock, and the reason stays reachable (FR4,
    // FR5): the combobox is perceivable, busy, and blocked, not natively
    // disabled.
    expect(input).toHaveAttribute('aria-busy', 'true');
    expect(input).toHaveAttribute('aria-disabled', 'true');
    expect(input).toHaveAttribute('readonly');
    expect(input).not.toBeDisabled();
    expect(screen.getAllByRole('img', {name: 'Loading'})).toHaveLength(1);
    expect(
      screen.queryByRole('button', {name: 'Clear selection'}),
    ).not.toBeInTheDocument();
    // The Spinner is never a description: description, status, reason only.
    // The reason is a hidden description; its tooltip mounts only to show.
    expect(input.getAttribute('aria-describedby')?.split(' ')).toEqual([
      screen.getByText('Pick a fruit').closest('[id]')?.id,
      screen.getByText('Selection required').closest('[id]')?.id,
      screen.getByText('You need the Editor role').closest('[id]')?.id,
    ]);

    // A disabled token lets the pointer fall through to the field (Token
    // sets pointer-events: none), so the click paths are the token and the
    // field itself; the keyboard reaches the focused input.
    fireEvent.click(token(container) as HTMLElement);
    fireEvent.click(
      container.querySelector('.astryx-typeahead') as HTMLElement,
    );
    input.focus();
    await user.keyboard('App');
    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    // ArrowDown must not open the entries shown on focus, and Enter must not
    // select one: the readOnly input still receives keys.
    await user.keyboard('{ArrowDown}');
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 60));
    });
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByRole('option', {hidden: true}),
    ).not.toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(token(container)).toHaveTextContent('Apple');
    expect(onChange).not.toHaveBeenCalled();
    expect(changeAction).not.toHaveBeenCalled();
    expect(input).toHaveAttribute('aria-busy', 'true');
    unmount();

    // Without a reason the input keeps its tab stop and is still busy.
    render(
      <Typeahead
        label="Assignee"
        searchSource={fruitSource}
        value={apple}
        onChange={onChange}
        isDisabled
        isLoading
        hasClear
      />,
    );
    const disabled = screen.getByRole('combobox');
    expect(disabled).not.toBeDisabled();
    expect(disabled).toHaveAttribute('aria-disabled', 'true');
    expect(disabled).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByRole('img', {name: 'Loading'})).toHaveLength(1);
    expect(
      screen.queryByRole('button', {name: 'Clear selection'}),
    ).not.toBeInTheDocument();
  });

  it('surfaces a rejected changeAction to the nearest error boundary after onChange, without swallowing it', async () => {
    class Boundary extends Component<
      {children: ReactNode},
      {error: Error | null}
    > {
      state: {error: Error | null} = {error: null};
      static getDerivedStateFromError(error: Error) {
        return {error};
      }
      render(): ReactNode {
        return this.state.error ? (
          <p>fallback: {this.state.error.message}</p>
        ) : (
          this.props.children
        );
      }
    }
    // React reports the caught error to the console; keep the run quiet.
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const onChange = vi.fn();
      const changeAction = vi.fn(async () => {
        throw new Error('save failed');
      });
      render(
        <Boundary>
          <Typeahead
            label="Fruit"
            searchSource={fruitSource}
            value={null}
            onChange={onChange}
            changeAction={changeAction}
            debounceMs={0}
          />
        </Boundary>,
      );
      await selectApple(screen.getByRole('combobox'));
      await waitFor(() => {
        expect(screen.getByText('fallback: save failed')).toBeInTheDocument();
      });
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(changeAction).toHaveBeenCalledTimes(1);
      expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('leaves no stranded busy state after a synchronous, void-returning changeAction', async () => {
    const seen: (SearchableItem | null)[] = [];
    const changeAction = vi.fn((item: SearchableItem | null) => {
      seen.push(item);
    });
    const {container} = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={() => {}}
        changeAction={changeAction}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');
    await selectApple(input);
    await settleAction(() => {});
    expect(seen).toEqual([apple]);
    // Nothing was awaited, so the transition is over: the proposal yields to
    // the prop and the field is neither busy nor collapsed.
    expect(token(container)).toBeNull();
    expect(input).not.toHaveAttribute('aria-busy');
    expect(input).not.toHaveAttribute('tabindex', '-1');
    expect(
      screen.queryByRole('img', {name: 'Loading'}),
    ).not.toBeInTheDocument();
  });

  it('settles cleanly when unmounted while an Action is pending', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const uncaught = vi.fn();
    window.addEventListener('error', uncaught);
    try {
      const {changeAction, resolvers} = deferredAction();
      const {unmount} = render(
        <Typeahead
          label="Fruit"
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          changeAction={changeAction}
          debounceMs={0}
        />,
      );
      await selectApple(screen.getByRole('combobox'));
      // Before the post-selection frame that focuses the token.
      unmount();
      await act(async () => {
        await new Promise(r => requestAnimationFrame(r));
      });
      await settleAction(resolvers[0]);
      expect(changeAction).toHaveBeenCalledTimes(1);
      expect(errorSpy).not.toHaveBeenCalled();
      expect(uncaught).not.toHaveBeenCalled();
      expect(document.body.querySelector('.astryx-token')).toBeNull();
    } finally {
      window.removeEventListener('error', uncaught);
      errorSpy.mockRestore();
    }
  });

  it('names the value-busy Spinner from the provider catalog, not a hardcoded fallback', () => {
    render(
      <InternationalizationProvider
        locale="fr"
        overrides={{fr: {'@astryx.typeahead.loading': 'Chargement'}}}>
        <Typeahead
          label="Fruit"
          searchSource={fruitSource}
          value={null}
          onChange={() => {}}
          isLoading
        />
      </InternationalizationProvider>,
    );
    expect(screen.getByRole('img', {name: 'Chargement'})).toBeInTheDocument();
    expect(
      screen.queryByRole('img', {name: 'Loading'}),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-busy', 'true');
  });

  it('paints one named Spinner and aria-busy inside an InputGroup row without a nested Field', () => {
    const {container} = render(
      <InputGroup label="Favorite fruit">
        <InputGroupText>Fruit</InputGroupText>
        <Typeahead
          label="Selection"
          isLabelHidden
          searchSource={fruitSource}
          value={apple}
          onChange={() => {}}
          isLoading
          hasClear
        />
      </InputGroup>,
    );
    const group = screen.getByRole('group', {name: 'Favorite fruit'});
    const spinner = within(group).getByRole('img', {name: 'Loading'});
    expect(within(group).getAllByRole('img', {name: 'Loading'})).toHaveLength(
      1,
    );
    expect(within(group).getByRole('combobox')).toHaveAttribute(
      'aria-busy',
      'true',
    );
    // Busy and clear stay one end lane, inside the field, on the group path.
    const clear = within(group).getByRole('button', {name: 'Clear selection'});
    expect(spinner.parentElement).toBe(clear.parentElement);
    expect(
      container.querySelector('.astryx-typeahead')?.contains(spinner),
    ).toBe(true);
    expect(container.querySelectorAll('.astryx-field')).toHaveLength(1);
  });

  it('does not run changeAction or show a proposed token on a composing (IME) Enter', async () => {
    const onChange = vi.fn();
    const {changeAction} = deferredAction();
    const {container} = render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        value={null}
        onChange={onChange}
        changeAction={changeAction}
        debounceMs={0}
      />,
    );
    const input = screen.getByRole('combobox');
    fireEvent.change(input, {target: {value: 'App'}});
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-expanded', 'true');
    });

    // The Enter that commits an IME candidate (isComposing, or legacy
    // keyCode 229) is not a selection: no onChange, no Action, no proposal.
    fireEvent.keyDown(input, {key: 'Enter', isComposing: true});
    fireEvent.keyDown(input, {key: 'Enter', keyCode: 229});
    expect(onChange).not.toHaveBeenCalled();
    expect(changeAction).not.toHaveBeenCalled();
    expect(token(container)).toBeNull();
    expect(input).not.toHaveAttribute('aria-busy');
    expect(input).toHaveValue('App');

    // A real Enter runs the whole path: onChange, then the Action, then the
    // proposed token.
    fireEvent.keyDown(input, {key: 'Enter'});
    await waitFor(() => {
      expect(changeAction).toHaveBeenCalledWith(apple);
    });
    expect(onChange).toHaveBeenCalledWith(apple);
    await waitFor(() => {
      expect(token(container)).toHaveTextContent('Apple');
    });
  });
});

describe('BaseTypeahead Enter before the typed text is searched', () => {
  const fruits = ['Apple', 'Apricot', 'Banana'].map(label => ({
    id: label,
    label,
  }));
  const fruitSource: SearchSource<SearchableItem> = {
    search: query =>
      fruits.filter(item =>
        item.label.toLowerCase().includes(query.toLowerCase()),
      ),
    bootstrap: () => fruits,
  };
  const wait = async (ms: number) => {
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, ms));
    });
  };

  it('picks nothing from the list of an earlier query, and picks from the typed text own list once it shows', async () => {
    const onChange = vi.fn();
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        hasEntriesOnFocus
        value={null}
        onChange={onChange}
      />,
    );
    const input = screen.getByRole('combobox');
    await act(async () => {
      input.focus();
      fireEvent.click(input);
    });
    await wait(50);
    expect(input).toHaveAttribute('aria-expanded', 'true');

    // The focus list still shows while "Banana" waits for its debounce.
    fireEvent.change(input, {target: {value: 'Banana'}});
    fireEvent.keyDown(input, {key: 'Enter'});
    expect(onChange).not.toHaveBeenCalled();

    await wait(300);
    fireEvent.keyDown(input, {key: 'Enter'});
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toMatchObject({label: 'Banana'});
  });

  it('picks nothing from the focus list when text matching the last search is typed again', async () => {
    const onChange = vi.fn();
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        hasEntriesOnFocus
        value={null}
        onChange={onChange}
      />,
    );
    const input = screen.getByRole('combobox');
    await act(async () => {
      input.focus();
      fireEvent.click(input);
    });
    fireEvent.change(input, {target: {value: 'Banana'}});
    await wait(300);
    // Clearing brings the focus list back.
    fireEvent.change(input, {target: {value: ''}});
    await wait(300);

    // "Banana" again: the focus list still shows while it waits.
    fireEvent.change(input, {target: {value: 'Banana'}});
    fireEvent.keyDown(input, {key: 'Enter'});
    expect(onChange).not.toHaveBeenCalled();

    await wait(300);
    fireEvent.keyDown(input, {key: 'Enter'});
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toMatchObject({label: 'Banana'});
  });

  it('picks nothing from the earlier text list when the field is cleared and Enter is pressed at once', async () => {
    const onChange = vi.fn();
    render(
      <Typeahead
        label="Fruit"
        searchSource={fruitSource}
        hasEntriesOnFocus
        value={null}
        onChange={onChange}
      />,
    );
    const input = screen.getByRole('combobox');
    await act(async () => {
      input.focus();
      fireEvent.click(input);
    });
    fireEvent.change(input, {target: {value: 'Banana'}});
    await wait(300);

    // The "Banana" rows still show while the focus list waits.
    fireEvent.change(input, {target: {value: ''}});
    fireEvent.keyDown(input, {key: 'Enter'});
    expect(onChange).not.toHaveBeenCalled();

    await wait(300);
    fireEvent.keyDown(input, {key: 'Enter'});
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toMatchObject({label: 'Apple'});
  });

  it('keeps Enter on the list of the current query while that query still loads', async () => {
    const onChange = vi.fn();
    let finish: (items: SearchableItem[]) => void = () => {};
    const slowSource: SearchSource<SearchableItem> = {
      search: async (query, context) => {
        context?.update?.(
          fruits.filter(item => item.label.startsWith(query.slice(0, 1))),
        );
        return new Promise(resolve => {
          finish = resolve;
        });
      },
      bootstrap: () => [],
    };
    render(
      <Typeahead
        label="Fruit"
        searchSource={slowSource}
        debounceMs={0}
        value={null}
        onChange={onChange}
      />,
    );
    const input = screen.getByRole('combobox');
    await act(async () => {
      input.focus();
      fireEvent.change(input, {target: {value: 'Ap'}});
    });
    await wait(20);
    fireEvent.keyDown(input, {key: 'Enter'});
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0]).toMatchObject({label: 'Apple'});
    await act(async () => finish([]));
  });
});

describe('Typeahead opening query (component:Typeahead FR14)', () => {
  it('mounts an empty field with its input holding the opening query, searched once focused', async () => {
    const search = vi.fn(fruitSource.search);
    render(
      <OpeningQueryContext value="app">
        <Typeahead
          label="Fruit"
          searchSource={{...fruitSource, search}}
          value={null}
          onChange={() => {}}
          debounceMs={0}
        />
      </OpeningQueryContext>,
    );
    const input = screen.getByRole('combobox', {name: 'Fruit'});
    expect(input).toHaveValue('app');
    act(() => input.focus());
    await screen.findByRole('option', {name: 'Apple', hidden: true});
    expect(search).toHaveBeenLastCalledWith('app', expect.anything());
  });

  it('keeps the Token of a field that mounts with a value and reads no opening query', async () => {
    const search = vi.fn(fruitSource.search);
    render(
      <OpeningQueryContext value="app">
        <Typeahead
          label="Fruit"
          searchSource={{...fruitSource, search}}
          value={fruits[1]}
          onChange={() => {}}
          debounceMs={0}
        />
      </OpeningQueryContext>,
    );
    const input = screen.getByRole('combobox', {name: 'Fruit'});
    expect(input).toHaveValue('');
    expect(screen.getByText(fruits[1].label, VISIBLE)).toBeInTheDocument();
    act(() => input.focus());
    await act(async () => {});
    expect(search).not.toHaveBeenCalled();
  });
});
