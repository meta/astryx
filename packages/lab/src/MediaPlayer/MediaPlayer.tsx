// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file MediaPlayer.tsx
 * @input An accessible label, media and control parts as children, playback
 *   callbacks, and root DOM props
 * @output Exports MediaPlayer, the root that owns one player's playback state,
 *   keyboard shortcuts, announcements, and control visibility
 * @position Lab media root; VideoPlayer and AudioPlayer compose it, and custom
 *   layouts compose it with the parts in MediaPlayerControls.tsx
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FocusEvent,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import type {BaseProps} from '@astryxdesign/core';
import {useAnnounce, useMergedRefs} from '@astryxdesign/core/hooks';
import {useCommittedRef} from '@astryxdesign/core/internal/committed-ref';
import {useLocale, useTranslator} from '@astryxdesign/core/i18n';
import {useInteractionModalityTracking} from '@astryxdesign/core/internal/touch';
import {
  composeEventHandlers,
  focusOutlineProps,
  mergeProps,
  themeProps,
} from '@astryxdesign/core/utils';
import {
  DEFAULT_PLAYBACK_RATES,
  MARKER_CONTENT_ATTRIBUTE,
  MediaPlayerContext,
  formatSpokenTime,
  type MediaControlsHold,
  type MediaPlayerContextValue,
} from './MediaPlayerContext';
import {
  createMediaStore,
  type MediaPlayerError,
  type MediaStore,
} from './mediaStore';

/** Idle time, in milliseconds, before playing media hides its controls. */
const IDLE_DELAY_MS = 2000;

/** Volume change, from 0 to 1, for one Up or Down key press. */
const VOLUME_STEP = 0.05;

const styles = stylex.create({
  root: {
    position: 'relative',
    minWidth: 0,
  },
  idle: {
    cursor: {
      default: 'none',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
  },
});

export interface MediaPlayerProps extends Omit<
  BaseProps<HTMLDivElement>,
  'onPlay' | 'onPause' | 'onEnded' | 'onError'
> {
  /** Accessible name of the player, such as the title of the media. */
  label: string;
  /** The media element part and the control parts. */
  children?: ReactNode;
  /** Called when playback starts or resumes. */
  onPlay?: () => void;
  /** Called when playback pauses. */
  onPause?: () => void;
  /** Called when playback reaches the end. */
  onEnded?: () => void;
  /** Called when the media element reports an error. */
  onError?: (error: MediaPlayerError) => void;
  /** Ref to the root element, which also goes fullscreen. */
  ref?: Ref<HTMLDivElement>;
}

const FULLSCREEN_ERROR_EVENTS = ['fullscreenerror', 'webkitfullscreenerror'];

/**
 * Whether the target sits in a timeline marker's popover. Its events reach the
 * player through the React tree, also from a portal.
 */
function isInMarkerContent(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest(`[${MARKER_CONTENT_ATTRIBUTE}]`) != null
  );
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  if (target.isContentEditable) {
    return true;
  }
  if (
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  ) {
    return true;
  }
  if (target instanceof HTMLInputElement) {
    return ![
      'button',
      'checkbox',
      'radio',
      'range',
      'reset',
      'submit',
    ].includes(target.type);
  }
  return false;
}

function isFocusVisible(element: Element): boolean {
  try {
    return element.matches(':focus-visible');
  } catch {
    return false;
  }
}

/**
 * Decides when the controls show. A mouse or keyboard shows them and an idle
 * timer hides them while the media plays. After touch input there is no
 * timer: a tap shows the controls and the next tap hides them.
 */
