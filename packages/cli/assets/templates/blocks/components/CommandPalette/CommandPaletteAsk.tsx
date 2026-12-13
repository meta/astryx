// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {useCallback, useEffect, useId, useRef, useState} from 'react';
import type {KeyboardEvent, ReactNode} from 'react';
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
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {
  Layout,
  LayoutContent,
  LayoutFooter,
  LayoutHeader,
} from '@astryxdesign/core/Layout';
import {Markdown} from '@astryxdesign/core/Markdown';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {useCombobox} from '@astryxdesign/core/Selector';
import {StackItem} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {
  useAnnounce,
  useClipboard,
  useMediaQuery,
} from '@astryxdesign/core/hooks';
import {rtlStyles} from '@astryxdesign/core/utils';
import {SparklesIcon} from '@astryxdesign/template-icons';

interface Job {
  readonly id: string;
  readonly summary: string;
  readonly customer: string;
  readonly tech: string;
  readonly status: string;
  readonly when: string;
}

type Row =
  | {readonly kind: 'try'; readonly id: string; readonly question: string}
  | {readonly kind: 'job'; readonly id: string; readonly job: Job}
  | {readonly kind: 'ask'; readonly id: string; readonly question: string};

interface Turn {
  readonly question: string;
  readonly text: string;
  readonly status: 'thinking' | 'streaming' | 'done' | 'stopped';
}

const JOBS: readonly Job[] = [
  {
    id: 'SJ-2148',
    summary: 'No cooling — rooftop unit 3',
    customer: 'Harborview Grand Hotel',
    tech: 'Luis Camarena',
    status: 'In progress',
    when: 'today at 8:00am',
  },
  {
    id: 'SJ-2147',
    summary: 'Quarterly preventive maintenance',
    customer: 'Northgate Dental Group',
    tech: 'Dana Whitfield',
    status: 'Scheduled',
    when: 'today at 10:30am',
  },
  {
    id: 'SJ-2136',
    summary: 'VAV box actuator replacement',
    customer: 'Summit Medical Plaza',
    tech: 'Dana Whitfield',
    status: 'Scheduled',
    when: 'Saturday at 10:00am',
  },
  {
    id: 'SJ-2144',
    summary: 'Boiler pilot fails to stay lit',
    customer: 'Elm & 5th Lofts',
    tech: 'Luis Camarena',
    status: 'Overdue',
    when: 'Monday at 9:00am',
  },
  {
    id: 'SJ-2139',
    summary: 'Ice machine not producing',
    customer: 'Beacon Street Bistro',
    tech: 'Luis Camarena',
    status: 'Overdue',
    when: 'Sunday at 11:00am',
  },
  {
    id: 'SJ-2133',
    summary: 'Rooftop economizer stuck closed',
    customer: 'Northgate Dental Group',
    tech: 'Priya Raman',
    status: 'Scheduled',
    when: 'next Tuesday at 8:00am',
  },
];

const TRY_ASKING = [
  'Which jobs are overdue?',
  'What is Dana scheduled for?',
  'Which rooftop units need work?',
];
const PLACEHOLDERS = [
  'Which jobs are overdue?',
  'What is Luis working on today?',
  'Summarize the Summit Medical Plaza jobs',
];
const RESTING_PLACEHOLDER = 'Search or ask…';
const STOPWORDS = new Set(
  'a an are for is me on the this to what which who with work working need needs units jobs job summarize scheduled today'.split(
    ' ',
  ),
);
const RECENT_LIMIT = 3;
const THINKING_MS = 450;
const STREAM_STEP_MS = 35;
const TYPE_MS = 50;
const PAUSE_MS = 2000;
const REST_MS = 1500;

function jobText(job: Job): string {
  return `${job.id} ${job.summary} ${job.customer} ${job.tech} ${job.status}`.toLowerCase();
}

function jobsFor(question: string): readonly Job[] {
  const terms = question
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .split(/\s+/)
    .filter(term => term !== '' && !STOPWORDS.has(term))
    .map(term => term.replace(/s$/, ''));
  return terms.length === 0
    ? []
    : JOBS.filter(job => terms.every(term => jobText(job).includes(term)));
}

