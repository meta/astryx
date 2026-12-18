// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Tooltip. These tests check what the views set (tree, timing, positions, accessibility props), not what
 * VoiceOver or TalkBack read or what a device draws. Jest runs with fake timers; RN's Jest mocks never call
 * measureInWindow back, so the layer tests stub it.
 */
import React from 'react';
import {Text, View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {finger, pressHostOf} from '../../test/responder';
import {
  findByTestID,
  findByText,
  queryByTestID,
  textContent,
} from '../../test/tree';
import {Button} from '../Button/Button';
import {IconButton} from '../IconButton/IconButton';
import {LayerProvider} from '../Layer/LayerProvider';
import {ToggleButton} from '../ToggleButton/ToggleButton';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {textStyle} from '../theme/typography';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {placeTooltip, type PlaceInput} from './internal/place';
import {SampleTrigger} from './internal/SampleTrigger';
import {Tooltip, type TooltipProps} from './Tooltip';
import {TOOLTIP_CONTRACT} from './Tooltip.contract';
import {examples} from './Tooltip.examples';
import {TOOLTIP_FOLLOW_MS, TOOLTIP_LONG_PRESS_MS} from './Tooltip.styles';
import {ExampleRenderer} from '../examples/ExampleRenderer';

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;

function element(props: Partial<TooltipProps> = {}): React.ReactElement {
  return (
    <Tooltip id="tip" content="Saves a draft" {...props}>
      <SampleTrigger label="Save" />
    </Tooltip>
  );
}

function mount(
  props: Partial<TooltipProps> = {},
  options: {layer?: boolean} = {},
): ReactTestRenderer {
  const node = element(props);
  return renderWithTheme(
    options.layer ? <LayerProvider id="layers">{node}</LayerProvider> : node,
  );
}

const wrapper = (tree: ReactTestRenderer) => findByTestID(tree.root, 'tip');
const surface = (tree: ReactTestRenderer) =>
  queryByTestID(tree.root, 'tip-surface');

function touchStart(node: ReactTestInstance, x = 10, y = 10): void {
  act(() =>
    node.props.onTouchStart({nativeEvent: {pageX: x, pageY: y, touches: [{}]}}),
  );
}
function touchMove(node: ReactTestInstance, x: number, y: number): void {
  act(() =>
    node.props.onTouchMove({nativeEvent: {pageX: x, pageY: y, touches: [{}]}}),
  );
}
function touchEnd(node: ReactTestInstance): void {
  act(() => node.props.onTouchEnd({nativeEvent: {}}));
}
function grant(node: ReactTestInstance): void {
  act(() => {
    if (node.props.onStartShouldSetResponder?.()) {
      node.props.onResponderGrant?.({nativeEvent: {}});
    }
  });
}
function advance(ms: number): void {
  act(() => {
    jest.advanceTimersByTime(ms);
  });
}
function tap(node: ReactTestInstance, {granted}: {granted: boolean}): void {
  touchStart(node);
  if (granted) {
    grant(node);
  }
  advance(50);
  touchEnd(node);
}

describe('Tooltip', () => {
  it('web parity: the surface swaps ink and paper (core useTooltip container): textPrimary fill, container radius, no shadow, body words', () => {
    let a: Astryx | undefined;
    function Probe(): null {
      a = useAstryx();
      return null;
    }
    const tree = renderWithTheme(
      <>
        {element({isOpen: true})}
        <Probe />
      </>,
    );
    const tip = surface(tree)!;
    const c = a!.tokens.color;
    expect(flattenedStyle(tip)).toMatchObject({
      backgroundColor: c.textPrimary,
      borderRadius: a!.tokens.radius.container,
    });
    expect(flattenedStyle(tip).boxShadow).toBeUndefined();
    const body = textStyle(a!, 'body');
    expect(flattenedStyle(findByText(tip, 'Saves a draft'))).toMatchObject({
      color: c.backgroundSurface,
      fontSize: body.fontSize,
      lineHeight: body.lineHeight,
    });
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: doc defaults; anchorRef and hasHoverIndication are web-only', () => {
    const core = TOOLTIP_CONTRACT.core;
    expect([
      core.placement?.default,
      core.alignment?.default,
      core.delay?.default,
      core.hideDelay?.default,
      core.focusTrigger?.default,
      core.touchTrigger?.default,
      core.isEnabled?.default,
    ]).toEqual(['above', 'center', 200, 0, 'auto', 'auto', true]);
    expect(TOOLTIP_CONTRACT.webOnly).toEqual([
      'anchorRef',
      'hasHoverIndication',
    ]);
  });

  describe('placement (pure)', () => {
    const base: PlaceInput = {
      anchor: {x: 100, y: 200, width: 80, height: 40},
      size: {width: 120, height: 30},
      placement: 'above',
      alignment: 'center',
      isRTL: false,
      gap: 4,
      margin: 8,
    };
    it.each([
      ['above', 'center', false, {left: 80, top: 166, side: 'top'}],
      ['below', 'center', false, {left: 80, top: 244, side: 'bottom'}],
      ['start', 'center', false, {left: -24, top: 205, side: 'left'}],
      ['end', 'center', false, {left: 184, top: 205, side: 'right'}],
      ['start', 'start', true, {left: 184, top: 200, side: 'right'}],
      ['end', 'end', true, {left: -24, top: 210, side: 'left'}],
      ['above', 'start', false, {left: 100, top: 166, side: 'top'}],
      ['above', 'end', false, {left: 60, top: 166, side: 'top'}],
      ['above', 'start', true, {left: 60, top: 166, side: 'top'}],
      ['above', 'end', true, {left: 100, top: 166, side: 'top'}],
    ] as const)(
      '%s / %s (rtl %s) without bounds',
      (placement, alignment, isRTL, expected) => {
        expect(placeTooltip({...base, placement, alignment, isRTL})).toEqual(
          expected,
        );
      },
    );

    it('flips to the opposite side when it does not fit, then clamps inside the bounds', () => {
      const bounds = {x: 0, y: 0, width: 400, height: 800};
      expect(
        placeTooltip({
          ...base,
          anchor: {x: 100, y: 10, width: 80, height: 40},
          bounds,
        }).side,
      ).toBe('bottom');
      expect(
        placeTooltip({
          ...base,
          placement: 'start',
          anchor: {x: 20, y: 200, width: 80, height: 40},
          bounds,
        }).side,
      ).toBe('right');
      expect(
        placeTooltip({
          ...base,
          anchor: {x: 0, y: 200, width: 20, height: 40},
          bounds,
        }).left,
      ).toBe(8);
      expect(
        placeTooltip({
          ...base,
          anchor: {x: 390, y: 200, width: 10, height: 40},
          bounds,
        }).left,
      ).toBe(400 - 8 - 120);
    });

    it('keeps the asked side when neither side fits', () => {
      const bounds = {x: 0, y: 0, width: 400, height: 60};
      expect(
        placeTooltip({
          ...base,
          anchor: {x: 100, y: 10, width: 80, height: 40},
          bounds,
        }).side,
      ).toBe('top');
    });
  });

  describe('touch', () => {
    it('a hold opens nothing on touch (rules.md R9): auto puts no touch handlers on the wrapper', () => {
      const onOpenChange = jest.fn();
      const tree = mount({onOpenChange});
      expect(wrapper(tree).props.onTouchStart).toBeUndefined();
      expect(wrapper(tree).props.onStartShouldSetResponder).toBeUndefined();
      advance(TOOLTIP_LONG_PRESS_MS * 2);
      expect(surface(tree)).toBeNull();
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('a touch that moves past the slop is a scroll: no long press, no tap', () => {
      const tree = mount({touchTrigger: 'always'});
      touchStart(wrapper(tree));
      touchMove(wrapper(tree), 40, 10);
      advance(TOOLTIP_LONG_PRESS_MS);
      touchEnd(wrapper(tree));
      expect(surface(tree)).toBeNull();
    });

    it('auto: a tap opens nothing either, even on a trigger nothing inside takes (its words are the hint)', () => {
      const tree = renderWithTheme(
        <Tooltip id="tip" content="Full title">
          <Text>Truncated…</Text>
        </Tooltip>,
      );
      expect(wrapper(tree).props.onTouchStart).toBeUndefined();
      expect(surface(tree)).toBeNull();
    });

    it('tap: a tap opens it even when the trigger takes the touch', () => {
      const tree = mount({touchTrigger: 'always'});
      expect(wrapper(tree).props.onStartShouldSetResponder).toBeUndefined();
      tap(wrapper(tree), {granted: false});
      expect(surface(tree)).not.toBeNull();
    });

    it('none: touch never opens it (no touch handlers)', () => {
      const tree = mount({touchTrigger: 'none'});
      expect(wrapper(tree).props.onTouchStart).toBeUndefined();
      expect(wrapper(tree).props.onStartShouldSetResponder).toBeUndefined();
    });

    it('a tap-opened tooltip closes on the next touch anywhere under the LayerProvider', () => {
      const tree = mount({touchTrigger: 'always'}, {layer: true});
      stubMeasure(wrapper(tree), 50, 300, 80, 44);
      tap(wrapper(tree), {granted: false});
      expect(surface(tree)).not.toBeNull();
      act(() =>
        findByTestID(tree.root, 'layers').props.onTouchStart({nativeEvent: {}}),
      );
      expect(surface(tree)).toBeNull();
    });
  });

  describe('an open tooltip is modal to touch (M2: a tap on Copy code under an open tooltip copied the code)', () => {
    const page = (props: Partial<TooltipProps>, onCopy: jest.Mock) => {
      const tree = renderWithTheme(
        <LayerProvider id="layers">
          <View>
            {element(props)}
            <Button id="copy" label="Copy code" onClick={onCopy} />
          </View>
        </LayerProvider>,
      );
      stubMeasure(wrapper(tree), 50, 300, 80, 44);
      act(() =>
        wrapper(tree).props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 80, height: 44}},
        }),
      );
      return tree;
    };
    const shield = (tree: ReactTestRenderer) =>
      queryByTestID(tree.root, 'astryx-layer-dismiss-shield');

    it.each([
      ['controlled isOpen (the doc site’s open state)', {isOpen: true}],
      ['isDefaultOpen', {isDefaultOpen: true}],
    ] as const)(
      '%s: the shield is up; a touch outside closes it and the control under it does not fire',
      (_name, props) => {
        const onCopy = jest.fn();
        const onOpenChange = jest.fn();
        const tree = page({...props, onOpenChange}, onCopy);
        expect(surface(tree)).not.toBeNull();
        const cover = shield(tree)!;
        expect(cover).not.toBeNull();
        const touch = finger(cover, 200, 600);
        expect(touch.responder()).toBe(cover);
        touch.release();
        expect(onCopy).not.toHaveBeenCalled();
        expect(onOpenChange).toHaveBeenLastCalledWith(false);
      },
    );

    // iPad pointer (found by the engine's iPad hover work): iOS hit-tests a hover like a touch (RCTSurfacePointerHandler),
    // so a full-window shield under the pointer took the hover from the trigger: a pointer leave, and the tooltip hid on
    // the next move inside the trigger. A tooltip a pointer's hover opened holds no shield.
    it('opened by a pointer: no shield, so the trigger keeps the hover; a touch elsewhere closes it and reaches its control', () => {
      const onCopy = jest.fn();
      const onOpenChange = jest.fn();
      const tree = page({delay: 0, onOpenChange}, onCopy);
      act(() =>
        wrapper(tree).props.onPointerEnter({
          nativeEvent: {pointerType: 'mouse'},
        }),
      );
      expect(surface(tree)).not.toBeNull();
      expect(shield(tree)).toBeNull();
      // Nothing covers the page: the touch lands on the control under it, which fires, and the tooltip closes.
      const copy = pressHostOf(findByTestID(tree.root, 'copy'));
      const touch = finger(copy, 60, 400);
      expect(touch.responder()).toBe(copy);
      touch.release();
      expect(onCopy).toHaveBeenCalledTimes(1);
      expect(onOpenChange).toHaveBeenLastCalledWith(false);
      expect(surface(tree)).toBeNull();
    });

    it('a pointer over a tooltip that focus opened keeps its shield', () => {
      const tree = page({delay: 0}, jest.fn());
      act(() => wrapper(tree).props.onFocus());
      expect(shield(tree)).not.toBeNull();
      act(() =>
        wrapper(tree).props.onPointerEnter({
          nativeEvent: {pointerType: 'mouse'},
        }),
      );
      expect(shield(tree)).not.toBeNull();
      // Closed and opened again by the pointer: no shield this time.
      act(() => wrapper(tree).props.onBlur());
      expect(surface(tree)).toBeNull();
      act(() =>
        wrapper(tree).props.onPointerLeave({
          nativeEvent: {pointerType: 'mouse'},
        }),
      );
      act(() =>
        wrapper(tree).props.onPointerEnter({
          nativeEvent: {pointerType: 'mouse'},
        }),
      );
      expect(surface(tree)).not.toBeNull();
      expect(shield(tree)).toBeNull();
    });

    it('a parent that keeps isOpen true after the dismissing touch does not leave the page untouchable', () => {
      const onCopy = jest.fn();
      const tree = page({isOpen: true, onOpenChange: () => undefined}, onCopy);
      finger(shield(tree)!, 200, 600).release();
      expect(surface(tree)).not.toBeNull();
      expect(shield(tree)).toBeNull();
    });

    it('no shield while closed', () => {
      const tree = page({}, jest.fn());
      expect(shield(tree)).toBeNull();
    });
  });

  describe('pointer and focus', () => {
    it('a mouse pointer shows it after delay and hides it after hideDelay; a touch pointer is ignored', () => {
      const tree = mount({delay: 300, hideDelay: 100});
      act(() =>
        wrapper(tree).props.onPointerEnter({
          nativeEvent: {pointerType: 'touch'},
        }),
      );
      advance(1000);
      expect(surface(tree)).toBeNull();
      act(() =>
        wrapper(tree).props.onPointerEnter({
          nativeEvent: {pointerType: 'mouse'},
        }),
      );
      advance(299);
      expect(surface(tree)).toBeNull();
      advance(1);
      expect(surface(tree)).not.toBeNull();
      act(() =>
        wrapper(tree).props.onPointerLeave({
          nativeEvent: {pointerType: 'mouse'},
        }),
      );
      advance(99);
      expect(surface(tree)).not.toBeNull();
      advance(1);
      expect(surface(tree)).toBeNull();
    });

    it('leaving before the delay cancels the show', () => {
      const tree = mount();
      act(() =>
        wrapper(tree).props.onPointerEnter({
          nativeEvent: {pointerType: 'mouse'},
        }),
      );
      advance(100);
      act(() =>
        wrapper(tree).props.onPointerLeave({
          nativeEvent: {pointerType: 'mouse'},
        }),
      );
      advance(1000);
      expect(surface(tree)).toBeNull();
    });

    it.each(['auto', 'always'] as const)(
      'focusTrigger=%s: focus inside shows it after delay, blur hides it',
      focusTrigger => {
        const tree = mount({focusTrigger});
        act(() => wrapper(tree).props.onFocus());
        advance(200);
        expect(surface(tree)).not.toBeNull();
        act(() => wrapper(tree).props.onBlur());
        expect(surface(tree)).toBeNull();
      },
    );

    it('focusTrigger=none: focus does not show it', () => {
      expect(
        wrapper(mount({focusTrigger: 'none'})).props.onFocus,
      ).toBeUndefined();
    });

    it('the deprecated focusTrigger=never and touchTrigger=tap still act as none and always, with no runtime warning', () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        expect(
          wrapper(mount({focusTrigger: 'never'})).props.onFocus,
        ).toBeUndefined();
        expect(
          wrapper(mount({touchTrigger: 'tap'})).props.onTouchStart,
        ).toBeDefined();
        expect(
          wrapper(mount({touchTrigger: 'always'})).props.onTouchStart,
        ).toBeDefined();
        expect(warn).not.toHaveBeenCalled();
      } finally {
        warn.mockRestore();
      }
    });
  });

  describe('state', () => {
    it('isEnabled=false: no trigger handlers and no screen-reader copy; a controlled isOpen still shows it', () => {
      const tree = mount({isEnabled: false});
      for (const handler of [
        'onTouchStart',
        'onPointerEnter',
        'onFocus',
        'onStartShouldSetResponder',
      ]) {
        expect(wrapper(tree).props[handler]).toBeUndefined();
      }
      expect(
        tree.root.findAll(
          node =>
            typeof node.type === 'string' &&
            textContent(node) === 'Saves a draft',
        ),
      ).toHaveLength(0);
      expect(surface(mount({isEnabled: false, isOpen: true}))).not.toBeNull();
    });

    it('controlled: isOpen decides; triggers only ask through onOpenChange', () => {
      const onOpenChange = jest.fn();
      const tree = mount({isOpen: false, onOpenChange});
      act(() => wrapper(tree).props.onFocus());
      advance(200);
      expect(onOpenChange).toHaveBeenCalledWith(true);
      expect(surface(tree)).toBeNull();
      act(() =>
        tree.update(themedElement(element({isOpen: true, onOpenChange}))),
      );
      expect(surface(tree)).not.toBeNull();
    });

    it('isDefaultOpen shows it on mount, and it stays dismissible', () => {
      const onOpenChange = jest.fn();
      const tree = mount({isDefaultOpen: true, onOpenChange}, {layer: true});
      stubMeasure(wrapper(tree), 50, 300, 80, 44);
      expect(surface(tree)).toBeNull(); // not measured yet (Jest's measureInWindow never answers)
      act(() =>
        wrapper(tree).props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 80, height: 44}},
        }),
      );
      expect(surface(tree)).not.toBeNull();
      act(() =>
        findByTestID(tree.root, 'layers').props.onTouchStart({nativeEvent: {}}),
      );
      expect(surface(tree)).toBeNull();
      expect(onOpenChange).toHaveBeenLastCalledWith(false);
    });

    it('empty content never shows a surface', () => {
      expect(surface(mount({content: '', isOpen: true}))).toBeNull();
    });

    it('non-string content renders as given inside the surface', () => {
      const tree = mount({
        isOpen: true,
        content: <Text testID="rich">Rich</Text>,
      });
      expect(
        findByTestID(surface(tree) as ReactTestInstance, 'rich'),
      ).toBeTruthy();
    });
  });

  describe('in a LayerProvider', () => {
    it('the surface floats in the host, placed from the trigger’s window position, and leaves on close', () => {
      const tree = mount(
        {isDefaultOpen: false, placement: 'below', alignment: 'start'},
        {layer: true},
      );
      const host = findByTestID(tree.root, 'astryx-layer-host');
      (host.parent?.instance ?? host.instance).measureInWindow = (callback =>
        callback(0, 0, 400, 800)) as Measure;
      act(() =>
        host.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 400, height: 800}},
        }),
      );
      stubMeasure(wrapper(tree), 50, 300, 80, 44);
      act(() => wrapper(tree).props.onFocus());
      advance(200);
      const shown = surface(tree) as ReactTestInstance;
      expect(host.findAll(node => node === shown)).toHaveLength(1);
      act(() =>
        shown.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 120, height: 30}},
        }),
      );
      expect(flattenedStyle(shown)).toMatchObject({
        left: 50,
        top: 300 + 44 + neutralTheme.light.space.s1,
      });
      act(() => wrapper(tree).props.onBlur());
      expect(surface(tree)).toBeNull();
    });

    // M3: a doc-site state tile far down the page mounted open, measured its trigger off the window, and the surface
    // was clamped to the bottom of the screen while it held the dismiss shield (the next tap went nowhere).
    it('a trigger outside the host draws nothing and holds no shield; it appears once scrolled into the host (followed)', () => {
      const tree = renderWithTheme(
        <LayerProvider id="layers">
          <View>{element({isOpen: true, onOpenChange: () => undefined})}</View>
        </LayerProvider>,
      );
      const host = findByTestID(tree.root, 'astryx-layer-host');
      (host.parent?.instance ?? host.instance).measureInWindow = (callback =>
        callback(0, 0, 400, 800)) as Measure;
      act(() =>
        host.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 400, height: 800}},
        }),
      );
      stubMeasure(wrapper(tree), 50, 3000, 80, 44);
      act(() =>
        wrapper(tree).props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 80, height: 44}},
        }),
      );
      expect(surface(tree)).toBeNull();
      expect(
        queryByTestID(tree.root, 'astryx-layer-dismiss-shield'),
      ).toBeNull();
      // The page scrolls the trigger into view without a layout: the follow-up measure finds it.
      stubMeasure(wrapper(tree), 50, 300, 80, 44);
      advance(TOOLTIP_FOLLOW_MS);
      expect(surface(tree)).not.toBeNull();
      expect(
        queryByTestID(tree.root, 'astryx-layer-dismiss-shield'),
      ).not.toBeNull();
    });

    it('the doc example’s open story keeps its bubble after the dismissing touch (any device)', () => {
      const example = examples.examples[0]!;
      const open = examples.stories!.find(entry => entry.id === 'open')!;
      const tree = renderWithTheme(
        <LayerProvider id="layers">
          <View testID="tile">
            <ExampleRenderer example={example} stateProps={open.props ?? {}} />
          </View>
        </LayerProvider>,
      );
      const trigger = tree.root
        .findByType(Tooltip)
        .findAll(
          node =>
            typeof node.type === 'string' &&
            typeof node.props.onLayout === 'function',
        )[0]!;
      stubMeasure(trigger, 50, 300, 80, 44);
      act(() =>
        trigger.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 80, height: 44}},
        }),
      );
      const bubbles = () =>
        tree.root.findAll(
          node =>
            node.props.content === 'Helpful tooltip text' &&
            typeof node.props.placement === 'string' &&
            node.props.anchor !== undefined,
        );
      expect(bubbles().length).toBeGreaterThan(0);
      finger(
        queryByTestID(tree.root, 'astryx-layer-dismiss-shield')!,
        200,
        600,
      ).release();
      expect(bubbles().length).toBeGreaterThan(0);
    });

    it('unmounting the trigger dismisses its layer', () => {
      const tree = mount({isOpen: true}, {layer: true});
      stubMeasure(wrapper(tree), 50, 300, 80, 44);
      act(() =>
        tree.update(
          themedElement(
            <LayerProvider id="layers">
              {element({isOpen: false})}
            </LayerProvider>,
          ),
        ),
      );
      act(() =>
        tree.update(
          themedElement(
            <LayerProvider id="layers">
              {element({isOpen: true})}
            </LayerProvider>,
          ),
        ),
      );
      expect(surface(tree)).not.toBeNull();
      act(() =>
        tree.update(
          themedElement(
            <LayerProvider id="layers">
              <View />
            </LayerProvider>,
          ),
        ),
      );
      expect(surface(tree)).toBeNull();
    });
  });

  it('accessibility (A2): a press-control trigger takes the words as its hint and stays one element; no hidden copy; the surface is hidden', () => {
    const tree = mount({isOpen: true});
    expect(focusableNodes(tree.root).map(node => textContent(node))).toEqual([
      'Save',
    ]);
    const trigger = findByTestID(tree.root, 'tooltip-sample-trigger');
    expect(trigger.props.accessibilityRole).toBe('button');
    expect(trigger.props.accessibilityHint).toBe('Saves a draft');
    expect(queryByTestID(tree.root, 'tip-words')).toBeNull();
    const shown = surface(tree) as ReactTestInstance;
    expect(shown.props.accessibilityElementsHidden).toBe(true);
    expect(shown.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('A2: Button, IconButton and ToggleButton take a wrapping Tooltip’s words as their hint; their own tooltip wins; a hint never repeats the name', () => {
    const none = () => undefined;
    const hintOf = (child: React.ReactElement) => {
      const tree = renderWithTheme(
        <Tooltip id="tip" content="Saves a draft">
          {child}
        </Tooltip>,
      );
      const control = tree.root.find(
        node =>
          typeof node.type === 'string' &&
          node.props.accessibilityRole !== undefined &&
          node.props.accessibilityLabel !== undefined,
      );
      return [
        control.props.accessibilityHint,
        queryByTestID(tree.root, 'tip-words') === null,
      ];
    };
    expect(hintOf(<Button label="Save" />)).toEqual(['Saves a draft', true]);
    expect(hintOf(<IconButton label="Save" icon="close" />)).toEqual([
      'Saves a draft',
      true,
    ]);
    expect(
      hintOf(
        <ToggleButton label="Bold" isPressed={false} onPressedChange={none} />,
      ),
    ).toEqual(['Saves a draft', true]);
    expect(hintOf(<Button label="Save" tooltip="Own words" />)).toEqual([
      'Own words',
      true,
    ]);
    expect(hintOf(<Button label="Saves a draft" />)).toEqual([undefined, true]);
  });

  it('a child that takes no hint (or content that is not text) keeps the hidden copy after the trigger', () => {
    const plain = renderWithTheme(
      <Tooltip id="tip" content="Saves a draft">
        <Text>Plain</Text>
      </Tooltip>,
    );
    expect(textContent(findByTestID(plain.root, 'tip-words'))).toBe(
      'Saves a draft',
    );
    const rich = renderWithTheme(
      <Tooltip id="tip" content={<Text>Rich words</Text>}>
        <SampleTrigger label="Save" />
      </Tooltip>,
    );
    expect(
      findByTestID(rich.root, 'tooltip-sample-trigger').props.accessibilityHint,
    ).toBeUndefined();
    expect(textContent(findByTestID(rich.root, 'tip-words'))).toBe(
      'Rich words',
    );
  });

  it('the hidden words sit at the trigger’s bottom end corner, so VoiceOver (which orders by frame) reads them after it', () => {
    const tree = renderWithTheme(
      <Tooltip id="tip" content="Saves a draft">
        <Text>Plain</Text>
      </Tooltip>,
    );
    const holder = findByTestID(tree.root, 'tip-words');
    expect(flattenedStyle(holder)).toMatchObject({
      position: 'absolute',
      bottom: 0,
      end: 0,
    });
    expect(holder.props.pointerEvents).toBe('none');
    expect(textContent(holder)).toBe('Saves a draft');
  });

  it('announces nothing when it opens', () => {
    const tree = mount();
    act(() => wrapper(tree).props.onFocus());
    advance(200);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('id → testID + nativeID on the trigger wrapper; isHidden hides it and its surface', () => {
    const tree = mount({isHidden: true, isOpen: true});
    expect(wrapper(tree).props.nativeID).toBe('tip');
    expect(flattenedStyle(wrapper(tree)).display).toBe('none');
    expect(wrapper(tree).props.importantForAccessibility).toBe(
      'no-hide-descendants',
    );
    expect(surface(tree)).toBeNull();
  });

  it('two themes: the surface reads the theme; renders with no provider', () => {
    // maxWidth is six `space.s12` steps; both themes share that spacing scale.
    expectTwoThemes(
      element({isOpen: true}),
      root => [
        findByTestID(root, 'tip-surface'),
        findByText(root.findByProps({testID: 'tip-surface'}), 'Saves a draft'),
      ],
      {allowEqual: ['maxWidth']},
    );
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(element({isOpen: true}));
    });
    expect(queryByTestID(tree!.root, 'tip-surface')).not.toBeNull();
  });
});

function stubMeasure(
  node: ReactTestInstance,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const owner = node.instance ? node : node.parent;
  (owner?.instance as {measureInWindow: Measure}).measureInWindow = callback =>
    callback(x, y, width, height);
}