function useControlsVisibility(store: MediaStore) {
  const isPlaying = useSyncExternalStore(
    store.subscribe,
    () => {
      const state = store.getState();
      return !state.isPaused && !state.isEnded;
    },
    () => false,
  );
  const [isIdle, setIsIdle] = useState(false);
  // Whether a menu or marker popover the player opened is open. Each layer
  // reports itself by its own owner, so one closing leaves another open.
  const [isLayerOpen, setIsLayerOpen] = useState(false);
  const layersRef = useRef(new Set<string>());
  const holdsRef = useRef(new Set<MediaControlsHold>());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isTouchRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current != null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const scheduleIdle = useCallback(() => {
    clearTimer();
    if (isTouchRef.current) {
      return;
    }
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      if (holdsRef.current.size === 0) {
        setIsIdle(true);
      }
    }, IDLE_DELAY_MS);
  }, [clearTimer]);

  const wakeControls = useCallback(() => {
    isTouchRef.current = false;
    setIsIdle(false);
    scheduleIdle();
  }, [scheduleIdle]);

  const markTouch = useCallback(() => {
    isTouchRef.current = true;
    clearTimer();
  }, [clearTimer]);

  const holdControls = useCallback(
    (hold: MediaControlsHold, isHeld: boolean) => {
      if (isHeld) {
        holdsRef.current.add(hold);
        clearTimer();
        setIsIdle(false);
      } else if (holdsRef.current.delete(hold)) {
        scheduleIdle();
      }
    },
    [clearTimer, scheduleIdle],
  );

  const holdLayer = useCallback(
    (owner: string, isOpen: boolean) => {
      if (isOpen) {
        layersRef.current.add(owner);
      } else {
        layersRef.current.delete(owner);
      }
      const isAnyOpen = layersRef.current.size > 0;
      setIsLayerOpen(isAnyOpen);
      holdControls('menu', isAnyOpen);
    },
    [holdControls],
  );

  const hideControls = useCallback(() => {
    if (holdsRef.current.size === 0) {
      clearTimer();
      setIsIdle(true);
    }
  }, [clearTimer]);

  const toggleControls = useCallback(() => {
    const state = store.getState();
    if (state.isPaused || state.isEnded) {
      // Paused media keeps its controls; a tap does not hide them.
      setIsIdle(false);
      return;
    }
    clearTimer();
    setIsIdle(wasIdle => (wasIdle ? false : holdsRef.current.size === 0));
  }, [store, clearTimer]);

  // Syncs the idle timer with playback: it runs only while the media plays.
  useEffect(() => {
    if (isPlaying) {
      scheduleIdle();
    } else {
      clearTimer();
    }
    return clearTimer;
  }, [isPlaying, scheduleIdle, clearTimer]);

  return {
    isControlsVisible: !isPlaying || !isIdle,
    isLayerOpen,
    holdLayer,
    wakeControls,
    markTouch,
    holdControls,
    hideControls,
    toggleControls,
  };
}

/**
 * The root of one media player. It owns the playback state of the media
 * element inside it, scopes keyboard shortcuts to itself, announces changes
 * those shortcuts make, and decides when the controls show.
 *
 * @example
 * ```
 * <MediaPlayer label="Voice memo">
 *   <MediaPlayerElement kind="audio" src="/media/memo.m4a" />
 *   <HStack gap={2} vAlign="center">
 *     <MediaPlayButton />
 *     <MediaTimeSlider />
 *     <MediaTime display="remaining" />
 *   </HStack>
 * </MediaPlayer>
 * ```
 */
