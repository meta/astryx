// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SearchBar — a search field on the chrome glass that collapses into a circle.
 * @input placeholder, onClick (a starter) or value/onChange/onSubmit/onFocus/onBlur/onCancel/autoCapitalize/textContentType/autoComplete/cancelLabel/
 *   hasAutoFocus (a field), isCollapsed, collapseProgress, collapseEdge; id/isHidden
 * @output iOS: a 44 pt glass capsule with the search glyph and the text (or the placeholder); collapsed, a 44 pt glass
 *   circle with the glyph at `collapseEdge`. A continuous collapse (`collapseProgress`, native driver): with the platform's
 *   glass view the glass itself reshapes from the capsule to the circle (GlassView `morph` + `progress`: no transform of
 *   the glass); otherwise the capsule fades out as the circle fades in. Android: Material 3's search bar (56 dp filled
 *   capsule, its fill standing out from the page; collapsed, a 48 dp icon button). Every field shows
 *   Material's trailing × (a 24 dp glyph in a 48 dp target) while it has a query, focused or not and with or without
 *   `onCancel`: it clears the query and keeps (or gives) the field focus. While a field with `onCancel` is edited the
 *   leading magnifier becomes Material's back arrow (it ends the search; so does the system Back once the keyboard is
 *   down) (Material 3 search: × clears, the back arrow exits). Screen readers: a search field named by the placeholder; collapsed, the
 *   circle is the one search control and the field leaves the tree. On iOS a starter and the circle carry the search
 *   field trait (role `search`, still pressable), as the reference app's floating search control does
 *   (`.isSearchField`, at rest and collapsed); on Android they are buttons (Material's search bar opens the search).
 *   Every press sits inside its glass, so interactive glass responds.
 * @position a header's search slot (AppHeader), a toolbar, the top of a list
 * RN/system control: UISearchBar / UISearchTextField exist only in a bar the system draws (or as a plain field with no
 *   glass and no collapse); the drawn bar keeps React Native's TextInput for the text.
 * Composition: the glass is GlassSurface; presses go through the library's Pressable.
 */
import React from 'react';
import {
  Animated,
  TextInput as RNTextInput,
  Text as RNText,
  View,
  useWindowDimensions,
} from 'react-native';
import type {LayoutChangeEvent} from 'react-native';
import type {RNBaseProps} from '../../contract/base';
import {Icon} from '../../Icon/Icon';
import {isScreenReaderRunning} from '../../internal/a11y';
import {baseTargetProps} from '../../internal/base';
import {IconFrameContext} from '../../internal/iconFrame';
import {
  GlassSurface,
  useGlassPaint,
} from '../../platform/capabilities/GlassSurface';
import type {GlassShape} from '../../platform/capabilities/types';
import {isIOS} from '../../platform/constants';
import {useStrings} from '../../i18n/strings';
import {pressHandler} from '../../internal/pressProps';
import {Pressable} from '../../platform/Pressable';
import {atDefaultTextSize, textRamp} from '../../theme/typography';
import {useAstryx} from '../../theme/useAstryx';
import type {SearchBarCoreProps} from '../../SearchBar/internal/props';
import {
  M3_SEARCH_BAR_HEIGHT,
  M3_SEARCH_GLYPH,
  M3_TOUCH_TARGET,
  SEARCH_BAR_HEIGHT,
  SEARCH_GLYPH,
  searchBarHeight,
  useSearchBarStyles,
} from '../../SearchBar/SearchBar.styles';
import {SearchFieldRefContext} from '../../SearchBar/internal/fieldRef';
import {searchFieldFill} from '../../SearchField/internal/fill';
import {SearchBarFillContext} from '../../SearchBar/internal/fill';
import {focusNowAndWhenSettled} from '../../internal/settledFocus';
import {LargeContentIcon, largeContentProps} from '../../internal/largeContent';
import {composeLabel} from '../../internal/a11y';
import {useBackHandler} from '../../platform/backRegistry';
import {useIsScreenFocused} from '../../platform/screenFocus';

export type SearchBarProps = SearchBarCoreProps & RNBaseProps;

/**
 * The capsule and the circle as glass shapes in the bar's own space (pure: tested without a renderer). `height` is the
 * capsule's (it grows with the text); `side` the collapsed circle's (fixed: 44 / 56 dp), centred in the capsule's
 * height, so the morph keeps one centre line.
 */
export function searchBarShapes(
  width: number,
  height: number,
  circleAtEnd: boolean,
  side: number = height,
): {capsule: GlassShape; circle: GlassShape} {
  return {
    capsule: {
      x: 0,
      y: 0,
      width: Math.max(side, width),
      height,
      cornerRadius: 'capsule',
    },
    circle: {
      x: circleAtEnd ? Math.max(0, width - side) : 0,
      y: Math.max(0, (height - side) / 2),
      width: side,
      height: side,
      cornerRadius: 'capsule',
    },
  };
}

/** AppHeader's search row on the chrome glass. */
export function SearchBarView({
  placeholder,
  accessibilityLabel,
  onClick: onClickProp,
  onPress,
  value,
  onChange,
  onSubmit,
  onFocus,
  onBlur,
  onCancel,
  autoCapitalize = 'sentences',
  textContentType = 'none',
  autoComplete = 'off',
  cancelLabel,
  hasAutoFocus = false,
  isCollapsed = false,
  collapseProgress,
  collapseEdge = 'end',
  ...base
}: SearchBarProps): React.JSX.Element {
  const onClick = pressHandler(onPress, onClickProp);
  const spokenName = accessibilityLabel ?? placeholder;
  const s = useSearchBarStyles();
  const a = useAstryx();
  const ios = isIOS();
  const {fontScale} = useWindowDimensions();
  const paintState = useGlassPaint();
  const baseProps = baseTargetProps(base);
  const id = base.id;
  // iOS: the capsule and its words keep their size at every text size (UISearchTextField's); Android: the capsule grows
  // with its words. The collapsed circle keeps the base size (and the LCV).
  const side = ios ? SEARCH_BAR_HEIGHT : M3_SEARCH_BAR_HEIGHT;
  const height = searchBarHeight(a, ios);
  const circleTop = Math.max(0, (height - side) / 2);
  const [width, setWidth] = React.useState(0);
  const onLayout = (event: LayoutChangeEvent) => {
    const next = Math.round(event.nativeEvent.layout.width);
    setWidth(previous => (previous === next ? previous : next));
  };
  // The circle's end: the trailing edge (the right in left-to-right).
  const atEnd = (collapseEdge === 'end') !== a.isRTL;
  const shapes = searchBarShapes(width, height, atEnd, side);

  // Collapsed past halfway (a continuous collapse) or at once: which press target and which words take the tree.
  const [crossed, setCrossed] = React.useState(false);
  React.useEffect(() => {
    if (collapseProgress === undefined) {
      return undefined;
    }
    const listener = collapseProgress.addListener(({value: progress}) =>
      setCrossed(previous =>
        progress >= 0.5 === previous ? previous : progress >= 0.5,
      ),
    );
    return () => collapseProgress.removeListener(listener);
  }, [collapseProgress]);
  const collapsed = collapseProgress !== undefined ? crossed : isCollapsed;
  const progress:
    Animated.Value | Animated.AnimatedInterpolation<number> | number =
    collapseProgress ?? (isCollapsed ? 1 : 0);
  // The fades, built once per progress (a new interpolation each render re-attaches the animated node).
  const fades = React.useMemo(() => {
    const fade = (from: number, to: number, by = 1) =>
      typeof progress === 'number'
        ? progress >= by
          ? to
          : from
        : (progress as Animated.Value).interpolate({
            inputRange: [0, by],
            outputRange: [from, to],
            extrapolate: 'clamp',
          });
    return {
      words: fade(1, 0, 0.4),
      circleIn: fade(0, 1),
      m3Capsule: fade(1, 0, 0.5),
      capsule: fade(1, 0, 0.6),
    };
  }, [progress]);

  // Android: Material 3's search bar is a filled pill that stands out from the page (its container colour,
  // surfaceContainerHigh, a step off the surface under it). The theme's colours, as SearchField's `auto` fill: muted, or
  // the surface colour where muted is the page's own (Neutral), with a hairline edge when that fill is still faint on the
  // page (and always under Increase Contrast).
  const {
    backgroundMuted,
    backgroundSurface,
    overlayPressed,
    backgroundBody,
    borderEmphasized,
  } = a.tokens.color;
  // A holding header's fill (AppHeader's search row: a step above its scrolled bar) wins.
  const heldFill = React.useContext(SearchBarFillContext);
  const m3Fill = React.useMemo(() => {
    if (ios) {
      return null;
    }
    if (heldFill !== null) {
      return {backgroundColor: heldFill};
    }
    const fill = searchFieldFill({
      fill: 'auto',
      muted: backgroundMuted,
      surface: backgroundSurface,
      overlay: overlayPressed,
      page: backgroundBody,
      mode: a.mode,
      isIncreaseContrast: a.isIncreaseContrast,
    });
    return {
      backgroundColor: fill.color ?? backgroundMuted,
      ...(fill.hasEdge
        ? {
            borderWidth: a.tokens.size.borderWidth,
            borderColor: a.isIncreaseContrast ? a.border() : borderEmphasized,
          }
        : null),
    };
  }, [
    ios,
    heldFill,
    backgroundMuted,
    backgroundSurface,
    overlayPressed,
    backgroundBody,
    borderEmphasized,
    a,
  ]);

  const glyph = (color: 'primary' | 'secondary') => (
    <IconFrameContext.Provider value={ios ? SEARCH_GLYPH : M3_SEARCH_GLYPH}>
      <Icon icon="search" size={ios ? 'md' : 'lg'} color={color} />
    </IconFrameContext.Provider>
  );
  const isField = value !== undefined;
  const fieldRef = React.useContext(SearchFieldRefContext);
  const strings = useStrings();
  // The field's own handle (Cancel blurs it), shared with an owner's ref (AppHeader's collapsed circle focuses it).
  const ownRef = React.useRef<React.ComponentRef<typeof RNTextInput> | null>(
    null,
  );
  const setFieldRef = React.useCallback(
    (instance: React.ComponentRef<typeof RNTextInput> | null) => {
      ownRef.current = instance;
      if (fieldRef !== null) {
        fieldRef.current = instance;
      }
    },
    [fieldRef],
  );
  const [focused, setFocused] = React.useState(false);
  const cancelWord = cancelLabel ?? strings.cancel;
  // Auto focus at mount only, and not under a screen reader: VoiceOver / TalkBack keep the focus the screen gave them
  // (its first element) instead of jumping silently into the field; the field is announced when they reach it.
  const autoFocusAtMount = React.useRef(hasAutoFocus && isField);
  React.useEffect(() => {
    if (!autoFocusAtMount.current) {
      return undefined;
    }
    let live = true;
    let cancelFocus: (() => void) | null = null;
    isScreenReaderRunning().then(screenReader => {
      // Android: on the next frame (keys typed at once land), again once settled only if focus was lost (internal/settledFocus).
      if (live && !screenReader) {
        cancelFocus = focusNowAndWhenSettled(() => ownRef.current);
      }
    });
    return () => {
      live = false;
      cancelFocus?.();
    };
  }, []);
  const cancel = () => {
    ownRef.current?.blur();
    onCancel?.();
  };
  const words = isField ? (
    <RNTextInput
      ref={setFieldRef}
      {...(id !== undefined ? {testID: `${id}-field`} : null)}
      value={value}
      onChangeText={onChange}
      onFocus={() => {
        setFocused(true);
        onFocus?.();
      }}
      onBlur={() => {
        setFocused(false);
        onBlur?.();
      }}
      {...(onSubmit !== undefined
        ? {onSubmitEditing: () => onSubmit(value)}
        : null)}
      placeholder={placeholder}
      autoCapitalize={autoCapitalize}
      // A search, not a credential: iOS offers no AutoFill (passwords, contacts) above the keyboard.
      textContentType={textContentType}
      autoComplete={autoComplete}
      placeholderTextColor={s.placeholderColor.color}
      returnKeyType="search"
      accessibilityLabel={spokenName}
      accessibilityRole="search"
      editable={!collapsed}
      style={[s.input, ios && atDefaultTextSize(a, s.input, fontScale)]}
    />
  ) : (
    // A starter's placeholder is drawing only: the starter's press carries the spoken name (no second element).
    <RNText
      style={[
        s.placeholder,
        ios && atDefaultTextSize(a, s.placeholder, fontScale),
      ]}
      numberOfLines={1}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      {...(ios ? null : textRamp('body'))}>
      {placeholder}
    </RNText>
  );
  const hidden = (isHidden: boolean) =>
    isHidden
      ? {
          'aria-hidden': true,
          accessibilityElementsHidden: true,
          importantForAccessibility: 'no-hide-descendants' as const,
        }
      : null;

  // A starter starts the search, named by the placeholder (a field is the TextInput above): on iOS a search field to
  // screen readers (the reference app's search control has the search-field trait at rest and collapsed), on Android a
  // button. Inside the glass: the glass sees the press (interactive glass responds).
  const starterRole = ios ? ('search' as const) : ('button' as const);
  const starter = !isField ? (
    <Pressable
      onPress={onClick}
      accessibilityRole={starterRole}
      accessibilityLabel={spokenName}
      pointerEvents={collapsed ? 'none' : 'auto'}
      {...hidden(collapsed)}
      {...(id !== undefined ? {testID: `${id}-field`} : null)}
      style={s.fill}
    />
  ) : null;
  // While a field with `onCancel` has focus: Cancel. Android (Material 3 search): the leading back arrow in place of the
  // magnifier, named Cancel, ends the search (a 24 dp glyph in a 48 dp touch target, as the ×); the trailing × only
  // clears (below). iOS: the word Cancel as a text button
  // outside the capsule (UISearchBar's; a glyph inside a field would mean clear).
  const cancelsOutside = ios && isField && onCancel !== undefined;
  const backArrow =
    !ios && isField && onCancel !== undefined && focused && !collapsed ? (
      <Pressable
        onPress={cancel}
        accessibilityRole="button"
        accessibilityLabel={cancelWord}
        hitSlop={(M3_TOUCH_TARGET - M3_SEARCH_GLYPH) / 2}
        {...(id !== undefined ? {testID: `${id}-cancel`} : null)}>
        <IconFrameContext.Provider value={M3_SEARCH_GLYPH}>
          <Icon icon="arrowLeft" size="lg" color="secondary" />
        </IconFrameContext.Provider>
      </Pressable>
    ) : null;
  // Android: Material's trailing × on every field while it has a query (with or without `onCancel`, focused or not): it
  // clears the query and the field keeps (or takes) focus, so the keyboard stays up for the next query. Hidden with an
  // empty field. Material 3's trailing icon: a 24 dp glyph (the leading icon's frame) in a 48 dp touch target. Its name
  // says what it does ("Clear, <the field's name>"), with no hint repeating it. iOS draws no clear here (unchanged).
  const clear = () => {
    onChange?.('');
    ownRef.current?.focus();
  };
  const clearControl =
    !ios && isField && value !== '' && !collapsed ? (
      <Pressable
        onPress={clear}
        accessibilityRole="button"
        accessibilityLabel={composeLabel(strings, [strings.clear, spokenName])}
        hitSlop={(M3_TOUCH_TARGET - M3_SEARCH_GLYPH) / 2}
        {...(id !== undefined ? {testID: `${id}-clear`} : null)}>
        <IconFrameContext.Provider value={M3_SEARCH_GLYPH}>
          <Icon icon="close" size="lg" color="secondary" />
        </IconFrameContext.Provider>
      </Pressable>
    ) : null;
  // Android system Back while the field with `onCancel` is edited (Material's search): the keyboard's press comes first
  // (the back registry's keyboard rule), the next ends the search as the back arrow does, the one after goes back. Only
  // while the enclosing screen is focused, so a page pushed from a result goes back natively.
  const screenFocused = useIsScreenFocused();
  useBackHandler(
    () => {
      cancel();
      return true;
    },
    !ios &&
      isField &&
      onCancel !== undefined &&
      focused &&
      !collapsed &&
      screenFocused,
  );
  const cancelText =
    cancelsOutside && focused && !collapsed ? (
      <Pressable
        onPress={cancel}
        accessibilityRole="button"
        accessibilityLabel={cancelWord}
        hitSlop={8}
        style={[s.cancelButton, {height}]}
        {...(id !== undefined ? {testID: `${id}-cancel`} : null)}>
        <RNText style={s.cancelLabel} numberOfLines={1} {...textRamp('body')}>
          {cancelWord}
        </RNText>
      </Pressable>
    ) : null;
  // iOS with `onCancel`: the bar sits in a row with Cancel beside it (the row is always there, so focusing never
  // remounts the field); the base style (the caller's layout) goes on the row.
  const rootStyle = cancelsOutside
    ? [s.root, {height, flex: 1}]
    : [s.root, {height}, baseProps.style];
  const withCancel = (bar: React.JSX.Element) =>
    cancelsOutside ? (
      <View style={[s.cancelRow, baseProps.style]}>
        {bar}
        {cancelText}
      </View>
    ) : (
      bar
    );
  // The capsule's content: the glyph and the words (fading out over the first 40 % of the collapse), the starter's press.
  const capsuleContent = (
    <>
      <Animated.View
        pointerEvents="box-none"
        style={[s.capsule, {height, opacity: fades.words}]}
        {...hidden(collapsed)}>
        {backArrow ?? glyph('secondary')}
        {words}
        {clearControl}
      </Animated.View>
      {starter}
    </>
  );
  // The collapsed circle's glyph and press (the search control named by the placeholder), at `left` inside its container.
  const circleContent = (left: number) => circleContentAt(left, circleTop);
  function circleContentAt(left: number, top: number): React.JSX.Element {
    return (
      <>
        <Animated.View
          pointerEvents="none"
          style={[
            s.circle,
            {width: side, height: side, left, top, opacity: fades.circleIn},
          ]}>
          {glyph('primary')}
        </Animated.View>
        <Pressable
          onPress={onClick}
          accessibilityRole={starterRole}
          accessibilityLabel={spokenName}
          pointerEvents={collapsed ? 'auto' : 'none'}
          {...hidden(!collapsed)}
          // The circle keeps its size at every text size (the capsule's words grow, so it needs none).
          {...largeContentProps(spokenName)}
          {...(id !== undefined ? {testID: `${id}-circle`} : null)}
          style={[s.circle, {width: side, height: side, left, top}]}>
          {/* The circle's glyph is drawn beside this press: the viewer's image is an undrawn copy inside it (iOS). */}
          <LargeContentIcon icon="search" />
        </Pressable>
      </>
    );
  }

  if (!ios) {
    // Material 3: the filled capsule, or the icon button when collapsed (no glass, no morph).
    return (
      <View
        {...baseProps}
        onLayout={onLayout}
        style={[s.root, {height}, baseProps.style]}>
        <Animated.View
          pointerEvents={collapsed ? 'none' : 'box-none'}
          style={[
            s.fill,
            s.m3Capsule,
            m3Fill,
            {borderRadius: height / 2, opacity: fades.m3Capsule},
          ]}
          {...(id !== undefined ? {testID: `${id}-capsule`} : null)}>
          {capsuleContent}
        </Animated.View>
        {circleContent(shapes.circle.x)}
      </View>
    );
  }

  // One glass reshaping from the capsule to the circle (GlassView morph, its presses inside the glass), or the drawn
  // crossfade of a capsule glass and a circle glass, each holding its own presses. The structure depends only on the
  // paint, on a continuous collapse and on Reduce Motion with Prefer Cross-Fade Transitions (iOS: the crossfade instead
  // of the shape morph) — never on the measured width, so the field is not remounted when laid out.
  const morphs =
    paintState.paint === 'glass' &&
    collapseProgress !== undefined &&
    !(a.isReduceMotion && a.prefersCrossFadeTransitions);
  if (morphs) {
    return withCancel(
      <View {...baseProps} onLayout={onLayout} style={rootStyle}>
        <GlassSurface
          paintState={paintState}
          isInteractive
          cornerRadius="capsule"
          {...(width > 0
            ? {
                morph: {from: shapes.capsule, to: shapes.circle},
                progress: collapseProgress,
              }
            : null)}
          style={s.fill}
          {...(id !== undefined ? {testID: `${id}-glass`} : null)}>
          {capsuleContent}
          {circleContent(shapes.circle.x)}
        </GlassSurface>
      </View>,
    );
  }
  return withCancel(
    <View {...baseProps} onLayout={onLayout} style={rootStyle}>
      <Animated.View
        pointerEvents={collapsed ? 'none' : 'box-none'}
        style={[s.fill, {opacity: fades.capsule}]}>
        <GlassSurface
          paintState={paintState}
          isInteractive
          cornerRadius="capsule"
          style={s.fill}
          {...(id !== undefined ? {testID: `${id}-glass`} : null)}>
          {capsuleContent}
        </GlassSurface>
      </Animated.View>
      <Animated.View
        pointerEvents={collapsed ? 'box-none' : 'none'}
        style={[
          s.circle,
          {
            width: side,
            height: side,
            left: shapes.circle.x,
            top: circleTop,
            opacity: fades.circleIn,
          },
        ]}>
        <GlassSurface
          paintState={paintState}
          isInteractive
          cornerRadius="capsule"
          style={s.fill}
          {...(id !== undefined ? {testID: `${id}-circle-glass`} : null)}>
          {circleContentAt(0, 0)}
        </GlassSurface>
      </Animated.View>
    </View>,
  );
}

SearchBarView.astryxPart = 'SearchBar';
