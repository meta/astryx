// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file SelectableCard.tsx
 * @input Uses Card, useClickableContainer, StyleX
 * @output Exports SelectableCard, SelectableCardProps and SelectableCardMemberProps
 * @position Interactive card for toggle selection
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/SelectableCard/SelectableCard.doc.mjs (props table, features)
 * - /packages/core/src/SelectableCard/index.ts (exports if types change)
 * - /apps/storybook/stories/SelectableCard.stories.tsx (storybook stories)
 * - /packages/cli/assets/templates/blocks/components/Card/SelectableCardShowcase.tsx (showcase block)
 * - /packages/cli/assets/templates/blocks/components/Card/SelectableCardMulti.tsx (block)
 * - /packages/cli/assets/templates/blocks/components/Card/SelectableCardElevated.tsx (block)
 *
 * Composes Card for all visual styling. Adds selection state with
 * an inset box-shadow (zero layout jitter) and useClickableContainer
 * for safe nested interactive elements.
 *
 * A hidden <input type="checkbox"> inside the card provides the accessible
 * role, label, and checked state — the card surface itself has no role/tabIndex.
 * Space toggles it natively; Enter is wired up as an additional toggle key.
 * With a `value`, the card's group owns its selection and input; in a single
 * choice the input is a radio, which never deselects itself.
 *
 * For static display, use Card.
 * For navigation or action cards, use ClickableCard.
 */

