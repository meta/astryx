// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SearchBox — the drawn search box behind TextInput `type="search"`: the capsule, the clear button, the way out, both
 * platforms. Internal: apps reach it through TextInput.
 */
import React from 'react';
import {
  Animated,
  Platform,
  TextInput as RNTextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import type {
  ColorValue,
  LayoutChangeEvent,
  TextInputInstance,
} from 'react-native';
import {Button} from '../../Button/Button';
import {
  CompactLabelContext,
  type CompactLabel,
} from '../../Button/internal/labelLayout';
import type {InputHandle, RNBaseProps} from '../../contract/base';
import {InputClearButton} from '../../Field/InputClearButton';
import {useEditableTextName} from '../../Field/internal/textFieldName';
import {Icon} from '../../Icon/Icon';
import {IconButton} from '../../IconButton/IconButton';
import {useStrings} from '../../i18n/strings';
import {composeLabel} from '../../internal/a11y';
import {baseTargetProps} from '../../internal/base';
import {SlotSizeContext} from '../../internal/size';
import {NativeCapsule} from '../../internal/nativeCapsule';
import {
  elevatedGlassField,
  resolvedSearchFieldFill,
  searchFieldFill,
} from './fill';
import {useNearestSurface} from '../../internal/nearestSurface';
import {opaqueOver} from '../../internal/paint';
import {SearchClearButton} from './clear';
import {IconFrameContext} from '../../internal/iconFrame';
import {MIN_TOUCH_TARGET, isIOSAtLeast} from '../../platform/constants';
import {
  HiddenScope,
  hiddenSubtreeProps,
} from '../../platform/internal/hiddenScope';
import {focusNowAndWhenSettled} from '../../internal/settledFocus';
import {USE_NATIVE_DRIVER} from '../../internal/nativeDriver';
import {SurroundingText} from '../../internal/surroundingText';
import {useMotion} from '../../platform/useMotion';
import {useInputHandle} from '../../TextInput/internal/inputHandle';
import {atDefaultTextSize, textRamp} from '../../theme/typography';
import {useAstryxContextValue} from '../../theme/internal/state';
import {useBackHandler} from '../../platform/backRegistry';
import {useIsScreenFocused} from '../../platform/screenFocus';
import {SearchFieldBackOwnedContext} from './back';
import {useAstryx} from '../../theme/useAstryx';
import type {SearchFieldCoreProps} from './props';
import {
  CANCEL_MEASURE_WIDTH,
  useSearchFieldStyles,
} from '../SearchField.styles';
import {withInspectRef} from '../../platform/inspect/registry';

/** The capsule starts at the field box's start edge. */
const ZERO = new Animated.Value(0);

export type SearchFieldProps = SearchFieldCoreProps & RNBaseProps;

/**
 * Cancel's label grows with the text size up to twice its type, then stops: at the largest accessibility size the
 * button is about as wide as iOS 26's search bar Close button there (124 pt, measured on the simulator), so the field
 * keeps the rest of the row (UISearchBar keeps about 60 %; `fieldBox` keeps at least half) and the query stays visible.
 */
const CANCEL_LABEL: CompactLabel = {maxTextScale: 2};

/** The rim of the theme's own field on a glass sheet (pt): Apple Maps' sheet search field draws 1 pt (3 px at @3x). */
const RIM_WIDTH = 1;

/** iOS: UISearchTextField's magnifier (pt), one size at every text size, as its words. */
const SEARCH_MAGNIFIER = 16;

/**
 * The drawn search box (the implementation behind TextInput `type="search"`).
 */
export const SearchBox = React.forwardRef<InputHandle, SearchFieldProps>(
  function SearchFieldBody(
    {
      label,
      value,
      onChange,
      placeholder,
      onEnter,
      onFocus,
      onBlur,
      onCancel,
      trailing,
      isDisabled = false,
      hasAutoFocus = false,
      hasPersistentCancel = false,
      hasCancel = true,
      autoCapitalize = 'sentences',
      textContentType = 'none',
      autoComplete = 'off',
      cancelLabel,
      fill,
      ...base
    },
    ref,
  ) {
    const s = useSearchFieldStyles();
    const a = useAstryx();
    const {fontScale} = useWindowDimensions();
    const strings = useStrings();
    const cancelWord = cancelLabel ?? strings.cancel;
    // iOS 26+: the way out is the glass × circle beside the pill (the system search field's); before, the word Cancel.
    const glassClose = isIOSAtLeast(26);
    // iOS 26's round glass × is named "Close" (the system's and Swift's own; cloud capture), the text button "Cancel".
    const closeWord = cancelLabel ?? strings.close;
    const motion = useMotion();
    const input = React.useRef<TextInputInstance>(null);
    useInputHandle(ref, input);
    const named = useEditableTextName(label);
    // Android: auto focus on the next frame (keys typed right after opening search land), and again once settled only if
    // the previous field's teardown took the focus (internal/settledFocus). At mount only.
    const autoFocusAtMount = React.useRef(
      hasAutoFocus && Platform.select({ios: false, default: true}),
    );
    React.useEffect(
      () =>
        autoFocusAtMount.current
          ? focusNowAndWhenSettled(() => input.current)
          : undefined,
      [],
    );
    const [isEditing, setEditing] = React.useState(false);
    // The way out (iOS Cancel, Android Back) shows while editing, or always with hasPersistentCancel; never with
    // hasCancel false (the screen offers its own way out, as Photos' round close button), the capsule then full width.
    const showsCancel = hasCancel && (isEditing || hasPersistentCancel);
    const baseProps = baseTargetProps(base);
    const IS_IOS = Platform.select({ios: true, default: false});
    // The field's fill (the iOS capsule and the Android field alike): muted, surface, or `auto` (unset: `auto` on an
    // elevated surface, else muted). `auto` on the page: whichever of muted and surface differs from the page (muted
    // first), a hairline edge when that fill is faint on it; on a sheet, dialog or popover (the nearest elevated surface):
    // the translucent fill on that surface, iOS's tertiarySystemFill model. Every fill has the edge under Increase Contrast.
    const nearest = useNearestSurface();
    const resolvedFill = resolvedSearchFieldFill(
      fill,
      nearest?.isElevated === true,
    );
    const elevated = nearest?.isElevated === true ? nearest.color : null;
    const muted = s.field.backgroundColor;
    const surface = s.fieldSurface.backgroundColor;
    const {overlayPressed, backgroundBody} = a.tokens.color;
    const {mode, isIncreaseContrast, isReduceTransparency} = a;
    // iOS Default on iOS 26+: on a glass sheet, dialog or popover the theme's own field (Apple's sheet search field: lighter
    // than the sheet, a 1 pt rim; ThemeNativeDefaults `searchFieldOnElevated`). Every other theme and Android: unchanged.
    const ownGlassField =
      useAstryxContextValue().inputs.theme.native?.searchFieldOnElevated;
    const onGlass = IS_IOS
      ? elevatedGlassField(ownGlassField, {
          isIOS26: isIOSAtLeast(26),
          isReduceTransparency,
          isIncreaseContrast,
        })
      : null;
    const {
      color: fillColor,
      usesSurface,
      hasEdge,
      rim,
    } = React.useMemo(
      () =>
        searchFieldFill({
          fill: resolvedFill,
          muted,
          surface,
          overlay: overlayPressed,
          page: backgroundBody,
          elevated,
          mode,
          isIncreaseContrast,
          onGlass,
        }),
      [
        resolvedFill,
        muted,
        surface,
        overlayPressed,
        backgroundBody,
        elevated,
        mode,
        isIncreaseContrast,
        onGlass,
      ],
    );
    const rimStyle = React.useMemo(
      () =>
        rim !== undefined ? {borderWidth: RIM_WIDTH, borderColor: rim} : null,
      [rim],
    );
    // The clear button's × is cut out in the colour the field shows: its fill composited over what is under it (a
    // translucent fill would otherwise leave a plain grey dot).
    const isTranslucent = resolvedFill === 'auto' && elevated !== null;
    const autoFillStyle = React.useMemo(
      () => (isTranslucent ? {backgroundColor: fillColor} : null),
      [isTranslucent, fillColor],
    );
    const fillToken: ColorValue = isTranslucent
      ? (fillColor ?? a.tokens.color.backgroundMuted)
      : usesSurface
        ? a.tokens.color.backgroundSurface
        : a.tokens.color.backgroundMuted;
    // Typed as a token colour, as the clear button takes (the translucent fill is a token's ink at another alpha).
    const clearCutOut = (opaqueOver(
      fillToken,
      isTranslucent ? elevated : a.tokens.color.backgroundBody,
    ) ?? fillToken) as typeof a.tokens.color.backgroundMuted;

    // iOS Cancel: slides in from the trailing edge and fades while the field's capsule narrows, on the theme's fast timing,
    // all on the native driver (transforms and opacity: no layout per frame). The layout changes once — at the start when
    // Cancel comes, at the end when it goes — and the drawn parts follow `progress` (0 no Cancel, 1 Cancel) between: the
    // capsule (NativeCapsule) is `fullWidth − cancelRoom × progress` long, from a width that does not change across the
    // transition (the row less the trailing slot), so it matches the layout at both ends from the first frame; the
    // trailing controls (clear) ride its drawn end and Cancel slides in from the trailing edge. The text input takes its
    // new width when the layout changes (gaps). A persistent Cancel is drawn at once on mount (UISearchBar
    // showsCancelButton); later changes animate.
    const [progress] = React.useState(
      () => new Animated.Value(hasCancel && hasPersistentCancel ? 1 : 0),
    );
    // Whether the layout holds Cancel's room: from the moment Cancel comes until its leaving animation ends.
    const [isCancelLaidOut, setCancelLaidOut] = React.useState(
      hasCancel && hasPersistentCancel,
    );
    const [fieldSize, setFieldSize] = React.useState({width: 0, height: 0});
    const onFieldLayout = React.useCallback((event: LayoutChangeEvent) => {
      const {width, height} = event.nativeEvent.layout;
      setFieldSize(previous =>
        previous.width === width && previous.height === height
          ? previous
          : {width, height},
      );
    }, []);
    const [cancelWidth, setCancelWidth] = React.useState(0);
    // The row's width: Cancel lays out in at most half of it (less the gap), so a long or large label truncates instead
    // of being cut by the clip, and the field keeps the other half (fieldBox).
    const [rowWidth, setRowWidth] = React.useState(0);
    // The trailing slot's width (its margin included), kept after it unmounts so the capsule's full width stays known.
    const [sideWidth, setSideWidth] = React.useState(0);
    const onSideLayout = React.useCallback((event: LayoutChangeEvent) => {
      const next = event.nativeEvent.layout.width;
      setSideWidth(previous => (previous === next ? previous : next));
    }, []);
    const onRowLayout = React.useCallback(
      (event: LayoutChangeEvent) => setRowWidth(event.nativeEvent.layout.width),
      [],
    );
    React.useEffect(() => {
      if (!Platform.select({ios: true, default: false})) {
        return;
      }
      progress.stopAnimation();
      if (showsCancel) {
        setCancelLaidOut(true);
      }
      if (motion.reduced) {
        progress.setValue(showsCancel ? 1 : 0);
        if (!showsCancel) {
          setCancelLaidOut(false);
        }
        return;
      }
      Animated.timing(progress, {
        toValue: showsCancel ? 1 : 0,
        duration: motion.fast,
        easing: motion.easing,
        useNativeDriver: USE_NATIVE_DRIVER,
        isInteraction: false,
      }).start(({finished}) => {
        // Cancel's room leaves the layout once it has slid out (the capsule is already drawn at the new width).
        if (finished && !showsCancel) {
          setCancelLaidOut(false);
        }
      });
    }, [showsCancel, progress, motion.reduced, motion.fast, motion.easing]);
    const onCancelLayout = React.useCallback(
      (event: LayoutChangeEvent) =>
        setCancelWidth(event.nativeEvent.layout.width),
      [],
    );

    const cancel = () => {
      if (value !== '') {
        onChange?.('');
      }
      input.current?.blur();
      setEditing(false);
      onCancel?.();
    };
    // Android: the hardware Back press does what the drawn Back does while editing (the keyboard's press comes first, in
    // the registry), so a second Back ends the search instead of leaving the screen or the app. A covered screen's field
    // takes none (a page pushed from a result goes back natively); a wrapper that owns the search registers its own.
    const backOwned = React.useContext(SearchFieldBackOwnedContext);
    const screenFocused = useIsScreenFocused();
    useBackHandler(
      () => {
        cancel();
        return true;
      },
      !IS_IOS && !backOwned && hasCancel && isEditing && screenFocused,
    );
    const clear = () => {
      onChange?.('');
      input.current?.focus();
    };
    const hasQuery = value !== '';
    const gap = a.tokens.space.s2;
    // Cancel's room in the row (its width plus the gap), and how much wider than its box the capsule is drawn (0 at rest).
    // The glass circle's width is known (IconButton glass md: at least the touch target), so its room is right from the
    // first frame. Unclipped, it slides in from just past the row's trailing edge, as UIKit's does from the screen edge.
    const cancelRoom =
      (glassClose
        ? Math.max(MIN_TOUCH_TARGET, a.tokens.size.elementMd)
        : cancelWidth) + gap;
    const laid = isCancelLaidOut ? 1 : 0;
    const hasSide = !showsCancel && trailing !== undefined;
    // The field box's width with no Cancel: the row less the trailing slot (its margin included). It changes only when the
    // trailing slot comes or goes, in the same render as the layout, never between.
    const fullWidth = Math.max(
      0,
      rowWidth - (hasSide ? sideWidth + (s.side.marginStart as number) : 0),
    );
    const capsuleLength = React.useMemo(
      () =>
        progress.interpolate({
          inputRange: [0, 1],
          outputRange: [fullWidth, fullWidth - cancelRoom],
        }),
      [progress, fullWidth, cancelRoom],
    );
    // How far the drawn end is past the laid-out one (the clear button rides it): 0 at both ends of the transition.
    const extra = React.useMemo(
      () =>
        progress.interpolate({
          inputRange: [0, 1],
          outputRange: [cancelRoom * laid, cancelRoom * (laid - 1)],
        }),
      [progress, cancelRoom, laid],
    );
    const direction = a.isRTL ? -1 : 1;
    // The trailing controls ride the capsule's drawn end; Cancel slides in from the trailing edge.
    const trailingShift = React.useMemo(
      () => Animated.multiply(extra, direction),
      [extra, direction],
    );
    const cancelShift = React.useMemo(
      () =>
        progress.interpolate({
          inputRange: [0, 1],
          outputRange: [direction * cancelRoom, 0],
        }),
      [progress, direction, cancelRoom],
    );

    // iOS: UISearchTextField's clear circle, one size at every text size; Android: Material's trailing ×.
    const clearButton =
      hasQuery && !isDisabled ? (
        IS_IOS ? (
          <SearchClearButton
            label={composeLabel(strings, [strings.clear, label])}
            cutOut={clearCutOut}
            onClick={clear}
            id={base.id !== undefined ? `${base.id}-clear` : undefined}
          />
        ) : (
          <InputClearButton
            label={composeLabel(strings, [strings.clear, label])}
            onClick={clear}
          />
        )
      ) : null;
    // iOS: the magnifier keeps UISearchTextField's size at every text size, as its words do (below).
    const leading =
      !IS_IOS && showsCancel ? (
        // A Button outside a Stack aligns itself to the start of its line (ButtonFrame's column placement): in this row that
        // set Back ~11 dp above the words' centre (Android). The slot is the row's child, centred like the words.
        <View style={s.slot}>
          <IconButton
            label={cancelWord}
            icon="chevronLeft"
            variant="ghost"
            size="md"
            onClick={cancel}
            {...(base.id !== undefined ? {id: `${base.id}-back`} : null)}
          />
        </View>
      ) : (
        <View
          style={IS_IOS ? null : s.magnifier}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants">
          <SurroundingText color={s.icon.color}>
            {IS_IOS ? (
              <IconFrameContext.Provider value={SEARCH_MAGNIFIER}>
                <Icon icon="search" />
              </IconFrameContext.Provider>
            ) : (
              <SlotSizeContext.Provider value="md">
                <Icon icon="search" />
              </SlotSizeContext.Provider>
            )}
          </SurroundingText>
        </View>
      );

    const field = (
      <View
        style={[
          s.field,
          usesSurface && s.fieldSurface,
          autoFillStyle,
          hasEdge && s.fieldEdge,
          rimStyle,
          IS_IOS && fieldSize.height > 0 && rowWidth > 0 && s.fieldDrawn,
        ]}
        {...(IS_IOS ? {onLayout: onFieldLayout} : null)}>
        {leading}
        <RNTextInput
          {...baseProps}
          ref={withInspectRef(baseProps, input)}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder ?? label}
          placeholderTextColor={s.placeholder.color}
          accessibilityLabel={label}
          accessibilityRole="search"
          {...named.inputProps}
          editable={!isDisabled}
          accessibilityState={{disabled: isDisabled}}
          autoCorrect={false}
          autoCapitalize={autoCapitalize}
          // A search, not a credential: iOS offers no AutoFill (passwords, contacts) above the keyboard.
          textContentType={textContentType}
          autoComplete={autoComplete}
          // iOS focuses at mount; Android once the previous field has torn down (below, internal/settledFocus).
          autoFocus={hasAutoFocus && IS_IOS}
          enterKeyHint="search"
          submitBehavior="blurAndSubmit"
          {...(onEnter ? {onSubmitEditing: onEnter} : null)}
          onFocus={() => {
            setEditing(true);
            onFocus?.();
          }}
          onBlur={() => {
            setEditing(false);
            onBlur?.();
          }}
          // iOS: UISearchTextField keeps its words (typed and placeholder: one font) at the default size at every text size
          // (Settings' search at AX5 draws them as at the default); the input grows only on Android, as Material's does.
          style={[
            s.input,
            IS_IOS && atDefaultTextSize(a, s.input, fontScale),
            isDisabled && s.inputDisabled,
            baseProps.style,
          ]}
          {...(IS_IOS ? null : textRamp('body'))}
        />
        {named.element}
        {IS_IOS && clearButton !== null ? (
          <Animated.View style={{transform: [{translateX: trailingShift}]}}>
            {clearButton}
          </Animated.View>
        ) : (
          clearButton
        )}
        {!IS_IOS && !hasQuery && !isEditing && trailing !== undefined ? (
          <View style={s.slot}>{trailing}</View>
        ) : null}
      </View>
    );

    if (!IS_IOS) {
      return field;
    }
    return (
      <View style={s.row} onLayout={onRowLayout}>
        <View style={s.fieldBox}>
          {fieldSize.height > 0 && rowWidth > 0 ? (
            <NativeCapsule
              axis="x"
              offset={ZERO}
              length={capsuleLength}
              thickness={fieldSize.height}
              color={fillColor ?? s.field.backgroundColor}
              isRTL={a.isRTL}
              style={s.capsule}
              {...(base.id !== undefined
                ? {testID: `${base.id}-capsule`}
                : null)}
            />
          ) : null}
          {field}
        </View>
        {hasSide ? (
          <View style={s.side} onLayout={onSideLayout}>
            {trailing}
          </View>
        ) : null}
        {/* While Cancel is not shown (laid out to measure it, or sliding away) it takes no keyboard focus either. */}
        <HiddenScope isHidden={!showsCancel}>
          <Animated.View
            // The glass circle is not clipped: its halo reaches past the circle, and a clip cut it into a visible square (iOS
            // 26.2 simulator); it is mounted only while laid out instead, so nothing shows at rest.
            style={[
              s.cancelClip,
              glassClose && s.cancelGlass,
              isCancelLaidOut ? {width: cancelRoom} : s.cancelClosed,
            ]}
            pointerEvents={showsCancel ? 'box-none' : 'none'}
            {...hiddenSubtreeProps(!showsCancel)}
            {...(base.id !== undefined
              ? {testID: `${base.id}-cancel-clip`}
              : null)}>
            {/* The word fades as it slides; the glass circle only slides (the clip hides it): a glass view created inside a part
            at opacity 0 and faded in never draws its glass on iOS 26 (FloatingHeader), and UIKit slides its circle in. */}
            <Animated.View
              style={[
                s.cancel,
                rowWidth > 0 && {
                  width: Math.min(CANCEL_MEASURE_WIDTH, rowWidth / 2 - gap),
                },
                {
                  opacity: glassClose ? 1 : progress,
                  transform: [{translateX: cancelShift}],
                },
              ]}>
              <View onLayout={onCancelLayout} style={s.cancelButton}>
                {glassClose ? (
                  // iOS 26+: the system search field's own way out, a 44 pt glass circle with × beside the pill (Photos,
                  // UISearchController), named Close (closeWord); one size at every text size (IconButton glass). Mounted
                  // while laid out (from the moment Cancel comes until it has slid away).
                  isCancelLaidOut ? (
                    <IconButton
                      label={closeWord}
                      icon="close"
                      variant="secondary"
                      surface="glass"
                      onClick={cancel}
                      {...(base.id !== undefined
                        ? {id: `${base.id}-cancel`}
                        : null)}
                    />
                  ) : null
                ) : (
                  // Before iOS 26: the word Cancel. One line, its growth with the text size capped, so the field keeps its
                  // width (labelLayout).
                  <CompactLabelContext.Provider value={CANCEL_LABEL}>
                    <Button
                      label={cancelWord}
                      variant="ghost"
                      size="sm"
                      onClick={cancel}
                      {...(base.id !== undefined
                        ? {id: `${base.id}-cancel`}
                        : null)}
                    />
                  </CompactLabelContext.Provider>
                )}
              </View>
            </Animated.View>
          </Animated.View>
        </HiddenScope>
      </View>
    );
  },
);
