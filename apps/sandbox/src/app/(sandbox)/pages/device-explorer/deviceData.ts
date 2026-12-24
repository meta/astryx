// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Device explorer data: decode, presets, coverage and plain wording.
 * @input The generated pairing table (`__generated__/device-explorer.json`),
 *   written by `scripts/generate-device-explorer.mjs` from the contracts
 *   resolver in `internal/device-sim/generator/`.
 * @output Typed devices, component results, coverage counts and labels.
 * @position Data layer of the device explorer page; no React.
 */

/** The facets a device is described by, in the order of a device key. */
export const FACET_ORDER = [
  'pointer',
  'keys',
  'buttons',
  'rotary',
  'voice',
  'scanning',
  'screen',
] as const;

export type FacetName = (typeof FACET_ORDER)[number];
export type Facets = Record<FacetName, string>;

/** The generated file, as written: every repeated string and choice once. */
export interface RawTable {
  source: {contracts: string; op: string};
  facets: Record<FacetName, string[]>;
  components: string[];
  devices: Record<string, {c: number[]; d: number}>;
  strings: (string | null)[];
  choices: {slot: number; pick: number; trace: number[]}[];
  cells: {
    component: number;
    reach: number;
    floor: boolean;
    complete: boolean;
    choices: number[];
    missing: {slot: number; why: number[]}[];
  }[];
  whole: {
    floor_ok: boolean;
    screen_reach: number;
    needs: {need: number; met: boolean; by: number[]; remedy: number}[];
    notes: number[];
  }[];
}

export interface Pick {
  slot: string;
  pick: string | null;
  trace: string[];
}

export interface ComponentResult {
  component: string;
  reach: string;
  floor: boolean;
  complete: boolean;
  picks: Pick[];
  missing: {slot: string; why: string[]}[];
}

export interface DeviceResult {
  /** The person can reach, commit and go back, and walk a screen of these components. */
  floorOk: boolean;
  screenReach: string;
  needs: {need: string; met: boolean; by: string[]; remedy: string | null}[];
  notes: string[];
  components: ComponentResult[];
}

export interface DeviceTable {
  source: {contracts: string; op: string};
  facets: Record<FacetName, string[]>;
  components: string[];
  keys: string[];
  resolve: (facets: Facets) => DeviceResult | null;
}

export function deviceKey(facets: Facets): string {
  return FACET_ORDER.map(name => facets[name]).join('|');
}

export function facetsFromKey(key: string): Facets {
  const values = key.split('|');
  return Object.fromEntries(
    FACET_ORDER.map((name, i) => [name, values[i] ?? '']),
  ) as Facets;
}

/** Expands the generated file into lookups; results are built on demand. */
export function decodeTable(raw: RawTable): DeviceTable {
  const text = (id: number): string => raw.strings[id] ?? '';
  const optional = (id: number): string | null => raw.strings[id] ?? null;
  const cell = (id: number): ComponentResult => {
    const c = raw.cells[id];
    return {
      component: text(c.component),
      reach: text(c.reach),
      floor: c.floor,
      complete: c.complete,
      picks: c.choices.map(choiceId => {
        const choice = raw.choices[choiceId];
        return {
          slot: text(choice.slot),
          pick: optional(choice.pick),
          trace: choice.trace.map(text),
        };
      }),
      missing: c.missing.map(m => ({slot: text(m.slot), why: m.why.map(text)})),
    };
  };
  const cache = new Map<string, DeviceResult>();
  return {
    source: raw.source,
    facets: raw.facets,
    components: raw.components,
    keys: Object.keys(raw.devices),
    resolve(facets) {
      const key = deviceKey(facets);
      const hit = cache.get(key);
      if (hit) {
        return hit;
      }
      const entry = raw.devices[key];
      if (!entry) {
        return null;
      }
      const whole = raw.whole[entry.d];
      const result: DeviceResult = {
        floorOk: screenFloor(raw, whole),
        screenReach: text(whole.screen_reach),
        needs: whole.needs.map(n => ({
          need: text(n.need),
          met: n.met,
          by: n.by.map(text),
          remedy: optional(n.remedy),
        })),
        notes: whole.notes.map(text),
        components: entry.c.map(cell),
      };
      cache.set(key, result);
      return result;
    },
  };
}

