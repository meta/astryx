// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Tokenizer/internal/TokenizerMenu.tsx
 * @input The rows to offer (search results, a create row, or the empty words), the pick handlers, the field's anchor
 *   view and size, the requested width
 * @output The suggestion menu: in the nearest LayerProvider it floats below the field (B04 Layer + Tooltip's pure
 *   `placeTooltip`, flipped above when it does not fit), at least the field's width; without a provider it sits in
 *   place below the field and pushes the content after it down
 * @position Drawn only by Tokenizer (B10). Each row is B06's Item with onClick (a button element named by its
 *   label); the empty words are text. The menu is not a live region: Tokenizer announces the empty words itself.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import type {HostInstance, LayoutChangeEvent, ViewStyle} from 'react-native';
import {Item} from '../../Item/Item';
import {ItemInlineInsetContext} from '../../Item/internal/inlineInset';
import {
  toHost,
  useLayerContext,
  useLayerFrame,
} from '../../Layer/internal/context';
import {AstryxContext} from '../../theme/internal/state';
import {textRamp} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import {placeTooltip, type Rect} from '../../Tooltip/internal/place';
import type {TokenizerItem} from '../Tokenizer.contract';
import {useTokenizerStyles} from '../Tokenizer.styles';

export interface MenuContent {
  readonly rows: ReadonlyArray<TokenizerItem>;
  /** The create row's words, when offered. */
  readonly createLabel?: string | undefined;
  /** The empty words, when the search matched nothing and nothing else is offered. */
  readonly emptyText?: string | undefined;
  readonly density: 'compact' | 'balanced';
  /** The row owner's padding over the density (core's md option row pads `space.s1_5` block). */
  readonly rowFrame?: ViewStyle | null;
  readonly onPick: (item: TokenizerItem) => void;
  readonly onCreate: () => void;
  readonly testID?: string | undefined;
}

export function MenuRows({
  rows,
  createLabel,
  emptyText,
  density,
  rowFrame = null,
  onPick,
  onCreate,
}: MenuContent): React.JSX.Element {
  const s = useTokenizerStyles();
  return (
    <ItemInlineInsetContext.Provider value={rowFrame}>
      {rows.map(row => (
        <Item
          key={row.id}
          label={row.label}
          density={density}
          onClick={() => onPick(row)}
        />
      ))}
      {createLabel !== undefined ? (
        <Item label={createLabel} density={density} onClick={onCreate} />
      ) : null}
      {emptyText !== undefined && emptyText !== '' ? (
        <RNText style={s.empty} {...textRamp('supporting')}>
          {emptyText}
        </RNText>
      ) : null}
    </ItemInlineInsetContext.Provider>
  );
}

/** Rendered inside the LayerProvider host: measures itself, then places itself below (or above) the anchor. */
function LayerMenu({
  anchor,
  width,
  content,
}: {
  anchor: Rect;
  width: number;
  content: MenuContent;
}): React.JSX.Element | null {
  const s = useTokenizerStyles();
  const a = useAstryx();
  const frame = useLayerFrame();
  const [height, setHeight] = React.useState<number | null>(null);
  if (!frame) {
    return null;
  }
  const local = toHost(anchor, frame);
  const onLayout = (event: LayoutChangeEvent) => {
    const next = event.nativeEvent.layout.height;
    setHeight(previous => (previous === next ? previous : next));
  };
  const placed =
    height === null
      ? null
      : placeTooltip({
          anchor: local,
          size: {width, height},
          bounds: frame.clear ?? frame.safe,
          placement: 'below',
          alignment: 'start',
          isRTL: a.isRTL,
          gap: s.menuOffset.gap,
          margin: s.menuOffset.margin,
        });
  return (
    <View
      {...(content.testID !== undefined ? {testID: content.testID} : null)}
      onLayout={onLayout}
      style={[
        s.menu,
        s.menuInLayer,
        {width},
        placed ? {left: placed.left, top: placed.top} : s.menuMeasuring,
      ]}>
      <MenuRows {...content} />
    </View>
  );
}

export interface TokenizerMenuProps {
  readonly isOpen: boolean;
  readonly anchorRef: React.RefObject<HostInstance | null>;
  readonly menuWidth?: number | undefined;
  readonly content: MenuContent;
}

export function TokenizerMenu({
  isOpen,
  anchorRef,
  menuWidth,
  content,
}: TokenizerMenuProps): React.JSX.Element | null {
  const s = useTokenizerStyles();
  const layer = useLayerContext();
  // The layer draws the menu in the theme where it opens (as useLayerPresentation does for anchored surfaces).
  const theme = React.useContext(AstryxContext);
  const key = `astryx-tokenizer-menu-${React.useId()}`;
  const [anchor, setAnchor] = React.useState<Rect | null>(null);

  React.useEffect(() => {
    if (!isOpen || !layer) {
      return;
    }
    anchorRef.current?.measureInWindow((x, y, width, height) =>
      setAnchor(previous =>
        previous &&
        previous.x === x &&
        previous.y === y &&
        previous.width === width &&
        previous.height === height
          ? previous
          : {x, y, width, height},
      ),
    );
  }, [isOpen, layer, anchorRef]);

  React.useEffect(() => {
    if (!layer) {
      return;
    }
    if (isOpen && anchor) {
      // core: the menu never shrinks below its anchor width.
      const width = Math.max(anchor.width, menuWidth ?? 0);
      const menu = (
        <LayerMenu anchor={anchor} width={width} content={content} />
      );
      layer.present(key, () =>
        theme === null ? (
          menu
        ) : (
          <AstryxContext.Provider value={theme}>{menu}</AstryxContext.Provider>
        ),
      );
    } else {
      layer.dismiss(key);
    }
  }, [layer, key, isOpen, anchor, menuWidth, content, theme]);
  React.useEffect(() => () => layer?.dismiss(key), [layer, key]);

  if (layer || !isOpen) {
    return null;
  }
  return (
    <View
      {...(content.testID !== undefined ? {testID: content.testID} : null)}
      style={[
        s.menu,
        s.menuInPlace,
        menuWidth !== undefined ? {minWidth: menuWidth} : null,
      ]}>
      <MenuRows {...content} />
    </View>
  );
}
