// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The AI assistant demo's deterministic content: the models and modes, the suggestion prompts, the scripted answers
 * (parts: Markdown prose, a RichText line, a code block, an image card), the answer families that regenerate cycles
 * through, the attachments the composer's "+" adds, and twelve saved chats anchored to a fixed `NOW` (never
 * `Date.now()`), so every launch on every platform shows the same app. No network: a reply is a script revealed by a
 * timer (stream.ts).
 */

/** The fixed clock the demo reads: 5 November 2026, 18:00 UTC. */
export const NOW = Date.UTC(2026, 10, 5, 18, 0);
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

export type ModelId = 'lite' | 'standard' | 'pro';
export interface Model {
  readonly id: ModelId;
  readonly name: string;
  readonly description: string;
}
/** Three generic model names (no product names). */
export const MODELS: readonly Model[] = [
  {id: 'lite', name: 'Helper Lite', description: 'Fast everyday answers'},
  {id: 'standard', name: 'Helper', description: 'Balanced for most tasks'},
  {id: 'pro', name: 'Helper Pro', description: 'Longer, more careful work'},
];

export type ModeId = 'quick' | 'think';
export interface Mode {
  readonly id: ModeId;
  readonly name: string;
  readonly description: string;
}
/** The composer's mode picker: "Think longer" spends a longer thinking phase and keeps its steps. */
export const MODES: readonly Mode[] = [
  {id: 'quick', name: 'Quick', description: 'Answers right away'},
  {id: 'think', name: 'Think longer', description: 'Plans before answering'},
];

export function modelById(id: ModelId): Model {
  return MODELS.find(model => model.id === id) ?? MODELS[1]!;
}
export function modeById(id: ModeId): Mode {
  return MODES.find(mode => mode.id === id) ?? MODES[0]!;
}

/** One block of an answer. `text` is a RichText line (links pressable); `markdown` is prose through the library Markdown. */
export type Part =
  | {readonly kind: 'markdown'; readonly text: string}
  | {readonly kind: 'text'; readonly text: string}
  | {
      readonly kind: 'code';
      readonly language: string;
      readonly title?: string;
      readonly code: string;
    }
  | {readonly kind: 'image'; readonly seed: string; readonly caption: string};

export type ScriptId =
  | 'trip-a'
  | 'trip-b'
  | 'debounce-a'
  | 'debounce-b'
  | 'logo-a'
  | 'logo-b'
  | 'tides-a'
  | 'tides-b'
  | 'tea-a'
  | 'tea-b'
  | 'general-a'
  | 'general-b';

