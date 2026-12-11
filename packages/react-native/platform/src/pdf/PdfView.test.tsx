// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PdfView's JS side: nothing (and one `no-native-view` error) where the native view is not registered; with it, the
 * native `AstryxPdfView` with its props, typed events (unknown error reasons become `error`) and ref commands.
 * Render-model facts with a mocked native registry; PDFKit and PdfRenderer are simulator and emulator evidence.
 */
import React from 'react';
import {Text, UIManager} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {isPdfViewAvailable, PdfView} from './index';
import type {PdfViewHandle} from './index';
import {PlatformAppearanceProvider} from '../index';
import {DEFAULT_PLATFORM_APPEARANCE} from '../appearance';
import {Commands} from '../specs/pdf/AstryxPdfViewNativeComponent';
import {
  PDF_VIEW_COMPONENT_NAME,
  resetPlatformRegistryForTesting,
} from '../testing/index';

const manager = UIManager as {hasViewManagerConfig: (name: string) => boolean};
const original = manager.hasViewManagerConfig;
const mounted: renderer.ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  manager.hasViewManagerConfig = original;
  resetPlatformRegistryForTesting();
});

function mount(node: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(node);
  });
  mounted.push(tree);
  return tree;
}

const SOURCE = 'file:///caches/AstryxFiles/app/guide.pdf';

test('without the native view: renders its fallback (nothing by default) and reports no-native-view once', () => {
  manager.hasViewManagerConfig = () => false;
  resetPlatformRegistryForTesting();
  expect(isPdfViewAvailable()).toBe(false);
  const onError = jest.fn();
  const tree = mount(<PdfView source={SOURCE} onError={onError} />);
  expect(tree.toJSON()).toBeNull();
  expect(onError).toHaveBeenCalledTimes(1);
  expect(onError).toHaveBeenCalledWith({
    ok: false,
    reason: 'no-native-view',
    message: expect.any(String),
  });
  // The absent-view contract: a `fallback` is drawn in its place; a re-render does not report again.
  act(() =>
    tree.update(
      <PdfView
        source={SOURCE}
        onError={onError}
        fallback={<Text>No PDF viewer</Text>}
      />,
    ),
  );
  expect(tree.root.findByType(Text).props.children).toBe('No PDF viewer');
  expect(onError).toHaveBeenCalledTimes(1);
});

test('with the native view: props cross with their defaults; events arrive typed', () => {
  manager.hasViewManagerConfig = name => name === PDF_VIEW_COMPONENT_NAME;
  resetPlatformRegistryForTesting();
  const onLoad = jest.fn();
  const onPageChange = jest.fn();
  const onScaleChange = jest.fn();
  const onError = jest.fn();
  const tree = mount(
    <PdfView
      source={{uri: SOURCE}}
      initialPageIndex={2.6}
      fit="page"
      onLoad={onLoad}
      onPageChange={onPageChange}
      onScaleChange={onScaleChange}
      onError={onError}
    />,
  );
  const host = tree.root.findAll(
    node =>
      node.props.source === SOURCE &&
      typeof node.props.onPdfLoad === 'function',
  )[0]!;
  expect(host.props).toMatchObject({
    source: SOURCE,
    initialPage: 2,
    fit: 'page',
    displayMode: 'continuous',
    maxZoom: 4,
    pageGap: 8,
    colorScheme: 'light',
  });
  act(() => host.props.onPdfLoad({nativeEvent: {pageCount: 12}}));
  act(() =>
    host.props.onPdfPageChange({nativeEvent: {page: 3, pageCount: 12}}),
  );
  act(() => host.props.onPdfScaleChange({nativeEvent: {scale: 2.5}}));
  act(() =>
    host.props.onPdfError({
      nativeEvent: {reason: 'locked', message: 'Password'},
    }),
  );
  act(() =>
    host.props.onPdfError({nativeEvent: {reason: 'gremlins', message: ''}}),
  );
  act(() =>
    host.props.onPdfError({
      nativeEvent: {
        reason: 'not-allowed',
        message: 'The project may not read this file',
      },
    }),
  );
  expect(onLoad).toHaveBeenCalledWith({pageCount: 12});
  // 0-based `pageIndex`; `page` is its deprecated twin.
  expect(onPageChange).toHaveBeenCalledWith({
    pageIndex: 3,
    pageCount: 12,
    page: 3,
  });
  expect(onScaleChange).toHaveBeenCalledWith({scale: 2.5});
  expect(onError).toHaveBeenNthCalledWith(1, {
    ok: false,
    reason: 'locked',
    message: 'Password',
  });
  // An empty native message is left out (src/result.ts `fail`).
  expect(onError).toHaveBeenNthCalledWith(2, {ok: false, reason: 'error'});
  // A common reason from the native side arrives as itself.
  expect(onError).toHaveBeenNthCalledWith(3, {
    ok: false,
    reason: 'not-allowed',
    message: 'The project may not read this file',
  });
});

