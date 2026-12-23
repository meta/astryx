// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Thumbnail. These tests check what the view tree sets (image, loading states, press wiring, accessibility
 * properties), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Animated} from 'react-native';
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
  iconGlyphs,
  iconTint,
  press,
} from '../../test/tree';
import {wireColor} from '../Vector/internal/encode';
import {targetAuditRegistry} from '../internal/a11y';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Thumbnail} from './Thumbnail';
import {THUMBNAIL_CONTRACT} from './Thumbnail.contract';
import {examples} from './Thumbnail.examples';
import {REMOVE_BUTTON_DP, THUMBNAIL_SIZE_DP} from './Thumbnail.styles';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderThumb(
  node: React.ReactElement,
  options: {reduceMotion?: boolean} = {},
) {
  let a: Astryx | undefined;
  if (options.reduceMotion) {
    fakeAccessibilityInfo.set('reduceMotion', true);
  }
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 't'), a: a as Astryx};
}

const SRC = 'https://example.com/beach.jpg';
const images = (root: ReactTestInstance) =>
  root.findAll(node => (node.type as unknown) === 'Image');
const hosts = (
  root: ReactTestInstance,
  test: (style: Record<string, unknown>) => boolean,
) =>
  root.findAll(
    node => typeof node.type === 'string' && test(flattenedStyle(node)),
  );

