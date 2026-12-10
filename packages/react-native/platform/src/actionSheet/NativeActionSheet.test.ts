// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The platform package's action sheet host: availability, what it sends the TurboModule (words, destructive indices,
 * empty title or message for none) and how it maps the answer to an `AstryxResult` (-1 or an out-of-range index →
 * `cancelled`; a throw → `error`; version 2's `no-window`/`busy` reasons pass through; no module → `no-module`).
 * Plus a source check of the iOS module (what UIKit is asked for). Render-model facts; the sheet itself is simulator
 * evidence.
 */
import fs from 'fs';
import path from 'path';
import type {Spec} from '../specs/NativeAstryxActionSheet';
import {
  createNativeActionSheet,
  nativeActionSheet,
  setActionSheetModuleForTesting,
} from './NativeActionSheet';

afterEach(() => setActionSheetModuleForTesting(undefined));

/** A host over `module` (the seam replaces the module; the host reads it at each call). */
function hostOver(module: Spec | null) {
  setActionSheetModuleForTesting(module);
  return createNativeActionSheet();
}

function mockModule(answer: Promise<number>): Spec & {show: jest.Mock} {
  return {
    isSupported: jest.fn(() => true),
    show: jest.fn(() => answer),
    getConstants: undefined,
  } as unknown as Spec & {show: jest.Mock};
}

describe('nativeActionSheet', () => {
  it('is unavailable without the TurboModule (Jest, Android, web) and resolves a show as no-module', async () => {
    expect(nativeActionSheet.isAvailable()).toBe(false);
    expect(nativeActionSheet.version()).toBeNull();
    await expect(
      nativeActionSheet.show({
        actions: [{label: 'Delete'}],
        cancelLabel: 'Cancel',
      }),
    ).resolves.toEqual({ok: false, reason: 'no-module'});
  });

  it('sends the words and the destructive indices; returns the chosen index', async () => {
    const module = mockModule(Promise.resolve(1));
    const host = hostOver(module);
    expect(host.isAvailable()).toBe(true);
    const chosen = await host.show({
      title: 'Photo',
      actions: [{label: 'Delete Photo', isDestructive: true}, {label: 'Save'}],
      cancelLabel: 'Cancel',
    });
    expect(module.show).toHaveBeenCalledWith(
      'Photo',
      '',
      ['Delete Photo', 'Save'],
      [0],
      'Cancel',
    );
    expect(chosen).toEqual({ok: true, index: 1});
  });

  it('maps -1 and an index past the actions to cancelled, and a throw to error (never a rejection)', async () => {
    const sheet = {actions: [{label: 'Delete'}], cancelLabel: 'Keep'};
    await expect(
      hostOver(mockModule(Promise.resolve(-1))).show(sheet),
    ).resolves.toEqual({ok: false, reason: 'cancelled'});
    await expect(
      hostOver(mockModule(Promise.resolve(3))).show(sheet),
    ).resolves.toEqual({ok: false, reason: 'cancelled'});
    await expect(
      hostOver(mockModule(Promise.reject(new Error('no window')))).show(sheet),
    ).resolves.toEqual({ok: false, reason: 'error', message: 'no window'});
  });

  it('version 2: prefers present (one request with the calling surface) and maps its result; an older binary keeps show', async () => {
    const present = jest.fn((request: {rootTag?: number}) =>
      Promise.resolve({
        index: request.rootTag === 21 ? 0 : -1,
        reason: '',
        message: '',
      }),
    );
    const module = {
      isSupported: () => true,
      show: jest.fn(),
      present,
      getConstants: () => ({version: 2}),
    } as unknown as Spec;
    const host = hostOver(module);
    expect(host.version()).toBe(2);
    await expect(
      host.show({
        title: 'Photo',
        actions: [{label: 'Delete', isDestructive: true}],
        cancelLabel: 'Cancel',
        rootTag: 21,
      }),
    ).resolves.toEqual({ok: true, index: 0});
    expect(present).toHaveBeenCalledWith({
      title: 'Photo',
      message: '',
      actions: ['Delete'],
      destructive: [0],
      cancelLabel: 'Cancel',
      rootTag: 21,
    });
    expect(
      (module as unknown as {show: jest.Mock}).show,
    ).not.toHaveBeenCalled();
    present.mockResolvedValueOnce({
      index: -1,
      reason: 'cancelled',
      message: '',
    });
    await expect(
      host.show({actions: [{label: 'Delete'}], cancelLabel: 'Cancel'}),
    ).resolves.toEqual({ok: false, reason: 'cancelled'});
    expect(present.mock.calls[1]![0]).not.toHaveProperty('rootTag');
    // The module's own reasons pass through; a throw is `error`.
    present.mockResolvedValueOnce({
      index: -1,
      reason: 'no-window',
      message: 'No window to present from',
    });
    await expect(
      host.show({actions: [{label: 'Delete'}], cancelLabel: 'Cancel'}),
    ).resolves.toEqual({
      ok: false,
      reason: 'no-window',
      message: 'No window to present from',
    });
    present.mockResolvedValueOnce({index: -1, reason: 'busy', message: ''});
    await expect(
      host.show({actions: [{label: 'Delete'}], cancelLabel: 'Cancel'}),
    ).resolves.toEqual({ok: false, reason: 'busy'});
    present.mockRejectedValueOnce(new Error('x'));
    await expect(
      host.show({actions: [{label: 'Delete'}], cancelLabel: 'Cancel'}),
    ).resolves.toEqual({ok: false, reason: 'error', message: 'x'});
    // A reason this JavaScript does not know is `error`, never `cancelled` (which is never logged).
    present.mockResolvedValueOnce({
      index: -1,
      reason: 'something-new',
      message: '',
    });
    await expect(
      host.show({actions: [{label: 'Delete'}], cancelLabel: 'Cancel'}),
    ).resolves.toEqual({
      ok: false,
      reason: 'error',
      message: 'action sheet: something-new',
    });
    // A version 1 binary (no present): the positional show, the root tag dropped.
    const old = mockModule(Promise.resolve(0));
    await expect(
      hostOver(old).show({
        actions: [{label: 'Delete'}],
        cancelLabel: 'Cancel',
        rootTag: 21,
      }),
    ).resolves.toEqual({ok: true, index: 0});
    expect(old.show).toHaveBeenCalledWith('', '', ['Delete'], [], 'Cancel');
  });

  it("the iOS module presents from the calling surface (its root tag through the view registry), else the top-most — the app runtime's only (source check)", () => {
    const module = fs.readFileSync(
      path.join(__dirname, '../../ios/actionSheet/AstryxActionSheet.mm'),
      'utf8',
    );
    const service = fs.readFileSync(
      path.join(__dirname, '../../ios/actionSheet/AstryxActionSheetService.mm'),
      'utf8',
    );
    expect(module).toContain('@synthesize viewRegistry_DEPRECATED');
    // The runtime's namespace decides (a Preview project never gets the key window's top-most controller, ).
    // The work sits in the seam service; the module hands it its namespace and a presenter over its view registry.
    expect(service).toContain(
      '_presenterProvider(request.rootTag, _namespaceProvider(), &owner)',
    );
    expect(service).toContain(
      '_presenterProvider(nil, _namespaceProvider(), &owner)',
    );
    expect(module).toContain(
      'return AstryxPresenterForSurfaceInNamespace(weakSelf.viewRegistry_DEPRECATED, rootTag, ns, owner);',
    );
    expect(module).toContain('AstryxStorageNamespaceForModule(module)');
    // A presentation it cannot make after waiting (its presenter or owner left) settles as cancelled.
    expect(service).toContain(
      'AstryxPresentForOwnerOrFail(presenter, sheet, owner, YES, nil, ^{',
    );
    const helper = fs.readFileSync(
      path.join(__dirname, '../../ios/presentation/AstryxSurfacePresenter.mm'),
      'utf8',
    );
    expect(helper).toContain('viewForReactTag:rootTag');
    // Over a shown Preview project the key window is the project's: the app runtime's fallback is the chrome window then.
    expect(helper).toContain(
      'return AstryxAppPresenterOverProject(RCTKeyWindow()) ?: RCTPresentedViewController();',
    );
  });

  it('the iOS module presents UIAlertController as an action sheet with destructive rows and a Cancel row (source check)', () => {
    const source = ['AstryxActionSheet.mm', 'AstryxActionSheetService.mm']
      .map(name =>
        fs.readFileSync(
          path.join(__dirname, '../../ios/actionSheet', name),
          'utf8',
        ),
      )
      .join('\n');
    expect(source).toContain(
      'preferredStyle:UIAlertControllerStyleActionSheet',
    );
    expect(source).toContain('UIAlertActionStyleDestructive');
    expect(source).toContain('style:UIAlertActionStyleCancel');
    expect(source).not.toContain('RCTPresentedViewController()');
    const config = JSON.parse(
      fs.readFileSync(path.join(__dirname, '../../../package.json'), 'utf8'),
    ) as {codegenConfig: {ios: {modulesProvider: Record<string, string>}}};
    expect(config.codegenConfig.ios.modulesProvider.AstryxActionSheet).toBe(
      'AstryxActionSheet',
    );
  });
});
