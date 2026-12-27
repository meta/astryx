// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/contextMenuAction.tsx
 * @input The nearest ContextMenu's "Show menu" action (its localized label and what opens the menu)
 * @output ContextMenuActionContext and useContextMenuAccessibilityActions: an accessible element inside a ContextMenu
 *   adds the named "Show menu" accessibility action to its own actions (chained, never replacing them), so VoiceOver's
 *   Actions rotor and TalkBack's actions open the menu from the element itself, as native iOS exposes context menus.
 * @position ContextMenu provides it; the library's pressable rows and cards (Item, PressableCard) consume it, and an app's
 *   own pressable can too (exported). The first consumer claims the action, which tells ContextMenu its trigger has it
 *   (on iOS the extra screen-reader More button then goes); the consumer's subtree sees no menu action.
 */
import React from 'react';
import type {
  AccessibilityActionEvent,
  AccessibilityActionInfo,
} from 'react-native';

export interface ContextMenuActionValue {
  /** The action's spoken name ("Show menu", localized). */
  readonly label: string;
  /** Opens the menu (the system menu through its host, or the drawn menu against the area). */
  readonly open: () => void;
  /** A consumer reports it carries the action; returns the release for its unmount. */
  readonly claim: () => () => void;
}

export const ContextMenuActionContext =
  React.createContext<ContextMenuActionValue | null>(null);
ContextMenuActionContext.displayName = 'AstryxContextMenuActionContext';

/** The action's name: React Native passes it back in `onAccessibilityAction`. */
export const SHOW_MENU_ACTION = 'showMenu';

export interface AccessibilityActionProps {
  accessibilityActions?: ReadonlyArray<AccessibilityActionInfo>;
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
  /** VoiceOver's double-tap on iOS (the new architecture reaches only this): set beside a named `activate`. */
  onAccessibilityTap?: () => void;
}

/**
 * The element's own accessibility actions plus the nearest ContextMenu's "Show menu" (unchanged outside a ContextMenu).
 * `onActivate` is what a double-tap does: naming any action names the activation too, so double-tap still activates.
 * Wrap the element's children in `ContextMenuActionContext.Provider value={null}` (`provider`) so nested pressables
 * do not add it again.
 */
export function useContextMenuAccessibilityActions(
  own: AccessibilityActionProps & {onActivate?: () => void},
): AccessibilityActionProps & {
  provider: (children: React.ReactNode) => React.ReactNode;
} {
  const menu = React.useContext(ContextMenuActionContext);
  // A layout effect: the claim lands before the first paint, so on iOS the screen-reader More button never flashes.
  React.useLayoutEffect(() => (menu ? menu.claim() : undefined), [menu]);
  const provider = (children: React.ReactNode) =>
    menu ? (
      <ContextMenuActionContext.Provider value={null}>
        {children}
      </ContextMenuActionContext.Provider>
    ) : (
      children
    );
  const merged = menu ? mergeShowMenu(own, menu) : pick(own);
  // Naming `activate` means VoiceOver's double-tap must run it too (iOS calls only onAccessibilityTap).
  const namesActivate =
    merged.accessibilityActions?.some(action => action.name === 'activate') ===
    true;
  return {
    ...merged,
    ...(namesActivate && own.onActivate !== undefined
      ? {onAccessibilityTap: own.onActivate}
      : null),
    provider,
  };
}

function pick({
  accessibilityActions,
  onAccessibilityAction,
}: AccessibilityActionProps): AccessibilityActionProps {
  return {
    ...(accessibilityActions !== undefined ? {accessibilityActions} : null),
    ...(onAccessibilityAction !== undefined ? {onAccessibilityAction} : null),
  };
}

/** `own`'s actions with "Show menu" appended and the handler chained (own actions run unchanged). */
export function mergeShowMenu(
  own: AccessibilityActionProps & {onActivate?: () => void},
  menu: Pick<ContextMenuActionValue, 'label' | 'open'>,
): Required<
  Pick<
    AccessibilityActionProps,
    'accessibilityActions' | 'onAccessibilityAction'
  >
> {
  const ownActions = own.accessibilityActions ?? [];
  const hasActivate = ownActions.some(action => action.name === 'activate');
  const actions: AccessibilityActionInfo[] = [
    ...ownActions,
    ...(hasActivate || own.onActivate === undefined
      ? []
      : [{name: 'activate'}]),
    {name: SHOW_MENU_ACTION, label: menu.label},
  ];
  return {
    accessibilityActions: actions,
    onAccessibilityAction: (event: AccessibilityActionEvent) => {
      if (event.nativeEvent.actionName === SHOW_MENU_ACTION) {
        menu.open();
        return;
      }
      if (own.onAccessibilityAction) {
        own.onAccessibilityAction(event);
      } else if (event.nativeEvent.actionName === 'activate') {
        own.onActivate?.();
      }
    },
  };
}

/**
 * Whether the touch now ending opened the nearest drawn ContextMenu by a hold: the release of that touch must not also
 * press what is under the finger (iOS's system menu swallows it). ContextMenu guards its single child's onPress/onClick
 * itself; a pressable deeper inside an app's cell guards its own handler with useContextMenuPressScope (React Native's
 * responder system gives an ancestor no event to take a stationary finger's touch from a descendant, so the release
 * always reaches the descendant).
 */
export const ContextMenuPressContext = React.createContext<{
  held: () => boolean;
} | null>(null);
ContextMenuPressContext.displayName = 'AstryxContextMenuPressContext';

/** `guard(onPress)`: the handler, skipped for the release of a touch that opened the ContextMenu by a hold. */
export function useContextMenuPressScope(): {
  guard: <A extends unknown[]>(
    handler: ((...args: A) => void) | undefined,
  ) => ((...args: A) => void) | undefined;
} {
  const scope = React.useContext(ContextMenuPressContext);
  return React.useMemo(
    () => ({
      guard: <A extends unknown[]>(
        handler: ((...args: A) => void) | undefined,
      ) =>
        handler === undefined || scope === null
          ? handler
          : (...args: A) => {
              if (!scope.held()) {
                handler(...args);
              }
            },
    }),
    [scope],
  );
}
