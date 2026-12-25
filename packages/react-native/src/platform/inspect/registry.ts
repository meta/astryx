// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The component inspector's registry (docs/showcase/inspector.md): which public library components are mounted, each
 * as `{id, name, ref, parentId}`, so an app's overlay can measure and label them. Lab code: not a support claim.
 *
 * - Recording happens only while an InspectProvider is active (`useInspectable`); an absent or idle provider records
 *   nothing.
 * - One registration per component instance (the hook keeps it in a ref), so ids are stable across re-renders.
 * - A component's root is reached through its base props: while recording, `useInspectable(name, base)` tags the
 *   component's base-props object (a hidden key on the fresh rest object; a WeakMap entry for a frozen props object)
 *   and `baseTargetProps(base)` — which every component spreads on its base target — puts the registration's callback
 *   ref on that host. A host that carries its own ref merges the two with `withInspectRef`.
 * - Delegation: a component that hands its base props on to another public component (`<Item {...base} />`) has no host
 *   of its own; the tag travels with the spread, the inner component's hook links the outer registration to itself, and
 *   the outer one is drawn on the inner one's host (outer first: `SelectorOption` › `Item`).
 * - `useInspectable(name, refObject)`: the root is a ref the component already holds. `INSPECT_NO_HOST`: the component
 *   draws no view of its own (a context provider); it is never listed.
 * - `parentId`: along a delegation chain, the outer registration; otherwise the nearest ancestor host holding a
 *   registration, read from the host tree (React Native's DOM node API, `parentNode`).
 * - Liveness: the callback ref sets and clears the host as React attaches and detaches it; a registration that resolves
 *   to no host for a while (an unmounted delegating component, a closed dialog) is dropped and comes back when it
 *   renders again.
 */
import type React from 'react';

/** A host instance as the inspector reads it (React Native's element; Jest's node mock). */
export interface InspectHost {
  measureInWindow?: (
    callback: (x: number, y: number, width: number, height: number) => void,
  ) => void;
  /** React Native's DOM node API: the parent host. */
  readonly parentNode?: unknown;
  /** React Native's DOM node API: false once the host left the tree. */
  readonly isConnected?: boolean;
}

/** One registration, as the registry lists it. */
export interface InspectRegistration {
  /** Stable for one component instance. */
  readonly id: number;
  /** The public component's name (a manifest or library-addition name). */
  readonly name: string;
  /** The host the component is drawn on (its base target, or the component it delegates to). */
  readonly ref: {readonly current: InspectHost | null};
  /** The enclosing registration, or null at the top. */
  readonly parentId: number | null;
  /** The `variant` and `size` props as the component holds them (after its own defaults), when it has them. */
  readonly variant?: string;
  readonly size?: string;
}

/** What `useInspectable` accepts: the component's base props (the usual path), a ref object to its root host, or `INSPECT_NO_HOST`. */
export type InspectTarget = object;

/** A key prop value the registry keeps (strings, numbers and booleans are kept as text; anything else is dropped). */
export type InspectPropValue = unknown;

/** The target of a component that draws no view of its own (a context provider): never listed. */
export const INSPECT_NO_HOST: object = Object.freeze({});

export interface InspectRegistry {
  /** Called during render by `useInspectable` while the provider is active; `slot` is the component's own ref. */
  note(
    slot: {current: unknown},
    target: InspectTarget,
    name: string,
    variant?: InspectPropValue,
    size?: InspectPropValue,
  ): void;
  /** The live registrations, outer before inner, each with its host and parent resolved. */
  list(): InspectRegistration[];
  /** Notified (batched, after the commit) when a registration's host is attached or detached. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
  /** Forgets every registration (the provider calls it when it goes idle). */
  clear(): void;
}

interface Instance {
  readonly id: number;
  readonly tag: number;
  readonly epoch: number;
  readonly registry: InspectRegistry;
  readonly callback: (node: unknown) => void;
  name: string;
  variant: string | undefined;
  size: string | undefined;
  host: InspectHost | null;
  refTarget: {current: unknown} | null;
  /** The public component this one handed its base props to. */
  next: Instance | null;
  /** The component this one received a tag from (its delegating outer component). */
  outer: Instance | null;
  notedAt: number;
}

/**
 * The hidden key the tag travels under on a base-props object (copied by spreads and rest, so delegation works). Its
 * value is a number (an index into TAGGED), so a spread that reaches a host view carries nothing a view could choke on.
 */
const KEY = '__astryxInspect';
/** Tag number → instance, for every live registration of every registry. */
const TAGGED = new Map<number, Instance>();
let nextTag = 1;
/** Frozen base-props objects (a component's whole `props`) → their tag. */
const FROZEN_TAGS = new WeakMap<object, Instance>();
/** Active registries in the process; `baseTargetProps` reads tags only while there is one. */
let activeCount = 0;

/** @internal Live registrations across every registry in the process (tests: nothing outlives its provider). */
export function liveTagCount(): number {
  return TAGGED.size;
}

/** @internal The provider counts itself while active, so `baseTargetProps` costs one compare otherwise. */
export function setRegistryActive(isActive: boolean): void {
  activeCount = Math.max(0, activeCount + (isActive ? 1 : -1));
}

function tagOf(props: object): Instance | undefined {
  const tagged = (props as Record<string, unknown>)[KEY];
  return typeof tagged === 'number'
    ? TAGGED.get(tagged)
    : FROZEN_TAGS.get(props);
}

/**
 * @internal The inspector's callback ref for a component's base props, if `useInspectable` tagged them this render.
 * `baseTargetProps` calls it; a no-op unless an inspector is active.
 */
export function inspectRefFor(
  props: object,
): ((node: unknown) => void) | undefined {
  return activeCount === 0 ? undefined : tagOf(props)?.callback;
}

/**
 * A private frame that rebuilds its base props from `id` and `isHidden` (dropping the rest) passes the props it
 * received as `from`: the inspector's tag, if any, is carried onto `to`, which is returned. A no-op unless recording.
 */
export function carryInspect<T extends object>(from: object, to: T): T {
  if (activeCount === 0) {
    return to;
  }
  const tag = (from as Record<string, unknown>)[KEY];
  if (typeof tag === 'number') {
    Object.defineProperty(to, KEY, {
      value: tag,
      enumerable: true,
      configurable: true,
      writable: true,
    });
  } else {
    const frozen = FROZEN_TAGS.get(from);
    if (frozen) {
      FROZEN_TAGS.set(to, frozen);
    }
  }
  return to;
}

/**
 * A public component that hands its whole (frozen, in development) `props` on to a private body (`<Body {...props} />`):
 * spread `inspectProps(props)` instead, so the inspector's tag travels with the copy. Returns `props` itself unless
 * recording.
 */
export function inspectProps<T extends object>(props: T): T {
  if (activeCount === 0) {
    return props;
  }
  const tag = tagOf(props);
  return tag ? ({...props, [KEY]: tag.tag} as T) : props;
}

const NO_TAG: Readonly<Record<string, never>> = Object.freeze({});

/**
 * The inspector's tag alone, to spread on a private body that receives its props one by one
 * (`<Sheet {...inspectTag(props)} label={props.label} … />`). An empty constant unless recording.
 */
export function inspectTag(props: object): Readonly<Record<string, unknown>> {
  if (activeCount === 0) {
    return NO_TAG;
  }
  const tag = tagOf(props);
  return tag ? {[KEY]: tag.tag} : NO_TAG;
}

function assignRef<T>(ref: React.Ref<T> | undefined, node: T | null): void {
  if (typeof ref === 'function') {
    ref(node);
  } else if (ref) {
    (ref as React.RefObject<T | null>).current = node;
  }
}

/**
 * A host that already has a ref of its own and also spreads `baseTargetProps(...)`: pass the spread props (or the base
 * props) and the own ref, and put the result as the host's `ref` after the spread. Returns `own` unchanged when no
 * inspector is recording this component (no allocation); otherwise a ref that feeds both.
 */
export function withInspectRef<T>(
  props: object,
  own: React.Ref<T>,
): React.Ref<T>;
export function withInspectRef<T>(
  props: object,
  own: React.Ref<T> | undefined,
): React.Ref<T> | undefined;
export function withInspectRef<T>(
  props: object,
  own: React.Ref<T> | undefined,
): React.Ref<T> | undefined {
  if (activeCount === 0) {
    return own;
  }
  const inspect = (props as {ref?: unknown}).ref ?? tagOf(props)?.callback;
  if (typeof inspect !== 'function' || inspect === own) {
    return own;
  }
  return (node: T | null) => {
    assignRef(own, node);
    (inspect as (node: unknown) => void)(node);
  };
}

const propText = (value: InspectPropValue): string | undefined =>
  typeof value === 'string'
    ? value
    : typeof value === 'number' || typeof value === 'boolean'
      ? String(value)
      : undefined;

function isRefObject(target: object): target is {current: unknown} {
  return 'current' in target && Object.keys(target).length === 1;
}

const isHost = (node: unknown): node is InspectHost =>
  node !== null &&
  typeof node === 'object' &&
  (node as InspectHost).isConnected !== false;

/** A registration that resolves to no host for this long is dropped (it unmounted, or draws nothing now). */
const UNRESOLVED_GRACE_MS = 2000;

let epochs = 0;

export function createInspectRegistry(): InspectRegistry {
  let epoch = (epochs += 1);
  const all = new Set<Instance>();
  const listeners = new Set<() => void>();
  let nextId = 1;
  let scheduled = false;

  const notify = () => {
    if (scheduled || listeners.size === 0) {
      return;
    }
    scheduled = true;
    // After the commit that attached or detached the hosts.
    setTimeout(() => {
      scheduled = false;
      for (const listener of [...listeners]) {
        listener();
      }
    }, 0);
  };

  const resolve = (instance: Instance): InspectHost | null => {
    let current: Instance | null = instance;
    for (let depth = 0; current && depth < 64; depth += 1) {
      if (isHost(current.host)) {
        return current.host;
      }
      const fromRef = current.refTarget?.current;
      if (isHost(fromRef)) {
        return fromRef;
      }
      current = current.next;
    }
    return null;
  };

  const registry: InspectRegistry = {
    note(slot, target, name, variant, size) {
      if (target === INSPECT_NO_HOST) {
        return;
      }
      let instance = slot.current as Instance | null;
      if (
        !instance ||
        instance.registry !== registry ||
        instance.epoch !== epoch
      ) {
        const created: Instance = {
          id: nextId,
          tag: nextTag,
          epoch,
          registry,
          name,
          variant: undefined,
          size: undefined,
          host: null,
          refTarget: null,
          next: null,
          outer: null,
          notedAt: 0,
          callback: node => {
            created.host =
              node !== null && typeof node === 'object'
                ? (node as InspectHost)
                : null;
            notify();
          },
        };
        nextId += 1;
        nextTag += 1;
        TAGGED.set(created.tag, created);
        instance = created;
        slot.current = created;
      }
      all.add(instance);
      instance.name = name;
      instance.variant = propText(variant);
      instance.size = propText(size);
      instance.notedAt = Date.now();
      if (isRefObject(target)) {
        instance.refTarget = target;
        return;
      }
      // An outer public component handed these base props on: it is drawn on this one's host.
      const outer = tagOf(target);
      if (outer && outer !== instance && outer.registry === registry) {
        outer.next = instance;
        instance.outer = outer;
      }
      if (Object.isFrozen(target) || !Object.isExtensible(target)) {
        FROZEN_TAGS.set(target, instance);
      } else {
        Object.defineProperty(target, KEY, {
          value: instance.tag,
          enumerable: true,
          configurable: true,
          writable: true,
        });
      }
    },
    list() {
      const now = Date.now();
      const resolved: Array<{instance: Instance; host: InspectHost}> = [];
      for (const instance of all) {
        const host = resolve(instance);
        if (host) {
          resolved.push({instance, host});
        } else if (now - instance.notedAt > UNRESOLVED_GRACE_MS) {
          all.delete(instance);
          TAGGED.delete(instance.tag);
        }
      }
      resolved.sort((a, b) => a.instance.id - b.instance.id);
      const byHost = new Map<object, Instance[]>();
      for (const {instance, host} of resolved) {
        const holders = byHost.get(host);
        if (holders) {
          holders.push(instance);
        } else {
          byHost.set(host, [instance]);
        }
      }
      const liveIds = new Set(resolved.map(({instance}) => instance.id));
      return resolved.map(({instance, host}) => {
        let parentId: number | null = null;
        if (
          instance.outer &&
          liveIds.has(instance.outer.id) &&
          resolve(instance.outer) === host
        ) {
          parentId = instance.outer.id;
        } else {
          const holders = byHost.get(host)!;
          const index = holders.indexOf(instance);
          if (index > 0) {
            parentId = holders[index - 1]!.id;
          } else {
            let node = host.parentNode as InspectHost | null | undefined;
            for (let depth = 0; node && depth < 4096; depth += 1) {
              const above = byHost.get(node);
              if (above) {
                parentId = above[above.length - 1]!.id;
                break;
              }
              node = node.parentNode as InspectHost | null | undefined;
            }
          }
        }
        return {
          id: instance.id,
          name: instance.name,
          ref: {current: host},
          parentId,
          ...(instance.variant !== undefined
            ? {variant: instance.variant}
            : null),
          ...(instance.size !== undefined ? {size: instance.size} : null),
        };
      });
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    clear() {
      for (const instance of all) {
        TAGGED.delete(instance.tag);
      }
      all.clear();
      epoch = epochs += 1;
      notify();
    },
  };
  return registry;
}
