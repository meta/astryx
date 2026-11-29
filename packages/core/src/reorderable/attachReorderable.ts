// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file attachReorderable.ts
 * @input A reorderable object's options, a container, the app's `items()`;
 *   List's reorder engine, hint and strings, and the shared announcer
 * @output `attachReorderable`, which reorders plain elements without a
 *   collection component, and its item and attachment types
 * @position Internal to the reorder; createReorderable's `attach` calls it.
 *   It reads `items()` at attach, at each click and each key outside a field
 *   that takes typing in the container, at each `start`, and after each move,
 *   and watches no mutations. Keyboard only, along the
 *   vertical axis. Importing it touches no DOM, so it is safe on the server.
 */

import {createElement} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import * as stylex from '@stylexjs/stylex';
import {
  announceInModal,
  announceMessage,
  enclosingModalDialog,
  modalRegion,
  unexposedMessages,
  type AnnouncePoliteness,
} from '../hooks/useAnnounce';
import {registerEnglishFallback} from '../i18n/englishFallback';
import {getResolve} from '../i18n/resolve';
import english from '../i18n/generated-english/reorderable/attachReorderable.generated';
import {
  ListReorderController,
  ListReorderModeHint,
  mountSession,
} from '../List/listReorderEngine';
import {reorderMessagesFrom} from '../List/reorderMessages';
import type {ListReorderOptions, ReorderRows} from '../List/listReorderContext';
import {markReorderHandle} from '../privateAttributes/listReorder.stylex';
import {FOCUSABLE_SELECTOR} from '../hooks/focusableSelector';
import {readAccessibleName} from '../utils/accessibleName';
import {isElement, isHTMLElement, isShadowRoot} from '../utils/nodeType';
import {isDisabledControl} from '../utils/pressDisabled';
import {takesTyping} from '../keyboard/keyboardHeight';
import {hasInteractiveAncestor} from '../hooks/useClickableContainer';
import {sharedSequence, sharedWeakSet} from '../utils/sharedRealm';
import {devWarn} from '../utils/devWarning';

registerEnglishFallback(english);

const styles = stylex.create({
  // Out of flow and sizeless: the hint itself is in the top layer.
  hintHost: {
    position: 'fixed',
    insetBlockStart: 0,
    insetInlineStart: 0,
    inlineSize: 0,
    blockSize: 0,
  },
});

/** The containers attached now, each to one controller. */
const attachedContainers = sharedWeakSet<HTMLElement>(
  'reorderable/attach-reorderable/attached',
  1,
);

/**
 * Whether `handle` can take a press in `container`: not disabled, not a field
 * that takes typing, and inside the container, where its listeners see the
 * press and the keys.
 */
function takesPress(handle: HTMLElement, container: HTMLElement): boolean {
  return (
    !isDisabledControl(handle) &&
    !takesTyping(handle) &&
    container.contains(handle)
  );
}

/** Whether `element` is a button, from this window or another one. */
function isButton(element: HTMLElement): boolean {
  return element.localName === 'button' && isHTMLElement(element);
}

/** One item of an attached container, in order. */
export interface ReorderableItem<
  TKey extends string | number = string | number,
> {
  /** The item's key, which its moves report. */
  readonly key: TKey;
  /** The item's element: the row that moves. */
  readonly element: HTMLElement;
  /** The element that drags the item and toggles its reorder mode. */
  readonly handle: HTMLElement;
}

/** What `attach` takes beside the container. */
export interface ReorderableAttachOptions<
  TKey extends string | number = string | number,
> {
  /** The container's items, in order. Read again after each move. */
  items: () => ReadonlyArray<ReorderableItem<TKey>>;
}

/** An attached container. */
export interface ReorderableAttachment {
  /**
   * Ends any reorder mode in progress, calling nothing, and removes every
   * listener, element and attribute `attach` added, except the page's shared live regions, which other components announce through too, and a dialog live region that another component's message is in or waiting for.
   */
  detach(): void;
}

/** The attributes `attach` writes on a handle, put back by `detach`. */
const HANDLE_ATTRIBUTES = [
  'role',
  'tabindex',
  'aria-pressed',
  'aria-label',
] as const;

interface WiredHandle {
  readonly key: string | number;
  readonly element: HTMLElement;
  readonly name: string;
  readonly hadStyle: boolean;
  readonly unwire: () => void;
}

