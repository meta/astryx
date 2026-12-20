// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/screenReaderElement.test.tsx
 * @input the read-only library views that are one screen-reader element (an image, a status dot, a words value)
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
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {isHost} from '../../test/tree';
import {AvatarStatusDot} from '../Avatar/AvatarStatusDot';
import {Banner} from '../Banner/Banner';
import {PageDotsView} from '../Carousel/internal/pageDots';
import {ChatMessageMetadata} from '../Chat/ChatMessageMetadata';
import {ChatToolCalls} from '../Chat/ChatToolCalls';
import {Citation} from '../Citation/Citation';
import {CommandPaletteEmpty} from '../CommandPalette/CommandPaletteEmpty';
import {CommandPaletteFooter} from '../CommandPalette/CommandPaletteFooter';
import {FieldStatus} from '../FieldStatus/FieldStatus';
import {Icon} from '../Icon/Icon';
import {Image} from '../Image/Image';
import {Kbd} from '../Kbd/Kbd';
import {MetadataListItem} from '../MetadataList/MetadataListItem';
import {ProgressBar} from '../ProgressBar/ProgressBar';
import {Spinner} from '../Spinner/Spinner';
import {StatusDot} from '../StatusDot/StatusDot';
import {Thumbnail} from '../Thumbnail/Thumbnail';
import {Token} from '../Token/Token';
import {Vector} from '../Vector/Vector';
import {PlaceholderArt} from './placeholderArt/PlaceholderArt';
import {StaticPreview} from './staticPreview';

// The key hints show only with a hardware keyboard.
jest.mock('../CommandPalette/internal/hardwareKeyboard', () => ({
  useHasHardwareKeyboard: () => true,
}));

const SRC = 'https://example.com/a.jpg';

/** How a case finds its element: by its screen-reader name, or by its test id. */
type Find = {label: string} | {testID: string} | {role: string};

/** Each read-only view, rendered, and how to find its one element. */
const READ_ONLY_VIEWS: ReadonlyArray<[string, () => React.ReactElement, Find]> =
  [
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
        <ChatToolCalls
          calls={[{key: 'a', name: 'read_file', target: 'a.ts'}]}
        />
      ),
      {role: 'text'},
    ],
    [
      'Citation (no link: its url is not accepted)',
      () => (
        <Citation
          id="v"
          source={{title: 'Astryx Design', url: ''}}
          number={1}
        />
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
      'Icon (labelled)',
      () => <Icon id="v" icon="check" label="Read" />,
      {label: 'Read'},
    ],
    [
      'Image',
      () => <Image id="v" src={SRC} alt="A beach" />,
      {label: 'A beach'},
    ],
    ['Kbd', () => <Kbd id="v" keys="mod+k" />, {testID: 'v'}],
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
      'Token (no press, no remove)',
      () => <Token id="v" label="kbd" />,
      {label: 'kbd'},
    ],
    [
      'Thumbnail (no press)',
      () => <Thumbnail id="v" src={SRC} alt="A beach" />,
      {label: 'A beach'},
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

/** The case's element: the one host view that carries the name or the test id (the first text element for a role). */
function elementOf(root: ReactTestInstance, find: Find): ReactTestInstance {
  const matches = root.findAll(node => {
    if (!isHost(node)) {
      return false;
    }
    if ('label' in find) {
      return node.props.accessibilityLabel === find.label;
    }
    if ('testID' in find) {
      return node.props.testID === find.testID;
    }
    return (
      node.props.accessibilityRole === find.role &&
      node.props.accessibilityLabel !== undefined
    );
  });
  if ('role' in find) {
    expect(matches.length).toBeGreaterThan(0);
  } else {
    expect(matches.length).toBe(1);
  }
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

describe('read-only views: one screen-reader element, no keyboard stop on Android 9 and later', () => {
  it.each(READ_ONLY_VIEWS)(
    '%s: Android 9+ sets screenReaderFocusable and collapsable false, not accessible',
    (_, view, find) => {
      onAndroid(28, () => {
        const element = elementOf(renderWithTheme(view()).root, find);
        expect(element.props.accessible).toBe(false);
        expect(element.props.focusable).not.toBe(true);
        expect(element.props.screenReaderFocusable).toBe(true);
        expect(element.props.collapsable).toBe(false);
      });
    },
  );

  it.each(READ_ONLY_VIEWS)(
    '%s: preservation, Android 8.1 and older stays accessible (no screenReaderFocusable there)',
    (_, view, find) => {
      onAndroid(27, () => {
        const element = elementOf(renderWithTheme(view()).root, find);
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
          <Thumbnail id="v" src={SRC} alt="A beach" onClick={() => {}} />,
        ).root,
        {label: 'A beach'},
      );
      expect(element.props.accessible).toBe(true);
      expect(element.props.accessibilityRole).toBe('button');
    });
  });
});

