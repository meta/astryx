// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Deterministic mock data for the Chat demo: people, conversations and messages generated from a seeded
 * PRNG anchored at a fixed instant (`NOW`), so every launch and both platforms show the same content. No network.
 * Generic names only; avatars are initials on token colours (`tone`).
 */

/** The fixed "now" every time is measured from (never `Date.now()` for content). */
export const NOW = Date.UTC(2026, 10, 5, 18, 0);
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/** mulberry32: a tiny seeded PRNG (pure: same seed, same sequence). It is bit arithmetic by design. */
/* eslint-disable no-bitwise */
export function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
/* eslint-enable no-bitwise */
export const int = (rand: () => number, min: number, max: number): number =>
  min + Math.floor(rand() * (max - min + 1));
export const pick = <T>(rand: () => number, items: readonly T[]): T =>
  items[Math.floor(rand() * items.length)]!;
export const chance = (rand: () => number, p: number): boolean => rand() < p;

export type Tone =
  | 'blue'
  | 'cyan'
  | 'green'
  | 'orange'
  | 'pink'
  | 'purple'
  | 'red'
  | 'teal'
  | 'yellow';
const TONES: readonly Tone[] = [
  'blue',
  'cyan',
  'green',
  'orange',
  'pink',
  'purple',
  'red',
  'teal',
  'yellow',
];

export interface Person {
  readonly id: string;
  readonly name: string;
  readonly initials: string;
  readonly tone: Tone;
  readonly isOnline: boolean;
}

export const ME_ID = 'me';

const NAMES = [
  'Sam Rivera',
  'Ana Lindqvist',
  'Ben Okafor',
  'Chloé Martin',
  'Dev Patel',
  'Elif Yılmaz',
  'Felix Wong',
  'Grace Mensah',
  'Hiro Tanaka',
  'Isla Fraser',
  'Jonah Adler',
  'Kemi Adeyemi',
  'Lucía Romero',
  'Mateo Rossi',
  'Nadia Haddad',
  'Oscar Berg',
  'Priya Nair',
  'Quinn Murphy',
  'Rosa Alvarez',
  'Sven Larsen',
  'Tara Singh',
  'Uma Krishnan',
  'Victor Dubois',
  'Wen Li',
  'Xavier Costa',
  'Yara Saleh',
  'Zoe Kowalski',
  'Amara Obi',
  'Bruno Silva',
  'Clara Novak',
];

function initialsOf(name: string): string {
  const parts = name.split(' ').filter(Boolean);
  return (
    (parts[0]?.[0] ?? '') +
    (parts.length > 1 ? parts[parts.length - 1]![0] : '')
  ).toUpperCase();
}

export const PEOPLE: readonly Person[] = NAMES.map((name, index) => {
  const rand = mulberry32(1000 + index);
  return {
    id: `p${index}`,
    name,
    initials: initialsOf(name),
    tone: TONES[index % TONES.length]!,
    isOnline: chance(rand, 0.4),
  };
});

const PEOPLE_BY_ID = new Map(PEOPLE.map(person => [person.id, person]));
export function personById(id: string): Person | undefined {
  return PEOPLE_BY_ID.get(id);
}

/** Which inbox a conversation falls in (the Filters menu). */
export type ConversationCategory =
  'known' | 'unknown' | 'transactions' | 'promotions';

export interface Conversation {
  readonly id: string;
  /** A group's name; a 1:1 conversation is titled by its one member. */
  readonly title?: string;
  readonly memberIds: readonly string[];
  readonly isGroup: boolean;
  readonly isPinned: boolean;
  readonly isMuted: boolean;
  readonly category: ConversationCategory;
  /** The scripted conversations type and reply after you send. */
  readonly script?: 'sam' | 'group';
}

export type DeliveryStatus = 'sending' | 'delivered' | 'read';

export interface Reaction {
  readonly emoji: string;
  readonly by: string;
}

