// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FileInput. These tests check what the view tree sets and what the component asks the platform's file picker for: the
 * trigger (name, value, hint, state), the source choice (one source opens at once; several open the system menu host or
 * the drawn action sheet), core's rules applied to a pick, the file rows and their remove buttons, announcements, and
 * the not-available form without the picker. `AstryxFilePicker` is scripted in place (its module is absent in Jest);
 * what the system pickers draw is simulator evidence, not a Jest fact.
 */
import {DISMISS_CAP_MS} from '../platform/presentationSettle';
import React from 'react';
import {RootTagContext} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  glyphScene,
  iconGlyphs,
  press,
  queryByTestID,
  textContent,
} from '../../test/tree';
import {wireColor} from '../Vector/internal/encode';
import {EN_US_STRINGS} from '../i18n/strings';
import {targetAuditRegistry} from '../internal/a11y';
import {FormInteractionContext} from '../internal/interaction';
import {AstryxFilePicker} from '../../platform/src/index';
import type {
  FilePickerRequest,
  FilePickerSource,
  PickFilesResult,
} from '../../platform/src/index';
import {
  SystemMenuProvider,
  type SystemMenuHandle,
  type SystemMenuHost,
  type SystemMenuProps,
} from '../platform/systemMenu';
import {Spinner} from '../Spinner/Spinner';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {FileInput, type FileInputProps} from './FileInput';
import {FILE_INPUT_CONTRACT, type FileInputFile} from './FileInput.contract';
import {examples} from './FileInput.examples';
import {planAccept, sourceLabel, sourcesFor} from './internal/accept';
import {
  acceptsFile,
  applyPick,
  fileKind,
  fileVisual,
  firstViolation,
  formatBytes,
  toFileInputFile,
} from './internal/validate';

const PDF: FileInputFile = {
  name: 'a.pdf',
  size: 2_500,
  type: 'application/pdf',
};
const JPG: FileInputFile = {name: 'b.JPG', size: 3_200_000, type: 'image/jpeg'};
const PICKED_JPG = {
  uri: 'file:///tmp/AstryxFilePicker/1/IMG_0001.jpeg',
  name: 'IMG_0001.jpeg',
  size: 1_800_000,
  type: 'image/jpeg',
};
const PICKED_PDF = {
  uri: 'file:///tmp/AstryxFilePicker/2/brief.pdf',
  name: 'brief.pdf',
  size: 90_000,
  type: 'application/pdf',
};
const noop = () => undefined;

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

/**
 * The platform's file picker, scripted in place (jest.restoreAllMocks puts it back): the sources it offers and the next
 * result each pick resolves with; every request is recorded.
 */
function fakePicker(
  sources: FilePickerSource[] = ['photos', 'camera', 'files'],
) {
  const requests: FilePickerRequest[] = [];
  let next: PickFilesResult = {ok: false, reason: 'cancelled'};
  let hold: {release: () => void; onLoading?: (() => void) | undefined} | null =
    null;
  let holding = false;
  jest
    .spyOn(AstryxFilePicker, 'isAvailable')
    .mockImplementation(() => sources.length > 0);
  jest
    .spyOn(AstryxFilePicker, 'sources')
    .mockImplementation(() => [...sources]);
  jest
    .spyOn(AstryxFilePicker, 'pick')
    .mockImplementation(async (request, events) => {
      requests.push(request);
      if (holding) {
        // The picker closed; the items are still loading until the test releases them.
        await new Promise<void>(release => {
          hold = {release, onLoading: events?.onLoading};
        });
      }
      return next;
    });
  return {
    requests,
    resolveWith: (result: PickFilesResult) => (next = result),
    holdNextPick: () => (holding = true),
    held: () => hold,
  };
}

/** The fake system menu host: records its latest props and handle calls; renders its children. */
const menuHost = {props: null as SystemMenuProps | null, present: jest.fn()};
function FakeSystemMenu(props: SystemMenuProps): React.JSX.Element {
  menuHost.props = props;
  React.useImperativeHandle(
    props.ref,
    (): SystemMenuHandle => ({present: menuHost.present, dismiss: noop}),
    [],
  );
  return <>{props.children}</>;
}
const MENU_HOST: SystemMenuHost = {
  isAvailable: () => true,
  version: () => null,
  component: FakeSystemMenu,
};

