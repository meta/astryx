// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/screenReaderElement.test.tsx
 * @input the read-only library views that are one screen-reader element (an image, a status, a words value, a row
 *   with no action)
 * @output their element's props on Android 9 and later and on Android 8.1 and older; a source guard for new ones
 * @position React Native on Android makes an `accessible` view keyboard-focusable: a Tab, arrow-key and D-pad stop.
 *   A read-only element takes `screenReaderElementProps()` instead: from Android 9 (API 28) `screenReaderFocusable`
 *   and `collapsable: false`, not `accessible`; Android 8.1 and older keep `accessible`. These tests check the props
 *   the view tree sets, not what TalkBack or a keyboard does on a device.
 */
import fs from 'fs';
import path from 'path';
import React from 'react';
import {Platform} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {isHost} from '../../test/tree';
import {AvatarStatusDot} from '../Avatar/AvatarStatusDot';
import {AvatarGroupOverflow} from '../AvatarGroup/AvatarGroupOverflow';
import {Banner} from '../Banner/Banner';
import {BreadcrumbItem} from '../Breadcrumbs/BreadcrumbItem';
import {Calendar} from '../Calendar/Calendar';
import {PageDotsView} from '../Carousel/internal/pageDots';
import {ChatMessageMetadata} from '../Chat/ChatMessageMetadata';
import {ChatToolCalls} from '../Chat/ChatToolCalls';
import {Citation} from '../Citation/Citation';
import {CommandPaletteEmpty} from '../CommandPalette/CommandPaletteEmpty';
import {CommandPaletteFooter} from '../CommandPalette/CommandPaletteFooter';
import {FieldStatus} from '../FieldStatus/FieldStatus';
import {FileInput} from '../FileInput/FileInput';
import {Icon} from '../Icon/Icon';
import {Image} from '../Image/Image';
import {Kbd} from '../Kbd/Kbd';
import {Lightbox} from '../Lightbox/Lightbox';
import {List} from '../List/List';
import {ListItem} from '../List/ListItem';
import {Markdown} from '../Markdown/Markdown';
import {MetadataListItem} from '../MetadataList/MetadataListItem';
import {ProgressBar} from '../ProgressBar/ProgressBar';
import {Spinner} from '../Spinner/Spinner';
import {StatusDot} from '../StatusDot/StatusDot';
import {Step} from '../Stepper/Step';
import {Table} from '../Table/Table';
import {TableBody} from '../Table/TableBody';
import {TableCell} from '../Table/TableCell';
import {TableRow} from '../Table/TableRow';
import {TextArea} from '../TextArea/TextArea';
import {Thumbnail} from '../Thumbnail/Thumbnail';
import {Toast} from '../Toast/Toast';
import {Token} from '../Token/Token';
import {TopNavHeading} from '../TopNav/TopNavHeading';
import {TopNavMegaMenuFeaturedCard} from '../TopNav/TopNavMegaMenuFeaturedCard';
import {TreeList} from '../TreeList/TreeList';
import {Vector} from '../Vector/Vector';
import {GroupSample} from '../VisuallyHidden/internal/samples';
import {PlaceholderArt} from './placeholderArt/PlaceholderArt';
import {StaticPreview} from './staticPreview';

// The key hints show only with a hardware keyboard.
jest.mock('../CommandPalette/internal/hardwareKeyboard', () => ({
  useHasHardwareKeyboard: () => true,
}));

const SRC = 'https://example.com/a.jpg';
const noop = () => undefined;

/** How a case finds its element: by its name, a pattern of its name, its test id, or its role. */
type Find =
  {label: string} | {labelMatch: RegExp} | {testID: string} | {role: string};

/** Each read-only view, rendered, and how to find its one element (the first, where a view draws several). */
/** A case: its name, the view, how to find its element, and an optional step before reading (a layout). */
type Case = [
  string,
  () => React.ReactElement,
  Find,
  ((root: ReactTestInstance) => void)?,
];

