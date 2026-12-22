// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BarButtonGroup — a header's or toolbar's run of bar buttons with shared glass, as iOS 26 groups bar button items.
 * @input items (the bar item data: buttons, menus, spacers), drawnSize, label; id/isHidden
 * @output iOS: neighbouring items share one glass capsule (44 pt tall, each item a 44 pt target inside it; with the
 *   platform's glass view the buttons sit inside the glass, so it responds to their presses); an item with
 *   `sharesBackground: false` or `prominent` keeps its own glass, `hidesSharedBackground` draws none, a spacer splits the
 *   run (a fixed gap, or `flexible` taking the free room). The capsules stand in one glass group, so they blend when
 *   close (iOS 26 UIGlassContainerEffect). Android: the items in a row as Material 3's top app bar actions (no glass).
 *   A group is not an accessibility element; each button is, in reading order.
 * @position a header's leading or trailing edge (AppHeader), a toolbar, any drawn bar
 * RN/system control: UIBarButtonItem groups exist only in a bar the system draws; a drawn bar draws them.
 * Composition: each item is a BarButton (shared ones inside the capsule draw no glass of their own); the glass is
 *   GlassSurface and GlassGroup.
 */
import React from 'react';
import {View} from 'react-native';
import type {RNBaseProps} from '../../contract/base';
import {
  BarButtonView,
  BarButtonSharedContext,
  type BarButtonProps,
} from './barButton';
import type {
  BarButtonDrawnSize,
  BarButtonItem,
} from '../../BarButton/internal/props';
import {baseTargetProps} from '../../internal/base';
import {BarGroupLayoutContext} from '../../internal/barGroupLayout';
import {
  GlassGroup,
  GlassSurface,
  useGlassPaint,
} from '../../platform/capabilities/GlassSurface';
import {isIOS} from '../../platform/constants';
import {useAstryx} from '../../theme/useAstryx';
import type {BarButtonGroupCoreProps} from '../../BarButtonGroup/internal/props';
import {useBarButtonGroupStyles} from '../../BarButtonGroup/BarButtonGroup.styles';

export type BarButtonGroupProps = BarButtonGroupCoreProps & RNBaseProps;

/** One drawn run: shared buttons in one capsule, a button with its own glass, or a spacer. */
export type BarButtonRun =
  | {kind: 'shared'; items: BarButtonItem[]}
  | {kind: 'own'; item: BarButtonItem}
  | {kind: 'spacer'; item: BarButtonItem & {type: 'spacer'}};

/** Splits items into runs (pure: tested without a renderer). A shared run of one is drawn as its own button. */
export function barButtonRuns(items: readonly BarButtonItem[]): BarButtonRun[] {
  const runs: BarButtonRun[] = [];
  let shared: BarButtonItem[] = [];
  const flush = () => {
    if (shared.length === 1) {
      runs.push({kind: 'own', item: shared[0]!});
    } else if (shared.length > 1) {
      runs.push({kind: 'shared', items: shared});
    }
    shared = [];
  };
  for (const item of items) {
    if (item.type !== 'spacer' && item.hidden === true) {
      continue;
    }
    if (item.type === 'spacer') {
      flush();
      runs.push({kind: 'spacer', item});
    } else if (
      item.prominent === true ||
      item.sharesBackground === false ||
      item.hidesSharedBackground === true
    ) {
      flush();
      runs.push({kind: 'own', item});
    } else {
      shared.push(item);
    }
  }
  flush();
  return runs;
}

/** One item drawn as a BarButton (its id is the button's base id). */
export function renderBarButton(
  item: Exclude<BarButtonItem, {type: 'spacer'}>,
  drawnSize?: BarButtonDrawnSize,
): React.JSX.Element {
  const {id, ...rest} = item;
  // The item's fields are BarButton's props (a press or a menu: the item union keeps them apart).
  const props = {
    ...rest,
    id,
    ...(drawnSize !== undefined ? {drawnSize} : null),
  } as unknown as BarButtonProps;
  return <BarButtonView key={id} {...props} />;
}

/** The run of bar buttons AppHeader draws for one side of its bar. */
export function BarButtonGroupView({
  items,
  drawnSize,
  ...base
}: BarButtonGroupProps): React.JSX.Element {
  const s = useBarButtonGroupStyles();
  const a = useAstryx();
  const ios = isIOS();
  const paintState = useGlassPaint();
  const baseProps = baseTargetProps(base);
  const id = base.id;
  const runs = barButtonRuns(items);
  // The holding bar's measure (AppHeader's sides), on the root itself: an onLayout changes no layout.
  const onGroupLayout = React.useContext(BarGroupLayoutContext);
  const measured = onGroupLayout !== null ? {onLayout: onGroupLayout} : null;
  const spacer = (item: BarButtonItem & {type: 'spacer'}) => (
    <View
      key={item.id}
      style={
        item.width === 'flexible'
          ? s.flexible
          : {width: item.width ?? a.tokens.space.s2}
      }
    />
  );
  const content = runs.map((run, index) => {
    if (run.kind === 'spacer') {
      return spacer(run.item);
    }
    if (run.kind === 'own') {
      return run.item.type === 'spacer'
        ? spacer(run.item)
        : renderBarButton(run.item, drawnSize);
    }
    const key = run.items.map(item => item.id).join('+');
    const buttons = run.items.map(item =>
      item.type === 'spacer' ? spacer(item) : renderBarButton(item, drawnSize),
    );
    if (!ios) {
      return <React.Fragment key={key}>{buttons}</React.Fragment>;
    }
    return (
      <GlassSurface
        key={key}
        paintState={paintState}
        isInteractive
        cornerRadius="capsule"
        style={s.capsule}
        {...(id !== undefined ? {testID: `${id}-capsule-${index}`} : null)}>
        <BarButtonSharedContext.Provider value>
          {buttons}
        </BarButtonSharedContext.Provider>
      </GlassSurface>
    );
  });
  if (!ios) {
    return (
      <View {...baseProps} {...measured} style={[s.row, baseProps.style]}>
        <BarGroupLayoutContext.Provider value={null}>
          {content}
        </BarGroupLayoutContext.Provider>
      </View>
    );
  }
  return (
    <View {...baseProps} {...measured} pointerEvents="box-none">
      <GlassGroup
        paintState={paintState}
        spacing={a.tokens.space.s2}
        pointerEvents="box-none"
        style={[s.row, s.gap]}>
        <BarGroupLayoutContext.Provider value={null}>
          {content}
        </BarGroupLayoutContext.Provider>
      </GlassGroup>
    </View>
  );
}

BarButtonGroupView.astryxPart = 'BarButtonGroup';
