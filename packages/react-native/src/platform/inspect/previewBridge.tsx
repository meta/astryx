// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The inspector's Astryx Preview bridge, project side (docs/showcase/inspector.md § Preview projects). A preview project
 * runs in its own JavaScript runtime inside the doc site's app, so it records into its own copy of this library; the
 * doc site draws the overlay. Lab code: a prototype, not a support claim.
 *
 * Channel (the platform package's project host, `AstryxPreviewHostView.mm`):
 * - The host installs `globalThis.__astryxInspectHost(json)` in the project's runtime before the bundle runs. Its
 *   presence is what turns the bridge on: `AstryxProvider` mounts `PreviewInspectBridge` (an InspectProvider) only then,
 *   so an ordinary app never pays for it.
 * - Project → host, through that function: `{type: 'hello', version}` once mounted (the host may now send commands),
 *   then while active `{type: 'snapshot', items, window}` whenever the measured set changes (window coordinates: the
 *   project's surface is in the app's window).
 * - Host → project: the callable JavaScript module `AstryxInspectBridge.setActive(boolean)` (RCTHost's
 *   `callFunctionOnJSModule`), registered by this bridge before it says hello.
 * The host draws, hit-tests and opens docs; the project only records and measures.
 */
import React from 'react';
import {Dimensions, registerCallableModule} from 'react-native';
import {InspectProvider, useInspectRegistry} from './InspectProvider';
import {measureInspectables} from './measure';
import type {InspectSnapshotItem} from './measure';
import {createInspectRegistry} from './registry';
import type {InspectRegistry} from './registry';

export const INSPECT_BRIDGE_VERSION = 1;
/** The host function the project host installs in the project's runtime. */
export const INSPECT_HOST_GLOBAL = '__astryxInspectHost';
/** The project's callable module the host calls. */
export const INSPECT_BRIDGE_MODULE = 'AstryxInspectBridge';

export type InspectBridgeMessage =
  | {readonly type: 'hello'; readonly version: number}
  | {
      readonly type: 'snapshot';
      readonly items: readonly InspectSnapshotItem[];
      readonly window: {readonly width: number; readonly height: number};
    };

/** While active, the project re-measures this often (scrolls and animations move hosts without a registry change). */
const REMEASURE_MS = 250;

type HostSend = (json: string) => void;

function hostSend(): HostSend | null {
  const send = (globalThis as Record<string, unknown>)[INSPECT_HOST_GLOBAL];
  return typeof send === 'function' ? (send as HostSend) : null;
}

/** Whether this runtime is an Astryx Preview project with the inspector channel (read once per call; cheap). */
export function hasInspectChannel(): boolean {
  return hostSend() !== null;
}

const finite = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

function snapshotItem(value: unknown): InspectSnapshotItem | null {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const item = value as Record<string, unknown>;
  const id = finite(item.id);
  const [x, y, width, height] = [
    finite(item.x),
    finite(item.y),
    finite(item.width),
    finite(item.height),
  ];
  if (
    id === undefined ||
    !Number.isInteger(id) ||
    typeof item.name !== 'string' ||
    x === undefined ||
    y === undefined ||
    width === undefined ||
    height === undefined
  ) {
    return null;
  }
  const parentId =
    item.parentId === null || item.parentId === undefined
      ? null
      : finite(item.parentId);
  if (parentId === undefined) {
    return null;
  }
  if (
    (item.variant !== undefined && typeof item.variant !== 'string') ||
    (item.size !== undefined && typeof item.size !== 'string')
  ) {
    return null;
  }
  return {
    id,
    name: item.name,
    parentId,
    x,
    y,
    width,
    height,
    ...(typeof item.variant === 'string' ? {variant: item.variant} : null),
    ...(typeof item.size === 'string' ? {size: item.size} : null),
  };
}

/** Parses one bridge message (the host side); null when it is not one. */
export function parseInspectBridgeMessage(
  json: string,
): InspectBridgeMessage | null {
  try {
    const value: unknown = JSON.parse(json);
    if (typeof value !== 'object' || value === null) {
      return null;
    }
    const message = value as {
      type?: unknown;
      version?: unknown;
      items?: unknown;
      window?: unknown;
    };
    if (message.type === 'hello' && typeof message.version === 'number') {
      return {type: 'hello', version: message.version};
    }
    if (
      message.type === 'snapshot' &&
      Array.isArray(message.items) &&
      typeof message.window === 'object' &&
      message.window !== null
    ) {
      // The project is untrusted (a preview can come from any host): only the documented fields, with their types, reach
      // the doc site. An item with a field of another type (an object `variant`, a string coordinate) is dropped whole,
      // so nothing the host renders as text can be an object.
      const items: InspectSnapshotItem[] = [];
      for (const item of message.items as unknown[]) {
        const parsed = snapshotItem(item);
        if (parsed) {
          items.push(parsed);
        }
      }
      const window = message.window as {width?: unknown; height?: unknown};
      return {
        type: 'snapshot',
        items,
        window: {
          width: finite(window.width) ?? 0,
          height: finite(window.height) ?? 0,
        },
      };
    }
    return null;
  } catch {
    return null;
  }
}

function Reporter({
  registry,
  send,
}: {
  registry: InspectRegistry;
  send: HostSend;
}): null {
  React.useEffect(() => {
    let last = '';
    let stopped = false;
    let running = false;
    let again = false;
    const report = async () => {
      if (running) {
        again = true;
        return;
      }
      running = true;
      const window = Dimensions.get('window');
      const items = await measureInspectables(registry, window);
      running = false;
      if (stopped) {
        return;
      }
      const json = JSON.stringify({
        type: 'snapshot',
        items,
        window: {width: window.width, height: window.height},
      } satisfies InspectBridgeMessage);
      if (json !== last) {
        last = json;
        send(json);
      }
      if (again) {
        again = false;
        report().catch(() => undefined);
      }
    };
    const unsubscribe = registry.subscribe(() => {
      report().catch(() => undefined);
    });
    const timer = setInterval(() => {
      report().catch(() => undefined);
    }, REMEASURE_MS);
    report().catch(() => undefined);
    return () => {
      stopped = true;
      unsubscribe();
      clearInterval(timer);
      send(
        JSON.stringify({
          type: 'snapshot',
          items: [],
          window: {width: 0, height: 0},
        } satisfies InspectBridgeMessage),
      );
    };
  }, [registry, send]);
  return null;
}

/**
 * Mounted by AstryxProvider when the project host's channel is present (and no InspectProvider is above): records
 * the project's components while the host has asked it to, and reports their measured rects.
 */
export function PreviewInspectBridge({
  children,
}: {
  children?: React.ReactNode;
}): React.JSX.Element {
  const outer = useInspectRegistry();
  const [send] = React.useState(hostSend);
  const [registry] = React.useState(createInspectRegistry);
  const [isActive, setActive] = React.useState(false);
  React.useEffect(() => {
    if (!send || outer) {
      return;
    }
    registerCallableModule(INSPECT_BRIDGE_MODULE, {
      setActive: (active: unknown) => setActive(active === true),
    });
    send(
      JSON.stringify({
        type: 'hello',
        version: INSPECT_BRIDGE_VERSION,
      } satisfies InspectBridgeMessage),
    );
  }, [send, outer]);
  if (!send || outer) {
    return <>{children}</>;
  }
  return (
    <InspectProvider registry={registry} isActive={isActive}>
      {children}
      {isActive ? <Reporter registry={registry} send={send} /> : null}
    </InspectProvider>
  );
}