const nextHintId = sharedSequence('reorderable/attach-reorderable/hint-id', 1);

/**
 * A wired handle's own naming: the `aria-label` and `aria-labelledby` it
 * has apart from `attach`, and the label `attach` last wrote.
 */
interface OwnNaming {
  label: string | null;
  labelledBy: string | null;
  written: string | null;
}

/**
 * The name announcements and the handle give an item: the element's
 * accessible name, with its handle left out. An item that is its own handle
 * is read with its own naming, not with the label `attach` wrote.
 */
function nameOf(
  item: ReorderableItem,
  naming: WeakMap<HTMLElement, OwnNaming>,
): string {
  const own = item.handle === item.element ? naming.get(item.element) : null;
  if (own == null) {
    return readAccessibleName(item.element, {exclude: item.handle}) ?? '';
  }
  const copy = item.element.cloneNode(true) as HTMLElement;
  for (const [name, value] of [
    ['aria-label', own.label],
    ['aria-labelledby', own.labelledBy],
  ] as const) {
    if (value == null) {
      copy.removeAttribute(name);
    } else {
      copy.setAttribute(name, value);
    }
  }
  return readAccessibleName(copy) ?? '';
}

/**
 * What an item's name is read from: its markup, and the markup of each
 * element that the item, or an element inside it, names in `aria-labelledby`.
 * The name is read again only when this changes.
 */
function nameSource(item: ReorderableItem, own: OwnNaming | null): string {
  const parts = [item.element.outerHTML, own?.label, own?.labelledBy];
  const labelled = [
    item.element,
    ...item.element.querySelectorAll('[aria-labelledby]'),
  ];
  for (const element of labelled) {
    for (const id of (element.getAttribute('aria-labelledby') ?? '').split(
      /\s+/,
    )) {
      if (id !== '') {
        parts.push(element.ownerDocument.getElementById(id)?.outerHTML);
      }
    }
  }
  return parts.map(part => part ?? '\u0001').join('\u0000');
}

/** Removes the empty style the hint's anchor leaves on a handle that had none. */
function dropEmptyStyle(handle: HTMLElement, hadStyle: boolean): void {
  if (!hadStyle && handle.getAttribute('style') === '') {
    handle.removeAttribute('style');
  }
}

/** Puts back the attributes `attach` set on an element. */
function snapshot(element: Element, names: ReadonlyArray<string>): () => void {
  const saved = names.map(name => [name, element.getAttribute(name)] as const);
  return () => {
    for (const [name, value] of saved) {
      if (value == null) {
        element.removeAttribute(name);
      } else {
        element.setAttribute(name, value);
      }
    }
  };
}

/**
 * A controller that reads the app's items again before `start` and before a
 * move's end-of-task fallback.
 */
class AttachedController extends ListReorderController {
  beforeStart: () => void = () => {};
  settle: () => void = () => {};

  startByKey(key: string | number): boolean {
    this.beforeStart();
    return super.startByKey(key);
  }

  protected beforeFallback(): void {
    this.settle();
  }
}

/**
 * Reorders the items of `container`, plain elements an app renders, with
 * List's reorder mode. `options` is the reorderable object's.
 */