const READ_ONLY_VIEWS: ReadonlyArray<Case> = [
  [
    'AvatarGroupOverflow (no press)',
    () => <AvatarGroupOverflow id="v" count={12} />,
    {testID: 'v'},
  ],
  [
    'AvatarStatusDot',
    () => <AvatarStatusDot id="v" label="Online" />,
    {label: 'Online'},
  ],
  [
    'Banner (its message)',
    () => <Banner id="b" status="info" title="Hello" />,
    {testID: 'b-message'},
  ],
  [
    'BreadcrumbItem (no link)',
    () => <BreadcrumbItem id="v">Home</BreadcrumbItem>,
    {testID: 'v'},
  ],
  [
    'Calendar (a week number)',
    () => (
      <Calendar
        value="2026-03-21"
        onChange={noop}
        hasWeekNumbers
        weekStartsOn={1}
      />
    ),
    {labelMatch: /^Week /},
  ],
  [
    'Carousel page dots (not a control)',
    () => (
      <PageDotsView inspectName="PageDots" id="v" totalPages={3} page={1} />
    ),
    {testID: 'v'},
  ],
  [
    'ChatMessageMetadata (the delivery status)',
    () => <ChatMessageMetadata timestamp="9:41" status="read" />,
    {label: 'Read'},
  ],
  [
    'ChatToolCalls (a call row)',
    () => (
      <ChatToolCalls calls={[{key: 'a', name: 'read_file', target: 'a.ts'}]} />
    ),
    {role: 'text'},
  ],
  [
    'Citation (no link: its url is not accepted)',
    () => (
      <Citation id="v" source={{title: 'Astryx Design', url: ''}} number={1} />
    ),
    {testID: 'v'},
  ],
  [
    'CommandPaletteEmpty (words)',
    () => <CommandPaletteEmpty id="v">No results</CommandPaletteEmpty>,
    {testID: 'v'},
  ],
  [
    'CommandPaletteFooter (a key hint)',
    () => <CommandPaletteFooter id="v" />,
    {role: 'text'},
  ],
  [
    'FieldStatus',
    () => <FieldStatus id="v" type="error" message="Required" />,
    {testID: 'v'},
  ],
  [
    'FileInput (a file name)',
    () => (
      <FileInput
        id="v"
        label="Attachment"
        value={[{name: 'a.pdf', size: 2500, type: 'application/pdf'}]}
        onChange={noop}
      />
    ),
    {labelMatch: /a\.pdf/},
  ],
  [
    'Icon (labelled)',
    () => <Icon id="v" icon="check" label="Done" />,
    {label: 'Done'},
  ],
  ['Image', () => <Image id="v" src={SRC} alt="A beach" />, {label: 'A beach'}],
  [
    'Item (a static row, in a List)',
    () => (
      <List>
        <ListItem id="r" label="Inbox" />
      </List>
    ),
    {label: 'Inbox'},
  ],
  ['Kbd', () => <Kbd id="v" keys="mod+k" />, {testID: 'v'}],
  [
    'Lightbox (a picture)',
    () => (
      <Lightbox
        id="v"
        isOpen
        onOpenChange={noop}
        media={[{src: 'a.png', alt: 'A beach'}]}
      />
    ),
    {label: 'A beach'},
  ],
  [
    'Lightbox (a video)',
    () => (
      <Lightbox
        id="v"
        isOpen
        onOpenChange={noop}
        media={[{src: 'a.mp4', alt: 'A clip', type: 'video'}]}
      />
    ),
    {label: 'A clip'},
  ],
  [
    'List (an inset-grouped header)',
    () => (
      <List variant="insetGrouped" header="Folders">
        <ListItem id="r" label="Inbox" />
      </List>
    ),
    {role: 'header'},
  ],
  [
    'Markdown (a task checkbox)',
    () => <Markdown>{'- [x] done'}</Markdown>,
    {role: 'checkbox'},
  ],
  [
    'Markdown (an image)',
    () => <Markdown>{'![A chart](https://example.com/chart.png)'}</Markdown>,
    {label: 'A chart'},
  ],
  [
    'MetadataListItem (words)',
    () => (
      <MetadataListItem id="v" label="Status">
        Active
      </MetadataListItem>
    ),
    {label: 'Status, Active'},
  ],
  [
    'PlaceholderArt (alt)',
    () => <PlaceholderArt id="v" seed="a" alt="A shape" />,
    {label: 'A shape'},
  ],
  [
    'ProgressBar',
    () => <ProgressBar id="v" label="Uploading" value={1} max={4} />,
    {testID: 'v'},
  ],
  ['Spinner', () => <Spinner id="v" label="Loading" />, {testID: 'v'}],
  [
    'StaticPreview',
    () => (
      <StaticPreview name="Button" testID="v">
        {null}
      </StaticPreview>
    ),
    {testID: 'v'},
  ],
  [
    'StatusDot',
    () => <StatusDot id="v" variant="accent" label="New" />,
    {label: 'New'},
  ],
  [
    'Step (not pressable)',
    () => <Step step={0} label="First" />,
    {labelMatch: /First/},
  ],
  [
    'Table (a named cell)',
    () => (
      <Table
        id="v"
        data={[{id: 'a', name: 'Alice'}]}
        columns={[{key: 'name', header: 'Name'}]}
      />
    ),
    {label: 'Name'},
  ],
  [
    'Table (loading rows)',
    () => (
      <Table
        id="v"
        data={[]}
        columns={[{key: 'name', header: 'Name'}]}
        isLoading
        loadingLabel="Loading people"
      />
    ),
    {label: 'Loading people'},
  ],
  [
    'TableRow (a row with words and no press)',
    () => (
      <Table>
        <TableBody>
          <TableRow accessibilityLabel="Notebook">
            <TableCell>Notebook</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    ),
    {label: 'Notebook'},
  ],
  [
    'Table (the empty "No rows" line)',
    () => <Table id="v" data={[]} columns={[{key: 'name', header: 'Name'}]} />,
    {labelMatch: /\S/, testID: undefined} as never,
  ],
  [
    'TextArea (its character counter)',
    () => (
      <TextArea
        id="v"
        label="Notes"
        value="hello"
        onChange={noop}
        maxLength={10}
      />
    ),
    {label: '5 characters remaining'},
  ],
  [
    'Table (a stacked row with no press)',
    () => (
      <Table
        id="v"
        data={[{id: 'a', name: 'Alice'}]}
        idKey="id"
        columns={[{key: 'name', header: 'Name'}]}
        stackBelow={480}
      />
    ),
    {label: 'Alice'},
    (root: ReactTestInstance) =>
      act(() =>
        root
          .find(node => isHost(node) && node.props.testID === 'v')
          .props.onLayout({
            nativeEvent: {layout: {x: 0, y: 0, width: 320, height: 200}},
          }),
      ),
  ],
  [
    'Thumbnail (no press)',
    () => <Thumbnail id="v" src={SRC} alt="A beach" />,
    {label: 'A beach'},
  ],
  [
    'Toast (its message)',
    () => <Toast id="v" body="Saved" onDismiss={noop} />,
    {testID: 'v-message'},
  ],
  [
    'Token (no press, no selection)',
    () => <Token id="v" label="kbd" />,
    {label: 'kbd'},
  ],
  [
    'Token (a chip that is no press target)',
    () => <Token id="v" label="Tag" value="tag" />,
    {label: 'Tag'},
  ],
  [
    'TopNavHeading (a line whose link is not accepted)',
    () => (
      <TopNavHeading
        id="v"
        superheading="Acme"
        superheadingHref="javascript:void(0)"
        heading="Console"
        headingHref="https://example.com"
      />
    ),
    {testID: 'v-superheading'},
  ],
  [
    'TopNavMegaMenuFeaturedCard (a picture)',
    () => (
      <TopNavMegaMenuFeaturedCard
        id="v"
        title="New"
        image="https://example.com/a.png"
        imageAlt="Chart"
      />
    ),
    {label: 'Chart'},
  ],
  [
    'TreeList (a row that does not expand)',
    () => <TreeList items={[{id: 'a', label: 'Alpha'}]} />,
    {label: 'Alpha'},
  ],
  [
    'VisuallyHidden group sample (an item)',
    () => <GroupSample name="Group" items={['One']} testID="v" />,
    {testID: 'group-item-One'},
  ],
  [
    'Vector (labelled)',
    () => (
      <Vector
        id="v"
        label="A line"
        width={40}
        height={20}
        shapes={[{d: 'M0 0L40 20', stroke: '#000'}]}
      />
    ),
    {label: 'A line'},
  ],
];

