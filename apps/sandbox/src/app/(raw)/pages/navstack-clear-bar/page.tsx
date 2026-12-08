// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file page.tsx
 * @input `?mode=today|proposed` (today by default) and `?take=<id>`, which
 *   the readout's take links set
 * @output A full-page NavigationStack whose root list starts scrolled so the
 *   row Thread 1 sits under the bar's empty trailing end, marked by a ring.
 *   A tap there: today the clear bar takes it, as the stack ships; proposed,
 *   the row does, the prototype's `barHits`. Under a mouse the bar paints its
 *   surface and takes the click in both. The readout gives each press's
 *   target, the element at its point, the verdict and the edge veil
 * @position A raw page for filming taps through a clear bar on a phone, and
 *   checking a mouse's in a desktop browser. One take per load
 */

import {Suspense, useCallback, useEffect, useRef, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import * as stylex from '@stylexjs/stylex';
import {NavigationScreen, NavigationStack} from '@astryxdesign/lab';
import {ListItem} from '@astryxdesign/core/List';
import {
  cardOf,
  Lanes,
  PressDot,
  Readout,
  Stage,
  useBuildSha,
  useNextTake,
} from '../../navigationStackCells';

const PAGE = '/sandbox/pages/navstack-clear-bar/';

type Mode = 'today' | 'proposed';

const BAR_HITS = {today: 'box', proposed: 'controls'} as const;

/** The bar's middle, where the tap goes. */
const TAP_Y = 22;

/** The root stays on top: the page pushes nothing. */
const NO_PATH: string[] = [];

const styles = stylex.create({
  ring: {
    position: 'fixed',
    zIndex: 12,
    width: 28,
    height: 28,
    marginInlineStart: -14,
    marginTop: -14,
    borderRadius: '50%',
    borderWidth: 3,
    borderStyle: 'solid',
    borderColor: 'magenta',
    pointerEvents: 'none',
  },
  ringAt: (x: number, y: number) => ({
    insetInlineStart: x,
    top: y,
  }),
  landed: {
    backgroundColor: 'palegreen',
  },
});

/** An element's short name: its tag, a label, and the screen or bar it is in. */
function describe(element: Element | null): string {
  if (element == null) {
    return 'nothing';
  }
  const label =
    element.getAttribute('aria-label') ??
    element.textContent?.trim().slice(0, 24) ??
    '';
  const bar = element.closest('[data-navigation-bar]');
  const card = element.closest('[data-navigation-screen]');
  const place =
    bar != null
      ? `bar ${bar.getAttribute('data-navigation-bar')}`
      : card != null
        ? `screen ${card.getAttribute('data-navigation-screen')}`
        : element.closest('[role="region"]') != null
          ? 'the bar'
          : 'the page';
  return `${element.tagName.toLowerCase()}${label === '' ? '' : ` "${label}"`} in ${place}`;
}

/** Whether a press's target is the bar's, not a screen's. */
function isInBar(element: Element | null): boolean {
  return (
    element != null &&
    element.closest('[role="region"]') != null &&
    element.closest('[data-navigation-screen]') == null
  );
}

function ClearBarCell() {
  const [params] = useSearchParams();
  const mode: Mode = params.get('mode') === 'proposed' ? 'proposed' : 'today';
  const take = params.get('take');
  const nextTake = useNextTake(take);
  const sha = useBuildSha();
  const [isReady, setReady] = useState(false);
  const [tapX, setTapX] = useState(0);
  const [pointer, setPointer] = useState('');
  const [landed, setLanded] = useState(false);
  const [presses, setPresses] = useState<string[]>([]);
  const clicked = useRef(false);

  // The row under the bar's middle, at its empty trailing end.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const probe = document.querySelector<HTMLElement>('[data-probe]');
      const scroller = probe?.closest<HTMLElement>(
        '[data-scroll-axis="block"]',
      );
      if (probe == null || scroller == null) {
        return;
      }
      const rect = probe.getBoundingClientRect();
      scroller.scrollTop += rect.top + rect.height / 2 - TAP_Y;
      setTapX(window.innerWidth - 40);
      setPointer(
        window.matchMedia('(pointer: coarse)').matches
          ? 'coarse: the bar is clear'
          : 'fine: the bar paints its surface',
      );
      setReady(true);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // Each press: its target, the element at its point, and, once its click
  // has had its turn, the verdict.
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      const atPoint = document.elementFromPoint(event.clientX, event.clientY);
      clicked.current = false;
      window.setTimeout(() => {
        const veil = cardOf(null)?.querySelector(
          '[data-navigation-scroll-edge]',
        );
        const opacity =
          veil == null ? 0 : Number(getComputedStyle(veil).opacity);
        const verdict = clicked.current
          ? 'landed'
          : isInBar(target)
            ? 'swallowed (hit: bar)'
            : 'missed';
        setPresses(current => [
          ...current,
          `press at (${Math.round(event.clientX)}, ${Math.round(event.clientY)}): target ${describe(target)}; elementFromPoint ${describe(atPoint)}; ${verdict}; edge veil ${opacity > 0.01 ? `on (${Math.round(opacity * 100) / 100})` : 'off'}`,
        ]);
      }, 400);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () =>
      document.removeEventListener('pointerdown', onPointerDown, true);
  }, []);

  const onProbe = useCallback(() => {
    clicked.current = true;
    setLanded(true);
  }, []);

  const root = (
    <NavigationScreen title="Inbox">
      {Array.from({length: 40}, (_, index) =>
        index === 0 ? (
          <div key={index} data-probe>
            <ListItem
              label="Thread 1"
              description="The row under the bar"
              onClick={onProbe}
              xstyle={landed ? styles.landed : undefined}
            />
          </div>
        ) : (
          <ListItem
            key={index}
            label={`Thread ${index + 1}`}
            description="A row of the inbox"
          />
        ),
      )}
    </NavigationScreen>
  );

  const lines = [
    `${isReady ? 'ready' : 'setting up…'} · clear bar, mode ${mode} (barHits ${BAR_HITS[mode]}) · prototype at ${sha}${take == null ? '' : ` · take ${take}`}`,
    `pointer ${pointer}`,
    `tap the ring at (${tapX}, ${TAP_Y}): Thread 1 is under the bar's empty trailing end`,
    'expected under a finger: today, swallowed (hit: bar); proposed, landed. Under a mouse: swallowed in both',
    ...presses,
    navigator.userAgent,
  ];

  return (
    <>
      <Stage>
        <NavigationStack
          label="Inbox"
          root={root}
          path={NO_PATH}
          onPathChange={() => {}}
          barHits={BAR_HITS[mode]}
          renderScreen={entry => <NavigationScreen title={entry} />}
        />
      </Stage>
      {isReady ? (
        <div
          aria-hidden
          {...stylex.props(styles.ring, styles.ringAt(tapX, TAP_Y))}
        />
      ) : null}
      <Lanes />
      <PressDot isAnyPress />
      <Readout
        links={[
          {label: 'take today', href: `${PAGE}?mode=today&take=${nextTake}`},
          {
            label: 'take proposed',
            href: `${PAGE}?mode=proposed&take=${nextTake}`,
          },
        ]}
        lines={lines}
      />
    </>
  );
}

export default function NavigationStackClearBarPage() {
  return (
    <Suspense>
      <ClearBarCell />
    </Suspense>
  );
}
