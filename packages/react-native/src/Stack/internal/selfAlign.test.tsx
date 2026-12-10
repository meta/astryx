// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Content-width self-alignment (docs/architecture/content-width-alignment.md). A part as wide as its content never
 * overrides its parent's cross-axis alignment except to stop a stretching parent from widening it:
 * - inside a library stack that does not stretch (VStack hAlign, HStack vAlign, Center), no node of the part sets
 *   `alignSelf`, so the stack's alignment places it;
 * - in a stretching parent (a default VStack, or a plain View, React Native's stretching column) the part keeps its
 *   `alignSelf: 'flex-start'` hug exactly as before, so default sizes do not move.
 * These read the test tree (style props on the host nodes from the parent down to the part), not native layout.
 */
import React from 'react';
import {View} from 'react-native';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../../test/render';
import {Avatar} from '../../Avatar/Avatar';
import {AvatarGroup} from '../../AvatarGroup/AvatarGroup';
import {Badge} from '../../Badge/Badge';
import {Button} from '../../Button/Button';
import {ButtonGroup} from '../../ButtonGroup/ButtonGroup';
import {Center} from '../../Center/Center';
import {ChatDictationButton} from '../../Chat/ChatDictationButton';
import {CheckboxInput} from '../../CheckboxInput/CheckboxInput';
import {Chip} from '../../Chip/Chip';
import {Citation} from '../../Citation/Citation';
import {CodeBlock} from '../../CodeBlock/CodeBlock';
import {DropdownMenu} from '../../DropdownMenu/DropdownMenu';
import {HStack} from '../../HStack/HStack';
import {IconBadge} from '../../IconBadge/IconBadge';
import {IconButton} from '../../IconButton/IconButton';
import {Kbd} from '../../Kbd/Kbd';
import {Spinner} from '../../Spinner/Spinner';
import {ToggleButton} from '../../ToggleButton/ToggleButton';
import {Token} from '../../Token/Token';
import {VStack} from '../../VStack/VStack';
import {contentAlignSelf, HUG_CONTENT, parentStretches} from './selfAlign';

const noop = () => {};

interface Part {
  readonly name: string;
  /** The part, carrying the test id `part` on (or inside) its outermost view. */
  readonly element: React.ReactElement;
  /** The test id the chain is read from (the part's own host node, or its innermost id-carrying node). */
  readonly id: string;
  /** In a stretching row (a default HStack) the Button family stretches with the row (unchanged); the rest hug. */
  readonly stretchesInRow: boolean;
  /**
   * How many host nodes below the parent are the part's own placement (default: all of them down to the id). CheckboxInput:
   * its field shell; the row inside hugs the shell, a plain column, whatever the stack around the field.
   */
  readonly outer?: number;
}

const PARTS: readonly Part[] = [
  {
    name: 'Button',
    element: <Button id="part" label="Save" />,
    id: 'part',
    stretchesInRow: true,
  },
  {
    name: 'IconButton',
    element: <IconButton id="part" label="Add" icon="plus" />,
    id: 'part',
    stretchesInRow: true,
  },
  {
    name: 'ToggleButton',
    element: <ToggleButton id="part" label="Mute" />,
    id: 'part',
    stretchesInRow: true,
  },
  {
    name: 'Badge',
    element: <Badge id="part" label="New" />,
    id: 'part',
    stretchesInRow: false,
  },
  {
    name: 'Chip',
    element: <Chip id="part" label="Sort" />,
    id: 'part',
    stretchesInRow: false,
  },
  {
    name: 'Token',
    element: <Token id="part" label="Design" />,
    id: 'part',
    stretchesInRow: false,
  },
  {
    name: 'Kbd',
    element: <Kbd id="part" keys="mod+k" />,
    id: 'part',
    stretchesInRow: false,
  },
  {
    name: 'Citation',
    element: (
      <Citation
        id="part"
        source={{title: 'Astryx Design', url: 'https://example.com'}}
        number={1}
      />
    ),
    id: 'part',
    stretchesInRow: false,
  },
  {
    name: 'Spinner',
    element: <Spinner id="part" />,
    id: 'part',
    stretchesInRow: false,
  },
  {
    name: 'IconBadge',
    element: (
      <IconBadge id="part" count={3}>
        <View style={{width: 24, height: 24}} />
      </IconBadge>
    ),
    id: 'part',
    stretchesInRow: false,
  },
  {
    name: 'AvatarGroup',
    element: (
      <AvatarGroup id="part">
        <Avatar name="Ada Park" />
        <Avatar name="Ben Ito" />
      </AvatarGroup>
    ),
    id: 'part',
    stretchesInRow: false,
  },
  {
    name: 'CheckboxInput',
    element: (
      <CheckboxInput
        id="part"
        label="Remember me"
        value={false}
        onChange={noop}
      />
    ),
    id: 'part',
    stretchesInRow: false,
    outer: 1,
  },
  {
    name: 'CodeBlock',
    element: <CodeBlock id="part" code="npm test" />,
    id: 'part',
    stretchesInRow: false,
  },
  {
    name: 'ButtonGroup',
    element: (
      <ButtonGroup id="part" label="Edit">
        <Button label="Cut" />
        <Button label="Paste" />
      </ButtonGroup>
    ),
    id: 'part',
    stretchesInRow: false,
  },
  {
    name: 'DropdownMenu trigger',
    element: (
      <DropdownMenu
        id="part"
        button={{label: 'Actions'}}
        items={[{label: 'Edit'}, {label: 'Delete'}]}
      />
    ),
    id: 'part-anchor',
    stretchesInRow: false,
  },
  {
    name: 'ChatDictationButton',
    element: <ChatDictationButton id="part" isHiddenWhenUnsupported={false} />,
    id: 'part',
    stretchesInRow: false,
  },
];

type Place =
  | 'plain'
  | 'vstack'
  | 'vstackCenter'
  | 'vstackEnd'
  | 'hstack'
  | 'hstackCenter'
  | 'hstackEnd'
  | 'center';

function placed(place: Place, child: React.ReactElement): React.ReactElement {
  switch (place) {
    case 'plain':
      return <View testID="parent">{child}</View>;
    case 'vstack':
      return <VStack id="parent">{child}</VStack>;
    case 'vstackCenter':
      return (
        <VStack id="parent" hAlign="center">
          {child}
        </VStack>
      );
    case 'vstackEnd':
      return (
        <VStack id="parent" hAlign="end">
          {child}
        </VStack>
      );
    case 'hstack':
      return <HStack id="parent">{child}</HStack>;
    case 'hstackCenter':
      return (
        <HStack id="parent" vAlign="center">
          {child}
        </HStack>
      );
    case 'hstackEnd':
      return (
        <HStack id="parent" vAlign="end">
          {child}
        </HStack>
      );
    case 'center':
      return <Center id="parent">{child}</Center>;
  }
}

const isHostNode = (node: ReactTestInstance) => typeof node.type === 'string';

/** The host nodes from just inside the parent down to (and including) the part's node with this test id. */
function chainOf(tree: ReactTestRenderer, id: string): ReactTestInstance[] {
  const [target] = tree.root.findAll(
    node => isHostNode(node) && node.props.testID === id,
  );
  if (target === undefined) throw new Error(`no host node carries ${id}`);
  const chain: ReactTestInstance[] = [];
  for (let node: ReactTestInstance | null = target; node; node = node.parent) {
    if (isHostNode(node) && node.props.testID === 'parent')
      return chain.reverse();
    if (isHostNode(node)) chain.push(node);
  }
  throw new Error(`no parent above ${id}`);
}

function render(part: Part, place: Place): ReactTestInstance[] {
  return chainOf(renderWithTheme(placed(place, part.element)), part.id);
}

const selves = (chain: readonly ReactTestInstance[]) =>
  chain.map(node => flattenedStyle(node).alignSelf);
/** The alignSelf values that override the parent on the part's own placement nodes (`auto` follows the parent). */
const overrides = (part: Part, chain: readonly ReactTestInstance[]) =>
  selves(chain.slice(0, part.outer ?? chain.length)).filter(
    value => value !== undefined && value !== 'auto',
  );
const withoutAlignSelf = (chain: readonly ReactTestInstance[]) =>
  chain.map(node =>
    Object.fromEntries(
      Object.entries(flattenedStyle(node)).filter(
        ([key]) => key !== 'alignSelf',
      ),
    ),
  );

describe('parentStretches / contentAlignSelf', () => {
  const pad = {start: 0, end: 0, top: 0, bottom: 0};
  it('a plain View (no stack) and a stretching stack hug; any other alignment sets nothing', () => {
    expect(parentStretches(null)).toBe(true);
    expect(contentAlignSelf(null)).toBe(HUG_CONTENT);
    expect(
      contentAlignSelf({flow: 'column', alignItems: 'stretch', padding: pad}),
    ).toEqual({alignSelf: 'flex-start'});
    expect(
      contentAlignSelf({flow: 'row', alignItems: 'stretch', padding: pad}),
    ).toEqual({alignSelf: 'flex-start'});
    for (const alignItems of [
      'center',
      'flex-start',
      'flex-end',
      'baseline',
    ] as const) {
      expect(
        contentAlignSelf({flow: 'column', alignItems, padding: pad}),
      ).toBeNull();
      expect(
        contentAlignSelf({flow: 'row', alignItems, padding: pad}),
      ).toBeNull();
    }
  });
});

describe.each(PARTS)('$name: follows its parent\u2019s alignment', part => {
  it('in a plain View (React Native\u2019s stretching column) it still hugs its content width', () => {
    expect(selves(render(part, 'plain'))).toContain('flex-start');
  });

  it('in a default (stretching) VStack it hugs exactly as in a plain View', () => {
    const plain = render(part, 'plain');
    const stack = render(part, 'vstack');
    expect(selves(stack)).toContain('flex-start');
    expect(stack.map(node => flattenedStyle(node))).toEqual(
      plain.map(node => flattenedStyle(node)),
    );
  });

  it.each(['vstackCenter', 'vstackEnd'] as const)(
    'in a %s it sets no alignSelf, so hAlign places it; nothing else changes',
    place => {
      const plain = render(part, 'plain');
      const chain = render(part, place);
      expect(overrides(part, chain)).toEqual([]);
      // Default sizes do not move: the only difference from the plain (hugging) placement is the hug itself.
      expect(withoutAlignSelf(chain)).toEqual(withoutAlignSelf(plain));
    },
  );

  it.each(['hstackCenter', 'hstackEnd', 'center'] as const)(
    'in a %s it sets no alignSelf, so vAlign places it',
    place => {
      expect(overrides(part, render(part, place))).toEqual([]);
    },
  );

  it('in a default (stretching) HStack its placement is unchanged', () => {
    const chain = render(part, 'hstack');
    if (part.stretchesInRow) expect(selves(chain)).not.toContain('flex-start');
    else expect(selves(chain)).toContain('flex-start');
  });
});