export interface Message {
  readonly id: string;
  readonly conversationId: string;
  readonly senderId: string;
  readonly kind: 'text' | 'image';
  readonly text?: string;
  /** Placeholder art seed for an image message. */
  readonly artSeed?: number;
  readonly sentAt: number;
  readonly status?: DeliveryStatus;
  readonly readAt?: number;
  readonly reactions: readonly Reaction[];
  readonly replyToId?: string;
}

/** The sentence bank: short, medium and long lines, a link, a mention, emoji. */
const SHORT = [
  'Ok!',
  'Sounds good',
  'Yes',
  'On my way',
  'Haha',
  'Nice',
  'Thanks!',
  'Sure thing',
  'Perfect',
  'See you soon',
  'Love it',
  'Got it 👍',
  'Wait, really?',
  'Same',
  'Almost there',
];
const MEDIUM = [
  'Are we still on for dinner tonight?',
  'I just saw the photos, they look amazing',
  'Can you send me the address again?',
  'Running about ten minutes late, sorry!',
  'Did you finish the book yet?',
  'The train is delayed again 🙃',
  'Let me know when you are home',
  'I found a great place for brunch on Saturday',
  'Do you want me to pick anything up on the way?',
  'That meeting could have been an email',
  'Happy birthday!! 🎉',
  'The tickets are booked for the 14th',
  'Remember to bring the charger',
  'I left the keys with @Ana at the front desk',
];
const LONG = [
  'So I finally tried that recipe you sent and it turned out really well, even though I had to swap the cream for yoghurt. Next time I am doubling the garlic.',
  'Quick update on the trip: the cabin is confirmed for three nights, there is a lake ten minutes away and the host said we can borrow the kayaks if we ask in the morning.',
  'I think we should move the call to Thursday afternoon, that way everyone has had a chance to read the draft and we can actually decide something instead of going round in circles.',
  'Here is the link to the gallery from the weekend: example.com/album — let me know which ones you want printed and I will put the order in before Friday.',
  'Not sure if you saw, but the bakery on the corner is closing at the end of the month. We should go one last time and get the cardamom buns while we still can.',
];

/** The lines the scripted conversations answer with, in order. */
export const SAM_REPLIES = [
  'Ha, yes! Give me two minutes',
  'Just got here — grabbing us a table by the window',
  'Also, I brought the book back. Finally 😅',
];
export const GROUP_REPLIES = [
  'I can drive on Friday 🚗',
  'Count me in for the lake!',
  'Who is bringing snacks?',
];

function sentence(rand: () => number): string {
  const r = rand();
  if (r < 0.45) {
    return pick(rand, SHORT);
  }
  if (r < 0.88) {
    return pick(rand, MEDIUM);
  }
  return pick(rand, LONG);
}

const GROUP_TITLES = [
  'Weekend trip',
  'Book club',
  'Family',
  'Climbing crew',
  'Flat 3B',
  'Project Lantern',
];

/** 24 conversations: 6 groups, the scripted "Sam" first, a few unknown senders, transactions and promotions. */
export function generateConversations(): Conversation[] {
  const rand = mulberry32(42);
  const list: Conversation[] = [];
  let personIndex = 1;
  for (let index = 0; index < 24; index += 1) {
    const isGroup = index % 4 === 2;
    let memberIds: string[];
    if (index === 0) {
      memberIds = ['p0'];
    } else if (isGroup) {
      memberIds = [];
      const size = int(rand, 3, 5);
      while (memberIds.length < size) {
        const id = `p${int(rand, 1, PEOPLE.length - 1)}`;
        if (!memberIds.includes(id)) {
          memberIds.push(id);
        }
      }
    } else {
      memberIds = [`p${personIndex}`];
      personIndex = personIndex >= PEOPLE.length - 1 ? 1 : personIndex + 1;
    }
    const groupIndex = Math.floor(index / 4);
    const category: ConversationCategory =
      isGroup || index < 14
        ? 'known'
        : index % 3 === 0
          ? 'unknown'
          : index % 3 === 1
            ? 'transactions'
            : 'promotions';
    list.push({
      id: `c${index}`,
      ...(isGroup
        ? {title: GROUP_TITLES[groupIndex % GROUP_TITLES.length]}
        : null),
      memberIds,
      isGroup,
      isPinned: index === 0 || index === 2 || index === 5,
      isMuted: index === 9 || index === 17,
      category,
      ...(index === 0
        ? {script: 'sam' as const}
        : index === 2
          ? {script: 'group' as const}
          : null),
    });
  }
  return list;
}