/**
 * The floor for a screen of the shown components. The generated `floor_ok`
 * covers every contract the resolver knows, so it is not used here.
 */
function screenFloor(raw: RawTable, whole: RawTable['whole'][number]): boolean {
  const reach = raw.strings[whole.screen_reach] ?? '';
  return whole.needs.every(n => n.met) && !reach.startsWith('unsupported');
}

export interface Coverage {
  devices: number;
  /** Per component: devices where it resolves with the floor met. */
  perComponent: {component: string; resolves: number; unsupported: number}[];
  /** Devices by how many components resolve on them. */
  byCount: number[];
  /** Devices whose screen as a whole meets the floor. */
  wholeDevices: number;
}

/** Counts across every device in the table. */
export function coverage(raw: RawTable): Coverage {
  const n = raw.components.length;
  const resolves = new Array<number>(n).fill(0);
  const byCount = new Array<number>(n + 1).fill(0);
  let wholeDevices = 0;
  const keys = Object.keys(raw.devices);
  for (const key of keys) {
    const entry = raw.devices[key];
    let count = 0;
    entry.c.forEach((cellId, i) => {
      if (raw.cells[cellId].floor) {
        resolves[i] += 1;
        count += 1;
      }
    });
    byCount[count] += 1;
    if (screenFloor(raw, raw.whole[entry.d])) {
      wholeDevices += 1;
    }
  }
  return {
    devices: keys.length,
    perComponent: raw.components.map((component, i) => ({
      component,
      resolves: resolves[i],
      unsupported: keys.length - resolves[i],
    })),
    byCount,
    wholeDevices,
  };
}

export interface Preset {
  id: string;
  name: string;
  facets: Facets;
}

/** Generic devices, described by their facets only. */
export const PRESETS: Preset[] = [
  {
    id: 'laptop',
    name: 'Laptop: mouse, keyboard',
    facets: {
      pointer: 'fine',
      keys: '2d',
      buttons: 'select+back',
      rotary: '0',
      voice: '0',
      scanning: '0',
      screen: 'desktop',
    },
  },
  {
    id: 'phone',
    name: 'Phone: touch only',
    facets: {
      pointer: 'coarse',
      keys: 'none',
      buttons: 'none',
      rotary: '0',
      voice: '0',
      scanning: '0',
      screen: 'phone',
    },
  },
  {
    id: 'remote',
    name: 'Large screen across the room: arrows, select, back',
    facets: {
      pointer: 'none',
      keys: '2d',
      buttons: 'select+back',
      rotary: '0',
      voice: '0',
      scanning: '0',
      screen: 'large-far',
    },
  },
  {
    id: 'wrist',
    name: 'Small round screen: touch, dial, two buttons',
    facets: {
      pointer: 'coarse',
      keys: 'none',
      buttons: 'select+back',
      rotary: '1',
      voice: '0',
      scanning: '0',
      screen: 'small-round',
    },
  },
  {
    id: 'speaker',
    name: 'No screen: voice only',
    facets: {
      pointer: 'none',
      keys: 'none',
      buttons: 'none',
      rotary: '0',
      voice: '1',
      scanning: '0',
      screen: 'none',
    },
  },
  {
    id: 'see-through',
    name: 'See-through display: one button, voice',
    facets: {
      pointer: 'none',
      keys: 'none',
      buttons: 'select',
      rotary: '0',
      voice: '1',
      scanning: '0',
      screen: 'see-through',
    },
  },
  {
    id: 'switch',
    name: 'Phone screen: switch access only',
    facets: {
      pointer: 'none',
      keys: 'none',
      buttons: 'none',
      rotary: '0',
      voice: '0',
      scanning: '1',
      screen: 'phone',
    },
  },
  {
    id: 'two-buttons',
    name: 'Small square screen: two buttons only',
    facets: {
      pointer: 'none',
      keys: 'none',
      buttons: 'select+back',
      rotary: '0',
      voice: '0',
      scanning: '0',
      screen: 'small-square',
    },
  },
  {
    id: 'arrows-no-select',
    name: 'Large screen: arrows but no select',
    facets: {
      pointer: 'none',
      keys: '2d',
      buttons: 'none',
      rotary: '0',
      voice: '0',
      scanning: '0',
      screen: 'large-far',
    },
  },
];