/** The case's element: the first host view that matches. */
function elementOf(root: ReactTestInstance, find: Find): ReactTestInstance {
  const matches = root.findAll(node => {
    if (!isHost(node)) {
      return false;
    }
    const label = node.props.accessibilityLabel;
    if ('label' in find) {
      return label === find.label;
    }
    if ('labelMatch' in find) {
      return typeof label === 'string' && find.labelMatch.test(label);
    }
    if ('testID' in find) {
      return node.props.testID === find.testID;
    }
    return node.props.accessibilityRole === find.role;
  });
  expect(matches.length).toBeGreaterThan(0);
  return matches[0]!;
}

function onAndroid<T>(version: number, run: () => T): T {
  const os = jest.replaceProperty(Platform, 'OS', 'android');
  const spy = jest.spyOn(Platform, 'Version', 'get').mockReturnValue(version);
  try {
    return run();
  } finally {
    spy.mockRestore();
    os.restore();
  }
}

// Each case as [name, case]: jest's each passes a test callback after a row's last element, so a row is passed whole.
const CASES = READ_ONLY_VIEWS.map(c => [c[0], c] as const);

describe('read-only views: one screen-reader element, no keyboard stop on Android 9 and later', () => {
  it.each(CASES)(
    '%s: Android 9+ sets screenReaderFocusable and collapsable false, not accessible',
    (_, [, view, find, settle]) => {
      onAndroid(28, () => {
        const root = renderWithTheme(view()).root;
        settle?.(root);
        const element = elementOf(root, find);
        expect(element.props.accessible).toBe(false);
        expect(element.props.focusable).not.toBe(true);
        expect(element.props.screenReaderFocusable).toBe(true);
        expect(element.props.collapsable).toBe(false);
      });
    },
  );

  it.each(CASES)(
    '%s: preservation, Android 8.1 and older stays accessible (no screenReaderFocusable there)',
    (_, [, view, find, settle]) => {
      onAndroid(27, () => {
        const root = renderWithTheme(view()).root;
        settle?.(root);
        const element = elementOf(root, find);
        expect(element.props.accessible).toBe(true);
        expect(element.props.screenReaderFocusable).toBeUndefined();
      });
    },
  );

  it('a live region keeps announcing: CommandPaletteEmpty stays a polite live region on Android 9+ and 8.1', () => {
    for (const version of [28, 27]) {
      onAndroid(version, () => {
        const element = elementOf(
          renderWithTheme(
            <CommandPaletteEmpty id="v">No results</CommandPaletteEmpty>,
          ).root,
          {testID: 'v'},
        );
        expect(element.props.accessibilityLiveRegion).toBe('polite');
      });
    }
  });

  it('a Thumbnail that is a press target stays a keyboard stop (a button) on Android 9+', () => {
    onAndroid(28, () => {
      const element = elementOf(
        renderWithTheme(
          <Thumbnail id="v" src={SRC} alt="A beach" onClick={noop} />,
        ).root,
        {label: 'A beach'},
      );
      expect(element.props.accessible).toBe(true);
      expect(element.props.accessibilityRole).toBe('button');
    });
  });
});