function answerFor(question: string): string {
  const jobs = jobsFor(question);
  if (jobs.length === 0) {
    return [
      `I couldn’t find jobs that answer **${question}**`,
      '',
      'Try naming a technician, a customer or a status such as *overdue*.',
    ].join('\n');
  }
  return [
    `${String(jobs.length)} ${jobs.length === 1 ? 'job matches' : 'jobs match'} **${question}**`,
    '',
    ...jobs.map(
      job =>
        `- **${job.id}** ${job.summary}: ${job.customer}, ${job.when}, ${job.status.toLowerCase()} with ${job.tech}.`,
    ),
    '',
    'Ask a follow-up to narrow it down.',
  ].join('\n');
}

function useTypingPlaceholder(
  examples: readonly string[],
  restingText: string,
  isEnabled: boolean,
): string {
  const isReduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [index, setIndex] = useState(0);
  const [text, setText] = useState('');
  const [hasStarted, setHasStarted] = useState(false);
  const [wasEnabled, setWasEnabled] = useState(isEnabled);
  if (wasEnabled !== isEnabled) {
    setWasEnabled(isEnabled);
    setText('');
    setHasStarted(false);
  }
  useEffect(() => {
    if (isReduced || !isEnabled) {
      return undefined;
    }
    const example = examples[index % examples.length] ?? '';
    let shown = 0;
    let timer = 0;
    const type = () => {
      shown += 1;
      setText(example.slice(0, shown));
      timer =
        shown < example.length
          ? window.setTimeout(type, TYPE_MS)
          : window.setTimeout(() => {
              setText('');
              setHasStarted(true);
              setIndex(previous => previous + 1);
            }, PAUSE_MS);
    };
    timer = window.setTimeout(type, hasStarted ? TYPE_MS : REST_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [examples, index, isEnabled, isReduced, hasStarted]);
  if (!isEnabled) {
    return restingText;
  }
  if (isReduced) {
    return examples[0] ?? restingText;
  }
  return text === '' ? restingText : text;
}

function useMockAnswer() {
  const announce = useAnnounce();
  const [turn, setTurn] = useState<Turn | null>(null);
  const timer = useRef(0);
  const isRunning = useRef(false);
  const ask = useCallback(
    (question: string) => {
      window.clearTimeout(timer.current);
      const answer = answerFor(question);
      const words = answer.split(/(\s+)/);
      let shown = 0;
      isRunning.current = true;
      setTurn({question, text: '', status: 'thinking'});
      const tick = () => {
        shown += 1;
        const isDone = shown >= words.length;
        setTurn({
          question,
          text: words.slice(0, shown).join(''),
          status: isDone ? 'done' : 'streaming',
        });
        if (isDone) {
          isRunning.current = false;
          announce(answer.replace(/\*|^- /gm, ''));
        } else {
          timer.current = window.setTimeout(tick, STREAM_STEP_MS);
        }
      };
      timer.current = window.setTimeout(tick, THINKING_MS);
    },
    [announce],
  );
  const stop = useCallback(() => {
    window.clearTimeout(timer.current);
    if (isRunning.current) {
      isRunning.current = false;
      announce('Stopped');
    }
    setTurn(current =>
      current == null || current.status === 'done'
        ? current
        : {...current, status: 'stopped'},
    );
  }, [announce]);
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
    },
    [],
  );
  return {turn, ask, stop};
}

function RowLine({
  icon,
  children,
}: {
  readonly icon: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <HStack gap={2} align="center" width="100%">
      {icon}
      <StackItem size="fill">{children}</StackItem>
    </HStack>
  );
}

