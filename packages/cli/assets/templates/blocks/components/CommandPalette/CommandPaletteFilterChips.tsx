// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useCallback, useEffect, useId, useRef, useState} from 'react';
import type {KeyboardEvent, PointerEvent, ReactNode} from 'react';
import {Code} from '@astryxdesign/core/Code';
import {
  CommandPaletteFooter,
  CommandPaletteGroup,
  CommandPaletteInput,
  CommandPaletteItem,
  CommandPaletteList,
} from '@astryxdesign/core/CommandPalette';
import {Dialog} from '@astryxdesign/core/Dialog';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import {Kbd} from '@astryxdesign/core/Kbd';
import {
  Layout,
  LayoutContent,
  LayoutFooter,
  LayoutHeader,
} from '@astryxdesign/core/Layout';
import {useCombobox} from '@astryxdesign/core/Selector';
import {StackItem} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {Token} from '@astryxdesign/core/Token';
import {VStack} from '@astryxdesign/core/VStack';
import {useAnnounce} from '@astryxdesign/core/hooks';

type FieldKey = 'status' | 'priority' | 'tech' | 'customer';

interface Field {
  readonly key: FieldKey;
  readonly label: string;
  readonly hint: string;
  readonly values: Readonly<Record<string, string>>;
}

interface Job extends Readonly<Record<FieldKey, string>> {
  readonly id: string;
  readonly summary: string;
}

interface Clause {
  readonly key: FieldKey;
  readonly value: string;
  readonly isNegated: boolean;
}

interface ErrorChip {
  readonly kind: 'error';
  readonly raw: string;
  readonly message: string;
  readonly fix: Clause | null;
}

type Chip = {readonly kind: 'clause'; readonly clause: Clause} | ErrorChip;

type Row =
  | {readonly kind: 'field'; readonly id: string; readonly field: Field}
  | {
      readonly kind: 'value';
      readonly id: string;
      readonly clause: Clause;
      readonly count: number;
    }
  | {
      readonly kind: 'fix';
      readonly id: string;
      readonly chip: ErrorChip;
      readonly clause: Clause;
    }
  | {readonly kind: 'all-filters'; readonly id: string}
  | {readonly kind: 'job'; readonly id: string; readonly job: Job};

const FIELDS: Readonly<Record<FieldKey, Field>> = {
  status: {
    key: 'status',
    label: 'Status',
    hint: 'Where the job stands',
    values: {
      scheduled: 'Scheduled',
      'in-progress': 'In progress',
      'on-hold': 'On hold',
      overdue: 'Overdue',
    },
  },
  priority: {
    key: 'priority',
    label: 'Priority',
    hint: 'How urgent it is',
    values: {urgent: 'Urgent', high: 'High', normal: 'Normal'},
  },
  tech: {
    key: 'tech',
    label: 'Technician',
    hint: 'Who is assigned',
    values: {
      luis: 'Luis Camarena',
      dana: 'Dana Whitfield',
      marcus: 'Marcus Osei',
      priya: 'Priya Raman',
    },
  },
  customer: {
    key: 'customer',
    label: 'Customer',
    hint: 'Who the work is for',
    values: {
      harborview: 'Harborview Grand Hotel',
      northgate: 'Northgate Dental Group',
      beacon: 'Beacon Street Bistro',
      summit: 'Summit Medical Plaza',
    },
  },
};