/**
 * iOS-only `accessible` sites, which never draw on Android: a BottomSheet's heading over the system grabber (the
 * drawn sheet's heading on iOS, and the native sheet).
 */
const IOS_ONLY: Readonly<Record<string, number>> = {
  'BottomSheet/BottomSheet.shared.tsx': 1,
  'BottomSheet/internal/NativeSheet.tsx': 1,
};

/**
 * Every other place in the library source that sets `accessible` to anything but false, by file, as reviewed: each is
 * a control (a button, a link, a field, a row or a part with an action, an adjustable) and must be `accessible`. A
 * read-only element (an image, a status, words, a row with no action) takes `screenReaderElementProps()` instead. A new
 * site, or one more in a file, fails here: decide which it is, then use the helper or add it here.
 */
const CONTROLS: Readonly<Record<string, number>> = {
  'BottomSheet/BottomSheet.shared.tsx': 1,
  'Card/internal/PressableCard.tsx': 1,
  'Chat/ChatComposerInput.tsx': 1,
  'CheckboxInput/internal/ChoicePressable.tsx': 1,
  'CodeBlock/CodeBlock.tsx': 1,
  'Collapsible/Collapsible.tsx': 1,
  'CommandPalette/CommandPaletteInput.tsx': 1,
  'CommandPalette/CommandPaletteItem.tsx': 1,
  'DateInput/internal/DateSegment.tsx': 1,
  'deprecated/BarTitleCapsule/BarTitleCapsule.tsx': 1,
  'DropdownMenu/internal/MenuRow.tsx': 1,
  'FileInput/FileInput.tsx': 1,
  'FileInput/internal/PhotoGrid.tsx': 1,
  'internal/chart/ChartFrame.tsx': 2,
  'internal/screenReaderElement.ts': 1,
  'internal/searchSheet.tsx': 1,
  'Item/Item.tsx': 2,
  'List/ListItem.tsx': 1,
  'NumberInput/NumberInput.tsx': 1,
  'Outline/Outline.tsx': 1,
  'Pagination/internal/PageButton.tsx': 1,
  'Popover/Popover.tsx': 2,
  'PowerSearch/internal/PowerSearchSheet.tsx': 2,
  'PowerSearch/PowerSearch.tsx': 1,
  'Resizable/ResizeHandle.tsx': 1,
  'SegmentedControl/SegmentedControlItem.tsx': 1,
  'Selector/internal/OptionList.tsx': 1,
  'Selector/internal/SelectorControl.tsx': 1,
  'Slider/Slider.tsx': 1,
  'Stepper/Step.tsx': 1,
  'Switch/Switch.shared.tsx': 2,
  'Table/internal/CellFrame.tsx': 1,
  'Table/Table.tsx': 1,
  'Table/TableRow.tsx': 1,
  'TextArea/TextArea.shared.tsx': 1,
  'TextInput/TextInput.shared.tsx': 1,
  'Thumbnail/Thumbnail.tsx': 2,
  'TimeInput/internal/TimeSegment.tsx': 1,
  'Tokenizer/internal/TokenizerSheet.tsx': 2,
  'Tokenizer/Tokenizer.tsx': 1,
  'TopNav/internal/NavItemFrame.tsx': 1,
  'TopNav/TopNavHeading.tsx': 1,
  'TopNav/TopNavMegaMenuItem.tsx': 1,
  'TreeList/TreeList.tsx': 1,
  'Typeahead/BaseTypeahead.tsx': 1,
  'Typeahead/Typeahead.tsx': 1,
};

