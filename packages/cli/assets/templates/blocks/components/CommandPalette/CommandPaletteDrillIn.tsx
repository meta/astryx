// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type {KeyboardEvent, PointerEvent, ReactNode} from 'react';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Button} from '@astryxdesign/core/Button';
import {
  CommandPaletteFooter,
  CommandPaletteGroup,
  CommandPaletteInput,
  CommandPaletteItem,
  CommandPaletteList,
} from '@astryxdesign/core/CommandPalette';
import {Dialog} from '@astryxdesign/core/Dialog';
import {Divider} from '@astryxdesign/core/Divider';
import {HStack} from '@astryxdesign/core/HStack';
import {Icon} from '@astryxdesign/core/Icon';
import type {IconProps} from '@astryxdesign/core/Icon';
import {IconButton} from '@astryxdesign/core/IconButton';
import {Kbd} from '@astryxdesign/core/Kbd';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {Skeleton} from '@astryxdesign/core/Skeleton';
import {Spinner} from '@astryxdesign/core/Spinner';
import {useCombobox} from '@astryxdesign/core/Selector';
import {StackItem} from '@astryxdesign/core/Stack';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import type {StatusDotVariant} from '@astryxdesign/core/StatusDot';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';
import {
  useAnnounce,
  useClipboard,
  useMediaQuery,
} from '@astryxdesign/core/hooks';
import {
  colorVars,
  durationVars,
  easeVars,
  sizeVars,
} from '@astryxdesign/core/theme/tokens.stylex';
import {rtlStyles} from '@astryxdesign/core/utils';
import {EyeIcon, UserAddIcon} from '@astryxdesign/template-icons';

type JobStatus = 'scheduled' | 'in-progress' | 'on-hold' | 'overdue';

interface Job {
  readonly id: string;
  readonly summary: string;
  readonly customer: string;
  readonly tech: string;
  readonly status: JobStatus;
  readonly when: string;
  readonly equipment: string;
  readonly notes: string;
}

type View =
  | {readonly kind: 'main'}
  | {readonly kind: 'actions' | 'preview'; readonly job: Job};

type ActionId = 'open' | 'preview' | 'reassign' | 'reschedule' | 'copy';

type Move = 'push' | 'replace' | 'pop';

interface Snapshot {
  readonly ghost: HTMLElement;
  readonly scrolls: ReadonlyArray<readonly [Element, number]>;
}

const STATUS: Readonly<
  Record<JobStatus, {readonly label: string; readonly dot: StatusDotVariant}>
> = {
  scheduled: {label: 'Scheduled', dot: 'neutral'},
  'in-progress': {label: 'In progress', dot: 'accent'},
  'on-hold': {label: 'On hold', dot: 'warning'},
  overdue: {label: 'Overdue', dot: 'error'},
};