import {
  type ReactElement,
  type ReactNode,
  type MouseEvent,
  type KeyboardEvent,
  type PointerEvent,
  useRef,
  useCallback,
  useId,
  useMemo,
  useState,
  use,
  type Ref,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {StyleXStyles} from '@stylexjs/stylex';
import {
  borderVars,
  colorVars,
  durationVars,
  easeVars,
  sizeVars,
  spacingVars,
} from '../theme/tokens.stylex';
import type {Elevation, SizeValue, SpacingStep} from '../utils/types';
import {isImeKeyEvent, isRenderable, mergeProps} from '../utils';
import {chainEventHandlers} from '../utils/chainEventHandlers';
import {Card} from '../Card/Card';
import type {CardVariant} from '../Card/Card';
import {useClickableContainer} from '../hooks/useClickableContainer';
import {closestLayerRoot} from '../privateAttributes/layerRoot.stylex';
import type {BaseProps} from '../BaseProps';
import {themeProps} from '../utils/themeProps';
import {
  focusOwnerProps,
  focusWithinOwner,
} from '../privateAttributes/focusOwner.stylex';
import {interactionOverlayStyles} from '../utils/interactionOverlay.stylex';
import {usePressFeedback} from '../hooks/usePressFeedback';

import {useMergedRefs} from '../hooks/useMergedRefs';
import {useIndicator} from '../Indicator/useIndicator';
import {SelectableCardInputContext} from './selectableCardInput';
import {LabelFieldHostContext, type LabelFieldHost} from './labelFieldHost';
// =============================================================================
// Styles — selection + interaction; Card handles the rest
// =============================================================================

// The touch press's paint, declared by the shared overlay styles on the
// element the controller writes to (`pressedAlpha`) at the press's strength,
// 1 while on and 1 → 0 over the release, and inherited resolved by the
// `::after` that paints it. See interactionOverlay.stylex.ts.
const pressedOverlayImage = 'var(--_press-paint-image)';
/** Written by the press controller while it paints a press. */
const PRESSED_ON = '[data-astryx-press="on"]';
/** Written by the press controller for the press's release. */
const PRESSED_FADING = '[data-astryx-press="fading"]';

const styles = stylex.create({
  withIndicator: {
    display: 'flex',
    alignItems: 'flex-start',
    gap: spacingVars['--spacing-2'],
  },
  indicator: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    minWidth: spacingVars['--spacing-6'],
    minHeight: spacingVars['--spacing-6'],
  },
  content: {
    flexGrow: 1,
    minWidth: 0,
  },
  // The Label field part: a labelField input in the label's place.
  labelField: {
    display: 'grid',
    minWidth: 0,
    // The field's text lines up with the other members' labels.
    marginInlineStart: `calc(-1 * ${spacingVars['--spacing-2']} - ${borderVars['--border-width']})`,
    // A one-line field of the default size is taller than a label line. Its
    // box reaches up by half the difference, so its text centers beside the
    // indicator. A small or large field sits a pixel or two off that line.
    marginBlockStart: {
      default: null,
      ':has(input)': `calc((1lh - ${sizeVars['--size-element-md']}) / 2)`,
    },
  },
  // With no content under it, a default-size field also gives back the lower
  // half, so the card is as tall as a card with a label.
  labelFieldAlone: {
    marginBlockEnd: {
      default: null,
      ':has(input)': `calc((1lh - ${sizeVars['--size-element-md']}) / 2)`,
    },
  },
  interactive: {
    // Declared here, on the element that carries the `astryx-selectable-card`
    // target, so a theme has something to override — the ring for a variant
    // only the theme knows about reads it (see selectedUnknown).
    '--selectable-card-ring-color': colorVars['--color-accent'],
    position: 'relative',
    cursor: {
      default: 'pointer',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
    transitionProperty: {
      default: 'box-shadow, border-color',
      // Under reduced motion a selection's ring and border change at once.
      '@media (prefers-reduced-motion: reduce) and (pointer: coarse)':
        'opacity',
    },
    transitionDuration: {
      default: durationVars['--duration-fast'],
      // Under reduced motion a fine pointer gets no transition. A touch
      // screen's opacity fade, such as a disabled card's dimming, takes
      // 200 ms at most.
      '@media (prefers-reduced-motion: reduce) and (not (pointer: coarse))':
        '0s',
      '@media (prefers-reduced-motion: reduce) and (pointer: coarse)': `min(${durationVars['--duration-exit']}, 200ms)`,
    },
    transitionTimingFunction: {
      default: easeVars['--ease-standard'],
      '@media (prefers-reduced-motion: reduce) and (pointer: coarse)':
        easeVars['--ease-exit'],
    },
  },
  // Hover and pressed overlay. Hover is guarded by @media (hover: hover) so
  // touch devices don't show a stuck hover state; the press has two arms,
  // `:active` for a mouse and `data-astryx-press` for the press controller.
  overlay: {
    // The `::after` layer paints the hover and mouse states as its colour,
    // `--_press-overlay`, which their arms set on the element itself (same
    // enabled guard as the shared overlay utility). The press the controller
    // paints (a finger's, and on a touch-first device a mouse's or a key's)
    // is the same layer's image, keyed on the `data-astryx-press` attribute
    // the controller writes. Every arm of that press is a plain property of
    // the `::after`, which outranks the layer's own defaults in a layered
    // stylesheet and a flat one alike. A custom property's attribute arm
    // does not: a layered build emits the property's default outside the
    // priority layers its attribute arms land in, and the default wins.
    // A press that starts on a control inside the card sets
    // `--_nested-press-paint` on the card (useClickableContainer). The card
    // then paints its rest overlay, not a mouse press. A card inside resets it.
    '--_nested-press-paint': 'initial',
    '--_nested-press-rest': {
      default: 'transparent',
      ':where(:not(:disabled,[aria-disabled="true"]))': {
        default: null,
        '@media (hover: hover)': {
          default: null,
          ':hover:where(:not(:disabled,[aria-disabled="true"]))':
            colorVars['--color-overlay-hover'],
        },
      },
    },
    '--_press-overlay': {
      default: 'transparent',
      ':where(:not(:disabled,[aria-disabled="true"]))': {
        default: null,
        ':active': {
          default: `var(--_nested-press-paint, ${colorVars['--color-overlay-pressed']})`,
          '@media (pointer: coarse)': 'transparent',
        },
        '@media (hover: hover)': {
          default: null,
          ':hover:where(:not(:disabled,[aria-disabled="true"]))':
            colorVars['--color-overlay-hover'],
          ':active': `var(--_nested-press-paint, ${colorVars['--color-overlay-pressed']})`,
        },
      },
    },
    '::after': {
      content: '""',
      position: 'absolute',
      inset: 0,
      borderRadius: 'inherit',
      pointerEvents: 'none',
      // A press the controller paints shows on its first frame and fades on
      // its strength's own animation, so the colour it replaces drops out at
      // once rather than crossfading: no transition while it paints. The
      // mouse states keep the fast fade.
      transitionProperty: {
        default: 'background-color',
        [PRESSED_ON]: 'none',
        [PRESSED_FADING]: 'none',
        // Under reduced motion a colour changes at once. Only opacity may
        // still fade on a touch screen.
        '@media (prefers-reduced-motion: reduce) and (pointer: coarse)':
          'opacity',
      },
      transitionDuration: {
        default: durationVars['--duration-fast'],
        // Under reduced motion a fine pointer gets no transition. A touch
        // screen's fade keeps the exit tokens, within 200 ms.
        '@media (prefers-reduced-motion: reduce) and (not (pointer: coarse))':
          '0s',
        // The 200 ms bound copies reducedMotionFadeConsts.duration. That
        // module is internal, and a swizzled component imports only exported
        // paths. reducedMotionValues.test.ts keeps the copies equal.
        '@media (prefers-reduced-motion: reduce) and (pointer: coarse)': `min(${durationVars['--duration-exit']}, 200ms)`,
      },
      transitionTimingFunction: {
        default: easeVars['--ease-standard'],
        '@media (prefers-reduced-motion: reduce) and (pointer: coarse)':
          easeVars['--ease-exit'],
      },
      // While the controller paints, the colour yields to the image: a
      // touchscreen beside a fine pointer still matches `:active` under a
      // finger, and the press would otherwise paint twice.
      backgroundColor: {
        default: 'var(--_press-overlay)',
        [PRESSED_ON]: 'transparent',
        [PRESSED_FADING]: 'transparent',
      },
      // The press at its strength, which the card's `pressedAlpha` arms own:
      // 1 on the first frame of a believed press, then 1 → 0 over the
      // release. The `::after` inherits the resolved paint and repaints with
      // it on every frame of the fade. Read only inside this element's own
      // arms, so a pressed ancestor's strength never paints here.
      backgroundImage: {
        default: null,
        [PRESSED_ON]: pressedOverlayImage,
        [PRESSED_FADING]: pressedOverlayImage,
      },
    },
  },
  // Forced colors drop the ring's shadow and repaint the border, so selection
  // needs its own ring. The layer takes no space, so a toggle moves nothing. A
  // theme's border color on the card does not reach the layer. On a
  // fixed-height card whose content scrolls, the layer scrolls with it.
  selectedForcedColors: {
    '::after': {
      borderWidth: {default: null, '@media (forced-colors: active)': '2px'},
      borderStyle: {default: null, '@media (forced-colors: active)': 'solid'},
      borderColor: {
        default: null,
        '@media (forced-colors: active)': 'Highlight',
      },
    },
  },
  // A disabled card has no overlay layer, so the forced-colors ring brings
  // its own.
  selectedForcedColorsLayer: {
    '::after': {
      content: {default: null, '@media (forced-colors: active)': '""'},
      position: {default: null, '@media (forced-colors: active)': 'absolute'},
      inset: {default: null, '@media (forced-colors: active)': 0},
      borderRadius: {
        default: null,
        '@media (forced-colors: active)': 'inherit',
      },
      pointerEvents: {default: null, '@media (forced-colors: active)': 'none'},
    },
  },
  disabled: {
    cursor: 'default',
    opacity: 0.5,
  },
  srOnly: {
    position: 'absolute',
    width: '1px',
    height: '1px',
    padding: 0,
    margin: '-1px',
    overflow: 'hidden',
    clip: 'rect(0, 0, 0, 0)',
    whiteSpace: 'nowrap',
    borderWidth: 0,
  },
  // Selection indicator — an inset ring drawn via the card's --_card-ring
  // shadow slot (zero layout jitter) plus a borderColor change on the card's
  // own border for a cohesive look. Routing the ring through --_card-ring
  // (rather than box-shadow directly) lets it compose with the card's
  // elevation instead of clobbering it.
  selected: {
    borderColor: colorVars['--color-accent'],
    '--_card-ring': `inset 0 0 0 2px ${colorVars['--color-accent']}`,
  },
  selectedBlue: {
    borderColor: colorVars['--color-border-blue'],
    '--_card-ring': `inset 0 0 0 2px ${colorVars['--color-border-blue']}`,
  },
  selectedCyan: {
    borderColor: colorVars['--color-border-cyan'],
    '--_card-ring': `inset 0 0 0 2px ${colorVars['--color-border-cyan']}`,
  },
  selectedGray: {
    borderColor: colorVars['--color-border-gray'],
    '--_card-ring': `inset 0 0 0 2px ${colorVars['--color-border-gray']}`,
  },
  selectedGreen: {
    borderColor: colorVars['--color-border-green'],
    '--_card-ring': `inset 0 0 0 2px ${colorVars['--color-border-green']}`,
  },
  selectedOrange: {
    borderColor: colorVars['--color-border-orange'],
    '--_card-ring': `inset 0 0 0 2px ${colorVars['--color-border-orange']}`,
  },
  selectedPink: {
    borderColor: colorVars['--color-border-pink'],
    '--_card-ring': `inset 0 0 0 2px ${colorVars['--color-border-pink']}`,
  },
  selectedPurple: {
    borderColor: colorVars['--color-border-purple'],
    '--_card-ring': `inset 0 0 0 2px ${colorVars['--color-border-purple']}`,
  },
  selectedRed: {
    borderColor: colorVars['--color-border-red'],
    '--_card-ring': `inset 0 0 0 2px ${colorVars['--color-border-red']}`,
  },
  selectedTeal: {
    borderColor: colorVars['--color-border-teal'],
    '--_card-ring': `inset 0 0 0 2px ${colorVars['--color-border-teal']}`,
  },
  selectedYellow: {
    borderColor: colorVars['--color-border-yellow'],
    '--_card-ring': `inset 0 0 0 2px ${colorVars['--color-border-yellow']}`,
  },
  // A theme-added variant paints with colours the component cannot know, so no
  // token is guaranteed to contrast with it — an accent ring disappears against
  // an accent fill, and an outset one is no better. The theme that supplied the
  // fill is the only thing that can pick a ring, so it gets a lever beside it;
  // the var defaults to the accent, keeping every built-in unchanged.
  selectedUnknown: {
    '--_card-ring': 'inset 0 0 0 2px var(--selectable-card-ring-color)',
  },
});

const selectedStyleForVariant = (variant: CardVariant) => {
  switch (variant) {
    case 'default':
    case 'transparent':
    case 'muted':
      return styles.selected;
    case 'blue':
      return styles.selectedBlue;
    case 'cyan':
      return styles.selectedCyan;
    case 'gray':
      return styles.selectedGray;
    case 'green':
      return styles.selectedGreen;
    case 'orange':
      return styles.selectedOrange;
    case 'pink':
      return styles.selectedPink;
    case 'purple':
      return styles.selectedPurple;
    case 'red':
      return styles.selectedRed;
    case 'teal':
      return styles.selectedTeal;
    case 'yellow':
      return styles.selectedYellow;
    // CardVariant is open — a theme can add a variant this switch has never
    // seen, and it still has to look selected.
    default:
      return styles.selectedUnknown;
  }
};

// =============================================================================
// Props
// =============================================================================

export interface SelectableCardProps extends Omit<BaseProps, 'onChange'> {
  /** Ref forwarded to the root element. */
  ref?: Ref<HTMLDivElement>;

  /**
   * Accessibility label for the card.
   * Used as `aria-label` — provides the accessible name for screen readers.
   */
  label: string;

  /**
   * Controlled selection state.
   * When true, the card shows an inset accent border indicating selection.
   */
  isSelected: boolean;

  /**
   * Selection change handler.
   * Called with the new selection state when the card is toggled.
   */
  onChange: (isSelected: boolean) => void;

  /**
   * Set to true to disable the card.
   * Disabled cards remain focusable (tabIndex 0) with aria-disabled
   * so screen reader users can discover them.
   * In a card group, a disabled group disables every member card, and an
   * enabled group does not enable a card that disables itself.
   */
  isDisabled?: boolean;

  /** Content to render inside the card. */
  children?: ReactNode;

  /**
   * A TextInput or TextArea that takes the label's place, as in a "Something
   * else" option. The card's `label` names it and is its placeholder.
   * Focusing it or typing in it picks the card; it is reachable by Tab only
   * while the card is picked. It renders after the indicator, before
   * `children`.
   */
  labelField?: ReactElement;

  /**
   * Draws the card's Indicator part, at its start before the content. Without
   * it, the card draws `defaultIndicator`: the theme's radio for a radio input
   * or checkbox for a checkbox input. `() => null` draws none. The part is
   * decorative: the card's hidden input keeps the role, name and state.
   */
  renderIndicator?: (props: SelectableCardRenderIndicatorProps) => ReactNode;

  /**
   * Internal padding of the card using the spacing scale.
   * @default 4 (16px)
   */
  padding?: SpacingStep;

  /**
   * Background color variant.
   * @default 'default'
   */
  variant?: CardVariant;

  /**
   * Resting elevation — the shadow depth the card sits at.
   * The selection ring composes on top, so a selected card keeps its shadow.
   * @default 'none'
   */
  elevation?: Elevation;

  /** Width of the card. */
  width?: SizeValue;

  /** Height of the card. */
  height?: SizeValue;

  /** Maximum width of the card. */
  maxWidth?: SizeValue;
}

/** What `renderIndicator` draws from. */
// eslint-disable-next-line @astryx/require-base-props, @astryx/require-ref-prop -- the argument of a render callback, not props of an element
export interface SelectableCardRenderIndicatorProps {
  /** The card's selection, as Core's indicators take it. */
  state: 'checked' | 'unchecked';
  /** The card's input: a radio in a single-choice group, else a checkbox. */
  inputType: 'radio' | 'checkbox';
  /**
   * Whether the last mouse or pen that entered the card has not left it. Any
   * layer the card's content opens, such as a Tooltip, DropdownMenu or
   * Selector surface, counts as part of the card. Touch and an unknown
   * pointer never set it. A pointer that entered while the card had no
   * `renderIndicator` counts only from its next enter.
   */
  isHovered: boolean;
  /**
   * Whether the card's input has focus. A focus that arrived while the card
   * had no `renderIndicator` counts only from the input's next focus.
   */
  isFocused: boolean;
  isDisabled: boolean;
  /**
   * The card's 0-based position among its group's members in DOM order,
   * following a reorder; `undefined` on a standalone card and before the
   * card mounts, as in server-rendered HTML.
   */
  index: number | undefined;
  /** The theme's indicator for `inputType`, drawn for this card's state. */
  defaultIndicator: ReactElement;
}

/**
 * A SelectableCard in a card group: a `value` in place of `isSelected` and
 * `onChange`. The group gives the card its selection, its
 * input and its disabled default.
 */
export interface SelectableCardMemberProps extends Omit<
  SelectableCardProps,
  'isSelected' | 'onChange'
> {
  /** The value this card stands for in the group's `value`. */
  value: string;

  isSelected?: never;

  onChange?: never;
}

// =============================================================================
// Component
// =============================================================================

/**
 * Call a caller's click handler during capture, before the layer's own
 * handlers, without letting it change what those handlers see. Its
 * stopPropagation() would keep the press from the control inside the layer,
 * so it does nothing here. Its preventDefault() would mark the event handled
 * for those controls (a Button skips its clickAction), so it is applied to
 * the native event only after the press has bubbled to the document, where it
 * still cancels the browser's default action.
 */
function callBeforeLayerHandlers(
  handler: (event: MouseEvent<HTMLElement>) => void,
  event: MouseEvent<HTMLElement>,
): void {
  const {stopPropagation, preventDefault} = event;
  let isDefaultPreventedByCaller = false;
  event.stopPropagation = () => {};
  event.preventDefault = () => {
    isDefaultPreventedByCaller = true;
  };
  try {
    handler(event);
  } finally {
    event.stopPropagation = stopPropagation;
    event.preventDefault = preventDefault;
  }
  if (isDefaultPreventedByCaller) {
    const nativeEvent = event.nativeEvent;
    const doc = event.currentTarget.ownerDocument;
    const cancelDefault = (bubbled: Event) => {
      doc.removeEventListener(nativeEvent.type, cancelDefault);
      if (bubbled === nativeEvent) {
        nativeEvent.preventDefault();
      }
    };
    doc.addEventListener(nativeEvent.type, cancelDefault);
  }
}

// Two signatures, the member one first, keep `ComponentProps<typeof
// SelectableCard>` the standalone interface that wrappers extend: it reads
// the last signature. Each call still takes standalone or member props,
// never both and never neither.
/**
 * A SelectableCard that is a member of the card group around it: a `value`
 * in place of `isSelected` and `onChange`.
 */
export function SelectableCard(
  props: SelectableCardMemberProps,
): React.JSX.Element;
/**
 * A card that toggles between selected and unselected states.
 *
 * Composes Card for visual styling and adds selection state with
 * an inset box-shadow (zero layout jitter vs plain Card). Supports
 * hover, pressed, focus, and disabled states.
 *
 * A visually-hidden <input type="checkbox"> inside the card provides
 * the accessible role, label, and checked state. The card surface
 * is a plain <div> — no role or tabIndex on the container.
 *
 * With a `value` instead of `isSelected` and `onChange`, the card is a
 * member of the card group around it. The group owns its selection, and in a
 * single-choice group the card is a radio. Outside a group, such a card is
 * unselected and inert.
 *
 * @compositionHint Use for multi-select card groups, managing selection
 * state externally in a Set. Standalone cards are checkboxes, so do not
 * build a single-select set from them: give each card a `value` inside a
 * single-choice card group. For navigation/action cards, use ClickableCard
 * instead.
 *
 * @example
 * ```
 * <SelectableCard
 *   label="Option A"
 *   isSelected={selected.has('a')}
 *   onChange={isSelected => toggle('a', isSelected)}>
 *   <Text type="body" weight="bold">Option A</Text>
 * </SelectableCard>
 * ```
 */
export function SelectableCard(props: SelectableCardProps): React.JSX.Element;
export function SelectableCard({
  label,
  isSelected: isSelectedProp,
  onChange,
  value,
  onClick: onClickProp,
  onMouseUp: onMouseUpProp,
  onPointerDown: onPointerDownProp,
  onPointerEnter: onPointerEnterProp,
  onPointerLeave: onPointerLeaveProp,
  isDisabled: isDisabledProp = false,
  children,
  labelField,
  renderIndicator,
  padding,
  variant = 'default',
  elevation = 'none',
  width,
  height,
  maxWidth,
  ref,
  xstyle: xstyleProp,
  className: classNameProp,
  style,
  ...props
}: (SelectableCardProps & {value?: undefined}) | SelectableCardMemberProps) {
  const pressable = usePressFeedback();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const interactiveRef = useRef<HTMLInputElement | null>(null);

  // A `value` without `isSelected` and `onChange` makes the card a member of
  // the group around it. A standalone card always passes both, so a `value`
  // that reaches one unchecked, as through a props spread, leaves it
  // standalone. Outside a group, a member has no selection to show or
  // change, so it is disabled.
  const memberValue =
    value != null && isSelectedProp === undefined && onChange === undefined
      ? value
      : undefined;
  const groupContext = use(SelectableCardInputContext);
  const group = memberValue == null ? null : groupContext;
  const isStray = memberValue != null && groupContext == null;
  const isSelected =
    memberValue == null
      ? isSelectedProp === true
      : (group?.isSelected(memberValue) ?? false);
  // Either the group or the card disabling it is enough: a group cannot
  // enable a card that disables itself.
  const isDisabled = isStray || (group?.isDisabled ?? false) || isDisabledProp;
  // A radio only selects: a native radio stays checked when it is clicked
  // again.
  const isRadio = group?.inputType === 'radio';
  const state = isSelected ? 'checked' : 'unchecked';
  const RadioIndicator = useIndicator('radio');
  const CheckboxIndicator = useIndicator('checkbox');
  const DefaultIndicator = isRadio ? RadioIndicator : CheckboxIndicator;
  const defaultIndicator = (
    <DefaultIndicator state={state} isDisabled={isDisabled} />
  );
  // Hover and focus turn on only for a caller's renderIndicator. They turn off
  // whether or not it is set, so they are never left on.
  const [hoverPointer, setHoverPointer] = useState<number | null>(null);
  const isHovered = hoverPointer != null;
  const [isFocused, setIsFocused] = useState(false);
  const memberIndex =
    memberValue == null ? -1 : (group?.memberOrder.indexOf(memberValue) ?? -1);
  const index = memberIndex < 0 ? undefined : memberIndex;
  const registerWithGroup = group?.registerMember;
  const readsIndex = renderIndicator != null;
  const registerMember = useCallback(
    (element: HTMLInputElement | null) =>
      element != null && registerWithGroup != null && memberValue != null
        ? registerWithGroup(memberValue, element, readsIndex)
        : undefined,
    [registerWithGroup, memberValue, readsIndex],
  );
  const indicator =
    renderIndicator == null
      ? defaultIndicator
      : renderIndicator({
          state,
          inputType: isRadio ? 'radio' : 'checkbox',
          isHovered,
          isFocused,
          isDisabled,
          index,
          defaultIndicator,
        });
  const requestChange = useCallback(() => {
    if (memberValue == null) {
      onChange?.(!isSelected);
    } else if (group == null) {
      return;
    } else if (!isRadio) {
      group.onMemberChange(memberValue, !isSelected);
    } else if (!isSelected) {
      group.onMemberChange(memberValue, true);
    }
  }, [group, isRadio, isSelected, onChange, memberValue]);

  const labelFieldTextID = useId();
  const labelFieldRef = useRef<HTMLDivElement | null>(null);
  const labelFieldControlID = useId();
  const labelFieldHost = useMemo<LabelFieldHost>(
    () => ({
      label,
      textID: labelFieldTextID,
      controlID: labelFieldControlID,
      isDisabled,
      isPicked: isSelected,
      pick: () => {
        if (!isSelected && !isDisabled) {
          requestChange();
        }
      },
      controlRef: interactiveRef,
    }),
    [
      label,
      labelFieldTextID,
      labelFieldControlID,
      isDisabled,
      isSelected,
      requestChange,
    ],
  );
  const content = !isRenderable(labelField) ? (
    children
  ) : (
    <>
      <div
        ref={labelFieldRef}
        {...stylex.props(
          styles.labelField,
          !isRenderable(children) && styles.labelFieldAlone,
        )}>
        <LabelFieldHostContext value={labelFieldHost}>
          {labelField}
        </LabelFieldHostContext>
      </div>
      {children}
    </>
  );

  const handleClick = useCallback(
    (_event: MouseEvent<HTMLElement>) => {
      if (!isDisabled) {
        requestChange();
      }
    },
    [isDisabled, requestChange],
  );

  // A native checkbox or radio reacts to Space but not to Enter. This handler
  // adds Enter. Space is not handled here, because it would act twice.
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLInputElement>) => {
      if (isImeKeyEvent(event.nativeEvent)) {
        return;
      }
      if (isDisabled) {
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault();
        }
        return;
      }
      if (
        isRenderable(labelField) &&
        event.key.length === 1 &&
        event.key !== ' ' &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        // A printable character moves focus into the labelField input, and
        // the browser enters the character there.
        labelFieldRef.current
          ?.querySelector<HTMLElement>('input, textarea')
          ?.focus();
        return;
      }
      if (event.key === 'Enter') {
        event.preventDefault();
        requestChange();
      }
    },
    [isDisabled, requestChange, labelField],
  );

  const {onClick, onMouseUp, onPointerDown} = useClickableContainer({
    containerRef,
    interactiveRef,
    onClick: handleClick,
    disabled: isDisabled,
  });

  const composedOnClick = onClickProp
    ? (e: MouseEvent<HTMLElement>) => {
        onClick(e);
        onClickProp(e);
      }
    : onClick;

  // Until the next minor, a click inside an open layer within the card still
  // reaches the caller's onClick. The layer root stops that click before the
  // bubble phase, so it is delivered here, during capture. It never toggles.
  // Remove at the next minor, when that click stops reaching onClick.
  const handleLayerClickCapture = onClickProp
    ? (e: MouseEvent<HTMLElement>) => {
        const target = e.target;
        if (!(target instanceof Element)) {
          return;
        }
        const layerRoot = closestLayerRoot(target);
        if (layerRoot == null || layerRoot.contains(e.currentTarget)) {
          return;
        }
        callBeforeLayerHandlers(onClickProp, e);
      }
    : undefined;

  const composedOnMouseUp = onMouseUpProp
    ? (e: MouseEvent<HTMLElement>) => {
        onMouseUp(e);
        onMouseUpProp(e);
      }
    : onMouseUp;

  return (
    <Card
      ref={useMergedRefs(ref, containerRef)}
      {...(isDisabled ? undefined : pressable)}
      width={width}
      height={height}
      maxWidth={maxWidth}
      padding={padding}
      variant={variant}
      elevation={elevation}
      {...mergeProps(
        themeProps('selectable-card', {
          variant,
          selected: isSelected ? 'true' : 'false',
          disabled: isDisabled ? 'disabled' : null,
        }),
        // Rings for the card's own checkbox only; a control in its children
        // rings itself.
        stylex.props(focusWithinOwner),
        classNameProp,
        style,
      )}
      xstyle={
        [
          styles.interactive,
          isSelected && selectedStyleForVariant(variant),
          !isDisabled && styles.overlay,
          isSelected && styles.selectedForcedColors,
          isSelected && isDisabled && styles.selectedForcedColorsLayer,
          // The touch press's strength and release, on the element the
          // controller writes to; the `::after` above paints off it.
          !isDisabled && interactionOverlayStyles.pressedAlpha,
          isDisabled && styles.disabled,
          xstyleProp,
        ] as unknown as StyleXStyles
      }
      onClick={!isDisabled ? composedOnClick : undefined}
      onMouseUp={!isDisabled ? composedOnMouseUp : undefined}
      onPointerDown={
        !isDisabled
          ? chainEventHandlers(onPointerDown, onPointerDownProp)
          : onPointerDownProp
      }
      onPointerEnter={
        renderIndicator == null
          ? onPointerEnterProp
          : chainEventHandlers((event: PointerEvent<HTMLDivElement>) => {
              if (
                event.pointerType === 'mouse' ||
                event.pointerType === 'pen'
              ) {
                setHoverPointer(event.pointerId);
              }
            }, onPointerEnterProp)
      }
      onPointerLeave={chainEventHandlers(
        (event: PointerEvent<HTMLDivElement>) => {
          // Only the pointer that set hover ends it.
          if (event.pointerId === hoverPointer) {
            setHoverPointer(null);
          }
        },
        onPointerLeaveProp,
      )}
      {...props}
      onClickCapture={
        !isDisabled && handleLayerClickCapture
          ? (e: MouseEvent<HTMLDivElement>) => {
              handleLayerClickCapture(e);
              props.onClickCapture?.(e);
            }
          : props.onClickCapture
      }>
      <input
        ref={useMergedRefs(interactiveRef, registerMember)}
        type={isRadio ? 'radio' : 'checkbox'}
        name={group?.inputName}
        value={group == null ? undefined : memberValue}
        // Radios group by name and form owner, so every radio card leaves
        // the form together and the group stays one tab stop. The chosen
        // radio card submits through the hidden input below. A disabled
        // checkbox card submits nothing, so it leaves the form too.
        form={group != null && (isRadio || isDisabled) ? '' : undefined}
        checked={isSelected}
        {...focusOwnerProps}
        id={isRenderable(labelField) ? labelFieldControlID : undefined}
        aria-label={label}
        // The control is described by what was typed in its labelField, except
        // in a password field.
        aria-describedby={
          isRenderable(labelField) ? labelFieldTextID : undefined
        }
        aria-disabled={isDisabled ? 'true' : undefined}
        onChange={() => {
          if (isDisabled) {
            return;
          }
          requestChange();
        }}
        onKeyDown={handleKeyDown}
        onFocus={renderIndicator == null ? undefined : () => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        {...stylex.props(styles.srOnly)}
      />
      {group != null && isRadio && isSelected && !isDisabled ? (
        <input type="hidden" name={group.submitName} value={memberValue} />
      ) : null}
      {!isRenderable(indicator) ? (
        content
      ) : (
        <div {...stylex.props(styles.withIndicator)}>
          <span aria-hidden="true" {...stylex.props(styles.indicator)}>
            {indicator}
          </span>
          <div {...stylex.props(styles.content)}>{content}</div>
        </div>
      )}
    </Card>
  );
}

SelectableCard.displayName = 'SelectableCard';
