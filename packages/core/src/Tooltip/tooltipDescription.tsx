// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file tooltipDescription.tsx
 * @input A description id and the tooltip content
 * @output Exports `TooltipDescription`, the trigger's hidden description
 *   before the tooltip's layer first mounts
 * @position Loads with the trigger: useTooltip renders it before the layer
 *   code loads, and the layer renders it until the layer first mounts.
 */

import {
  Fragment,
  isValidElement,
  use,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {createPortal} from 'react-dom';
import {getNodeText} from '../utils/getNodeText';
import {createStore, type SharedStore} from '../utils/sharedRealm';
import {TooltipDescribesContext} from './tooltipPresentInterest';
import {tooltipDescriptionProps} from '../privateAttributes/tooltipDescription.stylex';

/**
 * The trigger's description until the layer first mounts: a hidden copy of
 * the tooltip text (the `hidden` attribute). `aria-describedby` reads a hidden
 * node it names directly, and browse mode skips it. It is a sibling after the
 * trigger, never inside it, and the commit that mounts the layer removes it.
 * Group rules that find the last member (ButtonGroup's trailing radius) skip
 * it. A Core component that renders the
 * tooltip under `TooltipDescribesContext` `false` gets none.
 */
export function TooltipDescription({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}): ReactNode {
  const describes = use(TooltipDescribesContext);
  // The host span reaches render through a store, so no DOM node is in
  // state.
  const [hostStore] = useState(createHostStore);
  const host = useSyncExternalStore(
    hostStore.subscribe,
    hostStore.get,
    readNoHost,
  );
  if (!describes) {
    return null;
  }
  if (!hasComponent(children)) {
    return (
      <span id={id} hidden {...tooltipDescriptionProps}>
        {getNodeText(children)}
      </span>
    );
  }
  // Content that holds a component renders as it is, so its text reaches the
  // description. Its markup can hold a block, which must not sit in an
  // enclosing paragraph. So the copy starts empty, server markup included,
  // and the client renders the content into it through a portal.
  return (
    <span ref={hostStore.set} id={id} hidden {...tooltipDescriptionProps}>
      {host != null ? createPortal(children, host) : null}
    </span>
  );
}

const readNoHost = (): HTMLElement | null => null;

/** A store for the element a description renders its content into. */
const createHostStore = (): SharedStore<HTMLElement | null> =>
  createStore<HTMLElement | null>(null);

/**
 * Whether tooltip content holds a component element, whose text only its own
 * rendering knows.
 */
function hasComponent(node: ReactNode): boolean {
  if (Array.isArray(node)) {
    return node.some(hasComponent);
  }
  if (!isValidElement(node)) {
    return false;
  }
  if (typeof node.type !== 'string' && node.type !== Fragment) {
    return true;
  }
  return hasComponent((node.props as {children?: ReactNode}).children);
}