const JOBS: readonly Job[] = [
  {
    id: 'SJ-2148',
    summary: 'No cooling — rooftop unit 3',
    customer: 'Harborview Grand Hotel',
    tech: 'Luis Camarena',
    status: 'in-progress',
    when: 'Today at 8:00am',
    equipment: 'Trane RTU-3, 25-ton (2019)',
    notes:
      'Compressor short cycling after the filter change. Low suction pressure points to a refrigerant leak at the expansion valve.',
  },
  {
    id: 'SJ-2141',
    summary: 'Emergency steam leak, basement',
    customer: 'Elm & 5th Lofts',
    tech: 'Priya Raman',
    status: 'in-progress',
    when: 'Today at 6:00am',
    equipment: 'Weil-McLain CGa boiler (2011)',
    notes:
      'Isolated the leak at the main header. Gasket kit is on site; building hot water is off until noon.',
  },
  {
    id: 'SJ-2137',
    summary: 'Chiller low refrigerant alarm',
    customer: 'Summit Medical Plaza',
    tech: 'Marcus Osei',
    status: 'in-progress',
    when: 'Today at 8:30am',
    equipment: 'Daikin air-cooled chiller, 80-ton',
    notes:
      'Leak search on circuit 2. Recovered 14 lb of refrigerant; dye test scheduled after the clinic closes.',
  },
  {
    id: 'SJ-2147',
    summary: 'Quarterly preventive maintenance',
    customer: 'Northgate Dental Group',
    tech: 'Dana Whitfield',
    status: 'scheduled',
    when: 'Today at 10:30am',
    equipment: 'Carrier split system, 5-ton',
    notes: 'Replace filters, flush the condensate line and clean both coils.',
  },
  {
    id: 'SJ-2145',
    summary: 'Thermostat replacement, suite 400',
    customer: 'Pinnacle Property Mgmt',
    tech: 'Dana Whitfield',
    status: 'scheduled',
    when: 'Tomorrow at 2:00pm',
    equipment: 'Honeywell T6 Pro (2 units)',
    notes: 'Tenant asked for a smart thermostat with remote access.',
  },
  {
    id: 'SJ-2143',
    summary: 'Condenser coil cleaning',
    customer: 'Riverside Athletic Club',
    tech: 'Priya Raman',
    status: 'scheduled',
    when: 'Friday at 7:30am',
    equipment: 'Lennox RTU, 20-ton (2018)',
    notes:
      'Roof access is through the pool deck stairwell; bring the long ladder.',
  },
  {
    id: 'SJ-2136',
    summary: 'VAV box actuator replacement',
    customer: 'Summit Medical Plaza',
    tech: 'Dana Whitfield',
    status: 'scheduled',
    when: 'Saturday at 10:00am',
    equipment: 'Titus VAV, zones 12–15',
    notes:
      'Actuators are on order. Confirm the zone schedule with facilities first.',
  },
  {
    id: 'SJ-2146',
    summary: 'Walk-in freezer overshooting setpoint',
    customer: 'Beacon Street Bistro',
    tech: 'Marcus Osei',
    status: 'on-hold',
    when: 'Yesterday at 1:00pm',
    equipment: 'Kolpak walk-in, Copeland compressor',
    notes: 'Waiting on a replacement thermostat. Parts arrive Friday.',
  },
  {
    id: 'SJ-2144',
    summary: 'Boiler pilot fails to stay lit',
    customer: 'Elm & 5th Lofts',
    tech: 'Luis Camarena',
    status: 'overdue',
    when: 'Monday at 9:00am',
    equipment: 'Weil-McLain CGa boiler (2011)',
    notes:
      'Thermocouple reads low. The flame sensor may need cleaning or a swap.',
  },
  {
    id: 'SJ-2139',
    summary: 'Ice machine not producing',
    customer: 'Beacon Street Bistro',
    tech: 'Luis Camarena',
    status: 'overdue',
    when: 'Sunday at 11:00am',
    equipment: 'Hoshizaki KM-660, air cooled',
    notes:
      'Water inlet valve is clogged. Descale the machine before restarting it.',
  },
];

const ACTIONS: ReadonlyArray<{
  readonly id: ActionId;
  readonly label: string;
  readonly icon: IconProps['icon'];
  readonly keys?: string;
}> = [
  {id: 'open', label: 'Open job', icon: 'externalLink', keys: 'enter'},
  {id: 'preview', label: 'Preview', icon: EyeIcon, keys: 'mod+y'},
  {id: 'reassign', label: 'Reassign technician…', icon: UserAddIcon},
  {id: 'reschedule', label: 'Reschedule…', icon: 'calendar'},
  {id: 'copy', label: 'Copy job link', icon: 'copy'},
];

const PALETTE_HEIGHT = 420;
const NOTES_DELAY_MS = 900;
const SKELETON_ROWS = [0, 1, 2];

function isPlain(event: KeyboardEvent, key: string): boolean {
  return (
    event.key === key &&
    !event.shiftKey &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.altKey
  );
}