const JOBS: readonly Job[] = [
  {
    id: 'SJ-2148',
    summary: 'No cooling — rooftop unit 3',
    status: 'in-progress',
    priority: 'urgent',
    tech: 'luis',
    customer: 'harborview',
  },
  {
    id: 'SJ-2147',
    summary: 'Quarterly preventive maintenance',
    status: 'scheduled',
    priority: 'normal',
    tech: 'dana',
    customer: 'northgate',
  },
  {
    id: 'SJ-2146',
    summary: 'Walk-in freezer overshooting setpoint',
    status: 'on-hold',
    priority: 'high',
    tech: 'marcus',
    customer: 'beacon',
  },
  {
    id: 'SJ-2144',
    summary: 'Boiler pilot fails to stay lit',
    status: 'overdue',
    priority: 'high',
    tech: 'luis',
    customer: 'harborview',
  },
  {
    id: 'SJ-2139',
    summary: 'Ice machine not producing',
    status: 'overdue',
    priority: 'urgent',
    tech: 'luis',
    customer: 'beacon',
  },
  {
    id: 'SJ-2137',
    summary: 'Chiller low refrigerant alarm',
    status: 'in-progress',
    priority: 'urgent',
    tech: 'marcus',
    customer: 'summit',
  },
  {
    id: 'SJ-2136',
    summary: 'VAV box actuator replacement',
    status: 'scheduled',
    priority: 'high',
    tech: 'dana',
    customer: 'summit',
  },
  {
    id: 'SJ-2134',
    summary: 'Humidifier control board fault',
    status: 'overdue',
    priority: 'high',
    tech: 'priya',
    customer: 'summit',
  },
];

const FIELD_LIST = Object.values(FIELDS);
const KEYED = /^(-?)([a-z]+):(.*)$/i;
const MENU_TRIGGERS: ReadonlySet<string> = new Set([':', 'filter', 'filters']);
const QUICK_FILTERS: readonly Clause[] = [
  {key: 'status', value: 'overdue', isNegated: false},
  {key: 'priority', value: 'urgent', isNegated: false},
  {key: 'tech', value: 'dana', isNegated: false},
];
const HINTS = [
  {keys: ['up', 'down'], label: 'Navigate'},
  {keys: ['enter'], label: 'Select'},
  {keys: ['tab'], label: 'Complete'},
  {keys: ['backspace'], label: 'Edit filters'},
];

function fieldOf(key: string): Field | undefined {
  return FIELD_LIST.find(field => field.key === key.toLowerCase());
}

function clauseText({key, value, isNegated}: Clause): string {
  const field = FIELDS[key];
  return `${field.label} ${isNegated ? 'is not' : 'is'} ${field.values[value] ?? value}`;
}

function clauseTyped({key, value, isNegated}: Clause): string {
  return `${isNegated ? '-' : ''}${key}:${value}`;
}

function chipText(chip: Chip): string {
  return chip.kind === 'clause' ? clauseText(chip.clause) : chip.raw;
}

function matches(
  job: Job,
  clauses: readonly Clause[],
  terms: readonly string[],
): boolean {
  const text =
    `${job.id} ${job.summary} ${FIELDS.customer.values[job.customer] ?? ''} ${FIELDS.tech.values[job.tech] ?? ''}`.toLowerCase();
  return (
    clauses.every(
      clause => (job[clause.key] === clause.value) !== clause.isNegated,
    ) && terms.every(term => text.includes(term))
  );
}

function resolveValue(field: Field, typed: string): string | undefined {
  const word = typed.toLowerCase();
  return Object.keys(field.values).find(
    value => value === word || field.values[value]?.toLowerCase() === word,
  );
}