interface RenderOptions {
  readonly systemMenu?: boolean;
}

function render(
  props: Partial<FileInputProps>,
  {systemMenu = false}: RenderOptions = {},
) {
  let a: Astryx | undefined;
  let node = (
    <>
      <FileInput
        id="f"
        label="Attachment"
        value={[]}
        onChange={noop}
        {...props}
      />
      <Probe onValue={value => (a = value)} />
    </>
  );
  if (systemMenu)
    node = <SystemMenuProvider host={MENU_HOST}>{node}</SystemMenuProvider>;
  const tree = renderWithTheme(node);
  return {tree, a: a as Astryx, trigger: () => findByTestID(tree.root, 'f')};
}

/** A controlled field over the scripted picker, so picks and removals land in its value. */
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
      label="Attachment"
      {...props}
      value={value}
      onChange={files => {
        onValue?.(files);
        setValue(files);
      }}
    />
  );
}

/** Lets the pick promise settle inside act (a pick from the source sheet first waits one task for the sheet to close). */
async function settle() {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(0);
    await Promise.resolve();
    await Promise.resolve();
  });
}

/** Lets a source sheet leave (its exit motion and the dismissal settle) before the pick, then lets the pick settle. */
async function settleSheet() {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(DISMISS_CAP_MS);
  });
  await settle();
}

const removeButtons = (root: ReactTestInstance) =>
  findAllByRole(root, 'button').filter(node =>
    String(node.props.accessibilityLabel ?? '').startsWith('Remove'),
  );

beforeEach(() => {
  menuHost.props = null;
  menuHost.present.mockClear();
});
afterEach(() => {
  // The scripted AstryxFilePicker (fakePicker) goes back to the real object (its module is absent in Jest).
  jest.restoreAllMocks();
});