test('colorScheme: system (the default) resolves to the appearance provider’s scheme, else the OS’s; light and dark cross as given', () => {
  manager.hasViewManagerConfig = name => name === PDF_VIEW_COMPONENT_NAME;
  resetPlatformRegistryForTesting();
  const hostOf = (tree: renderer.ReactTestRenderer) =>
    tree.root.findAll(
      node =>
        node.props.source === SOURCE &&
        typeof node.props.onPdfLoad === 'function',
    )[0]!;
  // No provider: the OS scheme (Jest's `useColorScheme()` is light).
  expect(hostOf(mount(<PdfView source={SOURCE} />)).props.colorScheme).toBe(
    'light',
  );
  expect(
    hostOf(mount(<PdfView source={SOURCE} colorScheme="dark" />)).props
      .colorScheme,
  ).toBe('dark');
  // The provider's dark wins over the OS; an explicit light wins over the provider.
  expect(
    hostOf(
      mount(
        <PlatformAppearanceProvider
          value={{...DEFAULT_PLATFORM_APPEARANCE, colorScheme: 'dark'}}>
          <PdfView source={SOURCE} />
        </PlatformAppearanceProvider>,
      ),
    ).props.colorScheme,
  ).toBe('dark');
  expect(
    hostOf(
      mount(
        <PlatformAppearanceProvider
          value={{...DEFAULT_PLATFORM_APPEARANCE, colorScheme: 'dark'}}>
          <PdfView source={SOURCE} colorScheme="light" />
        </PlatformAppearanceProvider>,
      ),
    ).props.colorScheme,
  ).toBe('light');
});

test('the ref sends goToPage and resetZoom as native commands', () => {
  manager.hasViewManagerConfig = name => name === PDF_VIEW_COMPONENT_NAME;
  resetPlatformRegistryForTesting();
  const goToPage = jest
    .spyOn(Commands, 'goToPage')
    .mockImplementation(() => undefined);
  const resetZoom = jest
    .spyOn(Commands, 'resetZoom')
    .mockImplementation(() => undefined);
  const ref = React.createRef<PdfViewHandle>();
  mount(<PdfView ref={ref} source={SOURCE} />);
  act(() => ref.current!.goToPage({pageIndex: 4.9}));
  act(() => ref.current!.resetZoom({isAnimated: false}));
  expect(goToPage).toHaveBeenCalledWith(expect.anything(), 4, true);
  expect(resetZoom).toHaveBeenCalledWith(expect.anything(), false);
  // The positional forms (deprecated until 0.8.0) reach the same commands.
  act(() => ref.current!.goToPage(2, false));
  act(() => ref.current!.resetZoom(true));
  expect(goToPage).toHaveBeenLastCalledWith(expect.anything(), 2, false);
  expect(resetZoom).toHaveBeenLastCalledWith(expect.anything(), true);
  goToPage.mockRestore();
  resetZoom.mockRestore();
});