function isPreviewKey(event: KeyboardEvent): boolean {
  return (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'y';
}

function arrowKeys(element: Element) {
  const isRtl = getComputedStyle(element).direction === 'rtl';
  return {
    forward: isRtl ? 'ArrowLeft' : 'ArrowRight',
    back: isRtl ? 'ArrowRight' : 'ArrowLeft',
  };
}

function snippet(text: string, terms: readonly string[]): string {
  const hits = terms
    .map(term => text.toLowerCase().indexOf(term))
    .filter(at => at >= 0);
  const first = Math.min(...hits);
  if (!Number.isFinite(first) || first <= 40) {
    return text;
  }
  return `…${text.slice(text.lastIndexOf(' ', first - 16) + 1)}`;
}

function Highlighted({
  text,
  terms,
}: {
  readonly text: string;
  readonly terms: readonly string[];
}) {
  const escaped = terms.map(term =>
    term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  );
  return text
    .split(new RegExp(`(${escaped.join('|')})`, 'gi'))
    .map((part, index) =>
      index % 2 === 1 ? (
        <Text
          key={`${String(index)}-${part}`}
          type="inherit"
          color="inherit"
          weight="semibold">
          {part}
        </Text>
      ) : (
        part
      ),
    );
}

function JobStatusMark({job}: {readonly job: Job}) {
  const {label, dot} = STATUS[job.status];
  return (
    <HStack gap={1.5} align="center">
      <StatusDot variant={dot} label={label} />
      <Text type="supporting" color="secondary" textWrap="nowrap" aria-hidden>
        {label}
      </Text>
    </HStack>
  );
}

function SkeletonRow({index}: {readonly index: number}) {
  return (
    <HStack
      gap={2}
      align="center"
      paddingInline={3}
      paddingBlock={2}
      aria-hidden>
      <Skeleton width={16} height={16} radius={1} index={index} />
      <StackItem size="fill">
        <VStack gap={1}>
          <Skeleton
            width={`${String(60 - index * 12)}%`}
            height={10}
            index={index}
          />
          <Skeleton
            width={`${String(85 - index * 10)}%`}
            height={8}
            index={index}
          />
        </VStack>
      </StackItem>
    </HStack>
  );
}

function StatusLine({children}: {readonly children: ReactNode}) {
  return (
    <HStack gap={2} align="center" justify="center" paddingBlock={6}>
      {children}
    </HStack>
  );
}

function useNotesSearch(terms: readonly string[]) {
  const key = terms.join(' ');
  const [answer, setAnswer] = useState<{
    readonly key: string;
    readonly hits: readonly Job[];
  } | null>(null);
  useEffect(() => {
    if (key === '') {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      const words = key.split(' ');
      setAnswer({
        key,
        hits: JOBS.filter(job =>
          words.every(word => job.notes.toLowerCase().includes(word)),
        ),
      });
    }, NOTES_DELAY_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [key]);
  const isCurrent = answer?.key === key;
  return {
    hits: isCurrent ? answer.hits : [],
    isPending: key !== '' && !isCurrent,
  };
}

function snapshot(stage: HTMLElement): Snapshot | null {
  const pane = stage.firstElementChild;
  const ghost = pane?.cloneNode(true);
  if (!(pane instanceof HTMLElement) || !(ghost instanceof HTMLElement)) {
    return null;
  }
  const live = [pane, ...pane.querySelectorAll('*')];
  const scrolls: Array<readonly [Element, number]> = [];
  [ghost, ...ghost.querySelectorAll('*')].forEach((node, index) => {
    const source = live[index];
    node.removeAttribute('id');
    node.removeAttribute('data-focus');
    if (
      source instanceof HTMLInputElement &&
      node instanceof HTMLInputElement
    ) {
      node.value = source.value;
    }
    if (source != null && source.scrollTop > 0) {
      scrolls.push([node, source.scrollTop]);
    }
  });
  ghost.inert = true;
  ghost.setAttribute('aria-hidden', 'true');
  return {ghost, scrolls};
}

function playDrill(
  stage: HTMLElement,
  {ghost, scrolls}: Snapshot,
  isForward: boolean,
): () => void {
  const pane = stage.firstElementChild;
  const isReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isFade = isReduced && matchMedia('(pointer: coarse)').matches;
  if (!(pane instanceof HTMLElement) || (isReduced && !isFade)) {
    return () => undefined;
  }
  const probe = document.createElement('span');
  probe.style.transition = `opacity ${durationVars['--duration-medium']} ${easeVars['--ease-move']}`;
  stage.append(probe);
  const {transitionDuration, transitionTimingFunction} =
    getComputedStyle(probe);
  probe.remove();
  const duration = Number.parseFloat(transitionDuration) * 1000;
  const timing = isFade
    ? {duration: Math.min(200, duration), easing: 'linear'}
    : {duration, easing: transitionTimingFunction};
  const side = getComputedStyle(stage).direction === 'rtl' ? -1 : 1;
  const away = {transform: `translateX(${String(100 * side)}%)`};
  const behind = {
    transform: `translateX(${String(-30 * side)}%)`,
    opacity: 0.2,
  };
  const still = {transform: 'none', opacity: 1};
  Object.assign(stage.style, {position: 'relative', overflow: 'clip'});
  Object.assign(ghost.style, {position: 'absolute', inset: '0'});
  for (const node of [pane, ghost]) {
    node.style.backgroundColor = colorVars['--color-background-surface'];
  }
  if (isForward) {
    stage.prepend(ghost);
  } else {
    stage.append(ghost);
  }
  for (const [node, top] of scrolls) {
    node.scrollTop = top;
  }
  const animations = isFade
    ? [
        pane.animate([{opacity: 0}, {opacity: 1}], timing),
        ghost.animate([{opacity: 1}, {opacity: 0}], timing),
      ]
    : [
        pane.animate(isForward ? [away, still] : [behind, still], timing),
        ghost.animate(isForward ? [still, behind] : [still, away], timing),
      ];
  let isDone = false;
  const finish = () => {
    if (isDone) {
      return;
    }
    isDone = true;
    for (const animation of animations) {
      animation.cancel();
    }
    ghost.remove();
    Object.assign(stage.style, {position: '', overflow: ''});
    pane.style.backgroundColor = '';
  };
  void Promise.allSettled(animations.map(animation => animation.finished)).then(
    finish,
  );
  return finish;
}

function useDrillMotion(viewKey: string) {
  const stageRef = useRef<HTMLDivElement>(null);
  const pending = useRef<{
    readonly move: Move;
    readonly snapshot: Snapshot | null;
  } | null>(null);
  const finish = useRef<() => void>(() => undefined);
  const listScroll = useRef(0);

  const begin = useCallback((move: Move) => {
    finish.current();
    const stage = stageRef.current;
    if (stage == null) {
      return;
    }
    if (move === 'push') {
      listScroll.current =
        stage.querySelector('[role="listbox"]')?.scrollTop ?? 0;
    }
    pending.current = {move, snapshot: snapshot(stage)};
  }, []);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const next = pending.current;
    pending.current = null;
    if (stage == null || next == null) {
      return;
    }
    const list = stage.querySelector('[role="listbox"]');
    if (next.move === 'pop' && list != null) {
      list.scrollTop = listScroll.current;
    }
    stage
      .querySelector<HTMLElement>('[data-focus]')
      ?.focus({preventScroll: true});
    if (next.snapshot != null) {
      finish.current = playDrill(stage, next.snapshot, next.move !== 'pop');
    }
  }, [viewKey]);

  useEffect(
    () => () => {
      finish.current();
    },
    [],
  );

  return {stageRef, begin};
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

function DrilledHeader({
  title,
  onBack,
  children,
}: {
  readonly title: string;
  readonly onBack: () => void;
  readonly children?: ReactNode;
}) {
  return (
    <HStack gap={2} align="center" paddingInline={2} paddingBlock={1.5}>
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
        onClick={onBack}
      />
      <Text type="label" weight="semibold" maxLines={1}>
        {title}
      </Text>
      {children}
    </HStack>
  );
}

function JobPreview({job}: {readonly job: Job}) {
  return (
    <StackItem size="fill" isScrollable>
      <VStack gap={4} padding={5}>
        <Text type="large" weight="semibold">
          {job.summary}
        </Text>
        <MetadataList>
          <MetadataListItem label="Status">
            <JobStatusMark job={job} />
          </MetadataListItem>
          <MetadataListItem label="Technician">
            <HStack gap={1.5} align="center">
              <Avatar size={20} name={job.tech} tooltip={false} />
              {job.tech}
            </HStack>
          </MetadataListItem>
          <MetadataListItem label="Scheduled">{job.when}</MetadataListItem>
          <MetadataListItem label="Customer">{job.customer}</MetadataListItem>
          <MetadataListItem label="Equipment">{job.equipment}</MetadataListItem>
        </MetadataList>
        <Text type="body">{job.notes}</Text>
      </VStack>
    </StackItem>
  );
}

export default function CommandPaletteDrillIn() {
  const listId = useId();
  const announce = useAnnounce();
  const isTouch = useMediaQuery('(hover: none)');
  const {copy} = useClipboard({announce: 'Link copied'});
  const {rowRef, fromKeyboard, fromPointer} = useKeyboardOnlyRowScroll();
  const [view, setView] = useState<View>({kind: 'main'});
  const [query, setQuery] = useState('');
  const [actionQuery, setActionQuery] = useState('');
  const [isRtl, setRtl] = useState(false);
  const viewKey = view.kind === 'main' ? 'main' : `${view.kind}-${view.job.id}`;
  const {stageRef, begin} = useDrillMotion(viewKey);

  const terms = query
    .toLowerCase()
    .split(' ')
    .filter(term => term !== '');
  const notes = useNotesSearch(terms);
  const titled = JOBS.filter(job =>
    terms.every(term =>
      `${job.id} ${job.summary} ${job.customer} ${job.tech}`
        .toLowerCase()
        .includes(term),
    ),
  );
  const sections = (
    terms.length === 0
      ? [{heading: 'Recent', isNote: false, jobs: JOBS, isLoading: false}]
      : [
          {heading: 'Jobs', isNote: false, jobs: titled, isLoading: false},
          {
            heading: 'Notes',
            isNote: true,
            jobs: notes.hits.filter(job => !titled.includes(job)),
            isLoading: notes.isPending && titled.length > 0,
          },
        ]
  ).filter(section => section.jobs.length > 0 || section.isLoading);
  const rows = sections.flatMap(section =>
    section.jobs.map(job => ({
      id: `${section.isNote ? 'note' : 'job'}-${job.id}`,
      job,
    })),
  );
  const actions = ACTIONS.filter(action =>
    action.label.toLowerCase().includes(actionQuery.trim().toLowerCase()),
  );
  const results = useCombobox({
    selectableItems: rows.map(row => ({value: row.id})),
    isOpen: true,
    onOpen: () => undefined,
    onClose: () => {
      results.setHighlightedIndex(results.highlightedIndex);
    },
    onSelect: value => {
      const row = rows.find(each => each.id === value);
      if (row != null) {
        openJob(row.job);
      }
    },
    listboxId: listId,
  });
  const actionList = useCombobox({
    selectableItems: actions.map(each => ({value: each.id})),
    isOpen: true,
    onOpen: () => undefined,
    onClose: () => {
      actionList.setHighlightedIndex(actionList.highlightedIndex);
    },
    onSelect: value => {
      const picked = actions.find(each => each.id === value);
      if (picked != null && view.kind !== 'main') {
        runAction(picked.id, view.job);
      }
    },
    listboxId: `${listId}-actions`,
  });
  const highlighted: (typeof rows)[number] | undefined =
    rows[results.highlightedIndex];
  const action: (typeof actions)[number] | undefined =
    actions[actionList.highlightedIndex];
  const {onKeyDown: moveResult, ...resultField} = results.getFieldProps();
  const {onKeyDown: moveAction, ...actionField} = actionList.getFieldProps();
  const {setHighlightedIndex: highlightResult} = results;
  useEffect(() => {
    highlightResult(0);
  }, [highlightResult]);
  const readDirection = useCallback((node: HTMLElement | null) => {
    if (node != null) {
      setRtl(getComputedStyle(node).direction === 'rtl');
    }
  }, []);

  const go = (move: Move, next: View) => {
    begin(move);
    setView(next);
  };
  const back = () => {
    go('pop', {kind: 'main'});
  };
  const openActions = (job: Job) => {
    setActionQuery('');
    actionList.setHighlightedIndex(0);
    go(view.kind === 'main' ? 'push' : 'replace', {kind: 'actions', job});
  };
  const openPreview = (job: Job) => {
    go(view.kind === 'main' ? 'push' : 'replace', {kind: 'preview', job});
  };
  const openJob = (job: Job) => {
    announce(`Opened ${job.id}, ${job.summary}`);
  };
  const runAction = (id: ActionId, job: Job) => {
    if (id === 'open') {
      openJob(job);
    } else if (id === 'preview') {
      openPreview(job);
    } else if (id === 'copy') {
      void copy(`https://example.com/jobs/${job.id}`);
    } else {
      announce(`${id === 'reassign' ? 'Reassign' : 'Reschedule'} ${job.id}`);
    }
  };

  const onMainKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    fromKeyboard();
    if (event.nativeEvent.isComposing) {
      return;
    }
    const input = event.currentTarget;
    const isAtEnd =
      input.selectionStart === input.value.length &&
      input.selectionEnd === input.value.length;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      moveResult(event);
    } else if (
      isPlain(event, arrowKeys(input).forward) &&
      isAtEnd &&
      highlighted != null
    ) {
      event.preventDefault();
      openActions(highlighted.job);
    } else if (isPreviewKey(event) && highlighted != null) {
      event.preventDefault();
      openPreview(highlighted.job);
    } else if (event.key === 'Enter' && highlighted != null) {
      event.preventDefault();
      openJob(highlighted.job);
    }
  };

  const onActionsKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    fromKeyboard();
    if (view.kind === 'main' || event.nativeEvent.isComposing) {
      return;
    }
    const input = event.currentTarget;
    const isAtStart = input.selectionStart === 0 && input.selectionEnd === 0;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      moveAction(event);
    } else if (event.key === 'Enter' && action != null) {
      event.preventDefault();
      runAction(action.id, view.job);
    } else if (isPreviewKey(event)) {
      event.preventDefault();
      openPreview(view.job);
    } else if (
      event.key === 'Escape' ||
      (isPlain(event, arrowKeys(input).back) && isAtStart)
    ) {
      event.preventDefault();
      back();
    }
  };

  const onPreviewKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (view.kind !== 'preview') {
      return;
    }
    const {forward, back: backKey} = arrowKeys(event.currentTarget);
    if (isPlain(event, forward)) {
      event.preventDefault();
      openActions(view.job);
    } else if (event.key === 'Escape' || isPlain(event, backKey)) {
      event.preventDefault();
      back();
    }
  };

  const forwardHint = isRtl ? 'left' : 'right';
  const backHint = isRtl ? 'right' : 'left';
  let header: ReactNode;
  let body: ReactNode;
  let hints: ReadonlyArray<readonly [string, string]>;
  if (view.kind === 'main') {
    header = (
      <CommandPaletteInput
        {...resultField}
        value={query}
        onValueChange={text => {
          setQuery(text);
          results.setHighlightedIndex(0);
        }}
        onKeyDown={onMainKeyDown}
        placeholder="Search jobs, customers and notes"
        label="Search jobs"
        data-focus
      />
    );
    body =
      rows.length === 0 ? (
        <StatusLine>
          {notes.isPending ? (
            <>
              <Spinner size="sm" aria-label="Searching" />
              <Text type="supporting" color="secondary" aria-hidden>
                Searching…
              </Text>
            </>
          ) : (
            <Text type="supporting" color="secondary">
              Nothing matches
            </Text>
          )}
        </StatusLine>
      ) : (
        <CommandPaletteList {...results.getListboxProps()} label="Results">
          {sections.map(section => (
            <CommandPaletteGroup
              key={section.heading}
              heading={section.heading}>
              {section.isLoading
                ? SKELETON_ROWS.map(index => (
                    <SkeletonRow key={index} index={index} />
                  ))
                : null}
              {section.jobs.map(job => {
                const id = `${section.isNote ? 'note' : 'job'}-${job.id}`;
                const index = rows.findIndex(row => row.id === id);
                const isHighlighted = index === results.highlightedIndex;
                return (
                  <CommandPaletteItem
                    key={id}
                    value={id}
                    {...results.getOptionProps(index)}
                    ref={rowRef}
                    isHighlighted={isHighlighted}
                    onPointerMove={fromPointer}>
                    <HStack gap={2} align="center" width="100%">
                      <Icon icon="wrench" size="sm" color="secondary" />
                      <StackItem size="fill">
                        {section.isNote ? (
                          <VStack gap={0}>
                            <Text type="label" maxLines={1}>
                              {job.summary}
                            </Text>
                            <Text
                              type="supporting"
                              color="secondary"
                              maxLines={1}>
                              <Highlighted
                                text={snippet(job.notes, terms)}
                                terms={terms}
                              />
                            </Text>
                          </VStack>
                        ) : (
                          <Text type="label" maxLines={1}>
                            {job.summary}
                            <Text type="inherit" color="secondary">
                              {` · ${job.customer}`}
                            </Text>
                          </Text>
                        )}
                      </StackItem>
                      <StackItem size="static">
                        <HStack
                          width={sizeVars['--size-element-sm']}
                          height={sizeVars['--size-element-sm']}>
                          {isHighlighted || isTouch ? (
                            <IconButton
                              label={`Actions for ${job.id}`}
                              tooltip="Actions"
                              variant="ghost"
                              size="sm"
                              tabIndex={-1}
                              icon={
                                <Icon
                                  icon="chevronRight"
                                  color="secondary"
                                  xstyle={rtlStyles.mirror}
                                />
                              }
                              onPointerDown={event => {
                                event.stopPropagation();
                              }}
                              onClick={event => {
                                event.stopPropagation();
                                openActions(job);
                              }}
                            />
                          ) : null}
                        </HStack>
                      </StackItem>
                    </HStack>
                  </CommandPaletteItem>
                );
              })}
            </CommandPaletteGroup>
          ))}
        </CommandPaletteList>
      );
    hints = [
      ['up down', 'Navigate'],
      ['enter', 'Open'],
      [forwardHint, 'Actions'],
      ['mod+y', 'Preview'],
    ];
  } else if (view.kind === 'actions') {
    const {job} = view;
    header = (
      <DrilledHeader title={job.id} onBack={back}>
        <StackItem size="fill">
          <CommandPaletteInput
            {...actionField}
            hasAutoFocus={false}
            value={actionQuery}
            onValueChange={text => {
              setActionQuery(text);
              actionList.setHighlightedIndex(0);
            }}
            onKeyDown={onActionsKeyDown}
            placeholder="Search actions…"
            label={`Search actions for ${job.id}`}
            data-focus
          />
        </StackItem>
      </DrilledHeader>
    );
    body =
      actions.length === 0 ? (
        <StatusLine>
          <Text type="supporting" color="secondary">
            Nothing matches
          </Text>
        </StatusLine>
      ) : (
        <CommandPaletteList {...actionList.getListboxProps()} label="Actions">
          {actions.map((each, index) => (
            <CommandPaletteItem
              key={each.id}
              value={each.id}
              {...actionList.getOptionProps(index)}
              ref={rowRef}
              isHighlighted={index === actionList.highlightedIndex}
              onPointerMove={fromPointer}>
              <HStack gap={2} align="center" width="100%">
                <Icon icon={each.icon} size="sm" color="secondary" />
                <StackItem size="fill">
                  <Text type="label">{each.label}</Text>
                </StackItem>
                {each.keys == null ? null : <Kbd keys={each.keys} />}
              </HStack>
            </CommandPaletteItem>
          ))}
        </CommandPaletteList>
      );
    hints = [
      ['up down', 'Navigate'],
      ['enter', 'Run'],
      [backHint, 'Back'],
    ];
  } else {
    const {job} = view;
    header = (
      <DrilledHeader title={job.id} onBack={back}>
        <StackItem size="fill">
          <HStack justify="end">
            <Button
              label="Open job"
              variant="secondary"
              size="sm"
              onClick={() => {
                openJob(job);
              }}
              data-focus
            />
          </HStack>
        </StackItem>
      </DrilledHeader>
    );
    body = <JobPreview job={job} />;
    hints = [
      ['enter', 'Open'],
      [forwardHint, 'Actions'],
      [backHint, 'Back'],
    ];
  }

  return (
    <Dialog
      isOpen
      isInline
      onOpenChange={() => {}}
      width={640}
      purpose="info"
      aria-label="Search jobs">
      <Layout
        content={
          <LayoutContent padding={0}>
            <VStack ref={stageRef} height={PALETTE_HEIGHT}>
              <VStack
                key={viewKey}
                ref={readDirection}
                height="100%"
                onKeyDown={onPreviewKeyDown}>
                {header}
                <Divider />
                {body}
              </VStack>
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider padding={0}>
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
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}