/**
 * Every place in the library source that sets `accessible` true, by file, as reviewed. A control (a button, a field,
 * a row with an action, an adjustable) must be `accessible`. A read-only element (an image, a status, words) takes
 * `screenReaderElementProps()` instead. A new site, or one more in a file, fails here: decide which it is, then use
 * the helper or add it to CONTROLS.
 */
const CONTROLS: Readonly<Record<string, number>> = {
  'AvatarGroup/AvatarGroupOverflow.tsx': 1,
  'BottomSheet/BottomSheet.shared.tsx': 2,
  'BottomSheet/internal/NativeSheet.tsx': 1,
  'Breadcrumbs/BreadcrumbItem.tsx': 1,
  'Card/internal/PressableCard.tsx': 1,
  'Chat/ChatComposerInput.tsx': 1,
  'CheckboxInput/internal/ChoicePressable.tsx': 1,
  'CodeBlock/CodeBlock.tsx': 1,
  'Collapsible/Collapsible.tsx': 1,
  'CommandPalette/CommandPaletteInput.tsx': 1,
  'CommandPalette/CommandPaletteItem.tsx': 1,
  'DateInput/internal/DateSegment.tsx': 1,
  'DropdownMenu/internal/MenuRow.tsx': 1,
  'FileInput/FileInput.tsx': 1,
  'FileInput/internal/PhotoGrid.tsx': 1,
  'Item/Item.tsx': 3,
  'List/ListItem.tsx': 1,
  'Markdown/internal/render.tsx': 1,
  'NumberInput/NumberInput.tsx': 1,
  'Outline/Outline.tsx': 1,
  'Pagination/internal/PageButton.tsx': 1,
  'Popover/Popover.tsx': 2,
  'PowerSearch/PowerSearch.tsx': 1,
  'PowerSearch/internal/PowerSearchSheet.tsx': 3,
  'Resizable/ResizeHandle.tsx': 1,
  'SegmentedControl/SegmentedControlItem.tsx': 1,
  'Selector/internal/OptionList.tsx': 1,
  'Selector/internal/SelectorControl.tsx': 1,
  'Slider/Slider.tsx': 1,
  'Stepper/Step.tsx': 2,
  'Switch/Switch.shared.tsx': 2,
  'Table/Table.tsx': 2,
  'Table/TableRow.tsx': 2,
  'Table/internal/CellFrame.tsx': 1,
  'TextArea/TextArea.shared.tsx': 1,
  'TextInput/TextInput.shared.tsx': 1,
  'Thumbnail/Thumbnail.tsx': 2,
  'TimeInput/internal/TimeSegment.tsx': 1,
  'Tokenizer/Tokenizer.tsx': 1,
  'Tokenizer/internal/TokenizerSheet.tsx': 2,
  'TopNav/TopNavHeading.tsx': 1,
  'TopNav/TopNavMegaMenuItem.tsx': 1,
  'TopNav/internal/NavItemFrame.tsx': 1,
  'TreeList/TreeList.tsx': 2,
  'Typeahead/BaseTypeahead.tsx': 1,
  'Typeahead/Typeahead.tsx': 1,
  'deprecated/BarTitleCapsule/BarTitleCapsule.tsx': 1,
  'internal/chart/ChartFrame.tsx': 1,
  'internal/screenReaderElement.ts': 1,
  'internal/searchSheet.tsx': 1,
};

const SRC_DIR = path.resolve(__dirname, '..');
const ACCESSIBLE_TRUE =
  /(\baccessible:\s*true\b|\baccessible=\{true\}|^\s+accessible\s*$)/;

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
        line => !/^\s*(\*|\/\/|\/\*)/.test(line) && ACCESSIBLE_TRUE.test(line),
      ).length;
    if (count > 0) {
      sites[path.relative(SRC_DIR, file).split(path.sep).join('/')] = count;
    }
  }
  return sites;
}

describe('guard: no new read-only `accessible` root (a keyboard stop on Android)', () => {
  it('every `accessible` true site in the source is a reviewed control', () => {
    // A file this tree does not have (a deprecated part that another tree drops) is no site.
    const reviewed = Object.fromEntries(
      Object.entries(CONTROLS).filter(([file]) =>
        fs.existsSync(path.join(SRC_DIR, file)),
      ),
    );
    expect(accessibleSites()).toEqual(reviewed);
  });
});