describe('find (revision 2)', () => {
  const {AstryxPlatformInfo} = require('../index') as typeof import('../index');
  const hostOf = (tree: renderer.ReactTestRenderer) =>
    tree.root.findAll(
      node =>
        node.props.source === SOURCE &&
        typeof node.props.onPdfFindResult === 'function',
    )[0]!;
  const answer = (
    tree: renderer.ReactTestRenderer,
    fields: Partial<{
      requestId: number;
      status: string;
      reason: string;
      message: string;
      query: string;
      count: number;
      index: number;
      pageIndex: number;
    }>,
  ) =>
    act(() =>
      hostOf(tree).props.onPdfFindResult({
        nativeEvent: {
          requestId: 0,
          status: 'ok',
          reason: '',
          message: '',
          query: '',
          count: 0,
          index: -1,
          pageIndex: -1,
          ...fields,
        },
      }),
    );

  beforeEach(() => {
    manager.hasViewManagerConfig = name => name === PDF_VIEW_COMPONENT_NAME;
    resetPlatformRegistryForTesting();
  });
  afterEach(() => jest.restoreAllMocks());

  test('a binary before revision 2 answers unsupported before anything crosses; an empty query is invalid-option', async () => {
    jest
      .spyOn(AstryxPlatformInfo, 'hasComponentRevision')
      .mockReturnValue(false);
    const find = jest
      .spyOn(Commands, 'find')
      .mockImplementation(() => undefined);
    const ref = React.createRef<PdfViewHandle>();
    mount(<PdfView ref={ref} source={SOURCE} />);
    await expect(ref.current!.find('Astryx')).resolves.toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
    await expect(ref.current!.findNext()).resolves.toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
    await expect(ref.current!.presentFindNavigator()).resolves.toMatchObject({
      ok: false,
      reason: 'unsupported',
    });
    await expect(ref.current!.find('')).resolves.toMatchObject({
      ok: false,
      reason: 'invalid-option',
    });
    expect(find).not.toHaveBeenCalled();
  });

  test('find, step and the navigator cross as numbered commands; each answer resolves its call and reports the state', async () => {
    jest
      .spyOn(AstryxPlatformInfo, 'hasComponentRevision')
      .mockImplementation(
        (name, min) => name === PDF_VIEW_COMPONENT_NAME && min <= 2,
      );
    const find = jest
      .spyOn(Commands, 'find')
      .mockImplementation(() => undefined);
    const findStep = jest
      .spyOn(Commands, 'findStep')
      .mockImplementation(() => undefined);
    const clearFind = jest
      .spyOn(Commands, 'clearFind')
      .mockImplementation(() => undefined);
    const presentFindNavigator = jest
      .spyOn(Commands, 'presentFindNavigator')
      .mockImplementation(() => undefined);
    const onFindResult = jest.fn();
    const ref = React.createRef<PdfViewHandle>();
    const tree = mount(
      <PdfView ref={ref} source={SOURCE} onFindResult={onFindResult} />,
    );
    expect(hostOf(tree).props.isFindInteractionEnabled).toBe(true);

    const first = ref.current!.find('Astryx', {caseSensitive: true});
    expect(find).toHaveBeenCalledWith(expect.anything(), 1, 'Astryx', true);
    answer(tree, {
      requestId: 1,
      query: 'Astryx',
      count: 1200,
      index: 0,
      pageIndex: 3,
    });
    // No limit on matches: the count is what the native side found.
    await expect(first).resolves.toEqual({
      ok: true,
      query: 'Astryx',
      count: 1200,
      index: 0,
      pageIndex: 3,
    });
    expect(onFindResult).toHaveBeenLastCalledWith({
      query: 'Astryx',
      count: 1200,
      index: 0,
      pageIndex: 3,
    });

    const next = ref.current!.findNext();
    const previous = ref.current!.findPrevious();
    expect(findStep).toHaveBeenNthCalledWith(1, expect.anything(), 2, true);
    expect(findStep).toHaveBeenNthCalledWith(2, expect.anything(), 3, false);
    answer(tree, {
      requestId: 2,
      query: 'Astryx',
      count: 1200,
      index: 1,
      pageIndex: 3,
    });
    answer(tree, {
      requestId: 3,
      query: 'Astryx',
      count: 1200,
      index: 0,
      pageIndex: 3,
    });
    await expect(next).resolves.toMatchObject({ok: true, index: 1});
    await expect(previous).resolves.toMatchObject({ok: true, index: 0});

    const navigator = ref.current!.presentFindNavigator();
    expect(presentFindNavigator).toHaveBeenCalledWith(expect.anything(), 4);
    const calls = onFindResult.mock.calls.length;
    answer(tree, {
      requestId: 4,
      query: 'Astryx',
      count: 1200,
      index: 0,
      pageIndex: 3,
    });
    await expect(navigator).resolves.toEqual({ok: true});
    expect(onFindResult).toHaveBeenCalledTimes(calls);

    // An unknown native reason is `error`; a known one passes through.
    const failed = ref.current!.find('x');
    answer(tree, {
      requestId: 5,
      status: 'error',
      reason: 'not-loaded',
      message: 'No document',
    });
    await expect(failed).resolves.toEqual({
      ok: false,
      reason: 'not-loaded',
      message: 'No document',
    });
    const odd = ref.current!.find('y');
    answer(tree, {requestId: 6, status: 'error', reason: 'gremlins'});
    await expect(odd).resolves.toEqual({ok: false, reason: 'error'});

    // clearFind crosses, and the native side's unsolicited empty state (requestId 0) reaches onFindResult.
    act(() => ref.current!.clearFind());
    expect(clearFind).toHaveBeenCalledWith(expect.anything(), 0);
    answer(tree, {requestId: 0});
    expect(onFindResult).toHaveBeenLastCalledWith({
      query: '',
      count: 0,
      index: -1,
      pageIndex: -1,
    });
  });

  test('a newer find or clearFind supersedes a find still searching; unmount settles what is left', async () => {
    jest
      .spyOn(AstryxPlatformInfo, 'hasComponentRevision')
      .mockReturnValue(true);
    jest.spyOn(Commands, 'find').mockImplementation(() => undefined);
    jest.spyOn(Commands, 'findStep').mockImplementation(() => undefined);
    jest.spyOn(Commands, 'clearFind').mockImplementation(() => undefined);
    const ref = React.createRef<PdfViewHandle>();
    const tree = mount(<PdfView ref={ref} source={SOURCE} />);
    const older = ref.current!.find('a');
    const newer = ref.current!.find('ab');
    await expect(older).resolves.toMatchObject({
      ok: false,
      reason: 'superseded',
    });
    // The older answer arriving late is dropped.
    answer(tree, {requestId: 1, query: 'a', count: 9, index: 0, pageIndex: 0});
    act(() => ref.current!.clearFind());
    await expect(newer).resolves.toMatchObject({
      ok: false,
      reason: 'superseded',
    });
    const step = ref.current!.findNext();
    act(() => tree.unmount());
    await expect(step).resolves.toMatchObject({ok: false, reason: 'unmounted'});
  });

  test('under mockPdfCapability: find searches the scripted page text in JavaScript, every match counted, wrapping', async () => {
    const {mockPdfCapability, scriptPdfDocument} =
      require('../testing/index') as typeof import('../testing/index');
    const {PdfView: MockedPdfView} = mockPdfCapability();
    const repeated = Array.from({length: 600}, () => 'Astryx astryx ').join('');
    scriptPdfDocument(SOURCE, {
      pageCount: 3,
      pageText: ['Cover', repeated, 'Ends with ASTRYX'],
    });
    const onFindResult = jest.fn();
    const ref = React.createRef<PdfViewHandle>();
    const tree = mount(
      <MockedPdfView ref={ref} source={SOURCE} onFindResult={onFindResult} />,
    );
    await expect(ref.current!.find('astryx')).resolves.toEqual({
      ok: true,
      query: 'astryx',
      count: 1201,
      index: 0,
      pageIndex: 1,
    });
    await expect(
      ref.current!.find('Astryx', {caseSensitive: true}),
    ).resolves.toMatchObject({count: 600});
    await expect(ref.current!.findPrevious()).resolves.toMatchObject({
      index: 599,
      pageIndex: 1,
    });
    await expect(ref.current!.findNext()).resolves.toMatchObject({
      index: 0,
      pageIndex: 1,
    });
    // The page shown moves the starting match: from page 2 the first match on or after it.
    act(() =>
      hostOf(tree).props.onPdfPageChange({
        nativeEvent: {page: 2, pageCount: 3},
      }),
    );
    await expect(ref.current!.find('astryx')).resolves.toMatchObject({
      index: 1200,
      pageIndex: 2,
    });
    await expect(ref.current!.find('nowhere')).resolves.toEqual({
      ok: true,
      query: 'nowhere',
      count: 0,
      index: -1,
      pageIndex: -1,
    });
    act(() => ref.current!.clearFind());
    expect(onFindResult).toHaveBeenLastCalledWith({
      query: '',
      count: 0,
      index: -1,
      pageIndex: -1,
    });
    await expect(ref.current!.findNext()).resolves.toEqual({
      ok: true,
      query: '',
      count: 0,
      index: -1,
      pageIndex: -1,
    });
    // An unscripted document is not loaded.
    act(() =>
      tree.update(<MockedPdfView ref={ref} source="file:///nowhere.pdf" />),
    );
    await expect(ref.current!.find('a')).resolves.toMatchObject({
      ok: false,
      reason: 'not-loaded',
    });
    const {resetPlatformForTesting} =
      require('../testing/index') as typeof import('../testing/index');
    resetPlatformForTesting();
  });
});
