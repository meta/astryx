// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Button.tsx
 * @input Uses React, ButtonHTMLAttributes, ReactNode, i18n (useComponentTranslator), group contexts
 * @output Exports Button component, ButtonProps, ButtonVariant types
 * @position Core implementation; consumed by index.ts, tested by Button.test.tsx
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Button/Button.doc.mjs (props table, features, implementation notes)
 * - /packages/core/src/Button/Button.test.tsx (tests for new/changed behavior)
 * - /packages/core/src/Button/index.ts (exports if types change)
 * - /apps/storybook/stories/Button.stories.tsx (storybook stories)
 * - /packages/cli/assets/templates/blocks/components/Button/ (showcase blocks)
 *
 * Last synced props: label, variant, size, isDisabled, isLoading, isInterruptible, clickAction, icon, isIconOnly, width, children, tooltip, endContent, href, as, target, rel
 */

import {
  isValidElement,
  use,
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from 'react';
import type {BaseProps} from '../BaseProps';
import type {Elevation, SizeValue} from '../utils/types';
import * as stylex from '@stylexjs/stylex';
import {useTooltip} from '../Tooltip/useTooltip';
import {TooltipDescribesContext} from '../Tooltip/tooltipPresentInterest';
import {useCutTextOnKeyboardFocus} from '../Text/cutTextOnKeyboardFocus';
import {composeEventHandlers} from '../utils/composeEventHandlers';
import {
  colorVars,
  sizeVars,
  spacingVars,
  radiusVars,
  borderVars,
  durationVars,
  easeVars,
  fontWeightVars,
  typeScaleVars,
  shadowVars,
  focusVars,
} from '../theme/tokens.stylex';
import {Spinner} from '../Spinner/Spinner';
import {Icon} from '../Icon/Icon';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import {IconDefaultSizeProvider} from '../Icon/IconDefaultSizeContext';
import {iconBoxSizeStyles, type IconSize} from '../Icon/IconSize.stylex';

import {EDGE_COMP_ATTR} from '../Layout/edgeCompensation.stylex';
import {useSize} from '../SizeContext/SizeContext';
import {useButtonGroup} from '../ButtonGroup/ButtonGroupContext';
import {useIsHydrating} from '../hooks/useIsHydrating';
import {
  PressGroupBandContext,
  PressGroupContext,
  pressGroupItemProps,
} from '../hooks/pressGroupContext';
import {useInputGroup} from '../InputGroup/InputGroupContext';
import {InputGroupInternalContext} from '../InputGroup/InputGroupInternalContext';
import {
  groupStyles as inputGroupStyles,
  inputGroupItemProps,
} from '../InputGroup/groupStyles';
import {mergeProps} from '../utils/mergeProps';
import {useMergedRefs} from '../hooks/useMergedRefs';
import {useTouchHitArea} from '../utils/touchHitArea';
import {ButtonHitAreaContext} from './buttonHitArea';
import {createSharedContext} from '../utils/sharedContext';
import {touchHitAreaStyles} from '../internal/touchHitArea.stylex';
import {useLinkComponent} from '../Link/useLinkComponent';
import type {LinkComponentType} from '../Link/types';
import {withholdCallerHandlers} from '../utils/disabledInteraction';
import {
  focusTargetWithin,
  useFocusAcrossSwap,
} from '../utils/useFocusAcrossSwap';
import {themeProps} from '../utils/themeProps';
import {focusOutlineProps} from '../utils/focusOutline.stylex';
import {interactionOverlayStyles} from '../utils/interactionOverlay.stylex';
import {
  controlPressLayerStyles,
  rowPressLayerStyles,
} from '../privateAttributes/press.stylex';
import {groupEndStyles} from '../privateAttributes/tooltipDescription.stylex';
import {usePressFeedback} from '../hooks/usePressFeedback';
import {awaitBrowserClick} from '../utils/browserClickWait';
import {subscribeInput} from '../utils/inputStream';
import {swallowNextLiftClick} from '../utils/lateClick';
import {watchPressClaims} from '../utils/pressClaim';
import type {ButtonVariantMap} from './index';
import {
  registerEnglishFallback,
  useComponentTranslator,
} from '../i18n/useComponentTranslator';
import english from '../i18n/generated-english/Button/Button.generated';
import {isRenderable} from '../utils/isRenderable';
import {isApplePlatform} from '../utils/isApplePlatform';
import {cutTextDirection, truncatedTextStyles} from '../utils/textDirection';

registerEnglishFallback(english);

// Android Chrome sends no click after a long press: its contextmenu takes the
// press. A finger's or a pen's long press on a Button prevents that menu, and
// that press's lift on the Button then clicks it if the browser sends no
// click. A long press that an element around the Button handles, by its
// contextmenu or a long-press claim, stays that element's. A mouse's right
// click keeps the browser menu.
let heldPress: {
  readonly button: Element;
  readonly pointerId: number;
  isClaimed: boolean;
  stopWatching: () => void;
} | null = null;

function noteHoldPress(event: {
  currentTarget: Element;
  pointerId: number;
  pointerType: string;
}): void {
  heldPress?.stopWatching();
  heldPress = null;
  if (event.pointerType !== 'touch' && event.pointerType !== 'pen') {
    return;
  }
  const press = {
    button: event.currentTarget,
    pointerId: event.pointerId,
    isClaimed: false,
    stopWatching: () => {},
  };
  press.stopWatching = watchPressClaims(() => {
    press.isClaimed = true;
  });
  heldPress = press;
}

function holdWithoutMenu(event: {
  currentTarget: Element;
  nativeEvent: Event;
}): void {
  const {pointerType} = event.nativeEvent as Partial<PointerEvent>;
  const button = event.currentTarget as HTMLElement;
  const view = button.ownerDocument.defaultView;
  const press = heldPress;
  if (
    (pointerType !== 'touch' && pointerType !== 'pen') ||
    press?.button !== button ||
    view == null
  ) {
    return;
  }
  // The window hears the menu after every element around the Button. The
  // listeners end at this press's lift or cancel.
  let isHeld = false;
  const onMenu = (menu: Event) => {
    view.removeEventListener('contextmenu', onMenu);
    if (!menu.defaultPrevented) {
      menu.preventDefault();
      isHeld = true;
    }
  };
  const end = () => {
    for (const stop of stops) {
      stop();
    }
    press.stopWatching();
    if (heldPress === press) {
      heldPress = null;
    }
  };
  const stops = [
    () => view.removeEventListener('contextmenu', onMenu),
    subscribeInput(view, 'pointerup', lift => {
      if (lift.pointerId !== press.pointerId) {
        return;
      }
      end();
      const box = button.getBoundingClientRect();
      const isOnButton =
        lift.clientX >= box.left &&
        lift.clientX <= box.right &&
        lift.clientY >= box.top &&
        lift.clientY <= box.bottom;
      if (isHeld && !press.isClaimed && isOnButton && button.isConnected) {
        awaitBrowserClick(button, {
          onClicked: () => {},
          onNoClick: () => {
            if (button.isConnected) {
              // A late lift click from the browser would run it again.
              swallowNextLiftClick(view);
              button.click();
            }
          },
        });
      }
    }),
    subscribeInput(view, 'pointercancel', cancel => {
      if (cancel.pointerId === press.pointerId) {
        end();
      }
    }),
  ];
  view.addEventListener('contextmenu', onMenu);
}

/**
 * Written by the press controller or a group's tracker while a press is
 * believed. Typed `string`, so StyleX reads it as a computed key.
 */
const PRESSED_ON: string = '[data-astryx-press="on"]';

/**
 * The button's own popup is open. A press does not scale it then, so the
 * popup anchors to the button at rest. A disclosure button, with no popup,
 * keeps its press.
 */
const POPUP_OPEN: string =
  '[aria-expanded="true"][aria-haspopup]:not([aria-haspopup="false"])';

/** `aria-haspopup` values of a trigger that keeps its own press and opening. */
/**
 * A device whose pointers are all coarse: a phone or a tablet with no mouse
 * or trackpad. Typed `string`, so StyleX reads it as a computed key.
 */
const TOUCH_ONLY: string =
  '@media (pointer: coarse) and (not (any-pointer: fine))';

const MENU_POPUPS: ReadonlySet<string> = new Set(['true', 'menu', 'listbox']);

/**
 * Base button styles
 * Pseudo-classes are nested within properties per StyleX recommendation:
 * https://stylexjs.com/docs/learn/styling-ui/defining-styles#pseudo-classes
 */
const styles = stylex.create({
  // On a touch-only device, a finger held on a Button selects none of its
  // label, so the lift still activates it. A device with a mouse or a
  // trackpad keeps the label's selection.
  noHoldSelection: {
    userSelect: {default: null, [TOUCH_ONLY]: 'none'},
    WebkitUserSelect: {default: null, [TOUCH_ONLY]: 'none'},
  },
  base: {
    // Kept as a public themeable var (documented in Button.doc.mjs) even though
    // it now defaults to the shared token: removing it would break any theme
    // setting it, for no gain. It overrides the shared offset, so a theme can
    // still tune the ring distance on buttons specifically.
    '--button-focus-offset': focusVars['--focus-outline-offset'],
    outlineOffset: {
      default: '0',
      ':focus-visible': 'var(--button-focus-offset)',
    },
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacingVars['--spacing-2'],
    paddingBlock: spacingVars['--spacing-2'],
    paddingInline: spacingVars['--spacing-3'],
    borderWidth: 0,
    borderStyle: 'none',

    borderRadius: `var(--_button-radius, ${radiusVars['--radius-element']})`,
    fontFamily: 'inherit',
    fontSize: typeScaleVars['--text-label-size'],
    lineHeight: typeScaleVars['--text-label-leading'],
    fontWeight: fontWeightVars['--font-weight-medium'],
    whiteSpace: 'nowrap',
    // One line by construction, so a label wider than the space available
    // has to truncate. As a flex item the automatic minimum size would hold
    // the button at its full label width (and `nowrap` lets an inline button
    // run past its container), so the label's ellipsis never engaged. These
    // let a row shrink the button and cap it at its container.
    minWidth: 0,
    maxWidth: '100%',
    cursor: {
      default: 'pointer',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
    transitionProperty: {
      default: 'background-image, background-color, color, opacity, transform',
      // The press scale goes at once as the popup opens.
      [POPUP_OPEN]: 'background-image, background-color, color, opacity',
    },
    transitionDuration: {
      default: durationVars['--duration-fast'],
      '@media (prefers-reduced-motion: reduce)': '0s',
    },
    transitionTimingFunction: easeVars['--ease-standard'],
  },
  pressable: {
    // An open layer that names this Button as an anchor apart from its
    // trigger sets the factor to 1 on it (Popover/usePopover.tsx). `initial`
    // here keeps the factor of a control around this Button out.
    '--_astryx-press-scale': 'initial',
    transform: {
      default: 'scale(1)',
      // A mouse press. Under a coarse pointer `:active` is not a press (it
      // paints on the touch and outlives a scroll), so the touch press model
      // writes `data-astryx-press` instead; see interactionOverlay.stylex.ts.
      [`:active:where(:not(:disabled,[aria-disabled="true"],${POPUP_OPEN}))`]: {
        default: 'scale(var(--_astryx-press-scale, 0.98))',
        '@media (pointer: coarse)': 'scale(1)',
        // Under reduced motion a press never scales the button. The overlay
        // alone shows the press.
        '@media (prefers-reduced-motion: reduce) and (pointer: coarse)':
          'scale(1)',
        '@media (prefers-reduced-motion: reduce) and (not (pointer: coarse))':
          'scale(1)',
      },
      [`${PRESSED_ON}:not(${POPUP_OPEN})`]: {
        default: 'scale(var(--_astryx-press-scale, 0.98))',
        '@media (prefers-reduced-motion: reduce) and (pointer: coarse)':
          'scale(1)',
        '@media (prefers-reduced-motion: reduce) and (not (pointer: coarse))':
          'scale(1)',
      },
    },
  },
  // A tracked action's own `:active` image paints nothing: the tracker paints
  // the action under the pointer, which need not be the one pressed first.
  trackedOverlay: {
    backgroundSize: {default: null, [`:active:not(${PRESSED_ON})`]: '0 0'},
  },
  // A tracked action's press is painted by its group's tracker alone.
  pressableTracked: {
    '--_astryx-press-scale': 'initial',
    transform: {
      default: 'scale(1)',
      [`${PRESSED_ON}:not(${POPUP_OPEN})`]: {
        default: 'scale(var(--_astryx-press-scale, 0.98))',
        '@media (prefers-reduced-motion: reduce) and (pointer: coarse)':
          'scale(1)',
        '@media (prefers-reduced-motion: reduce) and (not (pointer: coarse))':
          'scale(1)',
      },
    },
  },
  inactive: {
    cursor: 'default',
    backgroundImage: 'none',
    transform: {
      default: 'none',
      ':active': 'none',
      [PRESSED_ON]: 'none',
    },
  },
  disabled: {
    opacity: 0.5,
  },
  ariaDisabled: {
    // The variants' hover treatment already steps aside for
    // `[aria-disabled]`; `:active` still matches a press on an aria-disabled
    // button, so that one is suppressed here.
    backgroundImage: {
      default: 'none',
      ':active': 'none',
      [PRESSED_ON]: 'none',
    },
  },
  iconOnly: {
    '--button-icon-only-aspect': '1 / 1',
    aspectRatio: 'var(--button-icon-only-aspect)',
    paddingInline: 0,
    paddingBlock: 0,
    // An icon-only button has no label to truncate: keep it square rather
    // than letting a crowded row squeeze it.
    flexShrink: 0,
    maxWidth: 'none',
  },
  endContentWrapper: {
    display: 'inline-flex',
    alignItems: 'center',
    color: 'inherit',
  },
  iconWrapper: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  // A real box, not `display: contents`: WebKit before macOS 15 drops an
  // accessible name computed through a `display: contents` element, so
  // VoiceOver read a labelled Button as unnamed. The box takes the Button's
  // own layout (it is the only in-flow child; the spinner overlay and the
  // live region are absolutely positioned), so the content sits as before.
  contentWrapper: {
    display: 'flex',
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto',
    alignSelf: 'stretch',
    flexDirection: 'inherit',
    flexWrap: 'inherit',
    alignItems: 'inherit',
    justifyContent: 'inherit',
    gap: 'inherit',
    // Lets a narrow row shrink the box, so the label inside still truncates.
    minWidth: 0,
  },
  labelText: {
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    minWidth: 0,
  },
  link: {
    textDecoration: 'none',
  },
});

// Dynamic style for the consumer-controlled button width. Numbers are treated
// as pixels by StyleX; strings (e.g. '100%') are used as-is.
const dynamicStyles = stylex.create({
  width: (width: SizeValue | null) => ({width}),
});

// At the default text size one label line is shorter than the element size,
// so a caller's height still replaces this one. A larger text size makes the
// line taller, and the button grows with its label.
const sizeStyles = stylex.create({
  sm: {height: `max(${sizeVars['--size-element-sm']}, 1lh)`},
  md: {height: `max(${sizeVars['--size-element-md']}, 1lh)`},
  lg: {height: `max(${sizeVars['--size-element-lg']}, 1lh)`},
});

// An icon-only button holds its glyph, which does not grow with the text, so
// it keeps a fixed square size.
const iconOnlySizeStyles = stylex.create({
  sm: {height: sizeVars['--size-element-sm']},
  md: {height: sizeVars['--size-element-md']},
  lg: {height: sizeVars['--size-element-lg']},
});

/**
 * Resting elevation for floating buttons (e.g. a FAB). `none` is the default
 * flat button; `low`/`med`/`high` map to the shadow token scale. 'none' stays
 * a literal so it never conflicts with a variant's background layering.
 */
const elevationStyles = stylex.create({
  none: {boxShadow: 'none'},
  low: {boxShadow: shadowVars['--shadow-low']},
  med: {boxShadow: shadowVars['--shadow-med']},
  high: {boxShadow: shadowVars['--shadow-high']},
});

/**
 * Variant styles using backgroundImage for layered colors
 * Pseudo-classes are nested within properties per StyleX recommendation
 * Overlay is stacked on top of base color using multiple linear-gradients
 * Focus outline is shared across variants for consistent keyboard affordance.
 */
const variants = stylex.create({
  // Primary and destructive pass their colour pair to their content. A neutral
  // Badge there paints the pair inverted, so it keeps the pair's contrast.
  primary: {
    backgroundColor: colorVars['--color-accent'],
    color: colorVars['--color-on-accent'],
    '--_button-fill': colorVars['--color-accent'],
    '--_button-on-fill': colorVars['--color-on-accent'],
  },
  secondary: {
    backgroundColor: colorVars['--color-neutral'],
    color: colorVars['--color-text-primary'],
  },
  ghost: {
    backgroundColor: 'transparent',
    color: colorVars['--color-text-primary'],
  },
  destructive: {
    backgroundColor: colorVars['--color-error'],
    color: colorVars['--color-on-error'],
    '--_button-fill': colorVars['--color-error'],
    '--_button-on-fill': colorVars['--color-on-error'],
    // Forced colors replace the fill with ButtonFace; the solid-variant edge
    // (`forcedColorsEdge`) keeps the destructive fill's shape visible
    // (architecture:theme-tokens INV11), in this color. A border, not an
    // outline, leaves the shared focus ring intact.
    borderColor: {
      default: null,
      '@media (forced-colors: active)': 'CanvasText',
    },
    // The ring matches the variant it rings: an accent-colored outline on a
    // red button reads as another control's focus. Only the color differs —
    // width, style and offset come from the shared outline.
    outlineColor: {
      default: null,
      ':focus-visible': colorVars['--color-error'],
    },
  },
});

/**
 * Internal to Core. True where a Core part's Button name already contains its
 * tooltip text, such as Banner's dismiss button and the field clear button.
 * The tooltip still shows but adds no description. The package does not
 * export it.
 */
export const ButtonTooltipInNameContext = createSharedContext<boolean>(
  'ButtonTooltipInNameContext',
  1,
  false,
);

/**
 * Button variant type derived from ButtonVariantMap.
 * Extensible via module augmentation of ButtonVariantMap.
 */
export type ButtonVariant = keyof ButtonVariantMap;

/**
 * Button size type derived from the sizeStyles StyleX object
 */
export type ButtonSize = keyof typeof sizeStyles;

const iconSizeByButtonSize = {
  sm: 'sm',
  md: 'sm',
  lg: 'md',
} satisfies Record<ButtonSize, IconSize>;

export interface ButtonProps extends BaseProps<HTMLButtonElement> {
  /** Ref forwarded to the root element */
  ref?: React.Ref<HTMLButtonElement>;
  /** HTML button type attribute. @default 'button' */
  type?: 'button' | 'submit' | 'reset';
  /** HTML name attribute for form submission. */
  name?: string;
  /** HTML value attribute for form submission. */
  value?: string | number | ReadonlyArray<string>;
  /** Associates the button with a form element by ID. */
  form?: string;
  /**
   * Accessible label for the button (required for accessibility).
   * Rendered as visible text by default. When `isIconOnly` is true,
   * used as aria-label instead.
   */
  label: string;
  /**
   * The visual style variant of the button.
   * @default 'secondary'
   */
  variant?: ButtonVariant;
  /**
   * The size of the button.
   * @default 'md'
   */
  size?: ButtonSize;
  /**
   * Resting elevation — the shadow depth the button sits at. Use for floating
   * buttons (FABs) that hover above content. `none` is the default flat button.
   * @default 'none'
   */
  elevation?: Elevation;
  /**
   * Whether the button is disabled.
   * @default false
   */
  isDisabled?: boolean;
  /**
   * Whether the button is in a loading state. Loading prevents interaction
   * without dimming the spinner; explicit disabled states remain dimmed.
   * @default false
   */
  isLoading?: boolean;
  /**
   * Keep the button interactive while a `clickAction` is pending. The loading
   * state still renders the spinner and `aria-busy`, but the button is not
   * disabled and the in-flight action is not deduped — so a re-click lands and
   * interrupts the previous action with a fresh one. Use for interruptible
   * actions (e.g. a toggle whose action can be re-triggered before the previous
   * one settles), not fire-once actions (submit/save/pay).
   * @default false
   */
  isInterruptible?: boolean;
  /**
   * Click handler. For async actions that should show a loading state,
   * use `clickAction` instead.
   */
  onClick?: React.MouseEventHandler<HTMLButtonElement>;
  /**
   * Async click action. Shows loading state while pending.
   */
  clickAction?: (
    e: React.MouseEvent<HTMLButtonElement>,
  ) => void | Promise<void>;
  /**
   * Icon element rendered before the label text.
   */
  icon?: ReactNode;
  /**
   * When true, renders as a square icon-only button with `label` as aria-label.
   * Requires `icon` to be provided.
   * @default false
   */
  isIconOnly?: boolean;
  /**
   * Width of the button. Numbers are treated as pixels, strings are used as-is
   * (e.g. `'100%'` for a full-width button). By default the button sizes to
   * its content.
   */
  width?: SizeValue;
  /**
   * Optional visible content. When provided, rendered instead of `label` as the
   * visible text (label still serves as the accessible name via aria-label).
   */
  children?: ReactNode;
  /**
   * Content rendered after the label text (badge, icon, chevron, etc.).
   * Ignored when `isIconOnly` is true to preserve square aspect ratio.
   *
   * Wrapped in a container that inherits the button's text color,
   * so child elements match the button variant's color automatically.
   */
  endContent?: ReactNode;
  /**
   * Tooltip text shown on hover, above the button. For another side, rich
   * content, or control over when it shows, wrap the button in `Tooltip`
   * instead, without this prop.
   */
  tooltip?: string;
  /**
   * When provided, renders the button as a link (`<a>` or custom component).
   * When the button is disabled, still renders as `<button>` regardless of href
   * (disabled links are an accessibility anti-pattern).
   */
  href?: string;
  /**
   * Custom link component to use when `href` is provided.
   * Overrides the provider-level default set by LinkProvider.
   * Useful for Next.js `<Link>` or other router-aware components.
   */
  as?: LinkComponentType;
  /**
   * HTML target attribute for the link. Only applies when `href` is provided.
   */
  target?: string;
  /**
   * HTML rel attribute for the link. Only applies when `href` is provided.
   */
  rel?: string;
}

const spinnerReveal = stylex.keyframes({
  from: {opacity: 0},
  to: {opacity: 1},
});

const contentHide = stylex.keyframes({
  from: {color: 'inherit'},
  to: {color: 'transparent'},
});

// Hold the loading swap for a short delay so a fast action (e.g. clickAction)
// that settles within the delay never flashes a spinner. The spinner fade-in
// and the content hide share the same delay so the button never shows an empty
// frame in between. Reduced motion is instant.
const SPINNER_DELAY = durationVars['--duration-medium-min'];

const loadingStyles = stylex.create({
  // Hide the button's own content while the spinner overlay is shown. Applied
  // to the content wrapper (not the button) so the button keeps its variant
  // foreground color, which the spinner inherits via shade="inherit" (#2717).
  hiddenContent: {
    color: 'transparent',
  },
  // Delayed variant: keep content visible, then hide it in lockstep with the
  // spinner reveal once the delay elapses.
  hiddenContentDelayed: {
    animationName: contentHide,
    animationDuration: '1ms',
    animationFillMode: 'forwards',
    animationDelay: {
      default: SPINNER_DELAY,
      '@media (prefers-reduced-motion: reduce)': '0s',
    },
  },
  spinnerOverlay: {
    position: 'absolute',
    top: 0,
    insetInlineStart: 0,
    insetInlineEnd: 0,
    bottom: 0,
    display: 'grid',
    placeItems: 'center',
  },
  spinnerDelayed: {
    animationName: spinnerReveal,
    animationDuration: durationVars['--duration-fast'],
    animationFillMode: 'backwards',
    animationDelay: {
      default: SPINNER_DELAY,
      '@media (prefers-reduced-motion: reduce)': '0s',
    },
  },
});

// A grouped button's leading edge uses `:first-child`: a member's button always
// precedes its own layer. The trailing edge comes from groupEndStyles, which
// finds the last member past layer pieces and tooltip descriptions.
const groupStyles = stylex.create({
  horizontal: {
    borderStartStartRadius: {
      default: 0,
      ':first-child': radiusVars['--radius-element'],
    },
    borderEndStartRadius: {
      default: 0,
      ':first-child': radiusVars['--radius-element'],
    },
    borderInlineStartWidth: {
      default: borderVars['--border-width'],
      ':first-child': 0,
    },
    borderInlineStartStyle: {
      default: 'solid' as const,
      ':first-child': 'none' as const,
    },
    borderInlineStartColor: colorVars['--color-border'],
  },
  vertical: {
    borderStartStartRadius: {
      default: 0,
      ':first-child': radiusVars['--radius-element'],
    },
    borderStartEndRadius: {
      default: 0,
      ':first-child': radiusVars['--radius-element'],
    },
    borderBlockStartWidth: {
      default: borderVars['--border-width'],
      ':first-child': 0,
    },
    borderBlockStartStyle: {
      default: 'solid' as const,
      ':first-child': 'none' as const,
    },
    borderBlockStartColor: colorVars['--color-border'],
  },
  onSolidHorizontal: {
    borderInlineStartColor: colorVars['--color-on-accent'],
  },
  onSolidVertical: {
    borderBlockStartColor: colorVars['--color-on-accent'],
  },
});

/**
 * A solid variant's edge in forced colors. These variants separate themselves
 * from the page with a fill alone and have no border; forced colors discards
 * the fill, which would leave plain text with no perceivable boundary
 * (WCAG 1.4.11). `ButtonText` is the platform's own button edge. `ghost` is
 * flat by design and keeps none.
 *
 * Outside forced colors a standalone button keeps the base's borderless
 * values, and a grouped button's longhands are `null`, so the group's own
 * values stay. A grouped button gets only the longhands its group does not own: the group's
 * dividers stay where they are under both StyleX style resolutions, and the
 * group's first and last buttons close its outer edge.
 */
const FORCED_COLORS = '@media (forced-colors: active)';

const forcedColorsEdge = stylex.create({
  standalone: {
    // Repeats the base's 0 and none: these keys replace the base's own.
    borderWidth: {default: 0, [FORCED_COLORS]: '1px'},
    borderStyle: {default: 'none', [FORCED_COLORS]: 'solid'},
    borderColor: {default: null, [FORCED_COLORS]: 'ButtonText'},
  },
  groupHorizontal: {
    borderBlockStartWidth: {default: null, [FORCED_COLORS]: '1px'},
    borderBlockStartStyle: {default: null, [FORCED_COLORS]: 'solid'},
    borderBlockEndWidth: {default: null, [FORCED_COLORS]: '1px'},
    borderBlockEndStyle: {default: null, [FORCED_COLORS]: 'solid'},
    // Repeats the group's divider and gives the first button a leading edge.
    borderInlineStartWidth: {
      default: borderVars['--border-width'],
      ':first-child': {default: 0, [FORCED_COLORS]: '1px'},
    },
    borderInlineStartStyle: {
      default: 'solid',
      ':first-child': {default: 'none', [FORCED_COLORS]: 'solid'},
    },
  },
  groupVertical: {
    borderInlineStartWidth: {default: null, [FORCED_COLORS]: '1px'},
    borderInlineStartStyle: {default: null, [FORCED_COLORS]: 'solid'},
    borderInlineEndWidth: {default: null, [FORCED_COLORS]: '1px'},
    borderInlineEndStyle: {default: null, [FORCED_COLORS]: 'solid'},
    // Repeats the group's divider and gives the first button a leading edge.
    borderBlockStartWidth: {
      default: borderVars['--border-width'],
      ':first-child': {default: 0, [FORCED_COLORS]: '1px'},
    },
    borderBlockStartStyle: {
      default: 'solid',
      ':first-child': {default: 'none', [FORCED_COLORS]: 'solid'},
    },
  },
});

// The color of a grouped button's forced-colors edge: `destructive` takes
// `CanvasText`, the others `ButtonText`. These are the same longhands the
// edge sets, so the color holds whichever order a build puts shorthands and
// longhands in.
const forcedColorsEdgeColor = stylex.create({
  horizontal: {
    borderBlockStartColor: {default: null, [FORCED_COLORS]: 'ButtonText'},
    borderBlockEndColor: {default: null, [FORCED_COLORS]: 'ButtonText'},
  },
  horizontalOnError: {
    borderBlockStartColor: {default: null, [FORCED_COLORS]: 'CanvasText'},
    borderBlockEndColor: {default: null, [FORCED_COLORS]: 'CanvasText'},
  },
  vertical: {
    borderInlineStartColor: {default: null, [FORCED_COLORS]: 'ButtonText'},
    borderInlineEndColor: {default: null, [FORCED_COLORS]: 'ButtonText'},
  },
  verticalOnError: {
    borderInlineStartColor: {default: null, [FORCED_COLORS]: 'CanvasText'},
    borderInlineEndColor: {default: null, [FORCED_COLORS]: 'CanvasText'},
  },
});

/**
 * Whether `node` adds nothing to a content name: nothing renders, or an Icon
 * with no label. Any other node can add text.
 */
function addsNoName(node: ReactNode): boolean {
  if (!isRenderable(node)) {
    return true;
  }
  if (!isValidElement<{label?: unknown}>(node) || node.type !== Icon) {
    return false;
  }
  const {label} = node.props;
  return typeof label !== 'string' || label.trim() === '';
}

const getButtonFocusTarget = focusTargetWithin('.astryx-button');

/**
 * A versatile button component with multiple variants.
 *
 * Styles use Astryx theme tokens via StyleX.
 * Wrap your app in <Theme> to apply a theme.
 * Themes can provide component-level variant overrides via theme.components.button.variants
 *
 * When `href` is provided (and the button is not disabled), renders as an `<a>`
 * element (or custom link component) with full button styling, enabling native
 * browser behaviors like right-click → open in new tab and Cmd+Click.
 *
 * @example
 * ```
 * <Button label="Click me" />
 * <Button label="Primary action" variant="primary" />
 * <Button label="Delete" variant="destructive" />
 * <Button label="Settings" icon={<GearIcon />} variant="ghost" isIconOnly />
 * <Button label="Pick emoji" icon={<span>🚀</span>} variant="ghost" size="sm" isIconOnly />
 * <Button label="Edit" icon={<PencilIcon />} />
 * <Button label="Messages" endContent={<Badge label={3} />} />
 * <Button label="Edit" icon={<PencilIcon />} endContent={<Badge label="New" />} />
 * <Button label="Sign in" variant="primary" width="100%" />
 * <Button label="Visit site" href="https://example.com" variant="primary" />
 * <Button label="Open in new tab" href="https://example.com" target="_blank" rel="noopener noreferrer" />
 * ```
 */
export function Button({
  label,
  variant = 'secondary',
  size: sizeProp,
  type = 'button',
  isDisabled = false,
  isLoading = false,
  isInterruptible = false,
  clickAction,
  icon,
  isIconOnly = false,
  width,
  elevation = 'none',
  children,
  endContent,
  tooltip,
  href,
  as,
  target,
  rel,
  xstyle,
  className,
  style,
  ref,
  ...props
}: ButtonProps): ReactNode {
  const pressFeedback = usePressFeedback();
  const t = useComponentTranslator();
  const size = useSize(sizeProp, 'md');
  const buttonGroup = useButtonGroup();
  const isSolidVariant =
    variant === 'primary' ||
    variant === 'secondary' ||
    variant === 'destructive';
  // A tracking group's tracker paints this button's pointer press. A menu
  // trigger is not tracked: it keeps its own press and opening.
  const groupPointers = use(PressGroupContext);
  const groupItemProps =
    groupPointers != null && !MENU_POPUPS.has(String(props['aria-haspopup']))
      ? pressGroupItemProps(groupPointers)
      : undefined;
  const isGroupTracked = groupItemProps != null;
  const inputGroup = useInputGroup();

  const [isPending, startTransition] = useTransition();
  // clickAction is normally fire-once (submit/save/pay), so a same-tick
  // double-click must dedupe — which neither isPending nor useOptimistic do.
  // Hence the ref guard. Interruptible callers (e.g. ToggleButton) opt out so a
  // re-click can land and interrupt the in-flight action with a fresh one.
  const actionInFlightRef = useRef(false);
  const isLoadingState = isLoading || isPending;
  // The loading live region must exist empty before it receives "Loading":
  // many screen readers skip a live region that mounts already holding its
  // text, which is what a Button first rendered loading did (spec:AST-086
  // FR3). Only that case holds the text back, until the frame after the
  // region mounts; a Button mounted idle never re-renders for this.
  const [isLiveRegionReady, setIsLiveRegionReady] = useState(
    () => !isLoadingState,
  );
  useEffect(() => {
    if (isLiveRegionReady) {
      return;
    }
    const frame = requestAnimationFrame(() => setIsLiveRegionReady(true));
    return () => cancelAnimationFrame(frame);
  }, [isLiveRegionReady]);
  // Delay the spinner reveal for action-driven loading (clickAction's own
  // transition) so a fast action that settles within the delay does not flash
  // a spinner. Interruptible loading is delayed too, so rapid re-clicks settle
  // before any spinner shows. Explicit isLoading-only stays immediate, since
  // the consumer is deliberately showing it.
  const delaySpinner = isPending || isInterruptible;
  const groupDisabled = buttonGroup?.isDisabled ?? false;
  const inputGroupState = use(InputGroupInternalContext);
  const isTrueDisabled =
    isDisabled || groupDisabled || inputGroupState.isDisabled;
  // Busy-only: the button can't fire again purely because an action is in
  // flight, not because it's genuinely isDisabled/group-disabled. Per the API
  // Conventions "Disabled vs Busy" rule, busy is visual-only (aria-busy +
  // spinner) and must never take focusability away — the click-handler ref
  // guard (actionInFlightRef) is what actually makes a fire-once action fire
  // once, so the native disabled attribute adds nothing but a focus loss
  // here. When interruptible, the loading state drives the spinner and
  // aria-busy but not disabled at all, so clicks keep landing and can
  // interrupt the in-flight action.
  const isBusyOnlyDisabled =
    !isTrueDisabled && isLoadingState && !isInterruptible;
  const buttonDisabled = isTrueDisabled || isBusyOnlyDisabled;
  // Server markup has no click guard until it hydrates, and a native submit
  // or reset button acts on its form without one.
  const isHydrating = useIsHydrating();
  const renderedType =
    buttonDisabled && isHydrating && (type === 'submit' || type === 'reset')
      ? 'button'
      : type;
  // The group draws one band for all its members: a ButtonGroup, or a
  // tracking group that says so. A disabled or busy-only button takes no tap.
  const groupDrawsBand = use(PressGroupBandContext);
  const hasHitArea = buttonGroup == null && !groupDrawsBand && !buttonDisabled;
  const hitAreaRef = useTouchHitArea(hasHitArea, use(ButtonHitAreaContext));
  // isIconOnly prop is the source of truth for icon-only rendering.
  // When false (default), label is always rendered as visible text.

  const LinkComponent = useLinkComponent(as);
  const contentRef = useFocusAcrossSwap<HTMLSpanElement>(undefined, {
    getFocusTarget: getButtonFocusTarget,
  });

  // Render as link when href is provided and the button is not TRULY
  // disabled. Disabled links are an accessibility anti-pattern, so a
  // genuinely isDisabled/group-disabled button falls back to <button>.
  // Busy-only does NOT fall back: swapping <a> for a disabled <button>
  // mid-action would drop focus the same way the native attribute does
  // (credit @AKnassa, #4879), which is exactly the bug this PR fixes.
  const renderAsLink = href != null && !isTrueDisabled;

  // Attach tooltip behavior via the hook rather than wrapping the button in a
  // <Tooltip> element. The hook adds hover/focus triggers to the button itself,
  // so no extra DOM node is inserted — the button stays a direct child of its
  // container (no layout shift, and edge-compensation markers remain
  // discoverable through the container's direct-child `:has()` selector).
  const tooltipHook = useTooltip({
    placement: 'above',
    isEnabled: tooltip != null,
  });

  // A label cut short by its row shows in full in a tooltip when keyboard
  // focus reaches the Button; a caller's own tooltip replaces it.
  const buttonRef = useRef<HTMLElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);
  const canShowCutLabel = !isIconOnly && tooltip == null;
  const cutLabel = useCutTextOnKeyboardFocus({
    anchorRef: buttonRef,
    measureRef: labelRef,
    isEnabled: canShowCutLabel,
    yieldsToCallerTooltip: true,
  });

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    // The ref guard dedupes fire-once actions. Interruptible callers skip it so
    // a re-click while pending starts a fresh action that interrupts the prior.
    if (buttonDisabled || (actionInFlightRef.current && !isInterruptible)) {
      // A busy link blocks only activation. The platform's new-tab click keeps
      // its browser default. The caller and the ancestors do not get the click.
      const opensNewTab = isApplePlatform() ? e.metaKey : e.ctrlKey;
      if (renderAsLink && opensNewTab) {
        e.stopPropagation();
        return;
      }
      e.preventDefault();
      // An aria-disabled button still receives clicks. preventDefault cancels
      // only its own default action, such as a form submit. Stop propagation
      // so a clickable ancestor does not act.
      e.stopPropagation();
      return;
    }
    props.onClick?.(e);
    if (clickAction && !e.defaultPrevented) {
      actionInFlightRef.current = true;
      startTransition(async () => {
        try {
          await clickAction(e);
        } finally {
          actionInFlightRef.current = false;
        }
      });
    }
  };

  // A disabled button cancels Enter and Space, its activation keys. Other
  // keys, such as Escape and the arrows, still reach the caller's handler.
  // A native button clicks on each auto-repeated Enter keydown. Cancel each
  // repeat after the caller's handler, so a held Enter is one press.
  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (buttonDisabled && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      return;
    }
    props.onKeyDown?.(e);
    if (e.key === 'Enter' && e.repeat) {
      e.preventDefault();
    }
  };

  // Ghost buttons are edge-compensatable — containers detect this attribute
  // via :has() and pull their own slot margins to align flush at edges.
  const isFlat = variant === 'ghost';
  const edgeCompAttr = isFlat ? {[EDGE_COMP_ATTR]: ''} : null;

  // Shared StyleX props for both button and link rendering
  const sharedStylexProps = focusOutlineProps.focusVisible(
    styles.base,
    isIconOnly ? iconOnlySizeStyles[size] : sizeStyles[size],
    isIconOnly && styles.iconOnly,
    interactionOverlayStyles.backgroundImage,
    // The press the controller writes, on a layer under the label whose
    // release runs on the compositor.
    rowPressLayerStyles.cell,
    rowPressLayerStyles.cellOnImage,
    controlPressLayerStyles.control,
    isGroupTracked && styles.trackedOverlay,
    !renderAsLink && styles.noHoldSelection,
    buttonDisabled && styles.inactive,
    isTrueDisabled && styles.disabled,
    buttonDisabled && styles.ariaDisabled,
    renderAsLink && styles.link,
    !buttonGroup &&
      (isGroupTracked ? styles.pressableTracked : styles.pressable),
    buttonGroup &&
      (buttonGroup.orientation === 'horizontal'
        ? groupStyles.horizontal
        : groupStyles.vertical),
    buttonGroup &&
      (buttonGroup.orientation === 'horizontal'
        ? groupEndStyles.buttonGroupHorizontal
        : groupEndStyles.buttonGroupVertical),
    inputGroup != null && buttonGroup == null && inputGroupStyles.buttonAddon,
    buttonGroup &&
      (variant === 'primary' || variant === 'destructive') &&
      (buttonGroup.orientation === 'horizontal'
        ? groupStyles.onSolidHorizontal
        : groupStyles.onSolidVertical), // Standalone floating buttons only — a grouped button's elevation is owned
    // by the ButtonGroup so the shared surface lifts as one unit.
    !buttonGroup && elevationStyles[elevation],
    width != null && dynamicStyles.width(width),
    isSolidVariant &&
      (buttonGroup == null
        ? forcedColorsEdge.standalone
        : buttonGroup.orientation === 'horizontal'
          ? forcedColorsEdge.groupHorizontal
          : forcedColorsEdge.groupVertical),
    isSolidVariant &&
      buttonGroup != null &&
      (buttonGroup.orientation === 'horizontal'
        ? groupEndStyles.forcedColorsEdgeHorizontal
        : groupEndStyles.forcedColorsEdgeVertical),
    isSolidVariant &&
      buttonGroup != null &&
      (buttonGroup.orientation === 'horizontal'
        ? variant === 'destructive'
          ? forcedColorsEdgeColor.horizontalOnError
          : forcedColorsEdgeColor.horizontal
        : variant === 'destructive'
          ? forcedColorsEdgeColor.verticalOnError
          : forcedColorsEdgeColor.vertical),
    isSolidVariant &&
      buttonGroup != null &&
      (buttonGroup.orientation === 'horizontal'
        ? variant === 'destructive'
          ? groupEndStyles.forcedColorsEdgeColorHorizontalOnError
          : groupEndStyles.forcedColorsEdgeColorHorizontal
        : variant === 'destructive'
          ? groupEndStyles.forcedColorsEdgeColorVerticalOnError
          : groupEndStyles.forcedColorsEdgeColorVertical),
    // AFTER the shared focus outline: the outline supplies width/style/offset
    // for every variant, and `destructive` re-colors just the ring to match
    // its own surface. Ordering is the mechanism — StyleX is last-wins.
    variants[variant],
    xstyle,
  );

  const sharedMergedProps = mergeProps(
    // Inside a group the group owns the surface's elevation, so the button
    // reflects the tier it actually paints rather than the prop it was handed.
    themeProps('button', {
      variant,
      size,
      elevation: buttonGroup ? 'none' : elevation,
    }),
    sharedStylexProps,
    className,
    style,
  );

  const iconSize = iconSizeByButtonSize[size];

  const buttonContent = (
    <>
      {isLoadingState && (
        <span
          {...stylex.props(
            loadingStyles.spinnerOverlay,
            delaySpinner && loadingStyles.spinnerDelayed,
          )}
          aria-hidden="true">
          <Spinner size="sm" shade="inherit" />
        </span>
      )}
      <span
        ref={contentRef}
        {...stylex.props(
          styles.contentWrapper,
          // The content wrapper's `::after` carries the touch band, so the
          // button's own `::before` (the touch press) and `::after` (a
          // caller's decoration) stay as they are.
          hasHitArea && touchHitAreaStyles.layer,
          isLoadingState &&
            (delaySpinner
              ? loadingStyles.hiddenContentDelayed
              : loadingStyles.hiddenContent),
        )}
        aria-hidden={isLoadingState || undefined}>
        {isRenderable(icon) && (
          <span
            {...stylex.props(styles.iconWrapper, iconBoxSizeStyles[iconSize])}>
            <IconDefaultSizeProvider value={iconSize}>
              {icon}
            </IconDefaultSizeProvider>
          </span>
        )}
        {isIconOnly ? null : (
          <span
            ref={labelRef}
            {...cutTextDirection(children ?? label)}
            {...stylex.props(styles.labelText, truncatedTextStyles.pageAlign)}>
            {children ?? label}
          </span>
        )}
        {!isIconOnly && isRenderable(endContent) && (
          <span {...stylex.props(styles.endContentWrapper)}>{endContent}</span>
        )}
      </span>
      {/* Live region for loading state announcements */}
      <VisuallyHidden role="status" aria-live="polite">
        {isLoadingState && isLiveRegionReady ? t('@astryx.button.loading') : ''}
      </VisuallyHidden>
    </>
  );

  // aria-label is set when:
  // 1. Icon-only mode (label is the only accessible name)
  // 2. Loading state on non-icon-only (announce the button's purpose)
  // 3. Children differ from label (children are visible, label is accessible name)
  const needsAriaLabel =
    (isIconOnly && label !== '') ||
    (isLoadingState && !isIconOnly) ||
    (children != null && children !== label);
  const ariaLabelProp = needsAriaLabel ? {'aria-label': label} : null;

  // The Button's accessible name when props decide it: the derived
  // aria-label, else a caller aria-label, else the label text alone. It is
  // not known here when a caller aria-labelledby names the Button from other
  // elements, or when `icon` or `endContent` can add text to its content
  // name (a count, for example). A decorative Icon in either slot adds none.
  const accessibleName =
    props['aria-labelledby'] != null
      ? undefined
      : needsAriaLabel
        ? label
        : (props['aria-label'] ??
          (addsNoName(icon) && addsNoName(endContent) ? label : undefined));
  // A tooltip that repeats the name adds nothing to the description, so a
  // screen reader does not read the same words twice.
  const isTooltipInName = use(ButtonTooltipInNameContext);
  const isTooltipName =
    tooltip != null &&
    accessibleName != null &&
    (isTooltipInName
      ? accessibleName.includes(tooltip.trim())
      : tooltip.trim() === accessibleName.trim());

  // When a tooltip is attached via the hook, point aria-describedby at the
  // tooltip content (composing with any consumer-provided value).
  const describedByProp =
    tooltip != null && !isTooltipName
      ? {
          'aria-describedby':
            [props['aria-describedby'], tooltipHook.describedBy]
              .filter(Boolean)
              .join(' ') || undefined,
        }
      : null;

  // Merge the consumer ref with the tooltip hook's trigger ref so both point at
  // the same element. useMergedRefs tolerates undefined, so this is a no-op for
  // the tooltip side when no tooltip is set.
  const mergedButtonRef = useMergedRefs(
    ref,
    tooltip != null ? tooltipHook.ref : undefined,
    hitAreaRef,
    buttonRef,
  );

  let element: ReactNode;

  if (renderAsLink) {
    element = (
      <LinkComponent
        ref={mergedButtonRef as React.Ref<HTMLAnchorElement>}
        href={href}
        target={target}
        rel={rel}
        {...(inputGroup != null && buttonGroup == null
          ? inputGroupItemProps
          : undefined)}
        {...sharedMergedProps}
        {...pressFeedback}
        {...groupItemProps}
        {...props}
        {...ariaLabelProp}
        {...describedByProp}
        {...edgeCompAttr}
        // A caller's own busy or disabled state is kept, so a component that
        // hands these props to a Button (a caller-rendered trigger) is heard.
        aria-busy={isLoadingState || props['aria-busy'] || undefined}
        aria-disabled={buttonDisabled || props['aria-disabled'] || undefined}
        onPointerDown={composeEventHandlers(
          props.onPointerDown,
          cutLabel.onPointerDown,
        )}
        onFocus={composeEventHandlers(props.onFocus, cutLabel.onFocus)}
        onBlur={composeEventHandlers(props.onBlur, cutLabel.onBlur)}
        onClick={handleClick}
        onKeyDown={handleKeyDown}>
        {buttonContent}
      </LinkComponent>
    );
  } else {
    const callerProps = withholdCallerHandlers(props, isTrueDisabled);
    element = (
      <button
        ref={mergedButtonRef}
        type={renderedType}
        {...(inputGroup != null && buttonGroup == null
          ? inputGroupItemProps
          : undefined)}
        {...sharedMergedProps}
        {...pressFeedback}
        {...groupItemProps}
        {...callerProps}
        {...(isTrueDisabled ? {name: undefined} : null)}
        {...ariaLabelProp}
        {...describedByProp}
        {...edgeCompAttr}
        // A caller's own busy or disabled state is kept, so a component that
        // hands these props to a Button (a caller-rendered trigger) is heard.
        aria-busy={isLoadingState || props['aria-busy'] || undefined}
        aria-disabled={buttonDisabled || props['aria-disabled'] || undefined}
        onPointerDown={composeEventHandlers(
          callerProps.onPointerDown,
          cutLabel.onPointerDown,
          noteHoldPress,
        )}
        onFocus={composeEventHandlers(props.onFocus, cutLabel.onFocus)}
        onBlur={composeEventHandlers(props.onBlur, cutLabel.onBlur)}
        onContextMenu={composeEventHandlers(
          callerProps.onContextMenu,
          holdWithoutMenu,
        )}
        onClick={handleClick}
        onKeyDown={handleKeyDown}>
        {buttonContent}
      </button>
    );
  }

  // One shape whether or not a tooltip shows, so a label that becomes cut
  // short keeps the same button element (and its focus).
  return (
    <>
      {element}
      {tooltip ? (
        // A tooltip that repeats the name adds no description.
        <TooltipDescribesContext value={!isTooltipName}>
          {tooltipHook.renderTooltip(tooltip)}
        </TooltipDescribesContext>
      ) : null}
      {cutLabel.tooltip}
    </>
  );
}

Button.displayName = 'Button';