describe('Thumbnail', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('centres the upload spinner in the frame on both axes, whatever the ring or frame size', () => {
    // Spinner's root sets alignSelf flex-start, which would beat the overlay's centring and put the ring on the
    // frame's start edge. The ring sits in its own box with no alignSelf and no size, centred by the overlay.
    const {root} = renderThumb(<Thumbnail id="t" src={SRC} isLoading />);
    const ring = findAllByRole(root, 'progressbar')[0]!;
    const parentHost = (node: ReactTestInstance) => {
      let parent = node.parent;
      while (parent && typeof parent.type !== 'string') {
        parent = parent.parent;
      }
      return parent!;
    };
    expect(flattenedStyle(ring).alignSelf).toBe('flex-start');
    const box = parentHost(ring);
    const boxStyle = flattenedStyle(box);
    expect(boxStyle).toMatchObject({
      alignItems: 'center',
      justifyContent: 'center',
    });
    for (const key of [
      'alignSelf',
      'width',
      'height',
      'position',
      'start',
      'left',
      'margin',
      'marginStart',
    ]) {
      expect(boxStyle[key]).toBeUndefined();
    }
    const overlay = flattenedStyle(parentHost(box));
    expect(overlay).toMatchObject({
      position: 'absolute',
      top: 0,
      bottom: 0,
      start: 0,
      end: 0,
      alignItems: 'center',
      justifyContent: 'center',
    });
    expect(overlay.width).toBeUndefined();
    expect(overlay.height).toBeUndefined();
  });

  it('contract: defaults (not loading, not disabled, remove on hover)', () => {
    expect(THUMBNAIL_CONTRACT.core.isLoading?.default).toBe(false);
    expect(THUMBNAIL_CONTRACT.core.isDisabled?.default).toBe(false);
    expect(THUMBNAIL_CONTRACT.core.showRemoveOn?.default).toBe('hover');
    const {root} = renderThumb(<Thumbnail id="t" src={SRC} />);
    expect(flattenedStyle(root)).toMatchObject({
      width: THUMBNAIL_SIZE_DP,
      height: THUMBNAIL_SIZE_DP,
    });
    expect(images(root)[0]!.props).toMatchObject({
      source: {uri: SRC, headers: {'X-Astryx-No-Identity': '1'}},
      resizeMode: 'cover',
      accessible: false,
    });
  });

  it('states: placeholder with no src; skeleton loading without src; spinner over a scrim loading with src', () => {
    const placeholder = renderThumb(<Thumbnail id="t" />);
    expect(images(placeholder.root)).toHaveLength(0);
    expect(
      hosts(
        placeholder.root,
        style => style.borderColor === placeholder.a.tokens.color.iconSecondary,
      ),
    ).toHaveLength(1);
    const skeleton = renderThumb(<Thumbnail id="t" isLoading />);
    expect(
      hosts(
        skeleton.root,
        style =>
          style.backgroundColor === skeleton.a.tokens.color.skeleton &&
          style.opacity !== undefined,
      ),
    ).toHaveLength(1);
    expect(findAllByRole(skeleton.root, 'progressbar')).toHaveLength(0);
    const upload = renderThumb(<Thumbnail id="t" src={SRC} isLoading />);
    expect(images(upload.root)).toHaveLength(1);
    expect(
      hosts(
        upload.root,
        style => style.backgroundColor === upload.a.tokens.color.overlay,
      ),
    ).toHaveLength(1);
    expect(findAllByRole(upload.root, 'progressbar')).toHaveLength(1);
  });

  it('library addition: with no src, fileName draws a file tile (the file glyph over the extension) instead of the picture placeholder', () => {
    const file = renderThumb(
      <Thumbnail id="t" label="brief.pdf" fileName="brief.pdf" />,
    );
    // No picture (the only image is the file glyph's mask), and no picture placeholder frame.
    expect(
      images(file.root).filter(
        node => (node.props.source as {uri?: string}).uri !== undefined,
      ),
    ).toHaveLength(0);
    expect(
      hosts(
        file.root,
        style => style.borderColor === file.a.tokens.color.iconSecondary,
      ),
    ).toHaveLength(0);
    expect(
      hosts(
        file.root,
        style =>
          style.width === '100%' &&
          style.height === '100%' &&
          style.alignItems === 'center',
      ),
    ).toHaveLength(1);
    expect(
      file.root.findAll(
        node => typeof node.type === 'string' && node.props.children === 'PDF',
      ),
    ).toHaveLength(1);
    // An image wins over the file name; loading without an image keeps the skeleton.
    const pictured = renderThumb(
      <Thumbnail id="t" src={SRC} fileName="brief.pdf" />,
    );
    expect(images(pictured.root)).toHaveLength(1);
    expect(
      pictured.root.findAll(
        node => typeof node.type === 'string' && node.props.children === 'PDF',
      ),
    ).toHaveLength(0);
    const loading = renderThumb(
      <Thumbnail id="t" fileName="brief.pdf" isLoading />,
    );
    expect(
      loading.root.findAll(
        node => typeof node.type === 'string' && node.props.children === 'PDF',
      ),
    ).toHaveLength(0);
  });

  it('skeleton pulses with the motion setting; holds still under Reduce Motion', () => {
    const start = jest.fn();
    const stop = jest.fn();
    const loop = jest
      .spyOn(Animated, 'loop')
      .mockReturnValue({start, stop, reset: jest.fn()});
    renderThumb(<Thumbnail id="t" isLoading />);
    expect(start).toHaveBeenCalledTimes(1);
    fakeAccessibilityInfo.set('reduceMotion', true);
    expect(stop).toHaveBeenCalledTimes(1);
    expect(loop).toHaveBeenCalledTimes(1);
    loop.mockRestore();
  });

  it('press: onClick on the surface; onRemove on the overlaid button; disabled blocks both', () => {
    const onClick = jest.fn();
    const onRemove = jest.fn();
    const {tree} = renderThumb(
      <Thumbnail
        id="t"
        label="beach.jpg"
        src={SRC}
        onClick={onClick}
        onRemove={onRemove}
      />,
    );
    const [surface, remove] = findAllByRole(tree.root, 'button');
    press(surface!);
    press(remove!);
    expect(onClick).toHaveBeenCalledWith();
    expect(onRemove).toHaveBeenCalledWith();
    const disabled = renderThumb(
      <Thumbnail
        id="t"
        label="beach.jpg"
        src={SRC}
        onClick={onClick}
        onRemove={onRemove}
        isDisabled
      />,
    );
    for (const button of findAllByRole(disabled.tree.root, 'button')) {
      press(button);
      expect(button.props.accessibilityState).toMatchObject({disabled: true});
    }
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('remove button: core 20 dp circle on the overlay scrim, visible at rest for both showRemoveOn values on touch', () => {
    for (const showRemoveOn of ['hover', 'always'] as const) {
      const {tree, a} = renderThumb(
        <Thumbnail
          id="t"
          label="a.png"
          onRemove={() => undefined}
          showRemoveOn={showRemoveOn}
        />,
      );
      const remove = findAllByRole(tree.root, 'button')[0]!;
      expect(flattenedStyle(remove)).toMatchObject({
        width: REMOVE_BUTTON_DP,
        height: REMOVE_BUTTON_DP,
        backgroundColor: a.tokens.color.overlay,
      });
      const glyph = iconGlyphs(remove)[0]!;
      expect(iconTint(glyph)).toBe(wireColor(a.tokens.color.onDark));
    }
    expect(
      findAllByRole(
        renderThumb(<Thumbnail id="t" label="a.png" />).tree.root,
        'button',
      ),
    ).toHaveLength(0);
  });

  it('accessibility: named by label (else alt), alt as the hint beside a label; decorative with neither; remove is its own element', () => {
    const named = renderThumb(
      <Thumbnail
        id="t"
        label="beach.jpg"
        alt="A beach at sunset"
        src={SRC}
        onRemove={() => undefined}
      />,
    );
    const image = findAllByRole(named.tree.root, 'image')[0]!;
    expectAccessible(image, {
      role: 'image',
      label: 'beach.jpg',
      hint: 'A beach at sunset',
      accessible: true,
    });
    expectAccessible(findAllByRole(named.tree.root, 'button')[0]!, {
      role: 'button',
      label: 'Remove, beach.jpg',
    });
    expect(named.root.props.accessible).toBe(false);
    const altOnly = renderThumb(
      <Thumbnail id="t" alt="A beach at sunset" src={SRC} />,
    );
    expectAccessible(findAllByRole(altOnly.tree.root, 'image')[0]!, {
      role: 'image',
      label: 'A beach at sunset',
    });
    const decorative = renderThumb(<Thumbnail id="t" src={SRC} />);
    expect(findAllByRole(decorative.tree.root, 'image')).toHaveLength(0);
    expect(
      decorative.root.findAll(node => node.props.accessible === true),
    ).toHaveLength(0);
    const busy = renderThumb(<Thumbnail id="t" label="up.png" isLoading />);
    expect(
      findAllByRole(busy.tree.root, 'image')[0]!.props.accessibilityState,
    ).toMatchObject({busy: true});
  });

  it('label is the tooltip: long press shows it', () => {
    const {tree} = renderThumb(
      <Thumbnail id="t" label="beach.jpg" src={SRC} />,
    );
    const surface = tree.root.find(
      node =>
        typeof node.type !== 'string' &&
        typeof node.props.onLongPress === 'function',
    );
    expect(surface.props.accessibilityHint).toBeUndefined();
    expect(typeof surface.props.onLongPress).toBe('function');
  });

  it('registers the surface and the remove button with the audit', () => {
    const before = targetAuditRegistry.size();
    const tree = renderWithTheme(
      <Thumbnail
        label="a.png"
        onClick={() => undefined}
        onRemove={() => undefined}
      />,
    );
    expect(targetAuditRegistry.size()).toBe(before + 2);
    act(() => tree.unmount());
    expect(targetAuditRegistry.size()).toBe(before);
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(renderThumb(<Thumbnail id="t" />).root.props.nativeID).toBe('t');
    const hidden = renderThumb(<Thumbnail id="t" label="a" isHidden />).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing when loading starts or ends', () => {
    const tree = renderWithTheme(<Thumbnail label="a.png" isLoading />);
    act(() =>
      tree.update(themedElement(<Thumbnail label="a.png" src={SRC} />)),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <Thumbnail id="t" label="a.png" onRemove={() => undefined} />,
      root => [
        findAllByRole(root, 'image')[0]!,
        findAllByRole(root, 'button')[0]!,
      ],
      {
        allowEqual: ['width', 'height'],
      },
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Thumbnail id="t" />);
    });
    expect(findByTestID(tree!.root, 't')).toBeTruthy();
  });
});