const SRC_DIR = path.resolve(__dirname, '..');
// `accessible` set to anything but false: true, a bare JSX `accessible` (alone on a line or beside other props), or an
// expression.
const ACCESSIBLE_SET =
  /(\baccessible:\s*(?!false\b|boolean\b)[^,}\s]|\baccessible=\{(?!false\})|\saccessible(?=\s|\/?>|$)(?!\s*[:=?]))/;

const BARE_ACCESSIBLE = /\saccessible(?=\s|\/?>|$)(?!\s*[:=?])/;

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === '__tests__' ? [] : sourceFiles(full);
    }
    return /\.tsx?$/.test(entry.name) &&
      !/\.(test|examples|stories)\.tsx?$/.test(entry.name)
      ? [full]
      : [];
  });
}

function accessibleSites(): Record<string, number> {
  const sites: Record<string, number> = {};
  for (const file of sourceFiles(SRC_DIR)) {
    const count = fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .filter(
        line =>
          !/^\s*(\*|\/\/|\/\*|\{\/\*)/.test(line) &&
          ACCESSIBLE_SET.test(line) &&
          // A bare `accessible` counts in JSX only, not in words (a doc string that says "accessible name").
          (file.endsWith('.tsx') ||
            !BARE_ACCESSIBLE.test(line) ||
            /accessible[:=]/.test(line)),
      ).length;
    if (count > 0) {
      sites[path.relative(SRC_DIR, file).split(path.sep).join('/')] = count;
    }
  }
  return sites;
}

describe('guard: no new read-only `accessible` root (a keyboard stop on Android)', () => {
  it('every `accessible` site in the source is a reviewed control or iOS-only', () => {
    const reviewed: Record<string, number> = {};
    for (const [file, count] of [
      ...Object.entries(CONTROLS),
      ...Object.entries(IOS_ONLY),
    ]) {
      // A file this tree does not have (a deprecated part that another tree drops) is no site.
      if (fs.existsSync(path.join(SRC_DIR, file))) {
        reviewed[file] = (reviewed[file] ?? 0) + count;
      }
    }
    expect(accessibleSites()).toEqual(reviewed);
  });

  it("the PowerSearch sheet's filter row with no press takes the helper", () => {
    const sheet = fs.readFileSync(
      path.join(SRC_DIR, 'PowerSearch/internal/PowerSearchSheet.tsx'),
      'utf8',
    );
    expect(sheet).toMatch(
      /if \(!onPress\) \{\s+return \(\s+<View\s+style=\{frame\}\s+\{\.\.\.screenReaderElementProps\(\)\}/,
    );
  });

  it('both forms of a Toast message (with and without the native drag view) take the helper', () => {
    const toast = fs.readFileSync(
      path.join(SRC_DIR, 'Toast/Toast.tsx'),
      'utf8',
    );
    const messages =
      toast.match(
        /\{\.\.\.screenReaderElementProps\(\)\}\s+accessibilityRole="text"\s+accessibilityLabel=\{spoken\}/g,
      ) ?? [];
    expect(messages.length).toBe(2);
  });
});