export const SCRIPTS: Readonly<Record<ScriptId, readonly Part[]>> = {
  'trip-a': [
    {
      kind: 'markdown',
      text: '## A slow weekend on the coast\n\nThree easy days, one base, no rushing.',
    },
    {
      kind: 'markdown',
      text: '### Day 1 · Arrive\n\n- Check in by early afternoon\n- Walk the harbour path at golden hour\n- Dinner at a seafood counter near the pier',
    },
    {
      kind: 'markdown',
      text: '### Day 2 · Explore\n\n1. Morning swim or a tide-pool walk\n2. Rent bikes for the cliff road\n3. Picnic at the lighthouse\n4. Early night: the stars are worth it',
    },
    {
      kind: 'markdown',
      text: '### Day 3 · Wind down\n\nPack the night before, take a long breakfast and leave after lunch to miss the traffic.\n\n> Tip: book the bikes a day ahead on summer weekends.',
    },
  ],
  'trip-b': [
    {
      kind: 'markdown',
      text: '## Coast weekend, a busier take\n\nIf you would rather see more, split the trip between two towns.',
    },
    {
      kind: 'markdown',
      text: '| Day | Morning | Afternoon |\n|---|---|---|\n| Fri | Drive out | Old town walk |\n| Sat | Kayak tour | Market and beach |\n| Sun | Coastal trail | Drive back |',
    },
    {
      kind: 'markdown',
      text: '**Pack:** layers, sandals, a light rain jacket and a reusable bottle.',
    },
  ],
  'debounce-a': [
    {
      kind: 'markdown',
      text: '## Debounce in TypeScript\n\nA debounce waits until calls stop for a moment, then runs once with the last arguments.',
    },
    {
      kind: 'code',
      language: 'ts',
      title: 'debounce.ts',
      code: 'export function debounce<T extends unknown[]>(run: (...args: T) => void, waitMs: number) {\n  let timer: ReturnType<typeof setTimeout> | undefined;\n  return (...args: T) => {\n    if (timer !== undefined) clearTimeout(timer);\n    timer = setTimeout(() => run(...args), waitMs);\n  };\n}',
    },
    {
      kind: 'markdown',
      text: '### How to use it\n\n- Wrap the handler once, outside render\n- Pick a wait of 200–300 ms for typing\n- Cancel pending calls when the screen goes away',
    },
  ],
  'debounce-b': [
    {
      kind: 'markdown',
      text: '## A cancellable debounce\n\nThis version also lets you cancel a pending call, which helps when a screen unmounts.',
    },
    {
      kind: 'code',
      language: 'ts',
      title: 'debounce.ts',
      code: 'export function debounce<T extends unknown[]>(run: (...args: T) => void, waitMs: number) {\n  let timer: ReturnType<typeof setTimeout> | undefined;\n  const call = (...args: T) => {\n    cancel();\n    timer = setTimeout(() => run(...args), waitMs);\n  };\n  function cancel() {\n    if (timer !== undefined) clearTimeout(timer);\n    timer = undefined;\n  }\n  return Object.assign(call, {cancel});\n}',
    },
    {kind: 'markdown', text: 'Call `search.cancel()` in your cleanup.'},
  ],
  'logo-a': [
    {
      kind: 'markdown',
      text: '## A logo idea for a corner bakery\n\nHere is a first sketch: a rising loaf drawn as a sun over a simple horizon.',
    },
    {
      kind: 'image',
      seed: 'assistant-logo-1',
      caption: 'Sketch 1 · sunrise loaf',
    },
    {
      kind: 'markdown',
      text: '### Why it works\n\n- Reads at small sizes\n- Two colours: warm crust and cream\n- The horizon doubles as the counter',
    },
  ],
  'logo-b': [
    {
      kind: 'markdown',
      text: '## Another direction\n\nA rounder, friendlier mark: stacked circles like rolls on a tray.',
    },
    {
      kind: 'image',
      seed: 'assistant-logo-2',
      caption: 'Sketch 2 · rolls on a tray',
    },
    {
      kind: 'markdown',
      text: 'Pair it with a soft rounded typeface and plenty of space around the mark.',
    },
  ],
  'tides-a': [
    {
      kind: 'markdown',
      text: '## How tides work\n\nTides are long, slow waves pulled along by the Moon and the Sun.',
    },
    {
      kind: 'markdown',
      text: '1. The Moon’s gravity pulls the ocean toward it, making a bulge.\n2. A second bulge forms on the far side, where the pull is weakest.\n3. As Earth turns, a coast passes through both bulges: two high tides a day.\n4. When the Sun lines up with the Moon, the bulges grow: spring tides.',
    },
  ],
  'tides-b': [
    {
      kind: 'markdown',
      text: '## Tides, in short\n\nThe Moon tugs the near side of the ocean more than the far side. That difference stretches the water into two bulges, and Earth spins underneath them.',
    },
    {
      kind: 'markdown',
      text: '- **High tide:** your coast is under a bulge\n- **Low tide:** it is between them\n- **Spring and neap tides:** the Sun adds to or works against the Moon',
    },
  ],
  'tea-a': [
    {
      kind: 'text',
      text: 'Steep green tea at about 80 °C for two to three minutes; hotter water turns it bitter. A temperature guide is at https://example.com/tea-guide.',
    },
  ],
  'tea-b': [
    {
      kind: 'text',
      text: 'Use water just off the boil, cooled for a minute or two, and steep for two minutes. Taste, then add thirty seconds if you like it stronger. More at https://example.com/tea-guide.',
    },
  ],
  'general-a': [
    {
      kind: 'markdown',
      text: 'Here is how I would approach it:\n\n1. Say what a good result looks like\n2. List what you already have\n3. Pick the smallest next step and do it today\n\nTell me more and I can make this specific.',
    },
  ],
  'general-b': [
    {
      kind: 'markdown',
      text: 'Another way to look at it: start from the end. Picture the finished result, then work backwards to the first step you can take in ten minutes.',
    },
  ],
};

