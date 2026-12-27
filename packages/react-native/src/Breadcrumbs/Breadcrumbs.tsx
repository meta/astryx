// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Breadcrumbs — a trail of steps from the root to the current page (core Breadcrumbs).
 * @input children (BreadcrumbItem steps), separator, variant, label; id/isHidden
 * @output One row: the trail's name as a leading screen-reader-only element (X5), then the steps with a decorative
 *   separator between them; when the row is too narrow, middle steps fold into a MoreMenu ("<n> more") after the first
 * @position Above a page heading, in a header or a detail page
 * RN/system control: none fits: neither UIKit nor Compose has a breadcrumb control. A `View` row; steps are Pressables
 *   (BreadcrumbItem). React Native has no nav landmark or list semantics, so the name is a VisuallyHidden element read
 *   first. Overflow: B12's MoreMenu (anchored menu, or a bottom sheet on a compact screen) holds the folded steps,
 *   measured from each step's onLayout (core keeps the trail on one line; folding is this library's phone answer).
 * Current step: the one with `isCurrent`, else the last (unless it says `isCurrent={false}`).
 * Composition: withPositions gives each step its index; steps register their words, link and icon with the trail
 *   through BreadcrumbsContext, never by reading or cloning children.
 */
import React from 'react';
import {Text as RNText, View} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {withPositions} from '../internal/composition';
import {baseTargetProps} from '../internal/base';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {formatCountMessage, useStrings} from '../i18n/strings';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {MoreMenu} from '../MoreMenu/MoreMenu';
import {textRamp} from '../theme/typography';
import {useAstryx} from '../theme/useAstryx';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import {
  BreadcrumbsContext,
  foldSteps,
  sameEntry,
  type BreadcrumbsContextValue,
  type CrumbEntry,
} from './internal/context';
import {
  BREADCRUMBS_CONTRACT,
  type BreadcrumbsCoreProps,
} from './Breadcrumbs.contract';
import {
  BREADCRUMB_ICON_SLOT,
  BREADCRUMB_MENU_SIZE,
  useBreadcrumbsStyles,
} from './Breadcrumbs.styles';
import {useInspectable} from '../platform/inspect/InspectProvider';

export type BreadcrumbsProps = BreadcrumbsCoreProps & RNBaseProps;

const DEFAULT_SEPARATOR = String(
  BREADCRUMBS_CONTRACT.core.separator?.default ?? '',
);

export function Breadcrumbs({
  children,
  separator = DEFAULT_SEPARATOR,
  variant = 'default',
  label,
  ...base
}: BreadcrumbsProps): React.JSX.Element {
  useInspectable('Breadcrumbs', base, variant);
  const s = useBreadcrumbsStyles();
  const a = useAstryx();
  const strings = useStrings();
  const count = React.Children.toArray(children).length;

  const [entries, setEntries] = React.useState<
    Readonly<Record<number, CrumbEntry>>
  >({});
  const callbacks = React.useRef<Record<number, (() => void) | undefined>>({});
  const register = React.useCallback(
    (
      index: number,
      entry: CrumbEntry | null,
      onClick: (() => void) | undefined,
    ) => {
      callbacks.current[index] = onClick;
      setEntries(current => {
        if (entry === null) {
          if (!(index in current)) {
            return current;
          }
          const copy = {...current};
          delete copy[index];
          return copy;
        }
        return sameEntry(current[index], entry)
          ? current
          : {...current, [index]: entry};
      });
    },
    [],
  );
  const [widths, setWidths] = React.useState<Readonly<Record<number, number>>>(
    {},
  );
  const reportWidth = React.useCallback((index: number, width: number) => {
    setWidths(current =>
      current[index] === width ? current : {...current, [index]: width},
    );
  }, []);
  const [available, setAvailable] = React.useState(0);
  const [menuWidth, setMenuWidth] = React.useState<number | null>(null);

  const fold = foldSteps(
    Array.from({length: count}, (_, i) => widths[i]),
    available,
    menuWidth ??
      MIN_TOUCH_TARGET +
        a.tokens.space.s1_5 * 2 +
        a.scaled(
          a.tokens.font[variant === 'supporting' ? 'supporting' : 'body'].size,
        ),
  );
  const collapsedKey = fold.collapsed.join(',');
  const collapsed = React.useMemo(
    () =>
      new Set(collapsedKey === '' ? [] : collapsedKey.split(',').map(Number)),
    [collapsedKey],
  );
  const hasExplicitCurrent = Object.values(entries).some(
    entry => entry.isCurrent === true,
  );

  const separatorNode = (
    <View
      style={s.separatorBox}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      {typeof separator === 'string' ? (
        <RNText
          style={[
            s.separator[variant],
            separator === DEFAULT_SEPARATOR && a.isRTL && s.mirrored,
          ]}
          {...textRamp(variant === 'supporting' ? 'supporting' : 'body')}>
          {separator}
        </RNText>
      ) : (
        <SlotSizeContext.Provider value={BREADCRUMB_ICON_SLOT}>
          <SurroundingText
            color={s.separatorInk.color}
            textStyle={s.separator[variant]}>
            {separator}
          </SurroundingText>
        </SlotSizeContext.Provider>
      )}
    </View>
  );

  const folded = fold.collapsed.map(index => ({index, entry: entries[index]}));
  const overflow =
    folded.length === 0 ? null : (
      <View
        style={s.overflow}
        onLayout={(event: LayoutChangeEvent) =>
          setMenuWidth(event.nativeEvent.layout.width)
        }
        {...(base.id !== undefined ? {testID: `${base.id}-overflow`} : null)}>
        {separatorNode}
        <MoreMenu
          label={formatCountMessage(strings, strings.moreCount, folded.length)}
          size={BREADCRUMB_MENU_SIZE[variant]}
          presentation="auto"
          {...(base.id !== undefined ? {id: `${base.id}-more`} : null)}
          items={folded.map(({index, entry}) => ({
            label: entry?.label ?? '',
            ...(entry?.startIcon !== undefined
              ? {icon: entry.startIcon}
              : null),
            ...(entry?.href !== undefined ? {href: entry.href} : null),
            ...(entry?.isActionable === false ? {isDisabled: true} : null),
            onClick: () => callbacks.current[index]?.(),
          }))}
        />
      </View>
    );

  const context = React.useMemo<BreadcrumbsContextValue>(
    () => ({
      variant,
      separator: separatorNode,
      hasExplicitCurrent,
      collapsed,
      isSaturated: fold.isSaturated,
      register,
      reportWidth,
      overflow,
    }),
    // The separator and overflow nodes are rebuilt each render; the steps re-render with the trail anyway.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      variant,
      separator,
      hasExplicitCurrent,
      collapsed,
      fold.isSaturated,
      register,
      reportWidth,
      overflow,
      a.isRTL,
    ],
  );
  const baseProps = baseTargetProps(base);
  return (
    <BreadcrumbsContext.Provider value={context}>
      <View
        accessible={false}
        {...baseProps}
        onLayout={(event: LayoutChangeEvent) =>
          setAvailable(event.nativeEvent.layout.width)
        }
        style={[s.root, baseProps.style]}>
        <VisuallyHidden>{label ?? strings.breadcrumb}</VisuallyHidden>
        {withPositions(children)}
      </View>
    </BreadcrumbsContext.Provider>
  );
}