export function MediaPlayer({
  label,
  children,
  onPlay,
  onPause,
  onEnded,
  onError,
  onKeyDown,
  onPointerMove,
  onPointerDown,
  onPointerLeave,
  onFocus,
  onBlur,
  xstyle,
  className,
  style,
  ref,
  ...rest
}: MediaPlayerProps) {
  const [store] = useState(createMediaStore);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const attachContainer = useCallback(
    (element: HTMLDivElement | null) => store.attachContainer(element),
    [store],
  );
  // The last input decides whether focus inside the player holds the controls.
  const {ref: trackModality, readModality} = useInteractionModalityTracking();
  const mergedRef = useMergedRefs(
    ref,
    containerRef,
    attachContainer,
    trackModality,
  );
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const visibility = useControlsVisibility(store);
  const {
    wakeControls,
    markTouch,
    holdControls,
    holdLayer,
    hideControls,
    toggleControls,
  } = visibility;
  const announce = useAnnounce({hasReplace: true});
  const stopFullscreenAnnouncementRef = useRef<(() => void) | null>(null);
  const t = useTranslator();
  const locale = useLocale();

  // The store listener reads the latest callbacks.
  const callbacksRef = useCommittedRef({onPlay, onPause, onEnded, onError});

  // Syncs media element events to the playback callbacks. The listener runs
  // inside the media event, so each callback fires once per transition.
  useEffect(() => {
    let previous = store.getState();
    const unsubscribe = store.subscribe(() => {
      const next = store.getState();
      const callbacks = callbacksRef.current;
      if (previous.isPaused && !next.isPaused) {
        callbacks.onPlay?.();
      }
      if (!previous.isPaused && next.isPaused && !next.isEnded) {
        callbacks.onPause?.();
      }
      if (!previous.isEnded && next.isEnded) {
        callbacks.onEnded?.();
      }
      if (previous.error == null && next.error != null) {
        announce(t('@astryx.mediaPlayer.error'), 'assertive');
        callbacks.onError?.(next.error);
      }
      previous = next;
    });
    return () => {
      unsubscribe();
      // A full screen announcement still waiting for its change stops with
      // the player.
      stopFullscreenAnnouncementRef.current?.();
    };
  }, [store, announce, t]);

  const focusPlayer = useCallback(() => {
    containerRef.current?.focus({preventScroll: true});
  }, []);

  const contextValue = useMemo<MediaPlayerContextValue>(
    () => ({
      store,
      isControlsVisible: visibility.isControlsVisible,
      isLayerOpen: visibility.isLayerOpen,
      wakeControls,
      holdControls,
      holdLayer,
      toggleControls,
      focusPlayer,
      scrubTime,
      setScrubTime,
    }),
    [
      store,
      visibility.isControlsVisible,
      visibility.isLayerOpen,
      wakeControls,
      holdControls,
      holdLayer,
      toggleControls,
      focusPlayer,
      scrubTime,
    ],
  );

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    wakeControls();
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const target = event.target as HTMLElement;
    if (isEditableTarget(target) || isInMarkerContent(target)) {
      return;
    }
    const isOnControl =
      target.closest('button, a[href], [role="menuitem"]') != null;
    const isOnSlider = target.getAttribute('role') === 'slider';
    const state = store.getState();
    const {actions} = store;
    const hasDuration = Number.isFinite(state.duration) && state.duration > 0;
    const seekBy = (offset: number) => {
      if (!hasDuration) {
        return;
      }
      actions.seekBy(offset);
      announce(formatSpokenTime(store.getState().currentTime, locale));
    };
    const setVolume = (offset: number) => {
      if (!state.canSetVolume) {
        return;
      }
      const next =
        Math.round((state.isMuted ? 0 : state.volume) * 100 + offset * 100) /
        100;
      actions.setVolume(next);
      announce(
        t('@astryx.mediaPlayer.announceVolume', {
          percent: new Intl.NumberFormat(locale, {style: 'percent'}).format(
            Math.min(Math.max(next, 0), 1),
          ),
        }),
      );
    };
    // The browser can refuse full screen, so announce only once the state
    // changes, and drop the announcement on a full screen error.
    const announceFullscreenChange = (isEntering: boolean) => {
      stopFullscreenAnnouncementRef.current?.();
      const message = t(
        isEntering
          ? '@astryx.mediaPlayer.announceFullscreenOn'
          : '@astryx.mediaPlayer.announceFullscreenOff',
      );
      const unsubscribe = store.subscribe(() => {
        if (store.getState().isFullscreen === isEntering) {
          stop();
          announce(message);
        }
      });
      const stop = () => {
        unsubscribe();
        for (const type of FULLSCREEN_ERROR_EVENTS) {
          document.removeEventListener(type, stop);
        }
        if (stopFullscreenAnnouncementRef.current === stop) {
          stopFullscreenAnnouncementRef.current = null;
        }
      };
      for (const type of FULLSCREEN_ERROR_EVENTS) {
        document.addEventListener(type, stop);
      }
      stopFullscreenAnnouncementRef.current = stop;
    };
    const togglePaused = () => {
      if (state.isPaused || state.isEnded) {
        // The browser can refuse playback, so announce only once it plays.
        void actions.play().then(() => {
          if (!store.getState().isPaused) {
            announce(t('@astryx.mediaPlayer.announcePlaying'));
          }
        });
        return;
      }
      actions.pause();
      announce(t('@astryx.mediaPlayer.announcePaused'));
    };
    const stepRate = (direction: 1 | -1) => {
      const index = DEFAULT_PLAYBACK_RATES.findIndex(
        rate => rate >= state.playbackRate,
      );
      const current = index === -1 ? DEFAULT_PLAYBACK_RATES.length - 1 : index;
      const next =
        DEFAULT_PLAYBACK_RATES[
          Math.min(
            Math.max(current + direction, 0),
            DEFAULT_PLAYBACK_RATES.length - 1,
          )
        ];
      if (next != null) {
        actions.setPlaybackRate(next);
        announce(
          t('@astryx.mediaPlayer.announceSpeed', {
            rate: new Intl.NumberFormat(locale, {
              maximumFractionDigits: 2,
            }).format(next),
          }),
        );
      }
    };

    switch (event.key) {
      case ' ':
        if (isOnControl || isOnSlider) {
          return;
        }
        togglePaused();
        break;
      case 'k':
      case 'K':
        togglePaused();
        break;
      case 'm':
      case 'M':
        actions.toggleMuted();
        announce(
          t(
            store.getState().isMuted
              ? '@astryx.mediaPlayer.announceMuted'
              : '@astryx.mediaPlayer.announceUnmuted',
          ),
        );
        break;
      case 'f':
      case 'F':
        if (!state.canFullscreen) {
          return;
        }
        announceFullscreenChange(!state.isFullscreen);
        try {
          actions.toggleFullscreen();
        } catch {
          // WebKit throws, and fires no full screen error, when it refuses
          // video full screen, for example before the video loads.
          stopFullscreenAnnouncementRef.current?.();
        }
        break;
      case 'c':
      case 'C':
        if (state.textTracks.length === 0) {
          return;
        }
        actions.toggleCaptions();
        announce(
          t(
            store.getState().activeTextTrackId == null
              ? '@astryx.mediaPlayer.announceCaptionsOff'
              : '@astryx.mediaPlayer.announceCaptionsOn',
          ),
        );
        break;
      case 'ArrowLeft':
        if (isOnSlider) {
          return;
        }
        seekBy(-5);
        break;
      case 'ArrowRight':
        if (isOnSlider) {
          return;
        }
        seekBy(5);
        break;
      case 'j':
      case 'J':
        seekBy(-10);
        break;
      case 'l':
      case 'L':
        seekBy(10);
        break;
      case 'ArrowUp':
        if (isOnSlider) {
          return;
        }
        setVolume(VOLUME_STEP);
        break;
      case 'ArrowDown':
        if (isOnSlider) {
          return;
        }
        setVolume(-VOLUME_STEP);
        break;
      case '<':
        stepRate(-1);
        break;
      case '>':
        stepRate(1);
        break;
      default: {
        const digit = /^[0-9]$/.test(event.key) ? Number(event.key) : null;
        if (digit == null || !hasDuration || isOnSlider) {
          return;
        }
        actions.seek((state.duration * digit) / 10);
        announce(formatSpokenTime(store.getState().currentTime, locale));
      }
    }
    event.preventDefault();
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse') {
      wakeControls();
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') {
      markTouch();
    } else {
      wakeControls();
    }
  };

  const handlePointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse') {
      hideControls();
    }
  };

  // Focus that a pointer gives, such as a click on the timeline, does not hold
  // the controls, so a mouse that leaves the player still hides them.
  const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
    holdControls(
      'focus',
      readModality() === 'keyboard' && isFocusVisible(event.target),
    );
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
      holdControls('focus', false);
    }
  };

  return (
    <MediaPlayerContext value={contextValue}>
      <div
        {...rest}
        ref={mergedRef}
        role="group"
        aria-label={label}
        tabIndex={0}
        onKeyDown={composeEventHandlers(onKeyDown, handleKeyDown)}
        onPointerMove={composeEventHandlers(onPointerMove, handlePointerMove)}
        onPointerDown={composeEventHandlers(onPointerDown, handlePointerDown)}
        onPointerLeave={composeEventHandlers(
          onPointerLeave,
          handlePointerLeave,
        )}
        onFocus={composeEventHandlers(onFocus, handleFocus)}
        onBlur={composeEventHandlers(onBlur, handleBlur)}
        {...mergeProps(
          themeProps('media-player', {
            controls: visibility.isControlsVisible ? 'visible' : 'hidden',
          }),
          focusOutlineProps.focusVisible(
            styles.root,
            !visibility.isControlsVisible && styles.idle,
            xstyle,
          ),
          className,
          style,
        )}>
        {children}
      </div>
    </MediaPlayerContext>
  );
}

MediaPlayer.displayName = 'MediaPlayer';