/** An answer family: what regenerate cycles through (the next variant each time). */
export interface Family {
  readonly id: string;
  readonly keywords: readonly string[];
  readonly variants: readonly ScriptId[];
}
export const FAMILIES: readonly Family[] = [
  {
    id: 'trip',
    keywords: ['trip', 'weekend', 'travel', 'coast'],
    variants: ['trip-a', 'trip-b'],
  },
  {
    id: 'debounce',
    keywords: ['debounce', 'function', 'code', 'typescript'],
    variants: ['debounce-a', 'debounce-b'],
  },
  {
    id: 'logo',
    keywords: ['logo', 'sketch', 'design', 'image'],
    variants: ['logo-a', 'logo-b'],
  },
  {
    id: 'tides',
    keywords: ['tide', 'explain', 'moon', 'ocean'],
    variants: ['tides-a', 'tides-b'],
  },
  {id: 'tea', keywords: ['tea', 'steep', 'brew'], variants: ['tea-a', 'tea-b']},
  {id: 'general', keywords: [], variants: ['general-a', 'general-b']},
];

/** The family a prompt asks for: the first whose keyword it contains, else the general one. */
export function familyFor(prompt: string): Family {
  const words = prompt.toLocaleLowerCase();
  return (
    FAMILIES.find(family =>
      family.keywords.some(keyword => words.includes(keyword)),
    ) ?? FAMILIES[FAMILIES.length - 1]!
  );
}

/** The variant after `script` in its family (regenerate), wrapping round. */
export function nextVariant(script: ScriptId): ScriptId {
  const family =
    FAMILIES.find(item => item.variants.includes(script)) ??
    FAMILIES[FAMILIES.length - 1]!;
  const index = family.variants.indexOf(script);
  return family.variants[(index + 1) % family.variants.length]!;
}

/** The new chat's suggestion chips: each fills the composer with its prompt. */
export interface Suggestion {
  readonly id: string;
  readonly label: string;
  readonly prompt: string;
}
export const SUGGESTIONS: readonly Suggestion[] = [
  {
    id: 'trip',
    label: 'Plan a weekend trip',
    prompt: 'Plan a relaxed weekend trip to the coast',
  },
  {
    id: 'debounce',
    label: 'Write a debounce',
    prompt: 'Write a debounce function in TypeScript',
  },
  {
    id: 'logo',
    label: 'Sketch a logo',
    prompt: 'Sketch a logo idea for a corner bakery',
  },
  {id: 'tides', label: 'Explain tides', prompt: 'Explain how tides work'},
];

/** What the composer's "+" adds: photos (placeholder art) and files (chips), in a fixed order. */
export type Attachment =
  | {readonly kind: 'photo'; readonly id: string; readonly seed: string}
  | {readonly kind: 'file'; readonly id: string; readonly name: string};
export const FILE_NAMES: readonly string[] = [
  'Itinerary.pdf',
  'Budget.xlsx',
  'Notes.txt',
  'Brief.docx',
];

export function attachmentName(
  attachment: Attachment,
  photoIndex: number,
): string {
  return attachment.kind === 'file' ? attachment.name : `Photo ${photoIndex}`;
}

export interface UserMessage {
  readonly id: string;
  readonly role: 'user';
  readonly text: string;
  readonly attachments: readonly Attachment[];
}
export type VersionStatus = 'thinking' | 'streaming' | 'done' | 'stopped';
export interface Version {
  readonly script: ScriptId;
  /** Tokens shown so far (stream.ts counts them). */
  readonly revealed: number;
  readonly status: VersionStatus;
  /** Think longer: the thinking phase's length, kept for the "Thought for N s" row. */
  readonly thoughtMs: number;
}
export interface AssistantMessage {
  readonly id: string;
  readonly role: 'assistant';
  readonly versions: readonly Version[];
  readonly versionIndex: number;
  readonly feedback: 'good' | 'bad' | null;
}
export type Message = UserMessage | AssistantMessage;

