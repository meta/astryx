// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file page.tsx
 * @input None in the URL: the device stores the mode (today by default),
 *   and the readout's switch changes it and reloads, so one Home Screen icon
 *   serves both arms
 * @output A full-page NavigationStack at Inbox, then Thread 1, whose bar has
 *   Back, a title and an end control. Today the bar runs under the status bar
 *   in a home-screen web app, as the stack ships; proposed, it keeps clear of
 *   the safe area, the prototype's `barSafeArea`. The readout gives whether
 *   the page runs standalone, the safe-area insets, the bar's and each
 *   control's box, and whether the controls clear the insets
 * @position A raw page to add to the Home Screen and film on a phone, in
 *   portrait and landscape. Its HTML sets `viewport-fit=cover` and asks for
 *   a standalone web app with a translucent status bar
 */

import {useCallback, useEffect, useRef, useState} from 'react';
import * as stylex from '@stylexjs/stylex';
import {NavigationScreen, NavigationStack} from '@astryxdesign/lab';
import {Button} from '@astryxdesign/core/Button';
import {ListItem} from '@astryxdesign/core/List';
import {Text} from '@astryxdesign/core/Text';
import {Readout, Stage, useBuildSha} from '../../navigationStackCells';

type Mode = 'today' | 'proposed';

const STORAGE_KEY = 'navstack-safe-area:mode';

const BAR_SAFE_AREA = {today: 'none', proposed: 'insets'} as const;

const styles = stylex.create({
  // Reads the insets: its padding is the safe area's.
  insets: {
    position: 'fixed',
    inset: 0,
    visibility: 'hidden',
    pointerEvents: 'none',
    paddingTop: 'env(safe-area-inset-top)',
    paddingRight: 'env(safe-area-inset-right)',
    paddingBottom: 'env(safe-area-inset-bottom)',
    paddingLeft: 'env(safe-area-inset-left)',
  },
  thread: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    padding: 16,
  },
});

interface Box {
  name: string;
  top: number;
  bottom: number;
  left: number;
  right: number;
}

const px = (value: string) => Math.round(Number.parseFloat(value) * 10) / 10;

/** The bar's box and its controls', read from the stack's markup. */
function readBoxes(): {bar: Box | null; controls: Box[]} {
  const region = document.querySelector('[role="region"]');
  const strip = region?.firstElementChild ?? null;
  const box = (name: string, element: Element | null): Box | null => {
    if (element == null) {
      return null;
    }
    const rect = element.getBoundingClientRect();
    return {
      name,
      top: rect.top,
      bottom: rect.bottom,
      left: rect.left,
      right: rect.right,
    };
  };
  const topBar = [
    ...(strip?.querySelectorAll('[data-navigation-bar]') ?? []),
  ].find(
    layer =>
      !layer.hasAttribute('inert') &&
      getComputedStyle(layer).pointerEvents !== 'none',
  );
  const back = [...(strip?.querySelectorAll('button') ?? [])].find(
    button => button.closest('[data-navigation-bar]') == null,
  );
  const controls = [
    box('back', back ?? null),
    box('title', topBar?.querySelector('h2') ?? null),
    ...[...(topBar?.querySelectorAll('button') ?? [])].map((button, index) =>
      box(`end control ${index + 1}`, button),
    ),
  ].filter((control): control is Box => control != null);
  return {bar: box('bar', strip), controls};
}

function SafeAreaCell({mode}: {mode: Mode}) {
  const sha = useBuildSha();
  const insetsRef = useRef<HTMLDivElement | null>(null);
  const [path, setPath] = useState<string[]>(['Thread 1']);
  const [readings, setReadings] = useState<string[]>([]);

  const read = useCallback(() => {
    const probe = insetsRef.current;
    if (probe == null) {
      return;
    }
    const style = getComputedStyle(probe);
    const top = px(style.paddingTop);
    const right = px(style.paddingRight);
    const bottom = px(style.paddingBottom);
    const left = px(style.paddingLeft);
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as {standalone?: boolean}).standalone === true;
    const {bar, controls} = readBoxes();
    const width = window.innerWidth;
    const clear = controls.every(
      control =>
        control.top >= top - 0.5 &&
        control.left >= left - 0.5 &&
        control.right <= width - right + 0.5,
    );
    const show = (box: Box) =>
      `${box.name} x ${Math.round(box.left)}–${Math.round(box.right)}, y ${Math.round(box.top)}–${Math.round(box.bottom)}`;
    setReadings([
      `standalone: ${standalone ? 'yes' : 'no'} · ${window.innerWidth}×${window.innerHeight} ${window.innerWidth > window.innerHeight ? 'landscape' : 'portrait'}`,
      `safe-area insets: top ${top}, left ${left}, right ${right}, bottom ${bottom} px`,
      bar == null ? 'bar: none' : show(bar),
      ...controls.map(show),
      `controls clear of the insets: ${clear ? 'yes' : 'no'}`,
    ]);
  }, []);

  useEffect(() => {
    const frame = requestAnimationFrame(read);
    const onResize = () => requestAnimationFrame(read);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [read, path]);

  const switchMode = useCallback(() => {
    window.localStorage.setItem(
      STORAGE_KEY,
      mode === 'today' ? 'proposed' : 'today',
    );
    window.location.reload();
  }, [mode]);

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
    `ready · safe area, mode ${mode} (barSafeArea ${BAR_SAFE_AREA[mode]}) · prototype at ${sha}`,
    'expected in a home-screen web app: today, the bar under the status bar; proposed, Back, the title and Edit below the top inset and, in landscape, clear of the sides. The scroll edge veil still measures from the 44 px bar (prototype)',
    ...readings,
    navigator.userAgent,
  ];

  return (
    <>
      <div ref={insetsRef} aria-hidden {...stylex.props(styles.insets)} />
      <Stage>
        <NavigationStack
          label="Inbox"
          root={root}
          path={path}
          onPathChange={setPath}
          getKey={entry => entry}
          barSafeArea={BAR_SAFE_AREA[mode]}
          renderScreen={entry => (
            <NavigationScreen
              title={entry}
              endContent={<Button label="Edit" size="sm" onClick={() => {}} />}>
              <div {...stylex.props(styles.thread)}>
                {Array.from({length: 20}, (_, index) => (
                  <Text key={index} type="body">
                    {entry}, message {index + 1}.
                  </Text>
                ))}
              </div>
            </NavigationScreen>
          )}
        />
      </Stage>
      <Readout links={[]} lines={lines}>
        <Button
          label={`Switch to ${mode === 'today' ? 'proposed' : 'today'} (reloads)`}
          onClick={switchMode}
        />
        <Button label="Read again" variant="secondary" onClick={read} />
      </Readout>
    </>
  );
}

export default function NavigationStackSafeAreaPage() {
  // The device keeps the mode: a Home Screen app opens its start URL.
  const [mode, setMode] = useState<Mode | null>(null);
  useEffect(() => {
    setMode(
      window.localStorage.getItem(STORAGE_KEY) === 'proposed'
        ? 'proposed'
        : 'today',
    );
  }, []);
  return mode == null ? (
    <Text type="body">
      Setting up: the page reads the mode this device stored for it, today or
      proposed, before it draws the stack.
    </Text>
  ) : (
    <SafeAreaCell mode={mode} />
  );
}
