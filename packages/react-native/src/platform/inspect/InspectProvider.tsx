// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * InspectProvider and useInspectable: the opt-in component inspector (docs/showcase/inspector.md). Lab code: not a
 * support claim.
 *
 * - `<InspectProvider registry={r} isActive={on}>`: while `isActive`, every public library component under it records
 *   itself in `r` (`{id, name, ref, parentId}`); while idle it records nothing. Absent, nothing is read beyond one
 *   context lookup per component.
 * - Components re-render once when the provider turns active (to record) and once when it turns idle (to drop their
 *   refs); never while it stays idle.
 * - `useInspectRegistry()`: the provider's registry for tools (an overlay), whether active or not; null outside one.
 */
import React from 'react';
import {createInspectRegistry, setRegistryActive} from './registry';
import type {
  InspectPropValue,
  InspectRegistry,
  InspectTarget,
} from './registry';

/** The registry while recording, else null: the only context a component reads. */
const RecordingContext = React.createContext<InspectRegistry | null>(null);
/** The registry, active or idle, for tools. */
const RegistryContext = React.createContext<InspectRegistry | null>(null);

export interface InspectProviderProps {
  /** The registry to record into (default: one of the provider's own, read with `useInspectRegistry`). */
  registry?: InspectRegistry;
  /** Records while true (default false: idle). */
  isActive?: boolean;
  children?: React.ReactNode;
}

export function InspectProvider({
  registry: given,
  isActive = false,
  children,
}: InspectProviderProps): React.JSX.Element {
  const [own] = React.useState<InspectRegistry | null>(() =>
    given ? null : createInspectRegistry(),
  );
  const registry = given ?? own!;
  // Counted before children render, so the first recording render's `baseTargetProps` already hands out refs.
  const counted = React.useRef(false);
  if (isActive && !counted.current) {
    counted.current = true;
    setRegistryActive(true);
  }
  React.useEffect(() => {
    if (isActive) {
      return undefined;
    }
    if (counted.current) {
      counted.current = false;
      setRegistryActive(false);
    }
    registry.clear();
    return undefined;
  }, [isActive, registry]);
  // Unmounting while recording (the app closed with the inspector on, Open docs) drops its registrations too: they would
  // otherwise stay in the process-wide tag table, holding every unmounted host.
  const latest = React.useRef(registry);
  latest.current = registry;
  React.useEffect(
    () => () => {
      if (counted.current) {
        counted.current = false;
        setRegistryActive(false);
        latest.current.clear();
      }
    },
    [],
  );
  return (
    <RegistryContext.Provider value={registry}>
      <RecordingContext.Provider value={isActive ? registry : null}>
        {children}
      </RecordingContext.Provider>
    </RegistryContext.Provider>
  );
}

/**
 * A subtree the inspector never records: content laid out but not drawn until a gesture reveals it (an Item's swipe
 * panels behind the row, whose resting offset is an animated transform the measured layout does not include). Costs one
 * context provider; idle or recording, nothing below it registers.
 */
export function InspectSuppress({
  children,
}: {
  children?: React.ReactNode;
}): React.JSX.Element {
  return (
    <RecordingContext.Provider value={null}>
      {children}
    </RecordingContext.Provider>
  );
}

/** The nearest InspectProvider's registry (active or idle), or null outside one. */
export function useInspectRegistry(): InspectRegistry | null {
  return React.useContext(RegistryContext);
}

/** Whether a recording InspectProvider is above (true only while it is active). */
export function useIsInspecting(): boolean {
  return React.useContext(RecordingContext) !== null;
}

/**
 * Called first in every public library component (a source test enforces it): records the component while an
 * InspectProvider above it is active. `target` is the component's base props (the object it passes to
 * `baseTargetProps`, or hands on to another public component), a ref object to its root host, or `INSPECT_NO_HOST`.
 * `variant` and `size` are recorded as given (strings, numbers, booleans). Idle or absent: one context read and one
 * ref read; nothing is allocated after mount.
 */
export function useInspectable(
  name: string,
  target: InspectTarget,
  variant?: InspectPropValue,
  size?: InspectPropValue,
): void {
  const registry = React.useContext(RecordingContext);
  // The instance's registration while recording (allocated once, on the first recording render).
  const slot = React.useRef<unknown>(null);
  if (registry === null) {
    return;
  }
  registry.note(slot, target, name, variant, size);
}