export interface Conversation {
  readonly id: string;
  readonly title: string;
  readonly updatedAt: number;
  readonly isPinned: boolean;
  readonly messages: readonly Message[];
}

/** The twelve saved chats: one prompt and a finished answer each; two pinned; spread over the past three weeks. */
const SAVED: ReadonlyArray<{
  title: string;
  prompt: string;
  script: ScriptId;
  ageMs: number;
  isPinned?: boolean;
}> = [
  {
    title: 'Coast weekend plan',
    prompt: 'Plan a relaxed weekend trip to the coast',
    script: 'trip-a',
    ageMs: 2 * HOUR,
    isPinned: true,
  },
  {
    title: 'Debounce helper',
    prompt: 'Write a debounce function in TypeScript',
    script: 'debounce-a',
    ageMs: 5 * HOUR,
  },
  {
    title: 'Green tea temperature',
    prompt: 'How hot should the water be for green tea?',
    script: 'tea-a',
    ageMs: 9 * HOUR,
  },
  {
    title: 'Bakery logo sketches',
    prompt: 'Sketch a logo idea for a corner bakery',
    script: 'logo-a',
    ageMs: DAY + 3 * HOUR,
    isPinned: true,
  },
  {
    title: 'Why tides happen',
    prompt: 'Explain how tides work',
    script: 'tides-a',
    ageMs: DAY + 7 * HOUR,
  },
  {
    title: 'Morning routine ideas',
    prompt: 'Help me build a calmer morning routine',
    script: 'general-a',
    ageMs: 3 * DAY,
  },
  {
    title: 'Cancellable debounce',
    prompt: 'Make the debounce cancellable',
    script: 'debounce-b',
    ageMs: 4 * DAY,
  },
  {
    title: 'Two-town itinerary',
    prompt: 'A busier coast weekend across two towns',
    script: 'trip-b',
    ageMs: 5 * DAY,
  },
  {
    title: 'Tides for kids',
    prompt: 'Explain tides simply',
    script: 'tides-b',
    ageMs: 6 * DAY,
  },
  {
    title: 'Rounder logo direction',
    prompt: 'Try a rounder bakery logo',
    script: 'logo-b',
    ageMs: 9 * DAY,
  },
  {
    title: 'Learning plan',
    prompt: 'How do I start learning to draw?',
    script: 'general-b',
    ageMs: 13 * DAY,
  },
  {
    title: 'Steeping times',
    prompt: 'How long should I steep tea?',
    script: 'tea-b',
    ageMs: 20 * DAY,
  },
];

/** A finished version of a script (saved chats, and a reply shown at once when streaming is off). */
export function finishedVersion(script: ScriptId, total: number): Version {
  return {script, revealed: total, status: 'done', thoughtMs: 0};
}

export function savedConversations(
  totalOf: (script: ScriptId) => number,
): Conversation[] {
  return SAVED.map((item, index) => ({
    id: `h${index}`,
    title: item.title,
    updatedAt: NOW - item.ageMs,
    isPinned: item.isPinned ?? false,
    messages: [
      {id: `h${index}-u`, role: 'user', text: item.prompt, attachments: []},
      {
        id: `h${index}-a`,
        role: 'assistant',
        versions: [finishedVersion(item.script, totalOf(item.script))],
        versionIndex: 0,
        feedback: null,
      },
    ],
  }));
}

/** A new chat's title: the first prompt, as written (the list cuts it to one line). */
export function titleFor(prompt: string): string {
  return prompt.trim().replace(/\s+/g, ' ');
}

export type HistoryGroup =
  'pinned' | 'today' | 'yesterday' | 'previous7' | 'older';
/** Which history section a chat sits in, by its age against `NOW`. */
export function historyGroup(
  conversation: Conversation,
  now: number = NOW,
): HistoryGroup {
  if (conversation.isPinned) {
    return 'pinned';
  }
  const age = now - conversation.updatedAt;
  if (age < DAY) {
    return 'today';
  }
  if (age < 2 * DAY) {
    return 'yesterday';
  }
  if (age < 7 * DAY) {
    return 'previous7';
  }
  return 'older';
}
