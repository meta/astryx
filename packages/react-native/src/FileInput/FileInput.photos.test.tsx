// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FileInput's photo source. With the photos capability (its photo library and thumbnail view over the platform's
 * in-memory fake) the photo source is the Astryx grid: access is asked for only on first open, the grid lists the
 * library newest first, selection follows the person's order and the limits, Add writes only the new items and the
 * field's value takes them with their photo facts; Cancel and closing change nothing; access off or restricted shows
 * why and reports it. Without the capability the photo source is the system picker, which gets `maxDuration` after the
 * pick. The pure planning (./internal/photoGridModel.ts) is tested at the end. What the sheet and thumbnails draw on a
 * device is simulator evidence, not a Jest fact.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {
  findAllByRole,
  findByTestID,
  press,
  queryByTestID,
} from '../../test/tree';
import {EN_US_STRINGS} from '../i18n/strings';
import {AstryxFilePicker, AstryxPlatform} from '../../platform/src/index';
import type {PhotoAsset, PickFilesResult} from '../../platform/src/index';
import {
  emitPhotoLibraryChange,
  mockPhotosCapability,
  photoExports,
  resetPlatformForTesting,
  scriptPhotoLibrary,
} from '../../platform/src/testing';
import type {ScriptedPhotoLibrary} from '../../platform/src/testing';
import {FileInput, type FileInputProps} from './FileInput';
import type {FileInputFile, FileInputPickFailure} from './FileInput.contract';
import {
  accessStep,
  cellLabel,
  durationBound,
  exportFormat,
  formatDuration,
  gridColumns,
  itemsToWrite,
  photoFileName,
  photoSourceForm,
  preselection,
  readableName,
  recordFromExport,
  selectionLimit,
  storedFileName,
  toggleSelection,
  valueAfterGridPick,
} from './internal/photoGridModel';

const LIBRARY: ScriptedPhotoLibrary = {
  access: 'full',
  assets: [
    {id: 'p1', creationDate: Date.UTC(2026, 10, 3, 14, 5, 9)},
    {
      id: 'v1',
      mediaType: 'video',
      duration: 7,
      creationDate: Date.UTC(2026, 10, 2, 20),
    },
    {id: 'p2', creationDate: Date.UTC(2026, 10, 1, 20)},
    {
      id: 'v2',
      mediaType: 'video',
      duration: 95,
      creationDate: Date.UTC(2026, 9, 30, 20),
    },
  ],
};

/** Photos linked over the fake: the capability loads, its library answers from the script. */
function withPhotos(library: ScriptedPhotoLibrary = LIBRARY) {
  mockPhotosCapability();
  scriptPhotoLibrary(library);
  jest.spyOn(AstryxFilePicker, 'isAvailable').mockReturnValue(true);
  jest.spyOn(AstryxFilePicker, 'sources').mockReturnValue(['photos']);
  return jest
    .spyOn(AstryxFilePicker, 'pick')
    .mockResolvedValue({ok: false, reason: 'cancelled'});
}

function Controlled({
  initial = [],
  onValue,
  ...props
}: Partial<FileInputProps> & {
  initial?: FileInputFile[];
  onValue?: (files: ReadonlyArray<FileInputFile>) => void;
}) {
  const [value, setValue] =
    React.useState<ReadonlyArray<FileInputFile>>(initial);
  return (
    <FileInput
      id="f"
      label="Photos"
      accept="image/*,video/*"
      {...props}
      value={value}
      onChange={files => {
        onValue?.(files);
        setValue(files);
      }}
    />
  );
}

async function settle() {
  for (let i = 0; i < 4; i += 1) {
    await act(async () => {
      await jest.advanceTimersByTimeAsync(10);
      await Promise.resolve();
    });
  }
}

const cell = (root: ReactTestInstance, id: string) =>
  findByTestID(root, `f-photo-${id}`);
const button = (root: ReactTestInstance, label: string) =>
  findAllByRole(root, 'button').find(
    node =>
      node.props.accessibilityLabel === label ||
      String(node.props.accessibilityLabel ?? '').startsWith(label),
  );

