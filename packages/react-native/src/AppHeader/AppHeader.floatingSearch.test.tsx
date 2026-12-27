// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AppHeader variant="floating" with an editable search field (`search={<SearchInput …/>}`): the app's field is drawn in
 * the controls row and edited there, it hands over to the header's capsule as the list scrolls and collapses into the
 * Search circle, the circle brings the field back and focuses it, the field's own Cancel ends the search, and while the
 * field shows its way out the controls row's buttons leave. The starter (`search={{placeholder, onPress}}`) is unchanged.
 * Render-model facts, not device feel.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {changeText, findByTestID, press, queryByTestID} from '../../test/tree';
import {IconButton} from '../IconButton/IconButton';
import {AstryxCapabilitiesProvider} from '../platform/capabilities';
import {
  ChromeScrollProvider,
  createChromeScroll,
  type ChromeScroll,
} from '../platform/chromeScroll';
import {InsetsProvider} from '../platform/insets';
import {SearchInput} from '../SearchInput/SearchInput';
import {AppHeader, type AppHeaderProps} from './AppHeader';
import {resolveHeaderProps} from './internal/content';

const noop = () => undefined;

/** Whether a host is out of the accessibility tree (it, or an ancestor, hides its descendants). */
function isHidden(node: ReactTestInstance): boolean {
  for (let at: ReactTestInstance | null = node; at; at = at.parent) {
    if (
      at.props.accessibilityElementsHidden === true ||
      at.props.importantForAccessibility === 'no-hide-descendants'
    ) {
      return true;
    }
  }
  return false;
}

/** The first host at or under the test id (a composite's testID lands on its host). */
function host(root: ReactTestInstance, id: string): ReactTestInstance {
  const node = findByTestID(root, id);
  return typeof node.type === 'string'
    ? node
    : node.findAll(child => typeof child.type === 'string')[0]!;
}

function Library({
  search,
  onQuery,
  extra = {},
}: {
  search?: Partial<React.ComponentProps<typeof SearchInput>> & {
    ref?: React.Ref<{focus(): void; blur(): void; isFocused(): boolean}>;
  };
  onQuery?: (value: string) => void;
  extra?: Partial<AppHeaderProps>;
}): React.JSX.Element {
  const [query, setQuery] = React.useState('');
  return (
    <AppHeader
      id="h"
      variant="floating"
      title="Library"
      endContent={
        <IconButton
          id="settings"
          icon="settings"
          label="Settings"
          onClick={noop}
        />
      }
      searchEndContent={
        <>
          <IconButton id="filter" icon="funnel" label="Filter" onClick={noop} />
          <IconButton id="view" icon="grid" label="View" onClick={noop} />
        </>
      }
      search={
        <SearchInput
          label="Search files"
          value={query}
          onChange={value => {
            setQuery(value);
            onQuery?.(value);
          }}
          {...search}
        />
      }
      {...extra}
    />
  );
}

function render(
  element: React.ReactElement,
  source: ChromeScroll = createChromeScroll(),
) {
  const tree = renderWithTheme(
    <AstryxCapabilitiesProvider isHapticsEnabled={false}>
      <InsetsProvider insets={{top: 59, right: 0, bottom: 34, left: 0}}>
        <ChromeScrollProvider source={source}>{element}</ChromeScrollProvider>
      </InsetsProvider>
    </AstryxCapabilitiesProvider>,
  );
  return {tree, source};
}

