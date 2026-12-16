// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Card/internal/PressableCard.tsx
 * @input The interactive card's name, role, state, press handler, frame styles and content (ClickableCard, SelectableCard)
 * @output One Pressable read as a single element (A §4.2): padded to the hit floor, audited, focus ring, and core's
 *   touch press model for cards (useRowPressFeedback; core ClickableCard/SelectableCard paint the same
 *   `data-astryx-press` press as rows): iOS a delayed fill over the content (core's `::after`) in the card's own
 *   corners that fades on release, Android the bounded ripple; disabled cards keep their place in the focus order and
 *   say so
 * @position Shared by the B11 interactive cards. Nested Pressables inside still take their own touches (the touch
 *   system picks the innermost responder); a screen reader reads the card as one element (each card lists that gap).
 */
import React from 'react';
import {useContextMenuAccessibilityActions} from '../../internal/contextMenuAction';
import {withInspectRef} from '../../platform/inspect/registry';
import {Pressable} from '../../platform/Pressable';
import type {
  AccessibilityActionEvent,
  AccessibilityRole,
  AccessibilityState,
  HostInstance,
  StyleProp,
  ViewStyle,
} from 'react-native';
import {
  noteActivation,
  useAccessibilityFocusTarget,
  useTargetAudit,
} from '../../internal/a11y';
import type {baseTargetProps} from '../../internal/base';
import {SurroundingText} from '../../internal/surroundingText';
import {useHitSlopLayout} from '../../platform/hitTarget';
import {
  useCornerRadii,
  useRowPressFeedback,
} from '../../platform/useRowPressFeedback';
import {useCardStyles} from '../Card.styles';
import {useStrings} from '../../i18n/strings';

export interface PressableCardProps {
  readonly component: string;
  readonly label: string;
  readonly role: AccessibilityRole;
  readonly state: AccessibilityState;
  readonly isDisabled: boolean;
  readonly onActivate: () => void;
  /** A hold handler (ClickableCard's library-addition onLongPress): the shared press controller consumes the hold. */
  readonly onLongPress?: (() => void) | undefined;
  readonly baseProps: ReturnType<typeof baseTargetProps>;
  readonly frame: StyleProp<ViewStyle>[];
  readonly children: React.ReactNode;
}

export function PressableCard({
  component,
  label,
  role,
  state,
  isDisabled,
  onActivate,
  onLongPress,
  baseProps,
  frame,
  children,
}: PressableCardProps): React.JSX.Element {
  const strings = useStrings();
  const s = useCardStyles();
  const ref = React.useRef<HostInstance>(null);
  // The hit floor from the card's own layout events, not a measure after every render (a card grid re-renders often).
  const {hitSlop, onLayout} = useHitSlopLayout();
  useTargetAudit(ref, {component, ...(hitSlop ? {hitSlop} : null)});
  // An owner that moves or returns screen-reader focus here learns the view (as ButtonFrame and Item report theirs).
  useAccessibilityFocusTarget(ref);
  const feedback = useRowPressFeedback({isDisabled});
  const corners = useCornerRadii([...frame, baseProps.style]);
  const [isFocused, setFocused] = React.useState(false);
  const hold =
    onLongPress && !isDisabled
      ? () => {
          noteActivation(ref.current);
          onLongPress();
        }
      : undefined;
  const activate = () => {
    if (isDisabled) {
      return;
    }
    feedback.release();
    noteActivation(ref.current);
    onActivate();
  };
  // The hold is also React Native's standard long-press action (TalkBack's long click); naming it means naming the
  // activation too, so double-tap still presses the card.
  const ownActions = hold
    ? {
        accessibilityActions: [
          {name: 'activate'},
          {name: 'longpress', label: strings.holdAction},
        ],
        onAccessibilityAction: (event: AccessibilityActionEvent) => {
          if (event.nativeEvent.actionName === 'longpress') {
            hold();
          } else if (event.nativeEvent.actionName === 'activate') {
            activate();
          }
        },
      }
    : null;
  // Inside a ContextMenu the card carries its "Show menu" action (chained after its own).
  const menuActions = useContextMenuAccessibilityActions({
    ...(ownActions ?? {}),
    onActivate: activate,
  });
  const actions =
    menuActions.accessibilityActions !== undefined
      ? {
          accessibilityActions: menuActions.accessibilityActions,
          onAccessibilityAction: menuActions.onAccessibilityAction,
          ...(menuActions.onAccessibilityTap !== undefined
            ? {onAccessibilityTap: menuActions.onAccessibilityTap}
            : null),
        }
      : null;
  const content = menuActions.provider(
    isDisabled ? (
      <SurroundingText color={s.disabledInk.color}>{children}</SurroundingText>
    ) : (
      children
    ),
  );
  return (
    <Pressable
      {...baseProps}
      // After the spread: while the inspector records, the base props carry its ref; this keeps both.
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onLayout={onLayout}
      onPress={activate}
      {...(hold ? {onLongPress: hold} : null)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(isDisabled ? {disabled: true} : feedback.pressableProps)}
      accessible
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{...state, disabled: isDisabled}}
      {...actions}
      style={[...frame, isFocused && s.focusRing, baseProps.style]}>
      {pressState => (
        <>
          {content}
          {isDisabled ? null : feedback.layer(pressState, corners)}
        </>
      )}
    </Pressable>
  );
}
