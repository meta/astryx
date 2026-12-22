// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Every overlay example a person opens can be closed with a visible control (an example that
 * cannot be closed after it opens is a bug; rules R19): for each BottomSheet, Drawer and Dialog example, each of its states, and each purpose the
 * props panel can set, every open surface (a `dialog` or `alertdialog` panel) holds a drawn button named Close, Done,
 * Cancel, Back, Save or Send (or a required dialog's own Decline / Accept). A Close clipped to 1 × 1 for screen readers only does not count. Test-renderer facts.
 */
import React from 'react';
import {
  act,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {flattenedStyle} from '../../test/render';
import {examples as dialogExamples} from '../Dialog/Dialog.examples';
import {examples as drawerExamples} from '../Drawer/Drawer.examples';
import {storyExample} from '../examples/stories';
import {ExampleRenderer} from '../examples/ExampleRenderer';
import {EN_US_STRINGS} from '../i18n/strings';
import {examples as sheetExamples} from './BottomSheet.examples';

jest.mock('../internal/nativeDriver', () => ({USE_NATIVE_DRIVER: false}));

// Dialog's required example ends in its own choice (Decline / Accept): both close it.
const EXITS = new Set([
  EN_US_STRINGS.close,
  EN_US_STRINGS.done,
  EN_US_STRINGS.cancel,
  EN_US_STRINGS.back,
  EN_US_STRINGS.save,
  'Send',
  'Decline',
  'Accept',
]);

/** The 1 × 1 clip VisuallyHidden draws (a screen-reader-only element). */
function isClipped(node: ReactTestInstance): boolean {
  const style = flattenedStyle(node) as {
    width?: number;
    height?: number;
    overflow?: string;
  };
  return style.width === 1 && style.height === 1 && style.overflow === 'hidden';
}

function drawnExits(panel: ReactTestInstance): string[] {
  const buttons = panel.findAll(
    node =>
      typeof node.type === 'string' &&
      (node.props.accessibilityRole === 'button' ||
        node.props.role === 'button') &&
      EXITS.has(String(node.props.accessibilityLabel ?? '')),
  );
  return buttons
    .filter(button => {
      for (
        let node: ReactTestInstance | null = button;
        node && node !== panel.parent;
        node = node.parent
      ) {
        if (typeof node.type === 'string' && isClipped(node)) {
          return false;
        }
      }
      return true;
    })
    .map(button => String(button.props.accessibilityLabel));
}

const mounted: ReactTestRenderer[] = [];
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});

const SETS = [
  {
    name: 'BottomSheet',
    set: sheetExamples,
    purposes: [undefined, 'form', 'required'] as const,
  },
  {
    name: 'Drawer',
    set: drawerExamples,
    purposes: [undefined, 'form', 'required'] as const,
  },
  {
    name: 'Dialog',
    set: dialogExamples,
    purposes: [undefined, 'form', 'required'] as const,
  },
];

// Every Storybook story of the three overlays (each drawn as an example, `storyExample`), under each purpose.
const cases = SETS.flatMap(({name, set, purposes}) =>
  (set.stories ?? []).flatMap(story => {
    const example = storyExample(
      set as never,
      story as never,
    ) as (typeof set.examples)[number];
    return purposes.map(purpose => ({
      name,
      example,
      state: {name: story.id, props: {}},
      purpose,
      title: `${name} ${story.id}${purpose ? ` (purpose ${purpose})` : ''}`,
    }));
  }),
);

describe('overlay examples: every open surface has a visible way out', () => {
  it.each(cases.map(entry => [entry.title, entry] as const))(
    '%s',
    (_title, {example, state, purpose}) => {
      const stateProps = {
        ...state.props,
        ...(purpose ? {purpose} : null),
      } as Record<string, unknown>;
      // An inline documentation preview (Dialog isInline) is drawn in place, not a surface a person is held in.
      if (
        stateProps.isInline === true ||
        (example.props as Record<string, unknown> | undefined)?.isInline ===
          true
      ) {
        return;
      }
      const tree = renderWithTheme(
        <ExampleRenderer
          example={example as never}
          stateProps={stateProps as never}
        />,
      );
      mounted.push(tree);
      act(() => {
        jest.runAllTimers();
      });
      const panels = tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          (node.props.role === 'dialog' ||
            node.props.role === 'alertdialog' ||
            node.props.accessibilityViewIsModal === true),
      );
      const surfaces = panels.filter(
        panel =>
          !panels.some(
            other =>
              other !== panel &&
              other.findAll(node => node === panel).length > 0,
          ),
      );
      // A state that renders no open surface would pass vacuously: every overlay state here opens one (a closed state says so).
      if (
        stateProps.isOpen !== false &&
        (example.props as Record<string, unknown> | undefined)?.isOpen !== false
      ) {
        expect(surfaces.length).toBeGreaterThan(0);
      }
      for (const panel of surfaces) {
        expect({
          surface: String(
            panel.props.accessibilityLabel ?? panel.props.testID ?? '',
          ),
          exits: drawnExits(panel).length > 0,
        }).toEqual({
          surface: String(
            panel.props.accessibilityLabel ?? panel.props.testID ?? '',
          ),
          exits: true,
        });
      }
    },
  );
});