function editDistance(a: string, b: string): number {
  let row = Array.from({length: b.length + 1}, (_, index) => index);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(
        (row[j] ?? 0) + 1,
        (next[j - 1] ?? 0) + 1,
        (row[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    row = next;
  }
  return row[b.length] ?? 0;
}

function closestField(key: string): Field | undefined {
  const word = key.toLowerCase();
  const [best] = FIELD_LIST.map(field => ({
    field,
    distance: field.key.startsWith(word) ? 0 : editDistance(word, field.key),
  })).sort((a, b) => a.distance - b.distance);
  return best != null && best.distance <= Math.max(2, word.length / 2)
    ? best.field
    : undefined;
}

function parseToken(token: string): Chip | null {
  const match = KEYED.exec(token);
  if (match == null) {
    return null;
  }
  const [, minus, key = '', typed = ''] = match;
  const isNegated = minus === '-';
  const field = fieldOf(key);
  if (field == null) {
    const near = closestField(key);
    const value = near == null ? undefined : resolveValue(near, typed);
    return {
      kind: 'error',
      raw: token,
      message:
        near == null
          ? `No filter called ${key}`
          : `No filter called ${key}. Did you mean ${near.key}?`,
      fix:
        near == null || value == null
          ? null
          : {key: near.key, value, isNegated},
    };
  }
  const value = resolveValue(field, typed);
  if (value == null) {
    return {
      kind: 'error',
      raw: token,
      message:
        typed === ''
          ? `${field.label} needs a value`
          : `No ${field.label.toLowerCase()} called “${typed}”`,
      fix: null,
    };
  }
  return {kind: 'clause', clause: {key: field.key, value, isNegated}};
}

function withChip(chips: readonly Chip[], chip: Chip): readonly Chip[] {
  if (chip.kind === 'error') {
    return [...chips, chip];
  }
  const {key, isNegated} = chip.clause;
  return [
    ...chips.filter(
      each =>
        each.kind === 'error' ||
        each.clause.key !== key ||
        each.clause.isNegated !== isNegated,
    ),
    chip,
  ];
}

function commit(draft: string, chips: readonly Chip[], isFinal: boolean) {
  const tokens = draft.split(' ');
  const last = isFinal ? null : tokens.pop();
  const kept: string[] = [];
  let next = chips;
  for (const token of tokens) {
    const chip = parseToken(token);
    if (chip == null) {
      kept.push(token);
    } else {
      next = withChip(next, chip);
    }
  }
  return {
    chips: next,
    draft: [...kept, ...(last == null ? [] : [last])].join(' '),
  };
}

function withoutLastToken(draft: string): string {
  const tokens = draft.split(' ').slice(0, -1);
  return tokens.length === 0 ? '' : `${tokens.join(' ')} `;
}

function clausesOf(chips: readonly Chip[]): readonly Clause[] {
  return chips.flatMap(chip => (chip.kind === 'clause' ? [chip.clause] : []));
}

function buildSections(
  draft: string,
  chips: readonly Chip[],
  isMenuForced: boolean,
) {
  const last = draft.split(' ').at(-1) ?? '';
  const clauses = clausesOf(chips);
  const menuQuery = MENU_TRIGGERS.has(last.toLowerCase())
    ? ''
    : isMenuForced && /^-?[a-z]*$/i.test(last)
      ? last.replace('-', '').toLowerCase()
      : null;
  if (menuQuery != null) {
    const rows: Row[] = FIELD_LIST.filter(
      field =>
        field.key.startsWith(menuQuery) ||
        field.label.toLowerCase().startsWith(menuQuery),
    ).map(field => ({kind: 'field', id: `field-${field.key}`, field}));
    return {isPicking: true, sections: [{heading: 'Filters', rows}]};
  }
  const keyed = KEYED.exec(last);
  const field = fieldOf(keyed?.[2] ?? '');
  if (keyed != null && field != null) {
    const typed = (keyed[3] ?? '').toLowerCase();
    const others = clauses.filter(clause => clause.key !== field.key);
    const rows: Row[] = Object.entries(field.values)
      .filter(
        ([value, label]) =>
          value.startsWith(typed) ||
          label
            .toLowerCase()
            .split(' ')
            .some(word => word.startsWith(typed)),
      )
      .map(([value]) => {
        const clause = {key: field.key, value, isNegated: keyed[1] === '-'};
        return {
          kind: 'value',
          id: `value-${value}`,
          clause,
          count: JOBS.filter(job => matches(job, [...others, clause], []))
            .length,
        };
      });
    return {isPicking: true, sections: [{heading: field.label, rows}]};
  }
  const tokens = draft.split(' ').filter(token => token !== '');
  const terms = (keyed == null ? tokens : tokens.slice(0, -1)).map(token =>
    token.toLowerCase(),
  );
  const fixes: Row[] = chips.flatMap(chip =>
    chip.kind === 'error' && chip.fix != null
      ? [{kind: 'fix', id: `fix-${chip.raw}`, chip, clause: chip.fix}]
      : [],
  );
  const isResting = draft.trim() === '' && chips.length === 0;
  const quick: Row[] = [
    ...QUICK_FILTERS.map((clause): Row => ({
      kind: 'value',
      id: `quick-${clause.key}`,
      clause,
      count: JOBS.filter(job => matches(job, [clause], [])).length,
    })),
    {kind: 'all-filters', id: 'all-filters'},
  ];
  const jobs: Row[] = JOBS.filter(job => matches(job, clauses, terms)).map(
    job => ({kind: 'job', id: `job-${job.id}`, job}),
  );
  return {
    isPicking: false,
    sections: [
      {heading: 'Did you mean', rows: fixes},
      {heading: 'Filter by', rows: isResting ? quick : []},
      {heading: 'Jobs', rows: jobs},
    ].filter(section => section.rows.length > 0),
  };
}

function useKeyboardOnlyRowScroll() {
  const isKeyboard = useRef(true);
  const rowRef = useCallback((node: HTMLDivElement | null) => {
    if (node == null) {
      return;
    }
    node.scrollIntoView = options => {
      if (isKeyboard.current) {
        HTMLElement.prototype.scrollIntoView.call(node, options);
      }
    };
  }, []);
  const fromKeyboard = useCallback(() => {
    isKeyboard.current = true;
  }, []);
  const fromPointer = useCallback((event: PointerEvent) => {
    if (event.movementX !== 0 || event.movementY !== 0) {
      isKeyboard.current = false;
    }
  }, []);
  return {rowRef, fromKeyboard, fromPointer};
}

function TypedLine({
  icon,
  typed,
  meaning,
  end,
}: {
  readonly icon: ReactNode;
  readonly typed: string;
  readonly meaning: string;
  readonly end?: ReactNode;
}) {
  return (
    <HStack gap={2} align="center" width="100%">
      {icon}
      <StackItem size="fill">
        <Text type="supporting" maxLines={1}>
          <Code size="inherit">{typed}</Code>{' '}
          <Text type="inherit" color="secondary">
            {meaning}
          </Text>
        </Text>
      </StackItem>
      {end}
    </HStack>
  );
}

function RowBody({row}: {readonly row: Row}) {
  switch (row.kind) {
    case 'field':
      return (
        <TypedLine
          icon={<Icon icon="funnel" size="sm" color="secondary" />}
          typed={`${row.field.key}:`}
          meaning={row.field.hint}
        />
      );
    case 'value':
      return (
        <TypedLine
          icon={<Icon icon="funnel" size="sm" color="secondary" />}
          typed={clauseTyped(row.clause)}
          meaning={clauseText(row.clause)}
          end={
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {row.count}
            </Text>
          }
        />
      );
    case 'fix':
      return (
        <TypedLine
          icon={<Icon icon="error" size="sm" color="error" />}
          typed={clauseTyped(row.clause)}
          meaning={`Did you mean ${row.clause.key}? ${clauseText(row.clause)}`}
        />
      );
    case 'all-filters':
      return (
        <HStack gap={2} align="center">
          <Icon icon="funnel" size="sm" color="secondary" />
          <Text type="label">All filters…</Text>
        </HStack>
      );
    case 'job':
      return (
        <HStack gap={2} align="center" width="100%">
          <Icon icon="wrench" size="sm" color="secondary" />
          <StackItem size="fill">
            <Text type="label" maxLines={1}>
              {row.job.summary}
              <Text type="inherit" color="secondary">
                {` · ${FIELDS.customer.values[row.job.customer] ?? ''}`}
              </Text>
            </Text>
          </StackItem>
          <Text type="supporting" color="secondary">
            {FIELDS.status.values[row.job.status]}
          </Text>
        </HStack>
      );
  }
}

export default function CommandPaletteFilterChips() {
  const listId = useId();
  const announce = useAnnounce();
  const inputRef = useRef<HTMLInputElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const {rowRef, fromKeyboard, fromPointer} = useKeyboardOnlyRowScroll();
  const [draft, setDraft] = useState('');
  const [chips, setChips] = useState<readonly Chip[]>([]);
  const [isMenuForced, setMenuForced] = useState(false);

  const {sections, isPicking} = buildSections(draft, chips, isMenuForced);
  const rows = sections.flatMap(section => section.rows);
  const combobox = useCombobox({
    selectableItems: rows.map(row => ({value: row.id})),
    isOpen: true,
    onOpen: () => undefined,
    onClose: () => {
      combobox.setHighlightedIndex(0);
    },
    onSelect: value => {
      const row = rows.find(each => each.id === value);
      if (row != null) {
        select(row);
      }
    },
    listboxId: listId,
  });
  const {setHighlightedIndex} = combobox;
  const {onKeyDown: moveHighlight, ...fieldProps} = combobox.getFieldProps();
  const highlighted: Row | undefined = rows[combobox.highlightedIndex];
  useEffect(() => {
    setHighlightedIndex(0);
  }, [setHighlightedIndex]);

  const focusInput = () => {
    inputRef.current?.focus();
  };
  const focusChip = (index: number) => {
    chipsRef.current
      ?.querySelector<HTMLElement>(`[data-chip="${String(index)}"] > button`)
      ?.focus();
  };
  const update = (next: {
    readonly chips: readonly Chip[];
    readonly draft: string;
  }) => {
    const added = next.chips.filter(chip => !chips.includes(chip));
    setChips(next.chips);
    setDraft(next.draft);
    setHighlightedIndex(0);
    for (const chip of added) {
      announce(
        chip.kind === 'clause'
          ? `Filter added: ${chipText(chip)}`
          : chip.message,
      );
    }
  };
  const addClause = (clause: Clause, without: Chip | null = null) => {
    update({
      chips: withChip(
        chips.filter(chip => chip !== without),
        {kind: 'clause', clause},
      ),
      draft: without == null ? withoutLastToken(draft) : draft,
    });
    setMenuForced(false);
    focusInput();
  };
  const removeChip = (index: number) => {
    const chip = chips[index];
    if (chip == null) {
      return;
    }
    setChips(chips.filter(each => each !== chip));
    setHighlightedIndex(0);
    announce(`Removed ${chipText(chip)}`);
    focusInput();
  };
  const editChip = (index: number) => {
    const chip = chips[index];
    if (chip == null) {
      return;
    }
    setChips(chips.filter(each => each !== chip));
    setHighlightedIndex(0);
    setDraft(
      [
        draft.trim(),
        chip.kind === 'clause' ? clauseTyped(chip.clause) : chip.raw,
      ]
        .filter(part => part !== '')
        .join(' '),
    );
    focusInput();
  };

  const select = (row: Row) => {
    switch (row.kind) {
      case 'field': {
        const last = draft.split(' ').at(-1) ?? '';
        setDraft(
          `${withoutLastToken(draft)}${last.startsWith('-') ? '-' : ''}${row.field.key}:`,
        );
        setMenuForced(false);
        setHighlightedIndex(0);
        focusInput();
        return;
      }
      case 'value':
        addClause(row.clause);
        return;
      case 'fix':
        addClause(row.clause, row.chip);
        return;
      case 'all-filters':
        setMenuForced(true);
        setHighlightedIndex(0);
        focusInput();
        return;
      case 'job':
        announce(`Opened ${row.job.id}, ${row.job.summary}`);
        return;
    }
  };

  const onDraft = (text: string) => {
    if (!/^-?[a-z]*$/i.test(text.split(' ').at(-1) ?? '')) {
      setMenuForced(false);
    }
    update(commit(text, chips, false));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    fromKeyboard();
    if (event.nativeEvent.isComposing) {
      return;
    }
    const {selectionStart, selectionEnd} = event.currentTarget;
    const isMenuRow =
      highlighted?.kind === 'field' || highlighted?.kind === 'value';
    switch (event.key) {
      case 'Backspace':
        if (selectionStart === 0 && selectionEnd === 0 && chips.length > 0) {
          event.preventDefault();
          focusChip(chips.length - 1);
        }
        return;
      case 'ArrowDown':
      case 'ArrowUp':
        moveHighlight(event);
        return;
      case 'Tab':
        if (!event.shiftKey && highlighted != null && isMenuRow) {
          event.preventDefault();
          select(highlighted);
        }
        return;
      case 'Enter':
        event.preventDefault();
        if (!isMenuRow && draft.split(' ').some(token => KEYED.test(token))) {
          update(commit(draft, chips, true));
        } else if (highlighted != null) {
          select(highlighted);
        }
        return;
      case 'Escape':
        if (isPicking) {
          event.preventDefault();
          setMenuForced(false);
          setDraft(withoutLastToken(draft));
          setHighlightedIndex(0);
        }
        return;
    }
  };

  const onChipKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const index = Number(
      event.target instanceof Element
        ? event.target.closest('[data-chip]')?.getAttribute('data-chip')
        : undefined,
    );
    if (Number.isNaN(index)) {
      return;
    }
    const isRtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    const previousKey = isRtl ? 'ArrowRight' : 'ArrowLeft';
    const nextKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
    switch (event.key) {
      case 'Backspace':
      case 'Delete':
        event.preventDefault();
        removeChip(index);
        return;
      case previousKey:
        event.preventDefault();
        focusChip(Math.max(0, index - 1));
        return;
      case nextKey:
        event.preventDefault();
        if (index + 1 < chips.length) {
          focusChip(index + 1);
        } else {
          focusInput();
        }
        return;
      case 'Escape':
        event.preventDefault();
        focusInput();
        return;
    }
  };

  return (
    <Dialog
      isOpen
      isInline
      onOpenChange={() => {}}
      width={640}
      purpose="info"
      aria-label="Search jobs">
      <Layout
        defaultHasDividers
        header={
          <LayoutHeader hasDivider padding={0}>
            <VStack gap={0}>
              <CommandPaletteInput
                {...fieldProps}
                ref={inputRef}
                value={draft}
                onValueChange={onDraft}
                onKeyDown={onKeyDown}
                placeholder="Search jobs, or filter with status:overdue"
                label="Search jobs and add filters"
              />
              {chips.length === 0 ? null : (
                <HStack
                  ref={chipsRef}
                  gap={1.5}
                  wrap="wrap"
                  paddingInline={4}
                  paddingBlockEnd={2}
                  onKeyDown={onChipKeyDown}>
                  {chips.map((chip, index) => (
                    <Token
                      key={
                        chip.kind === 'clause'
                          ? clauseTyped(chip.clause)
                          : chip.raw
                      }
                      data-chip={index}
                      size="md"
                      color={chip.kind === 'error' ? 'red' : 'default'}
                      label={chipText(chip)}
                      description={
                        chip.kind === 'error' ? chip.message : undefined
                      }
                      icon={
                        chip.kind === 'error' ? (
                          <Icon icon="error" size="sm" />
                        ) : undefined
                      }
                      onClick={() => {
                        editChip(index);
                      }}
                      onRemove={() => {
                        removeChip(index);
                      }}
                    />
                  ))}
                </HStack>
              )}
            </VStack>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <VStack height={360}>
              {rows.length === 0 ? (
                <HStack justify="center" paddingBlock={6}>
                  <Text type="supporting" color="secondary">
                    Nothing matches
                  </Text>
                </HStack>
              ) : (
                <CommandPaletteList
                  {...combobox.getListboxProps()}
                  label="Results">
                  {sections.map(section => (
                    <CommandPaletteGroup
                      key={section.heading}
                      heading={section.heading}>
                      {section.rows.map(row => {
                        const index = rows.indexOf(row);
                        return (
                          <CommandPaletteItem
                            key={row.id}
                            value={row.id}
                            {...combobox.getOptionProps(index)}
                            ref={rowRef}
                            isHighlighted={index === combobox.highlightedIndex}
                            onPointerMove={fromPointer}>
                            <RowBody row={row} />
                          </CommandPaletteItem>
                        );
                      })}
                    </CommandPaletteGroup>
                  ))}
                </CommandPaletteList>
              )}
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider padding={0}>
            <CommandPaletteFooter>
              {HINTS.map(hint => (
                <HStack key={hint.label} gap={1} align="center">
                  {hint.keys.map(key => (
                    <Kbd key={key} keys={key} />
                  ))}
                  {hint.label}
                </HStack>
              ))}
            </CommandPaletteFooter>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}
