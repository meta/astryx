// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file page.tsx
 * @input `?mode=today|proposed` (today by default) and `?take=<id>`, which
 *   the readout's take links set
 * @output A full-page NavigationStack at Inbox, then Thread 1. Replace top,
 *   in the readout, changes the top entry at the same depth. Today the new
 *   thread shows at once, as the stack ships; proposed, it moves in as one
 *   push over the old one, the prototype's `replaceMotion`. The readout lists
 *   each change's transition events, its first frame, and whether the old
 *   thread is still mounted after the settle
 * @position A raw page for filming a same-depth replacement on a phone, from
 *   a pull request's preview. One take per load
 */

import {
  Suspense,
  useCallback,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {useSearchParams} from 'react-router-dom';
import * as stylex from '@stylexjs/stylex';
import {
  NavigationScreen,
  NavigationStack,
  type NavigationTransitionEvent,
} from '@astryxdesign/lab';
import {Button} from '@astryxdesign/core/Button';
import {ListItem} from '@astryxdesign/core/List';
import {Text} from '@astryxdesign/core/Text';
import {
  CardTab,
  cardOf,
  Lanes,
  PressDot,
  Readout,
  Ruler,
  Stage,
  useBuildSha,
  useNextTake,
  watchFirstMove,
} from '../../navigationStackCells';

const PAGE = '/sandbox/pages/navstack-replace/';

type Mode = 'today' | 'proposed';

const REPLACE_MOTION = {today: 'in-place', proposed: 'push'} as const;

const styles = stylex.create({
  thread: {
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    padding: 16,
  },
});

const round1 = (value: number) => Math.round(value * 10) / 10;

/** A thread: its messages, and the tab the ruler reads on its card. */
function ThreadBody({name}: {name: string}) {
  return (
    <div {...stylex.props(styles.thread)}>
      <CardTab />
      <Text type="body">{name}, the top of the stack.</Text>
      {Array.from({length: 30}, (_, index) => (
        <Text key={index} type="body">
          {name}, message {index + 1}.
        </Text>
      ))}
    </div>
  );
}

function ReplaceCell() {
  const [params] = useSearchParams();
  const mode: Mode = params.get('mode') === 'proposed' ? 'proposed' : 'today';
  const take = params.get('take');
  const nextTake = useNextTake(take);
  const sha = useBuildSha();
  const [path, setPath] = useState<string[]>(['Thread 1']);
  const [events, setEvents] = useState<string[]>([]);
  const touch = useRef<number | null>(null);
  const log = useCallback(
    (line: string) => setEvents(current => [...current, line]),
    [],
  );
  const since = useCallback(
    (time: number) =>
      touch.current == null ? '' : ` +${round1(time - touch.current)} ms`,
    [],
  );

  const onTransition = useCallback(
    (event: NavigationTransitionEvent) => {
      log(
        `${event.phase}: ${event.kind}, cause ${event.cause}${event.isCut ? ', cut' : ''}${since(performance.now())}`,
      );
    },
    [log, since],
  );

  const onPress = useCallback((event: ReactPointerEvent) => {
    touch.current = event.timeStamp;
  }, []);

  const replace = useCallback(() => {
    const old = path.at(-1) ?? 'Thread 1';
    const next = old === 'Thread 1' ? 'Thread 2' : 'Thread 1';
    const at = touch.current ?? performance.now();
    log(`replace top: ${old} → ${next}`);
    watchFirstMove(
      next,
      at,
      width => width,
      () => 0,
      move =>
        log(
          `first frame showing ${next}: +${move.ms} ms after the press, travel ${move.travel} (1 = at rest)`,
        ),
    );
    // After any settle: the old thread leaves once the change lands.
    window.setTimeout(() => {
      log(`${old} after 1 s: ${cardOf(old) == null ? 'unmounted' : 'mounted'}`);
    }, 1000);
    setPath([next]);
  }, [path, log]);

  const root = (
    <NavigationScreen title="Inbox">
      {Array.from({length: 12}, (_, index) => (
        <ListItem
          key={index}
          label={`Thread ${index + 1}`}
          description="A row of the inbox"
        />
      ))}
    </NavigationScreen>
  );

  const lines = [
    `ready · replace, mode ${mode} (replaceMotion ${REPLACE_MOTION[mode]}) · prototype at ${sha}${take == null ? '' : ` · take ${take}`}`,
    'expected: today, the new thread in one frame with no motion and no transition events; proposed, one push over the old thread (push, cause path)',
    ...events,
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
          replaceMotion={REPLACE_MOTION[mode]}
          onTransition={onTransition}
          renderScreen={entry => (
            <NavigationScreen title={entry}>
              <ThreadBody name={entry} />
            </NavigationScreen>
          )}
        />
      </Stage>
      <Lanes />
      <PressDot />
      <Readout
        links={[
          {
            label: 'take today',
            href: `${PAGE}?mode=today&take=${nextTake}`,
          },
          {
            label: 'take proposed',
            href: `${PAGE}?mode=proposed&take=${nextTake}`,
          },
        ]}
        lines={lines}>
        <div data-trigger onPointerDown={onPress}>
          <Button label="Replace top" onClick={replace} />
        </div>
      </Readout>
    </>
  );
}

export default function NavigationStackReplacePage() {
  return (
    <Suspense>
      <ReplaceCell />
    </Suspense>
  );
}