describe('AppHeader floating: an editable SearchInput in the controls row', () => {
  it('at rest the field is the app\u2019s own, editable in place: typing reaches onChange, no starter press is drawn', () => {
    const onQuery = jest.fn();
    const {tree} = render(<Library onQuery={onQuery} />);
    const input = host(tree.root, 'h-search-field');
    expect(input.props.accessibilityRole).toBe('search');
    expect(input.props.accessibilityLabel).toBe('Search files');
    expect(input.props.editable).not.toBe(false);
    expect(isHidden(input)).toBe(false);
    changeText(input, 'plan');
    expect(onQuery).toHaveBeenLastCalledWith('plan');
    expect(host(tree.root, 'h-search-field').props.value).toBe('plan');
    // The starter's press target and placeholder drawing are not drawn: the field is its own target and words.
    expect(queryByTestID(tree.root, 'h-search')).toBeNull();
    expect(queryByTestID(tree.root, 'h-search-placeholder')).toBeNull();
    // The controls row's buttons are beside it.
    expect(findByTestID(tree.root, 'filter')).toBeDefined();
    expect(findByTestID(tree.root, 'view')).toBeDefined();
  });

  it('editing: the header holds its resting layout, the controls leave and the field\u2019s Cancel ends the search (query cleared, onCancel)', () => {
    const onCancel = jest.fn();
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    const onQuery = jest.fn();
    const {tree, source} = render(
      <Library onQuery={onQuery} search={{onCancel, onFocus, onBlur}} />,
    );
    act(() =>
      host(tree.root, 'h-search-field').props.onFocus?.({nativeEvent: {}}),
    );
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(queryByTestID(tree.root, 'filter')).toBeNull();
    expect(queryByTestID(tree.root, 'view')).toBeNull();
    // The top row's button stays (only the controls row gives its room to the field and Cancel).
    expect(findByTestID(tree.root, 'settings')).toBeDefined();
    changeText(host(tree.root, 'h-search-field'), 'q3');
    // The list scrolling under a search in use does not collapse the header: the field stays where it is typed in.
    act(() => source.scrollY.setValue(1000));
    expect(isHidden(host(tree.root, 'h-search-field'))).toBe(false);
    expect(
      findByTestID(tree.root, 'h-search-field-slot').props.pointerEvents,
    ).toBe('box-none');
    press(findByTestID(tree.root, 'h-search-field-cancel'));
    expect(onQuery).toHaveBeenLastCalledWith('');
    expect(onCancel).toHaveBeenCalledTimes(1);
    // Cancel blurs the field (the input's own blur reaches the header through the field's onBlur).
    act(() =>
      host(tree.root, 'h-search-field').props.onBlur?.({nativeEvent: {}}),
    );
    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(findByTestID(tree.root, 'filter')).toBeDefined();
    // Done editing, the header follows the list again: scrolled past halfway it is collapsed (the field left).
    expect(isHidden(host(tree.root, 'h-search-field'))).toBe(true);
    expect(isHidden(findByTestID(tree.root, 'h-search-button'))).toBe(false);
  });

  it('hasPersistentCancel: Cancel stays beside the field after the keyboard goes, and the controls stay out of the row while it shows', () => {
    const {tree} = render(<Library search={{hasPersistentCancel: true}} />);
    expect(isHidden(findByTestID(tree.root, 'h-search-field-cancel'))).toBe(
      false,
    );
    expect(queryByTestID(tree.root, 'filter')).toBeNull();
  });

  it('hasCancel false: no way out is drawn and the controls keep their place while editing', () => {
    const {tree} = render(<Library search={{hasCancel: false}} />);
    act(() =>
      host(tree.root, 'h-search-field').props.onFocus?.({nativeEvent: {}}),
    );
    // The field's Cancel slot stays empty and out of the tree (SearchInput's own rule), and the controls keep the row.
    const cancel = queryByTestID(tree.root, 'h-search-field-cancel');
    expect(cancel === null || isHidden(cancel)).toBe(true);
    expect(findByTestID(tree.root, 'filter')).toBeDefined();
  });

  it('scrolling collapses it into the Search circle (the field leaves the tree and takes no touches); the circle scrolls back to the top and focuses the field', () => {
    jest.useFakeTimers();
    try {
      const source = createChromeScroll();
      const scrollToTop = jest
        .spyOn(source, 'scrollToTop')
        .mockReturnValue(true);
      const ref = React.createRef<{
        focus(): void;
        blur(): void;
        isFocused(): boolean;
      }>();
      const {tree} = render(<Library search={{ref}} />, source);
      const focus = jest.spyOn(ref.current!, 'focus').mockImplementation(noop);
      act(() => source.scrollY.setValue(1000));
      expect(
        findByTestID(tree.root, 'h-search-field-slot').props.pointerEvents,
      ).toBe('none');
      expect(isHidden(host(tree.root, 'h-search-field'))).toBe(true);
      const circle = findByTestID(tree.root, 'h-search-button');
      expect(isHidden(circle)).toBe(false);
      expect(circle.props.accessibilityLabel).toBe('Search files');
      press(circle);
      expect(scrollToTop).toHaveBeenCalledTimes(1);
      expect(focus).not.toHaveBeenCalled();
      act(() => jest.runAllTimers());
      expect(focus).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('the field\u2019s own ref still receives its handle (the header shares it, never takes it)', () => {
    const ref = React.createRef<{
      focus(): void;
      blur(): void;
      isFocused(): boolean;
    }>();
    const {tree} = render(
      <AppHeader
        id="h"
        variant="floating"
        title="Library"
        search={
          <SearchInput
            ref={ref}
            label="Search files"
            value=""
            onChange={noop}
          />
        }
      />,
    );
    expect(ref.current).not.toBeNull();
    expect(typeof ref.current?.focus).toBe('function');
    expect(findByTestID(tree.root, 'h-search-field')).toBeDefined();
  });
});