function RowBody({row}: {readonly row: Row}) {
  if (row.kind === 'job') {
    return (
      <RowLine icon={<Icon icon="wrench" size="sm" color="secondary" />}>
        <Text type="label" maxLines={1}>
          {row.job.summary}
          <Text type="inherit" color="secondary">
            {` · ${row.job.customer}`}
          </Text>
        </Text>
      </RowLine>
    );
  }
  return (
    <RowLine icon={<Icon icon={SparklesIcon} size="sm" color="accent" />}>
      <Text type="label" maxLines={1}>
        {row.kind === 'ask' ? `Ask: ${row.question}` : row.question}
      </Text>
    </RowLine>
  );
}

function Hints({
  hints,
}: {
  readonly hints: ReadonlyArray<readonly [string, string]>;
}) {
  return (
    <CommandPaletteFooter>
      {hints.map(([keys, label]) => (
        <HStack key={label} gap={1} align="center">
          {keys.split(' ').map(key => (
            <Kbd key={key} keys={key} />
          ))}
          {label}
        </HStack>
      ))}
    </CommandPaletteFooter>
  );
}

export default function CommandPaletteAsk() {
  const listId = useId();
  const announce = useAnnounce();
  const {turn, ask, stop} = useMockAnswer();
  const {copy, isCopied} = useClipboard({announce: 'Answer copied'});
  const inputRef = useRef<HTMLInputElement>(null);
  const followUpRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [isAnswering, setAnswering] = useState(false);
  const placeholder = useTypingPlaceholder(
    PLACEHOLDERS,
    RESTING_PLACEHOLDER,
    !isAnswering && query === '',
  );

  const question = query.trim();
  const terms = question
    .toLowerCase()
    .split(/\s+/)
    .filter(term => term !== '');
  const sections: ReadonlyArray<{
    readonly heading: string;
    readonly rows: readonly Row[];
  }> =
    question === ''
      ? [
          {
            heading: 'Try asking',
            rows: TRY_ASKING.map((text): Row => ({
              kind: 'try',
              id: `try-${text}`,
              question: text,
            })),
          },
          {
            heading: 'Recent',
            rows: JOBS.slice(0, RECENT_LIMIT).map((job): Row => ({
              kind: 'job',
              id: job.id,
              job,
            })),
          },
        ]
      : [
          {
            heading: 'Jobs',
            rows: JOBS.filter(job =>
              terms.every(term => jobText(job).includes(term)),
            )
              .slice(0, RECENT_LIMIT)
              .map((job): Row => ({kind: 'job', id: job.id, job})),
          },
        ].filter(section => section.rows.length > 0);
  const askRow: Row | null =
    question === '' ? null : {kind: 'ask', id: 'ask', question};
  const rows = [
    ...sections.flatMap(section => section.rows),
    ...(askRow == null ? [] : [askRow]),
  ];
  const combobox = useCombobox({
    selectableItems: rows.map(row => ({value: row.id})),
    isOpen: true,
    onOpen: () => undefined,
    onClose: () => {
      combobox.setHighlightedIndex(combobox.highlightedIndex);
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

  const startAnswer = (text: string) => {
    ask(text);
    setFollowUp('');
    setAnswering(true);
    window.requestAnimationFrame(() => {
      followUpRef.current?.focus();
    });
  };
  const leaveAnswer = () => {
    stop();
    setAnswering(false);
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };
  const select = (row: Row) => {
    if (row.kind === 'job') {
      announce(`Opened ${row.job.id}, ${row.job.summary}`);
    } else {
      startAnswer(row.question);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      moveHighlight(event);
    } else if (event.key === 'Enter' && highlighted != null) {
      event.preventDefault();
      select(highlighted);
    }
  };

  const onFollowUpKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) {
      return;
    }
    if (event.key === 'Enter' && followUp.trim() !== '') {
      event.preventDefault();
      startAnswer(followUp.trim());
    }
  };

  const renderRow = (row: Row) => {
    const index = rows.indexOf(row);
    return (
      <CommandPaletteItem
        key={row.id}
        value={row.id}
        {...combobox.getOptionProps(index)}
        isHighlighted={index === combobox.highlightedIndex}>
        <RowBody row={row} />
      </CommandPaletteItem>
    );
  };

  const isLive = turn?.status === 'thinking' || turn?.status === 'streaming';
  const header = isAnswering ? (
    <HStack
      gap={1}
      align="center"
      paddingInline={2}
      onKeyDown={event => {
        if (event.key === 'Escape') {
          event.preventDefault();
          leaveAnswer();
        }
      }}>
      <IconButton
        label="Back"
        tooltip="Back"
        variant="ghost"
        size="md"
        icon={
          <Icon
            icon="chevronLeft"
            color="secondary"
            xstyle={rtlStyles.mirror}
          />
        }
        onClick={leaveAnswer}
      />
      <StackItem size="fill">
        <CommandPaletteInput
          ref={followUpRef}
          hasAutoFocus={false}
          value={followUp}
          onValueChange={setFollowUp}
          onKeyDown={onFollowUpKeyDown}
          placeholder="Ask a follow-up…"
          label="Ask a follow-up"
        />
      </StackItem>
      {isLive ? (
        <IconButton
          label="Stop"
          tooltip="Stop"
          variant="ghost"
          size="md"
          icon={<Icon icon="stop" color="secondary" />}
          onClick={() => {
            stop();
            followUpRef.current?.focus();
          }}
        />
      ) : turn != null && turn.text !== '' ? (
        <IconButton
          label={isCopied ? 'Copied' : 'Copy answer'}
          tooltip={isCopied ? 'Copied' : 'Copy answer'}
          variant="ghost"
          size="md"
          icon={
            <Icon icon={isCopied ? 'checkDouble' : 'copy'} color="secondary" />
          }
          onClick={() => {
            void copy(turn.text);
          }}
        />
      ) : null}
    </HStack>
  ) : (
    <CommandPaletteInput
      {...fieldProps}
      ref={inputRef}
      value={query}
      onValueChange={text => {
        setQuery(text);
        setHighlightedIndex(0);
      }}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      label="Search jobs or ask a question"
    />
  );

  const body =
    isAnswering && turn != null ? (
      <StackItem size="fill" isScrollable>
        <VStack gap={3} padding={4}>
          <Text type="label" weight="semibold">
            {turn.question}
          </Text>
          {turn.status === 'thinking' ? (
            <VStack gap={2}>
              <Text type="supporting" color="secondary">
                Thinking…
              </Text>
              <Skeleton width="92%" height={10} index={0} />
              <Skeleton width="78%" height={10} index={1} />
              <Skeleton width="54%" height={10} index={2} />
            </VStack>
          ) : (
            <Markdown
              density="compact"
              isStreaming={turn.status === 'streaming'}>
              {turn.text}
            </Markdown>
          )}
          {turn.status === 'stopped' ? (
            <Text type="supporting" color="secondary">
              Stopped
            </Text>
          ) : null}
        </VStack>
      </StackItem>
    ) : (
      <CommandPaletteList {...combobox.getListboxProps()} label="Results">
        <StackItem size="fill" isScrollable>
          {sections.map(section => (
            <CommandPaletteGroup
              key={section.heading}
              heading={section.heading}>
              {section.rows.map(renderRow)}
            </CommandPaletteGroup>
          ))}
        </StackItem>
        {askRow == null ? null : (
          <CommandPaletteGroup heading="Ask">
            {renderRow(askRow)}
          </CommandPaletteGroup>
        )}
      </CommandPaletteList>
    );

  return (
    <Dialog
      isOpen
      isInline
      onOpenChange={() => {}}
      width={640}
      purpose="info"
      aria-label="Search or ask">
      <Layout
        defaultHasDividers
        header={
          <LayoutHeader hasDivider padding={0}>
            {header}
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={0}>
            <VStack height={360}>{body}</VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider padding={0}>
            <Hints
              hints={
                isAnswering
                  ? [
                      ['enter', 'Send'],
                      ['escape', 'Back'],
                    ]
                  : [
                      ['up down', 'Navigate'],
                      ['enter', highlighted?.kind === 'job' ? 'Open' : 'Ask'],
                    ]
              }
            />
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}