describe('FileInput', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: input mode, single file, attached by default; value is a list of file records with an optional uri', () => {
    expect(FILE_INPUT_CONTRACT.core.mode?.default).toBe('input');
    expect(FILE_INPUT_CONTRACT.core.isMultiple?.default).toBe(false);
    expect(FILE_INPUT_CONTRACT.core.statusVariant?.default).toBe('attached');
    expect(FILE_INPUT_CONTRACT.typeOverrides).toEqual(['value', 'onChange']);
    expect(FILE_INPUT_CONTRACT.baseTarget).toBe('control');
    expect(FILE_INPUT_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['changeAction', 'width']),
    );
    const withUri: FileInputFile = {name: 'a', size: 1, uri: 'file:///a'};
    expect(withUri.uri).toBe('file:///a');
  });

  describe('without the platform’s file picker (Jest, the web, no platform package): the not-available form', () => {
    it('the trigger is a disabled button that opens nothing, says why, and shows the note', () => {
      const {tree, trigger} = render({});
      expectAccessible(trigger(), {
        role: 'button',
        label: 'Attachment',
        state: {disabled: true},
        accessible: true,
      });
      expect(trigger().props.accessibilityHint).toBe(
        EN_US_STRINGS.filePickerUnavailable,
      );
      expect(
        findByText(tree.root, EN_US_STRINGS.filePickerUnavailable),
      ).toBeTruthy();
      expect(findByText(tree.root, EN_US_STRINGS.chooseFile)).toBeTruthy();
      expect(
        findByText(
          render({isMultiple: true}).tree.root,
          EN_US_STRINGS.chooseFiles,
        ),
      ).toBeTruthy();
      expect(
        findByText(render({placeholder: 'Add a PDF'}).tree.root, 'Add a PDF'),
      ).toBeTruthy();
    });

    it('files the app passes in: names in the trigger (core) and one row each, which can still be removed', () => {
      const onChange = jest.fn();
      const markInteracted = jest.fn();
      const tree = renderWithTheme(
        <FormInteractionContext.Provider value={{markInteracted}}>
          <FileInput
            id="f"
            label="Photos"
            value={[PDF, JPG]}
            onChange={onChange}
            isMultiple
          />
        </FormInteractionContext.Provider>,
      );
      expect(findByTestID(tree.root, 'f').props.accessibilityValue).toEqual({
        text: 'a.pdf, b.JPG',
      });
      expect(findByText(tree.root, 'a.pdf, b.JPG')).toBeTruthy();
      expect(
        findByText(tree.root, `${formatBytes(JPG.size, EN_US_STRINGS)} · JPG`),
      ).toBeTruthy();
      expect(
        removeButtons(tree.root).map(node => node.props.accessibilityLabel),
      ).toEqual(['Remove, a.pdf', 'Remove, b.JPG']);
      press(removeButtons(tree.root)[0] as ReactTestInstance);
      expect(onChange).toHaveBeenCalledWith([JPG]);
      expect(markInteracted).toHaveBeenCalled();
      expect(fakeAccessibilityInfo.announcements).toContain(`a.pdf removed`);
      // Single mode lists the first file only; disabled hides the remove buttons.
      const single = render({value: [PDF, JPG], isDisabled: true});
      expect(single.trigger().props.accessibilityValue).toEqual({
        text: 'a.pdf',
      });
      expect(removeButtons(single.tree.root)).toHaveLength(0);
    });
  });

  describe('with the picker', () => {
    it('the trigger is enabled, names its action, and shows no not-available note', () => {
      fakePicker();
      const {tree, trigger} = render({});
      expectAccessible(trigger(), {
        role: 'button',
        label: 'Attachment',
        state: {disabled: false, expanded: false},
        accessible: true,
      });
      expect(trigger().props.accessibilityHint).toBe('');
      expect(() =>
        findByText(tree.root, EN_US_STRINGS.filePickerUnavailable),
      ).toThrow();
      expect(
        findByText(render({value: [PDF]}).tree.root, EN_US_STRINGS.replaceFile),
      ).toBeTruthy();
      expect(
        findByText(
          render({value: [PDF], isMultiple: true}).tree.root,
          EN_US_STRINGS.addMoreFiles,
        ),
      ).toBeTruthy();
    });

    it('a field in a native surface sends its root tag with the request, so the picker presents over that surface', async () => {
      const fake = fakePicker();
      const tree = renderWithTheme(
        <RootTagContext.Provider value={31 as never}>
          <Controlled accept=".pdf" />
        </RootTagContext.Provider>,
      );
      press(findByTestID(tree.root, 'f'));
      await settle();
      expect(fake.requests[0]).toMatchObject({source: 'files', rootTag: 31});
    });

    it('one applicable source opens at once with the request built from accept (a PDF field offers Files only)', async () => {
      const fake = fakePicker();
      fake.resolveWith({ok: true, files: [PICKED_PDF]});
      let latest: ReadonlyArray<FileInputFile> = [];
      const tree = renderWithTheme(
        <Controlled
          accept=".pdf,application/pdf"
          onValue={files => (latest = files)}
        />,
      );
      expect(
        findByTestID(tree.root, 'f').props.accessibilityState.expanded,
      ).toBeUndefined();
      press(findByTestID(tree.root, 'f'));
      await settle();
      expect(fake.requests).toEqual([
        {
          source: 'files',
          isMultiple: false,
          limit: 1,
          media: 'all',
          mimeTypes: ['application/pdf'],
          extensions: ['pdf'],
        },
      ]);
      expect(latest).toEqual([toFileInputFile(PICKED_PDF)]);
      expect(latest[0]?.uri).toBe(PICKED_PDF.uri);
      expect(fakeAccessibilityInfo.announcements).toContain('brief.pdf added');
      expect(findByText(tree.root, 'brief.pdf')).toBeTruthy();
      expect(findByText(tree.root, EN_US_STRINGS.replaceFile)).toBeTruthy();
    });

    it('several sources without a system menu host: the action sheet lists them; a choice opens that picker', async () => {
      const fake = fakePicker();
      fake.resolveWith({ok: true, files: [PICKED_JPG]});
      let latest: ReadonlyArray<FileInputFile> = [];
      const tree = renderWithTheme(
        <Controlled
          accept="image/*"
          isMultiple
          maxFiles={3}
          onValue={files => (latest = files)}
        />,
      );
      press(findByTestID(tree.root, 'f'));
      expect(
        findByTestID(tree.root, 'f').props.accessibilityState.expanded,
      ).toBe(true);
      // iOS words (the Jest platform): Safari's file input menu.
      expect(findByText(tree.root, 'Photo Library')).toBeTruthy();
      expect(findByText(tree.root, 'Take Photo')).toBeTruthy();
      press(findByText(tree.root, 'Photo Library'));
      // The picker waits for the source sheet to leave (gap gap-art-sheet-then-picker).
      await settleSheet();
      expect(fake.requests).toEqual([
        {
          source: 'photos',
          isMultiple: true,
          limit: 3,
          media: 'images',
          mimeTypes: ['image/*'],
          extensions: [],
        },
      ]);
      expect(latest.map(file => file.name)).toEqual(['IMG_0001.jpeg']);
      // The next pick asks only for the room left and adds to the list.
      fake.resolveWith({
        ok: true,
        files: [{...PICKED_JPG, uri: 'file:///2', name: 'IMG_0002.jpeg'}],
      });
      press(findByTestID(tree.root, 'f'));
      press(findByText(tree.root, 'Choose File'));
      await settleSheet();
      expect(fake.requests[1]).toMatchObject({source: 'files', limit: 2});
      expect(latest.map(file => file.name)).toEqual([
        'IMG_0001.jpeg',
        'IMG_0002.jpeg',
      ]);
      expect(fakeAccessibilityInfo.announcements).toContain(
        'IMG_0002.jpeg added',
      );
    });

    it('several sources with a system menu host: the trigger sits in the host as a tap menu; a row opens its picker', async () => {
      const fake = fakePicker(['photos', 'files']);
      fake.resolveWith({ok: true, files: [PICKED_JPG]});
      const onChange = jest.fn();
      const {tree, trigger} = render({onChange}, {systemMenu: true});
      expect(menuHost.props?.trigger).toBe('tap');
      expect(menuHost.props?.isDisabled).toBe(false);
      expect(menuHost.props?.menu).toEqual({
        title: 'Attachment',
        children: [
          {type: 'action', id: 'photos', title: 'Photo Library', icon: 'photo'},
          {type: 'action', id: 'files', title: 'Choose File', icon: 'folder'},
        ],
      });
      // A screen-reader activation (JS press) asks the host to present.
      press(trigger());
      expect(menuHost.present).toHaveBeenCalledTimes(1);
      act(() => menuHost.props?.onOpenChange?.({isOpen: true}));
      act(() => menuHost.props?.onSelect({id: 'photos'}));
      act(() => menuHost.props?.onOpenChange?.({isOpen: false}));
      await settle();
      expect(fake.requests[0]).toMatchObject({
        source: 'photos',
        media: 'all',
        limit: 1,
      });
      expect(onChange).toHaveBeenCalledWith([toFileInputFile(PICKED_JPG)]);
      // No drawn sheet while the system menu draws.
      expect(() => findByText(tree.root, 'Photo Library')).toThrow();
    });

    it("core's rules on a pick: rejected files are named in one error status, accepted ones are added", async () => {
      const fake = fakePicker(['files']);
      fake.resolveWith({
        ok: true,
        files: [
          PICKED_PDF,
          PICKED_JPG,
          {...PICKED_PDF, uri: 'file:///big', name: 'big.pdf', size: 9_000_000},
        ],
      });
      let latest: ReadonlyArray<FileInputFile> = [];
      const tree = renderWithTheme(
        <Controlled
          accept=".pdf"
          maxSize={1_000_000}
          isMultiple
          onValue={files => (latest = files)}
        />,
      );
      press(findByTestID(tree.root, 'f'));
      await settle();
      expect(latest.map(file => file.name)).toEqual(['brief.pdf']);
      const message = `IMG_0001.jpeg is not an accepted file type, big.pdf is larger than ${formatBytes(1_000_000, EN_US_STRINGS)}`;
      expect(findByText(tree.root, message)).toBeTruthy();
      expect(findByTestID(tree.root, 'f').props.accessibilityLabel).toMatch(
        /invalid$/,
      );
      // A rejection is announced by the status; the partial pick is not announced as a clean add.
      expect(fakeAccessibilityInfo.announcements).not.toContain(
        'brief.pdf added',
      );
      // Removing a file clears the pick's error.
      press(removeButtons(tree.root)[0] as ReactTestInstance);
      expect(() => findByText(tree.root, message)).toThrow();
    });

    it('cancel changes nothing; a denied camera and a failed pick show why; a full multiple field opens nothing', async () => {
      const fake = fakePicker(['camera']);
      const onChange = jest.fn();
      const {tree, trigger} = render({onChange, accept: 'image/*'});
      press(trigger());
      await settle();
      expect(onChange).not.toHaveBeenCalled();
      fake.resolveWith({ok: false, reason: 'permission-denied'});
      press(trigger());
      await settle();
      expect(
        findByText(tree.root, EN_US_STRINGS.cameraAccessDenied),
      ).toBeTruthy();
      fake.resolveWith({ok: false, reason: 'error', message: 'disk full'});
      press(trigger());
      await settle();
      expect(
        findByText(tree.root, EN_US_STRINGS.filePickerFailed),
      ).toBeTruthy();
      const full = fakePicker(['files']);
      const fullField = render({isMultiple: true, maxFiles: 1, value: [PDF]});
      press(fullField.trigger());
      await settle();
      expect(full.requests).toHaveLength(0);
      expect(
        findByText(fullField.tree.root, 'Too many files: the limit is 1'),
      ).toBeTruthy();
    });

    it('while picked items are still copying (onLoading) the trigger is busy with a spinner; it clears when the pick settles', async () => {
      const fake = fakePicker(['files']);
      fake.resolveWith({ok: true, files: [PICKED_PDF]});
      fake.holdNextPick();
      const tree = renderWithTheme(<Controlled />);
      press(findByTestID(tree.root, 'f'));
      await settle();
      expect(
        findByTestID(tree.root, 'f').props.accessibilityState,
      ).toMatchObject({busy: false});
      act(() => fake.held()?.onLoading?.());
      expect(
        findByTestID(tree.root, 'f').props.accessibilityState,
      ).toMatchObject({busy: true, disabled: true});
      expect(findByTestID(tree.root, 'f').findAllByType(Spinner)).toHaveLength(
        1,
      );
      await act(async () => {
        fake.held()?.release();
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(
        findByTestID(tree.root, 'f').props.accessibilityState,
      ).toMatchObject({busy: false, disabled: false});
      expect(findByText(tree.root, 'brief.pdf')).toBeTruthy();
    });

    it('disabled and loading open nothing; disabled rows have no remove button', async () => {
      const fake = fakePicker(['files']);
      const disabled = render({isDisabled: true, value: [PDF]});
      expect(disabled.trigger().props.accessibilityState.disabled).toBe(true);
      press(disabled.trigger());
      const loading = render({isLoading: true});
      expect(loading.trigger().props.accessibilityState).toMatchObject({
        busy: true,
        disabled: true,
      });
      press(loading.trigger());
      await settle();
      expect(fake.requests).toHaveLength(0);
      expect(removeButtons(disabled.tree.root)).toHaveLength(0);
      // The kind glyph dims with the row (textDisabled), as the words do.
      const tints = iconGlyphs(disabled.tree.root).flatMap(node =>
        glyphScene(node).shapes.map(shape => shape.stroke ?? shape.fill),
      );
      expect(tints).toContain(wireColor(disabled.a.tokens.color.textDisabled));
    });

    it('rows: an image with a uri shows itself; other kinds show a glyph; name, size and kind are one element', () => {
      fakePicker();
      const {tree} = render({
        isMultiple: true,
        value: [toFileInputFile(PICKED_JPG), PDF, JPG],
      });
      const images = tree.root.findAll(
        node =>
          String(node.type) === 'Image' && node.props.source?.uri !== undefined,
      );
      expect(images.map(node => node.props.source.uri)).toEqual([
        PICKED_JPG.uri,
      ]);
      const rows = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          node.props.accessible === true &&
          String(node.props.accessibilityLabel ?? '').startsWith('IMG_0001'),
      );
      expect(rows[0]?.props.accessibilityLabel).toBe(
        `IMG_0001.jpeg, ${formatBytes(PICKED_JPG.size, EN_US_STRINGS)}, JPEG`,
      );
      expect(textContent(findByTestID(tree.root, 'f-files'))).toContain(
        'a.pdf',
      );
    });
  });

  it('accept plans: media for the photo picker and camera, filters for the document picker, the sources offered', () => {
    expect(planAccept(undefined)).toEqual({
      media: 'all',
      mimeTypes: [],
      extensions: [],
    });
    expect(planAccept('image/*')).toEqual({
      media: 'images',
      mimeTypes: ['image/*'],
      extensions: [],
    });
    expect(planAccept(' .JPG , video/mp4 ')).toEqual({
      media: 'all',
      mimeTypes: ['video/mp4'],
      extensions: ['jpg'],
    });
    expect(planAccept('.pdf,.docx')).toEqual({
      media: null,
      mimeTypes: [],
      extensions: ['pdf', 'docx'],
    });
    expect(planAccept('*/*')).toEqual({
      media: 'all',
      mimeTypes: [],
      extensions: [],
    });
    expect(
      sourcesFor(['photos', 'camera', 'files'], planAccept('.pdf')),
    ).toEqual(['files']);
    expect(sourcesFor(['photos', 'files'], planAccept('image/*'))).toEqual([
      'photos',
      'files',
    ]);
    // The camera takes photos only: a video-only field offers the library (videos) and Files.
    expect(
      sourcesFor(['photos', 'camera', 'files'], planAccept('video/*')),
    ).toEqual(['photos', 'files']);
    expect(sourceLabel(EN_US_STRINGS, 'camera')).toBe('Take Photo');
  });

  it('rules: accept (extension, wildcard, exact type), maxFiles (multiple only), maxSize; the first broken one is an error status', () => {
    expect(acceptsFile('.pdf,.doc', PDF)).toBe(true);
    expect(acceptsFile('image/*', JPG)).toBe(true);
    expect(acceptsFile('.jpg', JPG)).toBe(true);
    expect(acceptsFile('image/png', JPG)).toBe(false);
    expect(acceptsFile('*/*', JPG)).toBe(true);
    expect(acceptsFile(undefined, PDF)).toBe(true);
    const rules = {isMultiple: true, maxFiles: 1};
    expect(firstViolation([PDF, JPG], rules, EN_US_STRINGS)).toBe(
      'Too many files: the limit is 1',
    );
    expect(
      firstViolation(
        [PDF, JPG],
        {isMultiple: false, maxFiles: 1},
        EN_US_STRINGS,
      ),
    ).toBeUndefined();
    expect(
      firstViolation([JPG], {isMultiple: false, accept: '.pdf'}, EN_US_STRINGS),
    ).toBe('b.JPG is not an accepted file type');
    expect(
      firstViolation(
        [JPG],
        {isMultiple: false, maxSize: 1_000_000},
        EN_US_STRINGS,
      ),
    ).toBe(`b.JPG is larger than ${formatBytes(1_000_000, EN_US_STRINGS)}`);
    const {tree, trigger} = render({value: [JPG], maxSize: 1_000});
    expect(
      findByText(
        tree.root,
        `b.JPG is larger than ${formatBytes(1_000, EN_US_STRINGS)}`,
      ),
    ).toBeTruthy();
    expect(trigger().props.accessibilityLabel).toMatch(/invalid$/);
    expect(
      findByText(
        render({
          value: [JPG],
          maxSize: 1_000,
          status: {type: 'warning', message: 'Mine'},
        }).tree.root,
        'Mine',
      ),
    ).toBeTruthy();
  });

  it('applyPick: single replaces, multiple adds without duplicates and stops at maxFiles; value mapping and kinds', () => {
    const a = toFileInputFile(PICKED_JPG);
    const b = toFileInputFile(PICKED_PDF);
    expect(
      applyPick([PDF], [a, b], {isMultiple: false}, EN_US_STRINGS),
    ).toEqual({value: [a], added: [a], error: undefined});
    expect(applyPick([a], [a, b], {isMultiple: true}, EN_US_STRINGS)).toEqual({
      value: [a, b],
      added: [b],
      error: undefined,
    });
    const capped = applyPick(
      [PDF],
      [a, b],
      {isMultiple: true, maxFiles: 2},
      EN_US_STRINGS,
    );
    expect(capped).toEqual({
      value: [PDF, a],
      added: [a],
      error: 'Too many files: the limit is 2',
    });
    const none = [PDF];
    expect(
      applyPick(none, [a], {isMultiple: false, accept: '.pdf'}, EN_US_STRINGS)
        .value,
    ).toBe(none);
    expect(toFileInputFile({uri: 'u', name: 'n', size: 1, type: ''})).toEqual({
      name: 'n',
      size: 1,
      uri: 'u',
    });
    expect([
      fileKind(PDF),
      fileKind({name: 'scan', size: 1, type: 'image/heic'}),
      fileKind({name: 'x', size: 1}),
    ]).toEqual(['PDF', 'HEIC', undefined]);
    expect([
      formatBytes(1_484_524, EN_US_STRINGS),
      formatBytes(482_000, EN_US_STRINGS),
      formatBytes(999, EN_US_STRINGS),
    ]).toEqual(['1.5 MB', '482 KB', '999 bytes']);
    expect([
      fileVisual(JPG),
      fileVisual({name: 'v', size: 1, type: 'video/mp4'}),
      fileVisual({name: 's', size: 1, type: 'audio/mpeg'}),
      fileVisual(PDF),
    ]).toEqual(['image', 'video', 'audio', 'document']);
  });

  it('modes and status: dropzone is dashed and resolves attached to detached; status border; disabled fill; loading busy', () => {
    const {a, trigger} = render({
      mode: 'dropzone',
      status: {type: 'error', message: 'x'},
    });
    expect(flattenedStyle(trigger())).toMatchObject({
      borderStyle: 'dashed',
      borderColor: a.tokens.color.borderError,
    });
    const disabled = render({isDisabled: true});
    expect(flattenedStyle(disabled.trigger()).backgroundColor).toBe(
      disabled.a.tokens.color.backgroundMuted,
    );
    const loading = render({isLoading: true});
    expect(loading.trigger().props.accessibilityState).toMatchObject({
      busy: true,
    });
    expect(loading.trigger().findAllByType(Spinner)).toHaveLength(1);
  });

  it('accessibility: named label + required + error; hinted by description, disabled reason and the not-available words', () => {
    const {trigger} = render({
      isRequired: true,
      description: 'PDF only',
      isDisabled: true,
      disabledMessage: 'Closed',
      status: {type: 'error', message: 'Attach it'},
    });
    expect(trigger().props.accessibilityLabel).toBe(
      'Attachment, required, Attach it, invalid',
    );
    expect(trigger().props.accessibilityHint).toBe(
      `PDF only, Closed, ${EN_US_STRINGS.filePickerUnavailable}`,
    );
  });

  it('hit floor and audit: the trigger registers a press target', () => {
    const before = targetAuditRegistry.size();
    const {tree} = render({});
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
    expect(targetAuditRegistry.size()).toBe(before);
  });

  it('base props: id → testID + nativeID on the trigger; isHidden hides the field', () => {
    expect(render({}).trigger().props.nativeID).toBe('f');
    const hidden = render({isHidden: true}).trigger();
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces a status once when it appears, never at mount', () => {
    const tree = renderWithTheme(
      <FileInput label="x" value={[]} onChange={noop} />,
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    act(() =>
      tree.update(
        themedElement(
          <FileInput
            label="x"
            value={[]}
            onChange={noop}
            status={{type: 'error', message: 'Required'}}
          />,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual(['Required']);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <FileInput id="f" label="Words" value={[]} onChange={noop} />,
      root => [findByText(root, 'Words'), findByTestID(root, 'f')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <FileInput id="f" label="x" value={[]} onChange={noop} />,
      );
    });
    expect(queryByTestID(tree!.root, 'f')).toBeTruthy();
  });
});
