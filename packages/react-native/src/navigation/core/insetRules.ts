// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * What a screen's host-reported safe area can be (ScreenInsetsProvider's guard over the native host's reading): the
 * reading is a measurement of the screen's frame against the window, and a frame not yet in place gives impossible
 * numbers — on Android a presented route still sliding in when its first screen laid out reported a bottom inset of
 * ~690 dp (the frame's part still below the window); nothing re-measured when the slide ended, and a composer resting
 * above that "bar" took the whole screen. A native bar never covers more than half of the screen's extent on its axis,
 * and two facing edges always leave room for content; an edge breaking either keeps the window's inset alone (what the
 * content has with no bar at all), and development warns once per edge.
 */
import type {Insets4, InsetEdge} from '../../platform/insets';

/** The most of a screen's extent (height for top/bottom, width for left/right) a bar can cover. */
export const MAX_BAR_FRACTION = 0.5;

const AXIS: Record<InsetEdge, 'height' | 'width'> = {
  top: 'height',
  bottom: 'height',
  left: 'width',
  right: 'width',
};

/**
 * Whether the host's inset on `edge` is one a screen can carry on its own: non-negative and finite, its part beyond the
 * window's inset at most half of the screen's extent on that axis. An unknown extent (0, the first frame) judges
 * nothing. The facing-edge rule (two edges leaving no room) is plausibleHostInsets', applied after this one so a bogus
 * edge never takes a real facing bar down with it.
 */
export function isPlausibleHostInset(
  edge: InsetEdge,
  host: Insets4,
  window: Insets4,
  frame: {width: number; height: number},
): boolean {
  const value = host[edge];
  if (!Number.isFinite(value) || value < 0) {
    return false;
  }
  const extent = frame[AXIS[edge]];
  if (!(extent > 0)) {
    return true;
  }
  return value - Math.max(0, window[edge]) <= extent * MAX_BAR_FRACTION;
}

const EDGES = ['top', 'right', 'bottom', 'left'] as const;
const warned = new Set<InsetEdge>();

function warnOnce(
  edge: InsetEdge,
  value: number,
  fallback: number,
  frame: {width: number; height: number},
  reason: 'edge' | 'facing',
): void {
  if (!__DEV__ || warned.has(edge)) {
    return;
  }
  warned.add(edge);
  const why =
    reason === 'edge'
      ? 'not a bar a screen can carry'
      : 'with the facing edge it leaves no room for content';
  console.warn(
    `ScreenInsetsProvider: the host reported a ${edge} inset of ${value} on a ${frame.width}×${frame.height} screen — ${why} (a frame measured before it was in place); using the window's ${fallback} for that edge.`,
  );
}

/**
 * The host's reading with every impossible edge replaced by the window's inset for it (see the file comment): first each
 * edge on its own (isPlausibleHostInset), then two facing edges that together leave no room — judged on the corrected
 * values, so a real bar beside a bogus one stays; there the larger edge gives way (both, if the smaller alone still
 * leaves none). The same object comes back when nothing fails.
 *
 * The extent is the window's height (the host reports a screen's width, not its height), so a screen shorter than the
 * window — one in a sheet — is bounded more loosely than its own frame would allow: a reading of ~300 dp on a 400 dp
 * sheet passes against an 890 dp window. Less protection there, never a false positive. The host's reading never carries
 * the software keyboard (Android: `systemBars` and `displayCutout` only, AstryxSafeAreaInsets), so a keyboard taller than
 * half a landscape screen cannot trip the rule while typing.
 */
export function plausibleHostInsets(
  host: Insets4,
  window: Insets4,
  frame: {width: number; height: number},
): Insets4 {
  let out: Insets4 | null = null;
  const fallback = (edge: InsetEdge) => Math.max(0, window[edge]);
  const drop = (edge: InsetEdge, reason: 'edge' | 'facing') => {
    out = {...(out ?? host), [edge]: fallback(edge)};
    warnOnce(edge, host[edge], fallback(edge), frame, reason);
  };
  for (const edge of EDGES) {
    if (!isPlausibleHostInset(edge, host, window, frame)) {
      drop(edge, 'edge');
    }
  }
  for (const [edge, facing] of [
    ['top', 'bottom'],
    ['left', 'right'],
  ] as const) {
    const extent = frame[AXIS[edge]];
    if (!(extent > 0)) {
      continue;
    }
    const current = (): Insets4 => out ?? host;
    if (current()[edge] + current()[facing] < extent) {
      continue;
    }
    const larger = current()[edge] >= current()[facing] ? edge : facing;
    drop(larger, 'facing');
    if (current()[edge] + current()[facing] >= extent) {
      drop(larger === edge ? facing : edge, 'facing');
    }
  }
  return out ?? host;
}

/** Testing: forgets which edges warned. */
export function resetPlausibleHostInsetWarningsForTesting(): void {
  warned.clear();
}
