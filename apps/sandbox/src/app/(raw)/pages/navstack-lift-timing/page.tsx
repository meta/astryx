// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file page.tsx
 * @input `?scenario=pop|push` (pop by default), `?mode=A|B|C` (A by
 *   default), `?entering=prepared|retained` (push only; prepared by
 *   default), and the sizes `?rows=<n>` (2,200), `?overscan=<n>` (125) and
 *   `?turns=<n>` (316). `?slow=<k>` runs every spring of the change k times
 *   slower (the stack's prototype time scale), for a real tap inside the
 *   window between visually done and the settle. `?synthetic=1` (at k = 1
 *   only) presses the probe row from script in the frame the change is
 *   visually done. `?take=<id>` names one take; the readout's take links
 *   reload the cell with a new one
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
  type MouseEvent as ReactMouseEvent,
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
  shownX,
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
const SYNTHETIC_LABEL =
  "synthetic, page-dispatched; real-touch delivery not measured (the rig's tap floor is about 2.6 s)";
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
  slowed: {
    fontSize: 22,
    fontWeight: 700,
    color: 'red',
  },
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
  /** The first frame the moving card is within 1 CSS px of rest (the stack's). */
  visuallyDone?: number;
  /** For a pop, the first frame the revealed screen is within 1 CSS px of rest. */
  revealedDone?: number;
  synthetic?: {
    at: number;
    x: number;
    y: number;
    hit: string;
    screenInert: boolean;
    verdict: string;
  };
  probe?: {
    at: number;
    delay: number;
    verdict: string;
    /** The verdict alone, without its offset and hit. */
    head: string;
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
  onProbe: (event: ReactMouseEvent) => void;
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
  const slowParam = queryNumber(params, 'slow', 1);
  const slow = Number.isFinite(slowParam) && slowParam >= 1 ? slowParam : 1;
  const isSlowed = slow !== 1;
  const wantsSynthetic = params.get('synthetic') === '1';
  const isSynthetic = wantsSynthetic && !isSlowed;
  // The screen whose lift the take compares with visually done.
  const liftKey = scenario === 'pop' ? 'root' : 'screen-Transcript';
  const cellKey = `navstack-lift-timing|${scenario}|${mode}${scenario === 'push' ? `|${entering}` : ''}`;
  // The take links reload this cell, so a rig starts each take with one tap
  // on the page.
  const cellQuery = `scenario=${scenario}&mode=${mode}${scenario === 'push' && entering === 'retained' ? '&entering=retained' : ''}`;
  const takeId = params.get('take');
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
  // Whether the probe row's own click handler ran for the synthetic press.
  const syntheticClickRef = useRef(false);
  const [calibration, setCalibration] = useState<ReadonlyArray<string>>([]);
  const [loadedAt] = useState(() => Date.now());
  const [suggestedK, setSuggestedK] = useState<number | null>(null);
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

  // For a pop, the first frame the revealed screen is within 1 CSS px of
  // rest, printed beside the record's measure.
  const watchRevealed = useCallback(
    (since: number) => {
      const deadline = since + 5000 * slow;
      let moved = false;
      const tick = (time: number) => {
        const root = cardOf(null);
        const x = root == null ? null : shownX(root);
        if (x != null && Math.abs(x) > 1) {
          moved = true;
        } else if (x != null && moved) {
          update(current => {
            current.revealedDone = time;
          });
          return;
        }
        if (time < deadline) {
          requestAnimationFrame(tick);
        }
      };
      requestAnimationFrame(tick);
    },
    [slow, update],
  );

  // Every press and focus move, by when it happened.
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      // The synthetic press reports itself; only a real touch counts here.
      if (!event.isTrusted) {
        return;
      }
      const target = event.target instanceof Element ? event.target : null;
      const now = performance.now();
      if (target?.closest('[data-trigger]') != null) {
        update(current => {
          current.touch = event.timeStamp;
          current.touchDelay = now - event.timeStamp;
        });
        if (scenario === 'pop') {
          watchRevealed(event.timeStamp);
        }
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
          head: verdict,
          hit,
          offset,
          x: event.clientX,
          y: event.clientY,
        };
      });
    };
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!event.isTrusted || target?.closest('[data-probe]') == null) {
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
          head: '✓ landed',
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
  }, [update, scenario, watchRevealed]);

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

  /**
   * Prototype only: in the frame the change is visually done, presses the
   * probe row's centre from script, as a finger's press reaches the page:
   * pointerdown, pointerup and click on what the browser hits there.
   */
  const pressSynthetically = useCallback(
    (at: number) => {
      const probe = document.querySelector<HTMLElement>('[data-probe]');
      if (probe == null) {
        return;
      }
      const rect = probe.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const screenInert = probe.closest('[inert]') != null;
      const hitElement = document.elementFromPoint(x, y);
      const card = hitElement?.closest('[data-navigation-screen]');
      const hit =
        hitElement == null
          ? 'nothing'
          : isGuard(hitElement)
            ? 'guard'
            : card != null
              ? `${hitElement.tagName.toLowerCase()} in ${card.getAttribute('data-navigation-screen')}`
              : 'nothing';
      syntheticClickRef.current = false;
      if (hitElement != null) {
        const eventInit = {
          bubbles: true,
          cancelable: true,
          composed: true,
          clientX: x,
          clientY: y,
        };
        const pointer = {
          ...eventInit,
          pointerId: 1,
          pointerType: 'touch',
          isPrimary: true,
          button: 0,
        };
        hitElement.dispatchEvent(
          new PointerEvent('pointerdown', {...pointer, buttons: 1}),
        );
        hitElement.dispatchEvent(
          new PointerEvent('pointerup', {...pointer, buttons: 0}),
        );
        hitElement.dispatchEvent(
          new MouseEvent('click', {...eventInit, button: 0, detail: 1}),
        );
      }
      const verdict = syntheticClickRef.current
        ? '✓ landed'
        : screenInert
          ? 'ignored: screen still inert (lift pending)'
          : hitElement != null && isGuard(hitElement)
            ? 'ignored: guard (screen lifted, guarded until looks done)'
            : 'ignored: missed the row';
      update(current => {
        current.synthetic = {at, x, y, hit, screenInert, verdict};
      });
    },
    [update],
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
          case 'visually-done':
            current.visuallyDone = event.at;
            break;
        }
      });
      const isReduced = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      if (event.type === 'looks-done' && !isReduced) {
        showDone(event.startedAt, event.offsetMs);
      }
      // In the stack's own frame callback, after its work for that frame.
      if (event.type === 'visually-done' && isSynthetic && !isReduced) {
        pressSynthetically(event.at);
      }
    },
    [showDone, update, isSynthetic, pressSynthetically],
  );

  // After the settle (and B's flip there, or C's pop lift in the commit that
  // follows it): the ×1 take stores the cell's native calibration, and a
  // slowed take compares its own lift and verdict with it.
  useEffect(() => {
    if (take.settle == null) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      if (isReducedMotion) {
        setCalibration([
          'calibration: not stored (Reduce Motion on: take invalid)',
        ]);
        return;
      }
      const done = takeRef.current;
      const touchAt = done.touch;
      const visually = done.visuallyDone;
      const lift = done.flips.find(flip =>
        flip.screens.split(', ').includes(`${liftKey} lifted`),
      );
      if (touchAt == null || visually == null || lift == null) {
        setCalibration([
          'calibration: no trigger touch, visually-done frame or lift in this take',
        ]);
        return;
      }
      const t0 = (done.commit?.at ?? touchAt) - touchAt;
      const reached = visually - touchAt;
      const liftVsDone = lift.end - visually;
      const key = `${cellKey}|${sha}`;
      const signed = (ms: number) =>
        `${ms < 0 ? '−' : '+'}${round1(Math.abs(ms))}`;
      if (!isSlowed) {
        const stored = {
          t0,
          visuallyDone: reached,
          liftVsDone,
          synthetic: done.synthetic?.verdict ?? null,
        };
        window.localStorage.setItem(key, JSON.stringify(stored));
        const k = (2600 - t0) / (reached - t0);
        setCalibration([
          `native calibration stored for this cell: t0 +${round1(t0)} ms, visually done +${round1(reached)} ms, lift ${signed(liftVsDone)} ms vs visually done${stored.synthetic == null ? '' : `, synthetic ${stored.synthetic}`}`,
          `slow for visually done at 2.6 s: k = (2600 − t0)/(L₁ − t0) = ${round1(k)} → ${Math.round(k * 2) / 2}`,
        ]);
        return;
      }
      const raw = window.localStorage.getItem(key);
      const native =
        raw == null
          ? null
          : (JSON.parse(raw) as {liftVsDone: number; synthetic: string | null});
      const out: string[] = [];
      if (native == null) {
        out.push('not representative: no ×1 take for this cell');
      } else {
        const same = native.liftVsDone < 0 === liftVsDone < 0;
        out.push(
          `lift vs visually done: native ${signed(native.liftVsDone)} ms, slowed ${signed(liftVsDone)} ms → representative: ${same ? 'yes' : 'no'}`,
        );
      }
      const probe = done.probe;
      const settleAt = done.settle;
      if (probe != null && settleAt != null) {
        const inWindow = visually <= probe.at && probe.at < settleAt;
        if (inWindow) {
          out.push(
            native?.synthetic == null
              ? 'synthetic ×1: none stored for this cell'
              : `synthetic ×1: ${native.synthetic} → ${native.synthetic === probe.head ? 'match' : 'MISMATCH'}`,
          );
        }
      }
      setCalibration(out);
    }, 400 * slow);
    return () => window.clearTimeout(timer);
  }, [take.settle, liftKey, cellKey, sha, isSlowed, slow, isReducedMotion]);

  // The slowed take's k: the one this cell's stored ×1 take suggests, read
  // again once a ×1 take stores its calibration.
  useEffect(() => {
    const raw = window.localStorage.getItem(`${cellKey}|${sha}`);
    const stored =
      raw == null
        ? null
        : (JSON.parse(raw) as {t0: number; visuallyDone: number});
    setSuggestedK(
      stored == null
        ? null
        : Math.round(
            ((2600 - stored.t0) / (stored.visuallyDone - stored.t0)) * 2,
          ) / 2,
    );
  }, [cellKey, sha, calibration]);

  const onTrigger = useCallback(() => {
    // The press's own time comes from its pointerdown.
  }, []);
  const onReady = useCallback(() => setReady(true), []);
  const onProbe = useCallback((event: ReactMouseEvent) => {
    if (!event.nativeEvent.isTrusted) {
      syntheticClickRef.current = true;
    }
    setLanded(true);
  }, []);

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
  const probe = take.probe;
  const reachedAt = take.visuallyDone;
  const settledAt = take.settle;
  const nativeOffset =
    probe == null || reachedAt == null ? null : (probe.at - reachedAt) / slow;
  const slowedLine =
    !isSlowed ||
    probe == null ||
    reachedAt == null ||
    settledAt == null ||
    touch == null
      ? null
      : `SLOWED ×${slow} · visually done ${fromTouch(reachedAt)} ms · settle ${fromTouch(settledAt)} ms · probe down ${fromTouch(probe.at)} ms (after the trigger's pointerdown) → ${round1((probe.at - reachedAt) / slow)} ms after visually done at native speed, ${round1((settledAt - probe.at) / slow)} ms before the settle · ${probe.head} (hit: ${probe.hit}) · ${probe.at < reachedAt ? 'before visually done (not counted)' : probe.at >= settledAt ? 'after the settle (not counted)' : 'in window'}`;
  const synthetic = take.synthetic;
  const syntheticLine =
    synthetic == null
      ? null
      : `synthetic at visually done ${fromTouch(synthetic.at)} ms (${take.looksDone == null ? '–' : round1(synthetic.at - take.looksDone.at)} ms after the planned looks-done): ${synthetic.verdict} (hit: ${synthetic.hit}; probe screen inert at dispatch: ${synthetic.screenInert ? 'yes' : 'no'})`;
  const caption = `prototype #12002 at ${sha}, choice ${mode}, ${isSlowed ? `spring slowed ×${slow} (response 0.3 s → ${round1(0.3 * slow * 1000) / 1000} s, same damping)` : 'spring at native speed (response 0.3 s)'}${nativeOffset == null ? '' : `; probe ${nativeOffset < 0 ? '−' : '+'}${round1(Math.abs(nativeOffset))} ms after visually done at native speed`}`;
  // A take's id: a counter carried in the URL, and the load time.
  const nextTake = `${(Number.parseInt(takeId ?? '', 10) || 0) + 1}-${loadedAt}`;
  const lines = [
    `${isReady ? 'ready' : 'setting up…'} · ${scenario}, mode ${mode} (${FLIP_TIMING[mode]}), awayStyle ${AWAY_STYLE[mode]}${scenario === 'push' ? `, entering ${entering}` : ''}${isSlowed ? `, slow ×${slow}` : ''}${isSynthetic ? ', synthetic' : ''} · prototype at ${sha}${takeId == null ? '' : ` · take ${takeId}`}`,
    ...(isReducedMotion ? ['Reduce Motion on: take invalid'] : []),
    ...(isSlowed
      ? [`SLOWED ×${slow}: tap verdict only, not for frame drops`]
      : []),
    ...(isSynthetic ? [SYNTHETIC_LABEL] : []),
    ...(wantsSynthetic && isSlowed
      ? ['synthetic runs only at slow=1: off for this take']
      : []),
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
    ...(scenario === 'pop' && reachedAt != null
      ? [
          `visually done (the record's measure, the leaving card) ${fromTouch(reachedAt)} ms · the revealed screen within 1 px ${fromTouch(take.revealedDone)} ms`,
        ]
      : []),
    ...(syntheticLine == null ? [] : [syntheticLine]),
    ...(slowedLine == null ? [] : [slowedLine]),
    ...calibration,
    ...(suggestedK == null
      ? [
          'take slowed: its link appears once this cell has a ×1 take at this sha',
        ]
      : []),
    caption,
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
          motionTimeScale={slow}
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
      <div aria-hidden data-header {...stylex.props(styles.header)}>
        <div {...stylex.props(styles.letter)}>{mode}</div>
        {isSlowed ? (
          <div {...stylex.props(styles.slowed)}>
            SLOWED ×{slow}: tap verdict only, not for frame drops
          </div>
        ) : null}
        {isSynthetic ? <div>{SYNTHETIC_LABEL}</div> : null}
        <div>{scenario}</div>
        <div>{modeLabel(mode, scenario)}</div>
        <div>prototype at {sha}</div>
        {flipLine != null ? <div>{flipLine}</div> : null}
      </div>
      {synthetic != null ? (
        <>
          <div
            aria-hidden
            {...stylex.props(
              styles.dot,
              styles.dotAt(synthetic.x, synthetic.y),
            )}
          />
          <div aria-hidden {...stylex.props(styles.verdict)}>
            what the browser would hit at looks-done: {synthetic.verdict} (hit:{' '}
            {synthetic.hit})
          </div>
        </>
      ) : null}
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
        links={[
          {
            label: 'take ×1 synthetic',
            href: `${PAGE}?${cellQuery}&slow=1&synthetic=1&take=${nextTake}`,
          },
          ...(suggestedK == null
            ? []
            : [
                {
                  label: `take slowed ×${suggestedK}`,
                  href: `${PAGE}?${cellQuery}&slow=${suggestedK}&take=${nextTake}`,
                },
              ]),
          ...(['pop', 'push'] as const).flatMap(each =>
            (['A', 'B', 'C'] as const).map(letter => ({
              label: `${each} ${letter}`,
              href: `${PAGE}?scenario=${each}&mode=${letter}`,
            })),
          ),
        ]}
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
