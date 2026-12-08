// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file page.tsx
 * @input `?scenario=pop|push` (pop by default), `?mode=A|B|C` (A by
 *   default), `?entering=prepared|retained` (push only; prepared by
 *   default), and the sizes `?rows=<n>` (2,200), `?overscan=<n>` (125) and
 *   `?turns=<n>` (316)
 * @output A full-page NavigationStack whose change flips `inert` at one of
 *   three moments: A in the first task after the first moved frame, B at the
 *   settle, C in the commits, as the stack ships. A film reads its
 *   instruments: a compositor lane, a main-thread lane with a frame counter,
 *   a square that changes colour in each flip's task, and a DONE badge the
 *   compositor shows at the planned moment the change looks done. The
 *   readout lists the take's moments, the probe tap's verdict and each
 *   focus move
 * @position A raw page for filming when a change's `inert` flips land, run
 *   on a physical phone from a pull request's preview. One take per load
 */

import {
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import {useSearchParams} from 'react-router-dom';
import * as stylex from '@stylexjs/stylex';
import {
  NavigationScreen,
  NavigationStack,
  useNavigationStack,
  type NavigationTraceEvent,
} from '@astryxdesign/lab';
import {Button} from '@astryxdesign/core/Button';
import {ListItem} from '@astryxdesign/core/List';
import {Text} from '@astryxdesign/core/Text';
import {
  cardOf,
  queryNumber,
  Readout,
  Ruler,
  Stage,
  WindowedList,
} from '../../navigationStackCells';

const PAGE = '/sandbox/pages/navstack-lift-timing/';
const STRIP_PX = 120;

type Scenario = 'pop' | 'push';
type Mode = 'A' | 'B' | 'C';

const FLIP_TIMING = {A: 'first-task', B: 'settle', C: 'commit'} as const;
const AWAY_STYLE = {A: 'inert-only', B: 'inert-only', C: 'as-is'} as const;

/** What the header shows under the mode letter. */
function modeLabel(mode: Mode, scenario: Scenario): string {
  if (mode === 'C') {
    return scenario === 'push'
      ? "today's flip moments, as shipped; away style as prototyped"
      : 'today, as shipped';
  }
  return `${mode}: flips moved; the away style drops \`pointer-events: none\`, since \`inert\` already stops hit testing`;
}

const styles = stylex.create({
  header: {
    position: 'fixed',
    top: 60,
    insetInlineStart: 12,
    zIndex: 12,
    maxWidth: '55vw',
    pointerEvents: 'none',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: 11,
    lineHeight: 1.3,
    color: 'black',
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    paddingBlock: 4,
    paddingInline: 6,
  },
  letter: {
    fontSize: 40,
    fontWeight: 700,
    lineHeight: 1,
  },
  instruments: {
    position: 'fixed',
    top: 60,
    insetInlineEnd: 8,
    zIndex: 12,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: 4,
    pointerEvents: 'none',
  },
  row: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  lane: {
    position: 'relative',
    width: STRIP_PX + 14,
    height: 14,
    backgroundColor: 'gainsboro',
  },
  block: {
    position: 'absolute',
    top: 0,
    insetInlineStart: 0,
    width: 14,
    height: 14,
  },
  frameBlock: {
    backgroundColor: 'crimson',
  },
  compositorBlock: {
    backgroundColor: 'black',
  },
  counter: {
    minWidth: 44,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: 12,
    textAlign: 'end',
    color: 'black',
    backgroundColor: 'white',
  },
  square: {
    width: 44,
    height: 44,
    backgroundColor: 'black',
  },
  badge: {
    paddingBlock: 2,
    paddingInline: 6,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: 14,
    fontWeight: 700,
    color: 'white',
    backgroundColor: 'green',
    opacity: 0,
  },
  tab: {
    position: 'absolute',
    insetInlineStart: 0,
    top: 360,
    width: 6,
    height: 48,
    backgroundColor: 'magenta',
    pointerEvents: 'none',
  },
  probeLanded: {
    backgroundColor: 'palegreen',
  },
  dot: {
    position: 'fixed',
    zIndex: 13,
    width: 12,
    height: 12,
    marginInlineStart: -6,
    marginTop: -6,
    borderRadius: '50%',
    backgroundColor: 'orange',
    pointerEvents: 'none',
  },
  dotAt: (x: number, y: number) => ({
    insetInlineStart: x,
    top: y,
  }),
  verdict: {
    position: 'fixed',
    zIndex: 13,
    insetInlineStart: 12,
    top: 200,
    maxWidth: '70vw',
    paddingBlock: 2,
    paddingInline: 6,
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    fontSize: 13,
    fontWeight: 700,
    color: 'white',
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    pointerEvents: 'none',
  },
});

const round1 = (ms: number) => Math.round(ms * 10) / 10;

/** The moments one take records, on the page clock (ms). */
interface Take {
  touch?: number;
  touchDelay?: number;
  commit?: {at: number; layoutMs: number};
  firstFrame?: {at: number; travel: number};
  flips: Array<{at: number; end: number; screens: string}>;
  looksDone?: {
    at: number;
    offsetMs: number;
    source: 'compositor' | 'main thread';
  };
  guardOff?: number;
  settle?: number;
  probe?: {
    at: number;
    delay: number;
    verdict: string;
    hit: string;
    offset: string;
    x: number;
    y: number;
  };
  landed?: number;
  focus: string[];
}

/** The instruments a film reads, top right. */
function Instruments({
  square,
  badge,
}: {
  square: RefObject<HTMLDivElement | null>;
  badge: RefObject<HTMLDivElement | null>;
}) {
  const frameBlock = useRef<HTMLDivElement | null>(null);
  const compositorBlock = useRef<HTMLDivElement | null>(null);
  const counter = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    // Moved by each frame callback: it stops while the main thread is held.
    let frame = 0;
    let x = 0;
    let count = 0;
    const tick = () => {
      x = (x + 4) % STRIP_PX;
      count += 1;
      if (frameBlock.current != null) {
        frameBlock.current.style.transform = `translateX(${x}px)`;
      }
      if (counter.current != null) {
        counter.current.textContent = String(count);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    // Moved by the compositor at a constant speed, whatever the main thread does.
    const animation = compositorBlock.current?.animate(
      [{transform: 'translateX(0)'}, {transform: `translateX(${STRIP_PX}px)`}],
      {duration: 1000, iterations: Infinity, direction: 'alternate'},
    );
    return () => {
      cancelAnimationFrame(frame);
      animation?.cancel();
    };
  }, []);
  return (
    <div aria-hidden {...stylex.props(styles.instruments)}>
      <div {...stylex.props(styles.lane)}>
        <div
          ref={compositorBlock}
          {...stylex.props(styles.block, styles.compositorBlock)}
        />
      </div>
      <div {...stylex.props(styles.row)}>
        <div ref={counter} {...stylex.props(styles.counter)}>
          0
        </div>
        <div {...stylex.props(styles.lane)}>
          <div
            ref={frameBlock}
            {...stylex.props(styles.block, styles.frameBlock)}
          />
        </div>
      </div>
      <div {...stylex.props(styles.row)}>
        <div ref={badge} {...stylex.props(styles.badge)}>
          DONE
        </div>
        <div ref={square} {...stylex.props(styles.square)} />
      </div>
    </div>
  );
}

/** The moving card's marker: a tab on its leading edge, for the ruler. */
function Tab() {
  return <div aria-hidden {...stylex.props(styles.tab)} />;
}

/** The row a take taps after the change, marked for the page's listeners. */
function Probe({children}: {children: ReactNode}) {
  return <div data-probe>{children}</div>;
}

/** The pop scenario's top screen: small, with the button that pops it. */
function DetailsBody({onTrigger}: {onTrigger: () => void}) {
  const stack = useNavigationStack();
  return (
    <>
      <Tab />
      <Text type="body">A small screen over the list. Pop returns to it.</Text>
      <div data-trigger>
        <Button
          label="Pop"
          variant="primary"
          onClick={() => {
            onTrigger();
            stack.pop();
          }}
        />
      </div>
      {Array.from({length: 26}, (_, index) => (
        <Text key={index} type="body">
          Detail line {index + 1}.
        </Text>
      ))}
    </>
  );
}

/** The push scenario's root: a short list and the button that pushes. */
function InboxBody({
  entering,
  onReady,
  onTrigger,
  trigger,
}: {
  entering: 'prepared' | 'retained';
  onReady: () => void;
  onTrigger: () => void;
  trigger: RefObject<HTMLDivElement | null>;
}) {
  const stack = useNavigationStack<string>();
  // The setup's own steps read the latest API: the cut push changes it.
  const stackRef = useRef(stack);
  useLayoutEffect(() => {
    stackRef.current = stack;
  });
  useEffect(() => {
    let stopped = false;
    const state = () =>
      cardOf('Transcript')?.getAttribute('data-navigation-screen-state');
    const waitFor = (wanted: string, then: () => void) => {
      const tick = () => {
        if (stopped) {
          return;
        }
        if (state() === wanted) {
          then();
        } else {
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
    };
    const ready = () => {
      window.setTimeout(() => {
        if (!stopped) {
          onReady();
        }
      }, 1000);
    };
    if (entering === 'retained') {
      stackRef.current.push('Transcript', {transition: 'cut'});
      waitFor('top', () => {
        stackRef.current.pop({transition: 'cut'});
        waitFor('hidden', ready);
      });
    } else {
      stackRef.current.prepare('Transcript');
      waitFor('prepared', ready);
    }
    return () => {
      stopped = true;
    };
  }, [entering, onReady]);
  return (
    <>
      <div data-trigger ref={trigger}>
        <Button
          label="Open transcript"
          variant="primary"
          onClick={() => {
            onTrigger();
            stack.push('Transcript');
          }}
        />
      </div>
      {Array.from({length: 12}, (_, index) => (
        <ListItem
          key={index}
          label={`Thread ${index + 1}`}
          description="A row of the short list"
        />
      ))}
    </>
  );
}

/** The push scenario's entering screen: a long transcript, a probe on top. */
function TranscriptBody({
  turns,
  onProbe,
}: {
  turns: number;
  onProbe: () => void;
}) {
  return (
    <>
      <Tab />
      <Probe>
        <ListItem label="Probe" description="Tap target" onClick={onProbe} />
      </Probe>
      {Array.from({length: turns}, (_, index) => (
        <Text key={index} type="body">
          <strong>
            {index % 2 === 0 ? 'Question' : 'Answer'} {index + 1}:
          </strong>{' '}
          a turn of the conversation, long enough to wrap onto a second line.
        </Text>
      ))}
    </>
  );
}

/**
 * Whether `element` is the stack's guard: the cards' one child that is not a
 * card. It carries no attribute of its own.
 */
function isGuard(element: Element): boolean {
  const parent = element.parentElement;
  return (
    parent != null &&
    !element.hasAttribute('data-navigation-screen') &&
    parent.querySelector(':scope > [data-navigation-screen]') != null
  );
}

/** What the take's focus log calls the element focus moved to. */
function focusName(element: Element | null): string {
  if (element == null || element === document.body) {
    return 'body';
  }
  if (element.closest('[data-probe]') != null) {
    return 'probe';
  }
  if (element.closest('[data-trigger]') != null) {
    return 'trigger';
  }
  if (element.getAttribute('role') === 'region') {
    return 'region';
  }
  if (/^H[1-6]$/.test(element.tagName)) {
    return 'title';
  }
  return element.tagName.toLowerCase();
}

function LiftTimingCell() {
  const [params] = useSearchParams();
  const scenario: Scenario = params.get('scenario') === 'push' ? 'push' : 'pop';
  const modeParam = params.get('mode');
  const mode: Mode = modeParam === 'B' || modeParam === 'C' ? modeParam : 'A';
  const entering =
    params.get('entering') === 'retained' ? 'retained' : 'prepared';
  const rows = queryNumber(params, 'rows', 2200);
  const overscan = queryNumber(params, 'overscan', 125);
  const turns = queryNumber(params, 'turns', 316);
  const movingKey = scenario === 'pop' ? 'Details' : 'Transcript';
  const square = useRef<HTMLDivElement | null>(null);
  const badge = useRef<HTMLDivElement | null>(null);
  const trigger = useRef<HTMLDivElement | null>(null);
  const takeRef = useRef<Take>({flips: [], focus: []});
  const [take, setTake] = useState<Take>({flips: [], focus: []});
  const [path, setPath] = useState<string[]>(
    scenario === 'pop' ? ['Details'] : [],
  );
  const [isReady, setReady] = useState(scenario === 'pop');
  const [sha, setSha] = useState('…');
  const [counts, setCounts] = useState('');
  const [landed, setLanded] = useState(false);
  // A take runs with Reduce Motion off: a cross-fade has no travel to
  // time, so the page shows no DONE badge then.
  const [isReducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => setReducedMotion(query.matches);
    read();
    query.addEventListener('change', read);
    return () => query.removeEventListener('change', read);
  }, []);
  const update = useCallback((change: (take: Take) => void) => {
    change(takeRef.current);
    setTake({...takeRef.current, flips: [...takeRef.current.flips]});
  }, []);

  useEffect(() => {
    void fetch('/version.json', {cache: 'no-store'})
      .then(response => (response.ok ? response.json() : null))
      .then((version: {commit?: string} | null) =>
        setSha(version?.commit?.slice(0, 12) ?? 'no version.json'),
      )
      .catch(() => setSha('no version.json'));
  }, []);

  // The element counts, a second after the screens are in place: the
  // windowed list fills in after its first commit.
  useEffect(() => {
    if (!isReady) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      const root = cardOf(null);
      const moving = cardOf(movingKey);
      setCounts(
        `elements: root ${root?.querySelectorAll('*').length ?? 0} · ${movingKey} ${moving?.querySelectorAll('*').length ?? 0}`,
      );
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [isReady, movingKey]);

  // The push scenario starts with focus on its trigger: iOS focuses no
  // button on a tap.
  useEffect(() => {
    if (isReady && scenario === 'push') {
      trigger.current?.querySelector<HTMLElement>('button')?.focus();
    }
  }, [isReady, scenario]);

  // Every press and focus move, by when it happened.
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const now = performance.now();
      if (target?.closest('[data-trigger]') != null) {
        update(current => {
          current.touch = event.timeStamp;
          current.touchDelay = now - event.timeStamp;
        });
        return;
      }
      const probe = document.querySelector('[data-probe]');
      const rect = probe?.getBoundingClientRect();
      if (
        probe == null ||
        rect == null ||
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      ) {
        return;
      }
      const looksDone = takeRef.current.looksDone?.at;
      const offset =
        looksDone == null
          ? ''
          : ` ${round1(event.timeStamp - looksDone)} ms after looks done`;
      // The row's screen as the browser dispatches the press: its hit test
      // waits for a busy main thread too.
      const card = target?.closest('[data-navigation-screen]');
      const hit =
        target == null
          ? 'nothing'
          : isGuard(target)
            ? 'guard'
            : card != null
              ? `${target.tagName.toLowerCase()} in ${card.getAttribute('data-navigation-screen')}`
              : 'nothing';
      let verdict: string;
      if (probe.closest('[inert]') != null) {
        verdict = 'ignored: screen still inert (lift pending)';
      } else if (target != null && isGuard(target)) {
        verdict = 'ignored: guard (screen lifted, guarded until looks done)';
      } else if (target != null && probe.contains(target)) {
        verdict = 'pressed';
      } else {
        verdict = 'ignored: missed the row';
      }
      update(current => {
        current.probe = {
          at: event.timeStamp,
          delay: now - event.timeStamp,
          verdict: `${verdict}${offset} (hit: ${hit})`,
          hit,
          offset,
          x: event.clientX,
          y: event.clientY,
        };
      });
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest('[data-probe]') == null) {
        return;
      }
      update(current => {
        current.landed = event.timeStamp;
        const probe = current.probe;
        current.probe = {
          at: probe?.at ?? event.timeStamp,
          delay: probe?.delay ?? 0,
          x: probe?.x ?? event.clientX,
          y: probe?.y ?? event.clientY,
          hit: probe?.hit ?? 'row',
          offset: probe?.offset ?? '',
          verdict: `✓ landed${probe?.offset ?? ''} (hit: ${probe?.hit ?? 'row'})`,
        };
      });
    };
    const since = (time: number) => {
      const touch = takeRef.current.touch;
      return touch == null ? '' : `, since +${round1(time - touch)} ms`;
    };
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const now = performance.now();
      update(current => {
        current.focus.push(`focus: ${focusName(target)}${since(now)}`);
      });
    };
    const onFocusOut = (event: FocusEvent) => {
      if (event.relatedTarget == null) {
        const now = performance.now();
        // Focus left with nowhere to go: it is on the body.
        window.setTimeout(() => {
          if (document.activeElement === document.body) {
            update(current => {
              current.focus.push(`focus: body${since(now)}`);
            });
          }
        }, 0);
      }
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('focusin', onFocusIn, true);
    document.addEventListener('focusout', onFocusOut, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('focusin', onFocusIn, true);
      document.removeEventListener('focusout', onFocusOut, true);
    };
  }, [update]);

  /** Shows DONE on the compositor at the planned moment the change looks done. */
  const showDone = useCallback(
    (startedAt: number, offsetMs: number) => {
      const element = badge.current;
      if (element == null) {
        return;
      }
      const motion = cardOf(movingKey)
        ?.getAnimations()
        .find(animation => animation.playState !== 'idle');
      const fromTrace = () => {
        update(current => {
          if (current.looksDone != null) {
            current.looksDone.source = 'main thread';
          }
        });
        window.setTimeout(
          () => {
            element.style.opacity = '1';
          },
          Math.max(0, startedAt + offsetMs - performance.now()),
        );
      };
      if (motion == null) {
        fromTrace();
        return;
      }
      void motion.ready.then(() => {
        const done = element.animate([{opacity: 0}, {opacity: 1}], {
          duration: 1,
          delay: offsetMs,
          fill: 'forwards',
        });
        done.startTime = motion.startTime;
      }, fromTrace);
    },
    [movingKey, update],
  );

  const onTrace = useCallback(
    (event: NavigationTraceEvent) => {
      if (event.type === 'flip') {
        // In the flip's own task, right after its forced style and layout.
        const element = square.current;
        if (element != null) {
          element.style.backgroundColor =
            element.style.backgroundColor === 'gold' ? 'black' : 'gold';
        }
      }
      update(current => {
        switch (event.type) {
          case 'commit':
            current.commit = {at: event.at, layoutMs: event.layoutMs};
            break;
          case 'first-frame':
            current.firstFrame = {at: event.at, travel: event.travel};
            break;
          case 'flip':
            current.flips.push({
              at: event.at,
              end: event.end,
              screens: event.screens
                .map(
                  screen => `${screen.key} ${screen.inert ? 'set' : 'lifted'}`,
                )
                .join(', '),
            });
            break;
          case 'looks-done':
            current.looksDone = {
              at: event.at,
              offsetMs: event.offsetMs,
              source: 'compositor',
            };
            break;
          case 'guard-off':
            current.guardOff = event.at;
            break;
          case 'settle':
            current.settle = event.at;
            break;
          case 'focus':
            break;
        }
      });
      if (
        event.type === 'looks-done' &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        showDone(event.startedAt, event.offsetMs);
      }
    },
    [showDone, update],
  );

  const onTrigger = useCallback(() => {
    // The press's own time comes from its pointerdown.
  }, []);
  const onReady = useCallback(() => setReady(true), []);
  const onProbe = useCallback(() => setLanded(true), []);

  const root =
    scenario === 'pop' ? (
      <NavigationScreen title="Inbox" scroll="content">
        <WindowedList
          count={rows}
          overscan={overscan}
          renderRow={index =>
            index === 2 ? (
              <Probe>
                <ListItem
                  label={`Thread ${index + 1}`}
                  description="The probe row"
                  onClick={onProbe}
                  xstyle={landed ? styles.probeLanded : undefined}
                />
              </Probe>
            ) : (
              <ListItem
                label={`Thread ${index + 1}`}
                description="A covered row"
              />
            )
          }
        />
      </NavigationScreen>
    ) : (
      <NavigationScreen title="Inbox">
        <InboxBody
          entering={entering}
          onReady={onReady}
          onTrigger={onTrigger}
          trigger={trigger}
        />
      </NavigationScreen>
    );

  const first = take.firstFrame?.at;
  const fromFirst = (time: number) =>
    first == null
      ? '?'
      : `${time - first >= 0 ? '+' : ''}${round1(time - first)}`;
  const flipLine =
    take.flips.length === 0
      ? null
      : take.flips
          .map(
            flip =>
              `flip ${fromFirst(flip.at)} → ${fromFirst(flip.end)} ms after the first moved frame (${round1(flip.end - flip.at)} ms: ${flip.screens})`,
          )
          .join(' · ');
  const touch = take.touch;
  const fromTouch = (time: number | undefined) =>
    time == null || touch == null ? '–' : `+${round1(time - touch)}`;
  const lines = [
    `${isReady ? 'ready' : 'setting up…'} · ${scenario}, mode ${mode} (${FLIP_TIMING[mode]}), awayStyle ${AWAY_STYLE[mode]}${scenario === 'push' ? `, entering ${entering}` : ''} · prototype at ${sha}`,
    ...(isReducedMotion ? ['Reduce Motion on: take invalid'] : []),
    counts,
    ...(mode === 'C'
      ? []
      : [
          'guard: one layer over the stack (prototype); the record guards each screen and never the new top',
        ]),
    ...(touch == null
      ? []
      : [
          `trigger touch at ${round1(touch)} ms (handler ${round1(take.touchDelay ?? 0)} ms late)`,
        ]),
    ...(take.commit == null
      ? []
      : [
          `commit ${fromTouch(take.commit.at)} ms, its layout ${round1(take.commit.layoutMs)} ms · first moved frame ${fromTouch(take.firstFrame?.at)} ms (travel ${take.firstFrame?.travel ?? '–'})`,
        ]),
    ...(flipLine == null ? [] : [flipLine]),
    ...(take.looksDone == null
      ? []
      : [
          `looks done ${fromTouch(take.looksDone.at)} ms (DONE on the ${take.looksDone.source}) · settle ${fromTouch(take.settle)} ms · guard off ${fromTouch(take.guardOff)} ms`,
          `probe delay for looks done: ${touch == null ? '–' : round1(take.looksDone.at - touch)} ms`,
        ]),
    ...(take.probe == null
      ? []
      : [
          `probe: ${take.probe.verdict} (touch ${fromTouch(take.probe.at)} ms, handler ${round1(take.probe.delay)} ms late)`,
        ]),
    ...take.focus,
    navigator.userAgent,
  ];

  return (
    <>
      <Ruler />
      <Stage>
        <NavigationStack
          label="Inbox"
          root={root}
          path={path}
          onPathChange={setPath}
          getKey={entry => entry}
          retainPopped={scenario === 'push' && entering === 'retained' ? 1 : 0}
          flipTiming={FLIP_TIMING[mode]}
          awayStyle={AWAY_STYLE[mode]}
          onTrace={onTrace}
          renderScreen={entry => (
            <NavigationScreen title={entry}>
              {entry === 'Details' ? (
                <DetailsBody onTrigger={onTrigger} />
              ) : (
                <TranscriptBody turns={turns} onProbe={onProbe} />
              )}
            </NavigationScreen>
          )}
        />
      </Stage>
      <Instruments square={square} badge={badge} />
      <div aria-hidden {...stylex.props(styles.header)}>
        <div {...stylex.props(styles.letter)}>{mode}</div>
        <div>{scenario}</div>
        <div>{modeLabel(mode, scenario)}</div>
        <div>prototype at {sha}</div>
        {flipLine != null ? <div>{flipLine}</div> : null}
      </div>
      {take.probe != null ? (
        <>
          <div
            aria-hidden
            {...stylex.props(
              styles.dot,
              styles.dotAt(take.probe.x, take.probe.y),
            )}
          />
          <div aria-hidden {...stylex.props(styles.verdict)}>
            {take.probe.verdict}
          </div>
        </>
      ) : null}
      <Readout
        links={(['pop', 'push'] as const).flatMap(each =>
          (['A', 'B', 'C'] as const).map(letter => ({
            label: `${each} ${letter}`,
            href: `${PAGE}?scenario=${each}&mode=${letter}`,
          })),
        )}
        lines={lines}
      />
    </>
  );
}

export default function NavigationStackLiftTimingPage() {
  return (
    <Suspense>
      <LiftTimingCell />
    </Suspense>
  );
}
