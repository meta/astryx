// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The toast region of a LayerProvider (core ToastViewport's placement and deduplication, reduced to what Toast
 * needs; not exported). One store per LayerProvider holds the visible toasts in arrival order and presents them as a
 * single layer entry: a column at the edge the provider's `toast.position` names (core: bottomEnd), inside the layer's
 * safe area plus the app's chrome over that edge (the layer frame's `chrome`: InsetsProvider `chrome` and, on iOS, the
 * bars the focused screen reports — a system tab bar, a drawn one, item 4), `space.s4` and the
 * config's `inset`, newest nearest that edge (last at the bottom, first at the top),
 * at the inline start or end. Its width is a number from the provider's bounds (never its neighbour's width),
 * at most core's six `space.s12` steps, unless the text size makes a card's narrowest content (the words' minimum width
 * and the card's padding) wider than that: then the region takes the provider's bounds between the gutters. In the
 * region a card's words never take a minimum width wider than the card's inner box (ToastBody), so they wrap inside the
 * card. The region sits last in the layer host, above the app. Only the newest `maxVisible` show (0: all); older ones wait in the store.
 * Deduplication by `uniqueID`: `overwrite` takes the slot (the newer toast's content replaces the older in place);
 * `ignore` leaves the existing toast and this one is not shown.
 */
import React from 'react';
import {View} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import {
  useLayerFrame,
  useLayerToastConfig,
  useNativeBarWarning,
  type LayerContextValue,
} from '../../Layer/internal/context';
import type {Rect} from '../../Tooltip/internal/place';
import {ZERO_INSETS} from '../../platform/insets';
import {useAstryx} from '../../theme/useAstryx';
import {useToastStyles} from '../Toast.styles';

interface Entry {
  owner: symbol;
  render: () => React.ReactNode;
}

const REGION_KEY = 'astryx-toast-region';

/** The width inside a card in the region: the region's width less the card's padding on both sides. */
const CardInnerWidth = React.createContext<number | null>(null);

/**
 * A card's words column: it fills the row from a zero basis and keeps at least a short phrase's width (grown with the
 * text size) before the end content wraps under it. In a region that minimum never exceeds the card's inner width.
 */
export function ToastBody({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const styles = useToastStyles();
  const inner = React.useContext(CardInnerWidth);
  const fits = inner === null || styles.card.body.minWidth <= inner;
  return (
    <View
      style={
        fits
          ? styles.card.body
          : [styles.card.body, {minWidth: Math.max(0, inner)}]
      }>
      {children}
    </View>
  );
}

class ToastStore {
  private readonly entries = new Map<string, Entry>();
  constructor(private readonly layer: LayerContextValue) {}

  /** Claims or refreshes a slot; false when an existing toast keeps it (`ignore`). */
  claim(
    slot: string,
    owner: symbol,
    render: () => React.ReactNode,
    collision: 'overwrite' | 'ignore',
  ): boolean {
    const current = this.entries.get(slot);
    if (current && current.owner !== owner && collision === 'ignore') {
      return false;
    }
    this.entries.set(slot, {owner, render});
    this.present();
    return true;
  }

  release(slot: string, owner: symbol): void {
    if (this.entries.get(slot)?.owner !== owner) {
      return;
    }
    this.entries.delete(slot);
    this.present();
  }

  holds(slot: string, owner: symbol): boolean {
    return this.entries.get(slot)?.owner === owner;
  }

  private present(): void {
    if (this.entries.size === 0) {
      this.layer.dismiss(REGION_KEY);
      return;
    }
    const items = [...this.entries.entries()].map(([slot, entry]) => ({
      slot,
      render: entry.render,
    }));
    this.layer.present(REGION_KEY, () => <ToastRegion items={items} />);
  }
}

const stores = new WeakMap<LayerContextValue, ToastStore>();

export function toastStore(layer: LayerContextValue): ToastStore {
  let store = stores.get(layer);
  if (!store) {
    store = new ToastStore(layer);
    stores.set(layer, store);
  }
  return store;
}

function ToastRegion({
  items,
}: {
  items: ReadonlyArray<{slot: string; render: () => React.ReactNode}>;
}): React.JSX.Element | null {
  const styles = useToastStyles();
  const a = useAstryx();
  const frame = useLayerFrame();
  const config = useLayerToastConfig();
  const [placed, setPlaced] = React.useState<Rect | null>(null);
  useNativeBarWarning('Toast', placed, frame);
  if (!frame) {
    return null;
  }
  const chrome = frame.chrome ?? ZERO_INSETS;
  const onLayout = (event: LayoutChangeEvent) => {
    const {x, y, width: w, height: h} = event.nativeEvent.layout;
    setPlaced(previous =>
      previous &&
      previous.x === x &&
      previous.y === y &&
      previous.width === w &&
      previous.height === h
        ? previous
        : {x, y, width: w, height: h},
    );
  };
  const gutter = a.tokens.space.s4;
  const isTop =
    config.position === 'topEnd' ||
    config.position === 'topStart' ||
    config.position === 'top';
  const isCentre = config.position === 'top' || config.position === 'bottom';
  const isStart =
    config.position === 'topStart' || config.position === 'bottomStart';
  // Anchored to the provider's bounds: the host's own top or bottom edge, plus whatever part of the window's inset
  // reaches into it there (none for a stage away from the window's edges; Layer/internal/context safeBounds). At the
  // top, the frame's `clear` edge when it has one: the window bands clipped against the host, so a host offset in the
  // window (a sheet's own layers below its bar, a namespaced runtime's surface) clears its own bar — the same edge popovers use.
  const edge = isTop
    ? {
        top:
          (frame.clear ? frame.clear.y : frame.safe.y + chrome.top) +
          gutter +
          config.inset.top,
      }
    : {
        bottom:
          frame.window.height -
          (frame.safe.y + frame.safe.height) +
          chrome.bottom +
          gutter +
          config.inset.bottom,
      };
  // The region's width is the provider's bounds (its host, less the safe-area insets reaching into it, the gutter on
  // both sides and the config's insets), at most core's maximum, as a number: a toast never takes the width of
  // whatever happens to be beside it. The safe insets are physical; start and end follow the layout direction.
  const left = frame.safe.x;
  const right = frame.window.width - (frame.safe.x + frame.safe.width);
  const startSafe = a.isRTL ? right : left;
  const endSafe = a.isRTL ? left : right;
  const width = Math.max(
    0,
    frame.safe.width - 2 * gutter - config.inset.start - config.inset.end,
  );
  // Core's widest toast caps the width, unless the card's narrowest content (the words' minimum width, grown with the
  // text size, and the card's padding; the native drag view carries the same padding) is wider than that cap: then the
  // region takes the provider's bounds, so the card is as wide as the screen allows.
  const padding = styles.card.box.padding;
  const isWide =
    styles.card.body.minWidth + 2 * padding > styles.region.widest.maxWidth;
  // The width the region lays out at, in every placement. Centred ('top', 'bottom'): placed so the margins left and
  // right of the region are equal within the safe area (less the gutters and the config's insets).
  const regionWidth = isWide
    ? width
    : Math.min(width, styles.region.widest.maxWidth);
  const inner = Math.max(0, regionWidth - 2 * padding);
  const side = isCentre
    ? {
        start:
          startSafe + gutter + config.inset.start + (width - regionWidth) / 2,
      }
    : isStart
      ? {start: startSafe + gutter + config.inset.start}
      : {end: endSafe + gutter + config.inset.end};
  const visible =
    config.maxVisible > 0 ? items.slice(-config.maxVisible) : items;
  return (
    <View
      testID={REGION_KEY}
      onLayout={onLayout}
      style={[
        styles.region.box,
        isTop ? styles.region.top : null,
        edge,
        side,
        {width: isCentre ? regionWidth : width},
        isWide ? null : styles.region.widest,
      ]}>
      <CardInnerWidth.Provider value={inner}>
        {visible.map(item => (
          <View key={item.slot} style={styles.region.item}>
            {item.render()}
          </View>
        ))}
      </CardInnerWidth.Provider>
    </View>
  );
}