export interface GeneratedThread {
  readonly messages: Message[];
  /** How many of the newest incoming messages are unread. */
  readonly unread: number;
}

/**
 * One conversation's messages, oldest first: 40–120 messages in sender runs of 1–4, gaps of minutes inside a run and
 * hours or days between some runs (so day dividers appear), 3 image messages, and delivery states on your own messages.
 * The newest message is `endAgoMinutes` before NOW.
 */
export function generateThread(
  conversation: Conversation,
  index: number,
): GeneratedThread {
  const rand = mulberry32(7919 * (index + 1));
  const count = int(rand, 40, 120);
  const others = conversation.memberIds;
  // Build newest-first, then reverse.
  const out: Message[] = [];
  let time = NOW - (index * 47 + int(rand, 3, 25)) * MINUTE;
  let fromMe = chance(rand, 0.4);
  let left = 0;
  let sender = fromMe ? ME_ID : pick(rand, others);
  const imageSlots = new Set<number>();
  while (imageSlots.size < 3) {
    imageSlots.add(int(rand, 2, count - 1));
  }
  for (let n = 0; n < count; n += 1) {
    if (left === 0) {
      fromMe = !fromMe;
      sender = fromMe ? ME_ID : pick(rand, others);
      left = int(rand, 1, 4);
      if (n > 0) {
        time -= chance(rand, 0.12)
          ? int(rand, 5, 30) * HOUR
          : int(rand, 2, 40) * MINUTE;
      }
    } else if (n > 0) {
      time -= int(rand, 0, 2) * MINUTE + int(rand, 5, 50) * 1000;
    }
    left -= 1;
    const id = `${conversation.id}-m${count - n}`;
    const isImage = imageSlots.has(n);
    out.push({
      id,
      conversationId: conversation.id,
      senderId: sender,
      kind: isImage ? 'image' : 'text',
      ...(isImage ? {artSeed: index * 131 + n} : {text: sentence(rand)}),
      sentAt: time,
      ...(sender === ME_ID
        ? {status: 'read' as const, readAt: time + int(rand, 1, 9) * MINUTE}
        : null),
      reactions: chance(rand, 0.08)
        ? [
            {
              emoji: pick(rand, ['❤️', '👍', '😂', '‼️']),
              by: sender === ME_ID ? pick(rand, others) : ME_ID,
            },
          ]
        : [],
    });
  }
  const messages = out.reverse();
  // The newest own message of a few conversations is only delivered.
  const lastOwn = [...messages]
    .reverse()
    .find(message => message.senderId === ME_ID);
  if (lastOwn && index % 5 === 3) {
    const at = messages.indexOf(lastOwn);
    const delivered: Message = {...lastOwn, status: 'delivered'};
    delete (delivered as {readAt?: number}).readAt;
    messages[at] = delivered;
  }
  // Unread: the trailing run of incoming messages on some conversations.
  let unread = 0;
  if (index % 3 === 1 || index === 2) {
    for (
      let n = messages.length - 1;
      n >= 0 && messages[n]!.senderId !== ME_ID;
      n -= 1
    ) {
      unread += 1;
    }
  }
  return {messages, unread};
}

/** The title of a conversation: the group's name or its member's name. */
export function conversationTitle(conversation: Conversation): string {
  if (conversation.title) {
    return conversation.title;
  }
  return conversation.memberIds
    .map(id => personById(id)?.name ?? id)
    .join(', ');
}

/** The photo grid of the attachment sheet: seeds for 12 "recent photos". */
export const RECENT_PHOTO_SEEDS: readonly number[] = Array.from(
  {length: 12},
  (_, index) => 5000 + index * 17,
);