afterEach(() => {
  jest.restoreAllMocks();
  resetPlatformForTesting();
});

describe('FileInput photo grid', () => {
  it('opens the grid instead of the system picker, newest first, and asks for access only on first open', async () => {
    const pick = withPhotos({
      ...LIBRARY,
      access: 'undetermined',
      grantOnRequest: 'full',
    });
    expect(AstryxPlatform.capability('photos')).not.toBeNull();
    const request = jest.spyOn(
      AstryxPlatform.capability('photos')!.AstryxPhotoLibrary,
      'requestAccess',
    );
    const tree = renderWithTheme(<Controlled isMultiple />);
    await settle();
    expect(request).not.toHaveBeenCalled();
    press(findByTestID(tree.root, 'f'));
    await settle();
    expect(request).toHaveBeenCalledTimes(1);
    expect(pick).not.toHaveBeenCalled();
    expect(queryByTestID(tree.root, 'f-photos-grid')).not.toBeNull();
    expect(cell(tree.root, 'p1').props.accessibilityLabel).toBe(
      'Photo, November 3, 2026',
    );
    expect(cell(tree.root, 'v1').props.accessibilityLabel).toBe(
      'Video, November 2, 2026, 0:07',
    );
  });

  it('a change event that reads again while the first read is slow never leaves the grid empty', async () => {
    withPhotos();
    const library = AstryxPlatform.capability('photos')!.AstryxPhotoLibrary;
    const original = library.listAssets.bind(library);
    let release: () => void = () => undefined;
    let calls = 0;
    jest.spyOn(library, 'listAssets').mockImplementation(async options => {
      calls += 1;
      if (calls === 1) {
        await new Promise<void>(resolve => (release = resolve));
        return original(options);
      }
      return new Promise(() => undefined); // the read again never answers (a slow first count of albums ahead of it)
    });
    const tree = renderWithTheme(<Controlled isMultiple />);
    press(findByTestID(tree.root, 'f'));
    await settle();
    act(() => emitPhotoLibraryChange('access'));
    await settle();
    expect(calls).toBe(2);
    release();
    await settle();
    expect(queryByTestID(tree.root, 'f-photo-p1')).not.toBeNull();
  });

  it('multiple: taps select in order with order marks, Add writes the new items and the value keeps the order', async () => {
    withPhotos();
    const values: ReadonlyArray<FileInputFile>[] = [];
    const tree = renderWithTheme(
      <Controlled isMultiple onValue={v => values.push(v)} />,
    );
    press(findByTestID(tree.root, 'f'));
    await settle();
    press(cell(tree.root, 'p2'));
    press(cell(tree.root, 'p1'));
    expect(cell(tree.root, 'p2').props.accessibilityValue).toEqual({
      text: 'Number 1',
    });
    expect(cell(tree.root, 'p1').props.accessibilityValue).toEqual({
      text: 'Number 2',
    });
    expect(cell(tree.root, 'p2').props.accessibilityState).toMatchObject({
      selected: true,
    });
    press(button(tree.root, 'Add (2)')!);
    await settle();
    expect(photoExports()[0]).toMatchObject({
      ids: ['p2', 'p1'],
      format: 'jpeg',
    });
    const value = values[values.length - 1]!;
    expect(value.map(file => file.assetId)).toEqual(['p2', 'p1']);
    expect(value[1]).toMatchObject({
      type: 'image/jpeg',
      width: 4032,
      height: 3024,
      duration: 0,
      creationDate: Date.UTC(2026, 10, 3, 14, 5, 9),
      name: 'IMG_0001.jpg',
    });
    expect(value[1]!.uri).toMatch(/^file:\/\//);
  });

  it("reopens with the field's grid items selected; confirming writes only the new ones", async () => {
    withPhotos();
    const values: ReadonlyArray<FileInputFile>[] = [];
    const held: FileInputFile = {
      name: 'Photo.jpg',
      size: 10,
      type: 'image/jpeg',
      uri: 'file:///held.jpg',
      assetId: 'p2',
    };
    const doc: FileInputFile = {
      name: 'a.pdf',
      size: 10,
      type: 'application/pdf',
      uri: 'file:///a.pdf',
    };
    const tree = renderWithTheme(
      <Controlled
        isMultiple
        initial={[doc, held]}
        accept="image/*,video/*,.pdf"
        onValue={v => values.push(v)}
      />,
    );
    press(findByTestID(tree.root, 'f'));
    await settle();
    expect(cell(tree.root, 'p2').props.accessibilityValue).toEqual({
      text: 'Number 1',
    });
    press(cell(tree.root, 'p1'));
    press(button(tree.root, 'Add (2)')!);
    await settle();
    expect(photoExports()[0]?.ids).toEqual(['p1']);
    const value = values[values.length - 1]!;
    expect(value[0]).toBe(doc);
    expect(value[1]).toBe(held);
    expect(value[2]?.assetId).toBe('p1');
  });

  it('maxFiles makes unselected cells unavailable at the limit; maxDuration makes longer videos unavailable', async () => {
    withPhotos();
    const tree = renderWithTheme(
      <Controlled isMultiple maxFiles={1} maxDuration={60} />,
    );
    press(findByTestID(tree.root, 'f'));
    await settle();
    expect(cell(tree.root, 'v2').props.accessibilityState).toMatchObject({
      disabled: true,
    });
    expect(cell(tree.root, 'v2').props.accessibilityHint).toBe(
      'Longer than 1:00',
    );
    expect(cell(tree.root, 'v1').props.accessibilityState).toMatchObject({
      disabled: false,
    });
    press(cell(tree.root, 'p1'));
    expect(cell(tree.root, 'p2').props.accessibilityState).toMatchObject({
      disabled: true,
    });
    expect(cell(tree.root, 'p1').props.accessibilityState).toMatchObject({
      disabled: false,
      selected: true,
    });
  });

  it('single: a tap picks that item and closes; Cancel changes nothing', async () => {
    withPhotos();
    const onValue = jest.fn();
    const tree = renderWithTheme(<Controlled onValue={onValue} />);
    press(findByTestID(tree.root, 'f'));
    await settle();
    press(button(tree.root, 'Cancel')!);
    await settle();
    expect(onValue).not.toHaveBeenCalled();
    expect(photoExports()).toHaveLength(0);
    press(findByTestID(tree.root, 'f'));
    await settle();
    press(cell(tree.root, 'v1'));
    await settle();
    expect(onValue).toHaveBeenCalledTimes(1);
    expect(onValue.mock.calls[0][0][0]).toMatchObject({
      assetId: 'v1',
      type: 'video/mp4',
      duration: 7,
    });
  });

  it('denied: the sheet says photo access is off, reports it once, and Choose Photos opens the system picker', async () => {
    const pick = withPhotos({...LIBRARY, access: 'denied'});
    const failures: FileInputPickFailure[] = [];
    const tree = renderWithTheme(
      <Controlled onPickFailure={failure => failures.push(failure)} />,
    );
    press(findByTestID(tree.root, 'f'));
    await settle();
    expect(queryByTestID(tree.root, 'f-photos-off')).not.toBeNull();
    expect(failures).toEqual([{source: 'photos', reason: 'denied'}]);
    expect(button(tree.root, EN_US_STRINGS.openSettings)).toBeDefined();
    press(button(tree.root, EN_US_STRINGS.choosePhotos)!);
    await settle();
    expect(pick).toHaveBeenCalledTimes(1);
    expect(pick.mock.calls[0]![0]).toMatchObject({source: 'photos'});
  });

  it('restricted: the notice and Choose Photos only; limited: the grid with its notice', async () => {
    withPhotos({...LIBRARY, access: 'restricted'});
    const failures: FileInputPickFailure[] = [];
    const tree = renderWithTheme(
      <Controlled onPickFailure={failure => failures.push(failure)} />,
    );
    press(findByTestID(tree.root, 'f'));
    await settle();
    expect(queryByTestID(tree.root, 'f-photos-restricted')).not.toBeNull();
    expect(button(tree.root, EN_US_STRINGS.openSettings)).toBeUndefined();
    expect(failures).toEqual([{source: 'photos', reason: 'restricted'}]);
    act(() => tree.unmount());
    resetPlatformForTesting();
    withPhotos({...LIBRARY, access: 'limited'});
    const limited = renderWithTheme(<Controlled />);
    press(findByTestID(limited.root, 'f'));
    await settle();
    expect(queryByTestID(limited.root, 'f-photos-limited')).not.toBeNull();
    expect(queryByTestID(limited.root, 'f-photos-grid')).not.toBeNull();
  });

  it('the title switches albums (Recents first) and a written item takes its stored file name', async () => {
    withPhotos({
      ...LIBRARY,
      assets: LIBRARY.assets!.map((asset, index) => ({
        ...asset,
        ...(index < 2 ? {albums: ['trip']} : null),
        ...(asset.id === 'p1' ? {name: 'IMG_0042.HEIC'} : null),
      })),
      albums: [{id: 'trip', title: 'Trip'}],
    });
    const values: ReadonlyArray<FileInputFile>[] = [];
    const tree = renderWithTheme(
      <Controlled isMultiple onValue={v => values.push(v)} />,
    );
    press(findByTestID(tree.root, 'f'));
    await settle();
    expect(queryByTestID(tree.root, 'f-photo-p2')).not.toBeNull();
    const menu = tree.root.findAll(
      node => node.props.id === 'f-albums' && Array.isArray(node.props.items),
    )[0]!;
    expect(menu.props.items.map((item: {label: string}) => item.label)).toEqual(
      ['Recents', 'Trip'],
    );
    act(() => menu.props.items[1].onClick());
    await settle();
    expect(queryByTestID(tree.root, 'f-photo-p2')).toBeNull();
    press(cell(tree.root, 'p1'));
    press(button(tree.root, 'Add (1)')!);
    await settle();
    expect(values[values.length - 1]![0]?.name).toBe('IMG_0042.jpg');
  });

  it('Cancel while the pick is written keeps nothing from it', async () => {
    withPhotos();
    const onValue = jest.fn();
    const tree = renderWithTheme(<Controlled isMultiple onValue={onValue} />);
    press(findByTestID(tree.root, 'f'));
    await settle();
    press(cell(tree.root, 'p1'));
    press(button(tree.root, 'Add (1)')!);
    expect(queryByTestID(tree.root, 'f-writing')).not.toBeNull();
    expect(findByTestID(tree.root, 'f').props.accessibilityState).toMatchObject(
      {busy: true},
    );
    press(button(tree.root, 'Cancel')!);
    await settle();
    expect(photoExports()[0]?.status).toBe('cancelled');
    expect(onValue).not.toHaveBeenCalled();
    expect(queryByTestID(tree.root, 'f-writing')).toBeNull();
  });

  it('an item that does not download is named, reported, and the others still arrive', async () => {
    withPhotos({
      ...LIBRARY,
      assets: [
        ...LIBRARY.assets!.slice(0, 2),
        {
          id: 'p2',
          exportReason: 'download-failed',
          creationDate: Date.UTC(2026, 10, 1, 20),
        },
      ],
    });
    const failures: FileInputPickFailure[] = [];
    const values: ReadonlyArray<FileInputFile>[] = [];
    const tree = renderWithTheme(
      <Controlled
        isMultiple
        onValue={v => values.push(v)}
        onPickFailure={failure => failures.push(failure)}
      />,
    );
    press(findByTestID(tree.root, 'f'));
    await settle();
    press(cell(tree.root, 'p1'));
    press(cell(tree.root, 'p2'));
    press(button(tree.root, 'Add (2)')!);
    await settle();
    expect(failures).toEqual([{source: 'photos', reason: 'download-failed'}]);
    expect(values[values.length - 1]!.map(file => file.assetId)).toEqual([
      'p1',
    ]);
  });

  it('without the photos capability the photo source is the system picker; its details reach the value and a longer video is rejected', async () => {
    jest.spyOn(AstryxFilePicker, 'isAvailable').mockReturnValue(true);
    jest.spyOn(AstryxFilePicker, 'sources').mockReturnValue(['photos']);
    const picked: PickFilesResult = {
      ok: true,
      files: [
        {
          uri: 'file:///tmp/a.mp4',
          name: 'a.mp4',
          size: 10,
          type: 'video/mp4',
          width: 1920,
          height: 1080,
          duration: 95,
          creationDate: 1_000,
        },
        {
          uri: 'file:///tmp/b.jpg',
          name: 'b.jpg',
          size: 10,
          type: 'image/jpeg',
          width: 300,
          height: 200,
          duration: 0,
        },
      ],
    };
    const pick = jest.spyOn(AstryxFilePicker, 'pick').mockResolvedValue(picked);
    const values: ReadonlyArray<FileInputFile>[] = [];
    const tree = renderWithTheme(
      <Controlled isMultiple maxDuration={60} onValue={v => values.push(v)} />,
    );
    press(findByTestID(tree.root, 'f'));
    await settle();
    expect(pick).toHaveBeenCalledTimes(1);
    expect(values[values.length - 1]).toEqual([
      {
        name: 'b.jpg',
        size: 10,
        type: 'image/jpeg',
        uri: 'file:///tmp/b.jpg',
        width: 300,
        height: 200,
        duration: 0,
      },
    ]);
    expect(JSON.stringify(tree.toJSON())).toContain(
      'a.mp4 is longer than 1:00',
    );
  });

  it('a system picker failure reaches onPickFailure; a cancel does not', async () => {
    jest.spyOn(AstryxFilePicker, 'isAvailable').mockReturnValue(true);
    jest.spyOn(AstryxFilePicker, 'sources').mockReturnValue(['files']);
    const pick = jest
      .spyOn(AstryxFilePicker, 'pick')
      .mockResolvedValue({ok: false, reason: 'cancelled'});
    const failures: FileInputPickFailure[] = [];
    const tree = renderWithTheme(
      <Controlled
        accept=".pdf"
        onPickFailure={failure => failures.push(failure)}
      />,
    );
    press(findByTestID(tree.root, 'f'));
    await settle();
    expect(failures).toEqual([]);
    pick.mockResolvedValue({ok: false, reason: 'no-window'});
    press(findByTestID(tree.root, 'f'));
    await settle();
    expect(failures).toEqual([{source: 'files', reason: 'no-window'}]);
  });
});

describe('photo grid planning', () => {
  const asset: PhotoAsset = {
    id: 'a',
    mediaType: 'image',
    width: 100,
    height: 50,
    creationDate: Date.UTC(2026, 10, 3, 9, 4, 5),
    duration: 0,
  };
  const video: PhotoAsset = {
    id: 'v',
    mediaType: 'video',
    width: 1920,
    height: 1080,
    creationDate: null,
    duration: 3725,
  };

  it('form and access steps', () => {
    expect(photoSourceForm(null)).toBe('system');
    expect(accessStep('undetermined')).toBe('ask');
    expect(accessStep('full')).toBe('grid');
    expect(accessStep('limited')).toBe('grid');
    expect(accessStep('denied')).toBe('off');
    expect(accessStep('restricted')).toBe('restricted');
  });

  it('selection order, limit and preselection', () => {
    expect(toggleSelection(['a', 'b'], 'c', undefined)).toEqual([
      'a',
      'b',
      'c',
    ]);
    expect(toggleSelection(['a', 'b', 'c'], 'a', undefined)).toEqual([
      'b',
      'c',
    ]);
    expect(toggleSelection(['a'], 'b', 1)).toEqual(['a']);
    const files: FileInputFile[] = [
      {name: 'd', size: 1},
      {name: 'x', size: 1, assetId: 'x'},
      {name: 'y', size: 1, assetId: 'y'},
    ];
    expect(preselection(files)).toEqual(['x', 'y']);
    expect(selectionLimit(files, true, 5)).toBe(4);
    expect(selectionLimit(files, true, undefined)).toBeUndefined();
    expect(selectionLimit(files, false, 5)).toBe(1);
    expect(itemsToWrite(files, ['y', 'z'])).toEqual(['z']);
    const z: FileInputFile = {name: 'z', size: 1, assetId: 'z'};
    expect(
      valueAfterGridPick(files, ['y', 'z'], new Map([['z', z]]), true),
    ).toEqual([files[0], files[2], z]);
    expect(
      valueAfterGridPick(files, ['z'], new Map([['z', z]]), false),
    ).toEqual([z]);
  });

  it('columns, durations, bounds, labels and the export format', () => {
    expect(gridColumns(393, 1)).toBe(3);
    expect(gridColumns(820, 1)).toBe(6);
    expect(gridColumns(393, 2)).toBe(3);
    expect(formatDuration(7)).toBe('0:07');
    expect(formatDuration(750)).toBe('12:30');
    expect(formatDuration(3725)).toBe('1:02:05');
    expect(durationBound(0)).toBeUndefined();
    expect(durationBound(-3)).toBeUndefined();
    expect(durationBound(30)).toBe(30);
    expect(cellLabel(EN_US_STRINGS, video)).toBe('Video, 1:02:05');
    expect(exportFormat(undefined)).toBe('jpeg');
    expect(exportFormat('image/*')).toBe('jpeg');
    expect(exportFormat('image/png')).toBe('original');
  });

  it('a system picker item named only by a number takes its kind and date; other names stay', () => {
    const at = Date.UTC(2026, 10, 3, 20, 5, 9);
    expect(
      readableName(EN_US_STRINGS, 'photos', {
        name: '21.mp4',
        size: 1,
        type: 'video/mp4',
        creationDate: at,
      }).name,
    ).toMatch(/^Video 2026-11-03 at \d\d\.05\.09\.mp4$/);
    expect(
      readableName(EN_US_STRINGS, 'photos', {
        name: '19.jpg',
        size: 1,
        type: 'image/jpeg',
      }).name,
    ).toBe('Photo.jpg');
    expect(
      readableName(EN_US_STRINGS, 'photos', {
        name: 'IMG_0042.jpg',
        size: 1,
        type: 'image/jpeg',
      }).name,
    ).toBe('IMG_0042.jpg');
    expect(
      readableName(EN_US_STRINGS, 'files', {
        name: '21.pdf',
        size: 1,
        type: 'application/pdf',
      }).name,
    ).toBe('21.pdf');
  });

  it('a stored name keeps its base with the written extension', () => {
    expect(storedFileName('IMG_0042.HEIC', {name: 'photo-1.jpg'})).toBe(
      'IMG_0042.jpg',
    );
    expect(storedFileName('clip', {name: 'photo-2.mp4'})).toBe('clip.mp4');
    expect(storedFileName('', {name: 'photo-1.jpg'})).toBeUndefined();
    expect(storedFileName(undefined, {name: 'photo-1.jpg'})).toBeUndefined();
  });

  it('a written item becomes a record with the photo facts and a readable name', () => {
    const record = recordFromExport(EN_US_STRINGS, asset, {
      id: 'a',
      file: 'file:///c/photo-1.jpg',
      name: 'photo-1.jpg',
      mimeType: 'image/jpeg',
      mediaType: 'image',
      width: 100,
      height: 50,
      size: 900,
    });
    expect(record).toMatchObject({
      size: 900,
      type: 'image/jpeg',
      uri: 'file:///c/photo-1.jpg',
      width: 100,
      height: 50,
      duration: 0,
      assetId: 'a',
      creationDate: asset.creationDate,
    });
    expect(record.name).toMatch(/^Photo 2026-11-0\d at \d\d\.04\.05\.jpg$/);
    expect(
      photoFileName(EN_US_STRINGS, video, {
        name: 'photo-2.mp4',
        mimeType: 'video/mp4',
      }),
    ).toBe('Video.mp4');
  });
});