export function attachReorderable(
  options: ListReorderOptions,
  container: HTMLElement,
  {items}: ReorderableAttachOptions,
): ReorderableAttachment {
  // A second attachment would add a second controller, and one key could
  // then report two moves.
  if (attachedContainers.has(container)) {
    devWarn(
      'createReorderable',
      '`attach` was called on a container that is already attached; ' +
        'detach it first. This call does nothing.',
    );
    return {detach: () => {}};
  }
  // `closest()` stops at a shadow root, so the instructions and the hint
  // would land where the handles and a modal dialog cannot reach them.
  if (isShadowRoot(container.getRootNode())) {
    devWarn(
      'createReorderable',
      '`attach` does not support a container inside a shadow root. ' +
        'This call does nothing.',
    );
    return {detach: () => {}};
  }
  // The body is where the owned elements go when nothing nearer holds them,
  // so a body container would gain them.
  if (container === container.ownerDocument.body) {
    devWarn(
      'createReorderable',
      '`attach` does not support the document body as a container. ' +
        'This call does nothing.',
    );
    return {detach: () => {}};
  }
  attachedContainers.add(container);
  const doc = container.ownerDocument;
  const t = getResolve('en', {});
  const hintId = `astryx-reorder-attach-hint-${nextHintId()}`;
  const wired = new Map<HTMLElement, WiredHandle>();
  const styleAtFirstWiring = new WeakMap<HTMLElement, boolean>();
  // Each wired handle's own naming, apart from what `attach` writes.
  const naming = new WeakMap<HTMLElement, OwnNaming>();
  // Every item's name, a fixed one's too: a refusal names it.
  const named = new Map<HTMLElement, {name: string; release: () => void}>();
  // The last name read for each element, with what it was read from, so a
  // read whose item did not change copies no element.
  const nameCache = new WeakMap<
    HTMLElement,
    {source: string; readonly handle: unknown; readonly name: string}
  >();
  const cachedName = (item: ReorderableItem): string => {
    const own =
      item.handle === item.element ? (naming.get(item.element) ?? null) : null;
    const source = nameSource(item, own);
    const hit = nameCache.get(item.element);
    if (hit != null && hit.source === source && hit.handle === item.handle) {
      return hit.name;
    }
    const name = isHTMLElement(item.handle)
      ? nameOf(item, naming)
      : (readAccessibleName(item.element) ?? '');
    nameCache.set(item.element, {source, handle: item.handle, name});
    return name;
  };
  // The attributes `attach` writes on a handle change its item's markup but
  // not its name.
  const keepNameSource = (item: ReorderableItem) => {
    const hit = nameCache.get(item.element);
    if (hit != null) {
      const own =
        item.handle === item.element
          ? (naming.get(item.element) ?? null)
          : null;
      hit.source = nameSource(item, own);
    }
  };
  let detached = false;

  // The app's items in order. A keyless item keeps its place in the order,
  // so each move's index counts it, but it gets no handle.
  const readRows = (): ReadonlyArray<HTMLElement> =>
    items()
      .map(item => item.element)
      .filter(isHTMLElement);

  const rows: ReorderRows = {
    read: () => [...readRows()],
    holds: element => readRows().includes(element as HTMLElement),
  };
  const controller = new AttachedController(() => container, hintId, rows);
  const containerAttributes = (['class', 'style'] as const).map(
    name => [name, container.hasAttribute(name)] as const,
  );

  // The handles' instructions, which every handle's description names.
  const instructions = doc.createElement('span');
  instructions.id = hintId;
  instructions.hidden = true;
  instructions.textContent = t('@astryx.list.reorderHintKeyboard', {});
  // The owned elements stay out of the container: a list holds only its
  // items, and an editable container would take them as content. A modal
  // dialog makes everything outside it inert, and the theme scope themes the
  // hint.
  const ownedParentOf = (): HTMLElement =>
    (container.matches('dialog') ? container : null) ??
    container.parentElement?.closest<HTMLElement>('dialog') ??
    container.parentElement?.closest<HTMLElement>('[data-astryx-theme]') ??
    doc.body;
  // This picks the parent again at each `items()` read. A container attached
  // before insertion gets its place at the first read after it.
  const placeInstructions = () => {
    const parent = ownedParentOf();
    if (instructions.parentNode !== parent) {
      parent.append(instructions);
    }
  };
  placeInstructions();

  // The dialog live regions an announcement of this attachment made, each
  // with every message it wrote there; `detach` removes them. A region the
  // dialog already had stays.
  const addedRegions = new Map<HTMLElement, Set<string>>();
  const announce = (message: string, politeness?: AnnouncePoliteness) => {
    if (message === '') {
      return;
    }
    const dialog = enclosingModalDialog(container);
    const urgency = politeness ?? 'polite';
    if (dialog != null) {
      const before = modalRegion(dialog, urgency);
      announceInModal(dialog, message, urgency);
      const after = modalRegion(dialog, urgency);
      if (after != null && (before == null || addedRegions.has(after))) {
        const written = addedRegions.get(after) ?? new Set<string>();
        written.add(message);
        addedRegions.set(after, written);
      }
    } else {
      announceMessage(message, urgency);
    }
  };

  // Reads the items again: wires each new handle, and puts back each one
  // that left or can no longer move. A replaced handle in reorder mode
  // hands the mode to the new one.
  let warnedShadowRoot = false;
  const sync = () => {
    if (detached) {
      return;
    }
    // `attach` refuses a container that moves into a shadow root later too.
    // Its handles stay unwired until it leaves.
    const inShadowRoot = isShadowRoot(container.getRootNode());
    if (inShadowRoot && !warnedShadowRoot) {
      warnedShadowRoot = true;
      devWarn(
        'createReorderable',
        '`attach` does not support a container inside a shadow root. ' +
          'Its handles stay unwired while it is there.',
      );
    }
    if (!inShadowRoot) {
      placeInstructions();
    }
    const modeHandle = controller.modeTarget;
    const modeKey = modeHandle == null ? undefined : wired.get(modeHandle)?.key;
    const current = new Map<HTMLElement, ReorderableItem>();
    const present = new Set<HTMLElement>();
    // Every row gets its name, a keyless one too: a neighbour's announcement
    // names it. Only an item with a key and a handle is wired.
    const read = items();
    for (const item of read) {
      if (!isHTMLElement(item.element)) {
        continue;
      }
      present.add(item.element);
      const hasHandle = isHTMLElement(item.handle);
      const name = cachedName(item);
      const entry = named.get(item.element);
      if (entry == null || entry.name !== name) {
        entry?.release();
        named.set(item.element, {
          name,
          release: controller.registerName(item.element, name),
        });
      }
      if (
        item.key != null &&
        hasHandle &&
        options.isReorderable?.(item.key) !== false &&
        !inShadowRoot &&
        isHTMLElement(item.element) &&
        item.element.contains(item.handle) &&
        takesPress(item.handle, container)
      ) {
        current.set(item.handle, item);
      }
    }
    for (const [element, entry] of named) {
      if (!present.has(element)) {
        entry.release();
        named.delete(element);
      }
    }
    for (const [handle, entry] of wired) {
      const item = current.get(handle);
      if (
        item == null ||
        item.key !== entry.key ||
        item.element !== entry.element
      ) {
        entry.unwire();
        wired.delete(handle);
      }
    }
    current.forEach((item, handle) => {
      if (!wired.has(handle)) {
        wired.set(handle, wire(item));
      } else {
        relabel(item);
      }
    });
    if (
      modeKey != null &&
      controller.modeTarget == null &&
      [...wired.values()].some(entry => entry.key === modeKey)
    ) {
      controller.startByKey(modeKey);
    }
    for (const item of read) {
      if (isHTMLElement(item.element)) {
        keepNameSource(item);
      }
    }
  };

  // The handle's name: "Reorder" and the item's name, or its place when it
  // has none. Set again at each read, so it follows a rename and a move.
  const relabel = (item: ReorderableItem) => {
    const own = naming.get(item.handle);
    if (own != null) {
      // A label or a labelledby the app set since the last write is the
      // handle's own now. A labelledby would hide the label `attach` writes,
      // so it is kept aside while the handle is wired.
      const label = item.handle.getAttribute('aria-label');
      if (label !== own.written) {
        own.label = label;
      }
      const labelledBy = item.handle.getAttribute('aria-labelledby');
      if (labelledBy != null) {
        own.labelledBy = labelledBy;
        item.handle.removeAttribute('aria-labelledby');
      }
    }
    const name = cachedName(item);
    const label =
      name === ''
        ? t('@astryx.list.reorderHandleAt', {
            position: readRows().indexOf(item.element) + 1,
          })
        : t('@astryx.list.reorderHandle', {label: name});
    if (item.handle.getAttribute('aria-label') !== label) {
      item.handle.setAttribute('aria-label', label);
    }
    if (own != null) {
      own.written = label;
    }
  };

  const wire = (item: ReorderableItem): WiredHandle => {
    const {handle, element, key} = item;
    const restore = snapshot(handle, HANDLE_ATTRIBUTES);
    // A handle wired again in reorder mode still holds the hint's anchor, so
    // its style is read only at its first wiring.
    if (!styleAtFirstWiring.has(handle)) {
      styleAtFirstWiring.set(handle, handle.hasAttribute('style'));
    }
    const hadStyle = styleAtFirstWiring.get(handle) === true;
    naming.set(handle, {
      label: handle.getAttribute('aria-label'),
      labelledBy: handle.getAttribute('aria-labelledby'),
      written: null,
    });
    const unmark = markReorderHandle(handle);
    const name = cachedName(item);
    if (name === '') {
      devWarn(
        'createReorderable',
        `\`attach\`: item ${String(key)} has no accessible name or text, ` +
          'so its handle and its moves are announced by position.',
      );
    }
    if (!isButton(handle)) {
      handle.setAttribute('role', 'button');
    }
    if (!handle.matches(FOCUSABLE_SELECTOR) || handle.tabIndex < 0) {
      handle.setAttribute('tabindex', '0');
    }
    handle.setAttribute('aria-pressed', 'false');
    relabel(item);
    const describedBy = handle.getAttribute('aria-describedby');
    handle.setAttribute(
      'aria-describedby',
      describedBy == null ? hintId : `${describedBy} ${hintId}`,
    );
    const releaseKey = controller.registerHandle(handle, key);
    return {
      key,
      element,
      name,
      hadStyle,
      unwire: () => {
        const own = naming.get(handle);
        naming.delete(handle);
        releaseKey();
        controller.release(handle);
        unmark();
        restore();
        dropEmptyStyle(handle, hadStyle);
        // The hint lets go of the anchor two microtasks after `release`. Its
        // root commits in the first, and the layer drops the anchor name in
        // the second.
        queueMicrotask(() =>
          queueMicrotask(() => {
            dropEmptyStyle(handle, hadStyle);
            if (!wired.has(handle)) {
              styleAtFirstWiring.delete(handle);
            }
          }),
        );
        // Take back only the hint, so the description the app set since
        // stays.
        const description = (handle.getAttribute('aria-describedby') ?? '')
          .split(/\s+/)
          .filter(id => id !== '' && id !== hintId)
          .join(' ');
        if (description === '') {
          handle.removeAttribute('aria-describedby');
        } else {
          handle.setAttribute('aria-describedby', description);
        }
        // The handle's own naming as it is now, not as it was at wiring.
        if (own != null) {
          for (const [name, value] of [
            ['aria-label', own.label],
            ['aria-labelledby', own.labelledBy],
          ] as const) {
            if (value == null) {
              handle.removeAttribute(name);
            } else {
              handle.setAttribute(name, value);
            }
          }
        }
      },
    };
  };

  // The handle `target` is in, if it is one of this container's.
  const handleOf = (target: EventTarget | null): HTMLElement | null => {
    if (!isElement(target)) {
      return null;
    }
    for (const handle of wired.keys()) {
      if (handle.contains(target)) {
        return handle;
      }
    }
    return null;
  };

  // Reorder mode's look, set at its first use: the container takes the
  // insertion line's style, and the hint mounts. The controller positions
  // the container for the line while the mode lasts.
  let restoreContainer: (() => void) | null = null;
  let hintRoot: Root | null = null;
  let hintHost: HTMLElement | null = null;
  const prepareMode = () => {
    if (restoreContainer == null) {
      // Only the tokens this adds come off again: the app may change the
      // container's classes while it is attached.
      const {className} = stylex.props(controller.listStyle);
      const added = (className ?? '')
        .split(/\s+/)
        .filter(token => token !== '' && !container.classList.contains(token));
      container.classList.add(...added);
      restoreContainer = () => container.classList.remove(...added);
    }
    if (hintRoot == null) {
      hintHost = doc.createElement('div');
      hintHost.className = stylex.props(styles.hintHost).className ?? '';
      hintRoot = createRoot(hintHost);
      hintRoot.render(createElement(ListReorderModeHint, {controller}));
    }
    // The container can move, into a modal dialog for one, between modes.
    const hintParent = ownedParentOf();
    if (hintHost != null && hintHost.parentNode !== hintParent) {
      hintParent.append(hintHost);
    }
    // The host sits outside the container's direction region. So it takes
    // the container's direction each time the mode starts. The hint's
    // buttons then mirror as List's hint does.
    if (hintHost != null) {
      hintHost.dir = container.matches(':dir(rtl)') ? 'rtl' : 'ltr';
    }
  };

  const unsubscribeMode = controller.subscribeMode(() => {
    const target = controller.modeTarget;
    if (target != null) {
      prepareMode();
    }
    for (const handle of wired.keys()) {
      handle.setAttribute('aria-pressed', String(handle === target));
    }
  });

  controller.configure({
    options: {
      onReorder: move => {
        options.onReorder(move);
        // The app applies the move by the end of this task; a React app's
        // flush is queued before this check.
        queueMicrotask(settle);
      },
      isReorderable: options.isReorderable,
      startedBy: options.startedBy ?? options,
    },
    announce,
    messages: {
      ...reorderMessagesFrom(t),
      notMoved: label => t('@astryx.list.reorderNotMoved', {label}),
    },
    presentation: 'theme',
  });
  // Reads the items after a move: a move that landed commits, and its row's
  // new handle takes the mode.
  const settle = () => {
    if (detached) {
      return;
    }
    sync();
    controller.commit();
  };
  controller.beforeStart = sync;
  controller.settle = settle;
  const unmount = mountSession(options.startedBy ?? options, controller);

  const onClick = (event: MouseEvent) => {
    sync();
    const handle = handleOf(event.target);
    // A click on a control inside an item that is its own handle, such as
    // the click a checkbox's Space fires, belongs to that control.
    if (handle != null && isElement(event.target) && event.target !== handle) {
      const inner = event.target.closest(`${FOCUSABLE_SELECTOR},[tabindex]`);
      if (
        (inner != null && inner !== handle && handle.contains(inner)) ||
        takesTyping(event.target) ||
        hasInteractiveAncestor(event.target, handle)
      ) {
        return;
      }
    }
    if (handle != null && !controller.takeDrag(handle)) {
      controller.toggleMode(handle);
    }
  };
  const onKeyDown = (event: KeyboardEvent) => {
    // Typing in a field that takes typing reaches the field and reads nothing.
    if (takesTyping(isElement(event.target) ? event.target : null)) {
      return;
    }
    sync();
    const handle = handleOf(event.target);
    // A key on a control inside an item that is its own handle belongs to
    // that control.
    if (handle == null || event.target !== handle) {
      return;
    }
    // A handle that is not a button takes a button's Space and Enter.
    if (
      !isButton(handle) &&
      (event.key === 'Enter' || event.key === ' ') &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey
    ) {
      event.preventDefault();
      controller.toggleMode(handle);
      return;
    }
    controller.keyDown(handle, event);
  };
  const onFocusOut = (event: FocusEvent) => {
    const handle = handleOf(event.target);
    if (handle != null) {
      controller.blur(handle, event.relatedTarget);
    }
  };
  container.addEventListener('click', onClick);
  container.addEventListener('keydown', onKeyDown);
  container.addEventListener('focusout', onFocusOut);

  sync();

  return {
    detach: () => {
      if (detached) {
        return;
      }
      detached = true;
      attachedContainers.delete(container);
      container.removeEventListener('click', onClick);
      container.removeEventListener('keydown', onKeyDown);
      container.removeEventListener('focusout', onFocusOut);
      unmount();
      controller.dispose();
      unsubscribeMode();
      const handles = [...wired].map(
        ([handle, entry]) => [handle, entry.hadStyle] as const,
      );
      for (const entry of wired.values()) {
        entry.unwire();
      }
      wired.clear();
      for (const entry of named.values()) {
        entry.release();
      }
      named.clear();
      const root = hintRoot;
      const host = hintHost;
      hintRoot = null;
      hintHost = null;
      // A React app may detach while it renders (a ref callback's cleanup),
      // and a root cannot unmount synchronously then.
      host?.setAttribute('hidden', '');
      queueMicrotask(() => {
        root?.unmount();
        host?.remove();
        // The hint lets go of its handle's anchor as it unmounts.
        for (const [handle, hadStyle] of handles) {
          dropEmptyStyle(handle, hadStyle);
        }
      });
      instructions.remove();
      // The dialog shares its region: another component's message in it, or
      // waiting for its frame, keeps it.
      for (const [region, written] of addedRegions) {
        // The shared writer joins the messages of one frame, so the text can
        // hold several of ours.
        let rest = region.textContent ?? '';
        for (const message of written) {
          rest = rest.split(message).join('');
        }
        const othersWaiting = unexposedMessages(region).some(
          words => !written.has(words),
        );
        if (rest.trim() === '' && !othersWaiting) {
          region.remove();
        }
      }
      addedRegions.clear();
      restoreContainer?.();
      restoreContainer = null;
      // Taking off what `attach` added can leave an empty attribute the
      // container did not have.
      for (const [name, had] of containerAttributes) {
        if (!had && container.getAttribute(name) === '') {
          container.removeAttribute(name);
        }
      }
    },
  };
}