export const FACET_LABELS: Record<
  FacetName,
  {label: string; values: Record<string, string>}
> = {
  pointer: {
    label: 'Pointer',
    values: {none: 'None', fine: 'Mouse', coarse: 'Touch'},
  },
  keys: {label: 'Arrow keys', values: {none: 'None', '2d': 'Four ways'}},
  buttons: {
    label: 'Buttons',
    values: {none: 'None', select: 'Select', 'select+back': 'Select, back'},
  },
  rotary: {label: 'Dial', values: {'0': 'No', '1': 'Yes'}},
  voice: {label: 'Voice', values: {'0': 'No', '1': 'Yes'}},
  scanning: {label: 'Switch scanning', values: {'0': 'No', '1': 'Yes'}},
  screen: {
    label: 'Screen',
    values: {
      none: 'None (speech)',
      'small-round': 'Small round',
      'small-square': 'Small square',
      phone: 'Phone',
      desktop: 'Desktop',
      'large-far': 'Large, far away',
      'see-through': 'See-through',
    },
  },
};

const WAYS: Record<string, string> = {
  pointer: 'pointing at it',
  point: 'pointing at it',
  focus2d: 'arrow keys (focus moves in two dimensions)',
  focus1d: 'stepping focus forward and back',
  step: 'stepping focus with keys, a dial or buttons',
  scan: 'switch scanning',
  name: 'saying its name',
};

/** The reach line in plain words: which inputs operate the component. */
export function describeReach(reach: string): string {
  const colon = reach.indexOf(':');
  const kind = colon < 0 ? reach : reach.slice(0, colon);
  const rest = colon < 0 ? '' : reach.slice(colon + 1).trim();
  switch (kind) {
    case 'targeted':
      return `Operated by ${rest
        .split(/,\s*/)
        .map(way => WAYS[way] ?? way)
        .join(', ')}.`;
    case 'context route': {
      const [form, answer = ''] = rest.split(/ with |, /);
      return `Nothing can aim at it, so it is presented one step at a time (${splitWords(form).toLowerCase()})${answer ? `; ${answer.toLowerCase()}` : ''}.`;
    }
    case 'unreachable':
      return `No input can reach it: ${rest}.`;
    case 'absent':
      return `Not presented here: ${rest}.`;
    case 'displayed':
      return 'Shown only: there is nothing to operate.';
    default:
      return reach;
  }
}

/** `FocusIndication` → `Focus indication`; `direct-press` → `direct press`. */
export function splitWords(name: string): string {
  const spaced = name
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[-+]/g, m => (m === '+' ? ' and ' : ' '));
  return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase();
}

/** What each component does in Core today, independent of the device. */
export const CORE_TODAY: Record<string, string> = {
  Button:
    'Core today: a native button, pressed with a pointer, or with Enter or Space when focused.',
  TextInput:
    'Core today: a text field, typed on a keyboard or the on-screen one. The card draws it as a search field (type search).',
  SearchInput:
    'Core has no SearchInput component. This card draws it with TextInput (type search), typed on a keyboard.',
  Dialog:
    'Core today: a centered modal dialog on every device, closed by Escape or its own controls.',
  BottomSheet:
    'Core today: a panel from the bottom edge on every device, closed by a drag, the scrim or Escape.',
  Slider:
    'Core today: drag the thumb, or use the arrow, Page, Home and End keys when it has focus.',
};
