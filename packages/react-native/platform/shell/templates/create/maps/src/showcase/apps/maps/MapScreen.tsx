// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Maps screen: the stack root, full bleed under the status bar and home indicator (no header). Layers, back to
 * front: the map; the floating controls (top trailing, glass); the one persistent nonmodal sheet (the library's
 * InlineSheet: in the screen's own tree, its drag and stops on the platform's native drag view, so a sheet drag runs no
 * JavaScript per frame; the stand-in it replaces felt slow) or, while navigating, the navigating chrome.
 * The exit nub sits above all of it (the shell's).
 *
 * The map follows the sheet: results fit their pins above the sheet, a place is centred in the band the sheet leaves
 * free, a route is fitted, navigating follows the step, Locate centres you. Pins sync with the sheet both ways: a pin
 * tapped in the results highlights and scrolls to its row; a row tapped opens the place card and pans the map to it.
 */
import React from 'react';
import {
  Animated,
  I18nManager,
  Keyboard,
  Platform,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import {useMotion} from '@astryxdesign/react-native';
import {
  useAnnounceOnChange,
  useAstryx,
  useBackHandler,
  useBottomAccessoryTop,
  useHostServices,
  useInsets,
} from '@astryxdesign/react-native';
import {InlineSheet} from '../../../local-components/InlineSheet';
import {useHostControl} from '../../hostControl';
import type {InlineSheetHandle} from '../../../local-components/InlineSheet';
import type {InputHandle} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {APPLE_CAMERA_MS, useCameraController} from './camera';
import {PLACES, placeById, placesIn, searchPlaces} from './data';
import type {CategoryId, Favorite, Place} from './data';
import {
  cameraTransform,
  drawnExtent,
  fitCamera,
  fitPinsCamera,
  focusCamera,
  revealCamera,
  nodePoint,
  placePoint,
  rescalePoint,
  routeRects,
  routesTo,
  userPoint,
  worldSize,
} from './geo';
import type {Point, Rect, RouteTarget, VisibleBand} from './geo';
import {MapCanvas, pinExtent} from './MapCanvas';
import type {MapPin, MapRoute} from './MapCanvas';
import {MapControls, controlsFrame} from './MapControls';
import {Navigating} from './Navigating';
import {
  DirectionsBody,
  DirectionsHeader,
  HomeBody,
  HomeHeader,
  PlaceBody,
  PlaceHeader,
  ResultsBody,
  ResultsHeader,
} from './panels';
import {
  DETENT_FRACTIONS,
  FULL,
  HALF,
  INITIAL_STATE,
  SHEET_SNAP_POINTS,
  mapsReducer,
} from './state';
import type {
  Destination,
  Detent,
  MapType,
  MapsAction,
  MapsState,
} from './state';
import {CATEGORY_LABELS, STRINGS} from './strings';
import {mapMetrics, routeWidth, useMapsStyles} from './styles';
import {useIsFocused, useNavigation} from '../../../nav';
import type {StackNavigationProp} from '../../../nav';

export type MapsStackParams = {
  MapsMap: undefined;
  MapsPhotos: {placeId: string};
};

/** Session memory: reopening the app shows the map as it was left (module state, like the nub's position). */
let sessionState: MapsState = INITIAL_STATE;
export function resetMapsSession(): void {
  sessionState = INITIAL_STATE;
}

/** What Android back does in a state, or null to leave it to the navigator (the map at rest). */
export function backAction(state: MapsState): MapsAction | null {
  switch (state.panel) {
    case 'navigating':
      return {type: 'endNavigation'};
    case 'directions':
      return {type: 'closeDirections'};
    case 'place':
      return {type: 'closePlace'};
    case 'results':
      return {type: 'closeResults'};
    case 'home':
      return state.isSearching || state.query !== ''
        ? {type: 'cancelSearch'}
        : null;
  }
}

function destinationTarget(
  destination: Destination,
): RouteTarget & {name: string; place?: Place} {
  if (destination.kind === 'place') {
    const place = placeById(destination.placeId)!;
    return {
      id: place.id,
      node: [place.block[0], place.block[1]],
      name: place.name,
      place,
    };
  }
  return {
    id: destination.id,
    node: destination.node,
    name: destination.id === 'home' ? STRINGS.home : STRINGS.work,
  };
}

export function MapScreen(): React.JSX.Element {
  const a = useAstryx();
  const s = useMapsStyles();
  const insets = useInsets();
  const navigation =
    useNavigation() as unknown as StackNavigationProp<MapsStackParams>;
  const window = useWindowDimensions();
  const viewport = React.useMemo(
    () => ({width: window.width, height: window.height}),
    [window.width, window.height],
  );
  const metrics = React.useMemo(() => mapMetrics(a), [a]);
  const world = React.useMemo(() => worldSize(metrics), [metrics]);
  const extent = React.useMemo(
    () => drawnExtent(world, metrics, viewport),
    [world, metrics, viewport],
  );
  const [state, rawDispatch] = React.useReducer(mapsReducer, sessionState);
  const dispatch = React.useCallback(
    (action: MapsAction) => rawDispatch(action),
    [],
  );
  const stateRef = React.useRef(state);
  stateRef.current = state;
  React.useEffect(() => {
    sessionState = state;
  }, [state]);

  // Stable while the metrics are: the map is memoised and `user` is one of its props.
  const me = React.useMemo(() => userPoint(metrics), [metrics]);
  const camera = useCameraController(
    {cx: me.x, cy: me.y, zoom: 1},
    viewport,
    world,
    extent,
  );
  const sheetRef = React.useRef<InlineSheetHandle>(null);
  const inputRef = React.useRef<InputHandle>(null);
  const rowY = React.useRef(new Map<string, number>());
  const [announcement, setAnnouncement] = React.useState<string | undefined>(
    undefined,
  );
  useAnnounceOnChange(announcement);

  // ——— Derived content
  const matches = React.useMemo(
    () => searchPlaces(state.query, CATEGORY_LABELS),
    [state.query],
  );
  const resultPlaces = React.useMemo(
    () =>
      state.results
        .map(id => placeById(id))
        .filter((p): p is Place => p !== undefined),
    [state.results],
  );
  const place = placeById(state.placeId);
  // Memoised on the destination: the route line (a map prop) depends on it, so a new object each render re-drew the map.
  const target = React.useMemo(
    () => (state.destination ? destinationTarget(state.destination) : null),
    [state.destination],
  );
  const routes = React.useMemo(
    () => (target ? routesTo(target, state.travelMode) : []),
    [target?.id, state.travelMode],
  ); // eslint-disable-line react-hooks/exhaustive-deps -- keyed on the target's id
  const route = routes[state.routeIndex] ?? routes[0] ?? null;
  const isNavigating =
    state.panel === 'navigating' && route !== null && target !== null;
  // While navigating the sheet slides away below the screen and stays mounted (its stop and scroll are kept), on the
  // native driver; it is neither touchable nor announced while away (InlineSheet's slides-away composition).
  const motion = useMotion();
  const [away] = React.useState(() => new Animated.Value(isNavigating ? 1 : 0));
  React.useEffect(() => {
    const to = isNavigating ? 1 : 0;
    away.stopAnimation();
    if (motion.reduced || motion.duration === 0) {
      away.setValue(to);
    } else {
      Animated.timing(away, {
        toValue: to,
        duration: motion.duration,
        easing: motion.easing,
        useNativeDriver: true,
        isInteraction: false,
      }).start();
    }
  }, [isNavigating, away, motion.reduced, motion.duration, motion.easing]);
  const awayStyle = React.useMemo(
    () => ({
      transform: [
        {
          translateY: away.interpolate({
            inputRange: [0, 1],
            outputRange: [0, window.height],
          }),
        },
      ],
    }),
    [away, window.height],
  );

  const pins: MapPin[] = React.useMemo(() => {
    const ids = new Set<string>();
    if (
      state.panel === 'results' ||
      (state.panel === 'place' && state.placeReturn === 'results')
    ) {
      state.results.forEach(id => ids.add(id));
    }
    if (state.panel === 'home' && state.query.trim() !== '') {
      matches.forEach(p => ids.add(p.id));
    }
    if (state.panel === 'place' && state.placeId) {
      ids.add(state.placeId);
    }
    if (
      (state.panel === 'directions' || state.panel === 'navigating') &&
      state.destination?.kind === 'place'
    ) {
      ids.add(state.destination.placeId);
    }
    const selected =
      state.panel === 'place' ||
      state.panel === 'directions' ||
      state.panel === 'navigating'
        ? state.destination?.kind === 'place'
          ? state.destination.placeId
          : state.placeId
        : state.highlightedId;
    return PLACES.filter(p => ids.has(p.id)).map(p => ({
      place: p,
      isSelected: p.id === selected,
    }));
  }, [
    state.panel,
    state.results,
    state.query,
    state.placeId,
    state.placeReturn,
    state.destination,
    state.highlightedId,
    matches,
  ]);

  const mapRoute: MapRoute | null = React.useMemo(() => {
    if (
      !route ||
      !target ||
      (state.panel !== 'directions' && state.panel !== 'navigating')
    ) {
      return null;
    }
    const end = target.place ? placePoint(target.place, metrics) : undefined;
    const alternative =
      state.panel === 'directions'
        ? routes
            .filter(r => r !== route)
            .flatMap(r =>
              routeRects(r.path, metrics, routeWidth(a, false), end),
            )
        : [];
    return {
      primary: routeRects(route.path, metrics, routeWidth(a, true), end),
      alternative,
    };
  }, [route, routes, target, state.panel, metrics, a]);

  // ——— The band of the map the sheet leaves free, and camera moves that follow the sheet's content.
  const band = React.useCallback(
    (detent: Detent = state.detent): VisibleBand => {
      const top = insets.top + a.tokens.space.s4;
      if (state.panel === 'navigating') {
        return {
          top: insets.top + a.tokens.space.s12 * 2,
          bottom: viewport.height - insets.bottom - a.tokens.space.s12 * 2,
        };
      }
      // At full the map is framed above the half stop (the sheet covers the rest; tallest first, so the larger index).
      return {
        top,
        bottom:
          viewport.height * (1 - DETENT_FRACTIONS[Math.max(detent, HALF)]!),
      };
    },
    [
      state.detent,
      state.panel,
      insets.top,
      insets.bottom,
      a.tokens.space,
      viewport.height,
    ],
  );
  const pad = a.tokens.space.s10;
  // Where results are framed: the band the sheet leaves free, less a margin on every side, beside the floating controls
  // or below them (whichever lets the map zoom in more), as Apple Maps keeps every result clear of its top controls.
  const resultAreas = (): Rect[] => {
    const b = band();
    const margin = a.tokens.space.s4;
    const controls = controlsFrame(a, insets.top, viewport.width);
    const beside =
      viewport.width - margin * 2 - controls.width - a.tokens.space.s2;
    const belowTop = controls.y + controls.height + margin;
    const areas: Rect[] = [
      {
        x: I18nManager.isRTL ? viewport.width - margin - beside : margin,
        y: b.top,
        width: beside,
        height: b.bottom - margin - b.top,
      },
      {
        x: margin,
        y: belowTop,
        width: viewport.width - margin * 2,
        height: b.bottom - margin - belowTop,
      },
    ];
    return areas.filter(r => r.width > 0 && r.height > 0);
  };
  // First frame: you, centred in the band above the peeking sheet.
  React.useEffect(() => {
    if (state.panel === 'home') {
      camera.set(
        focusCamera(me, viewport, band(), world, camera.current().zoom),
        false,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once
  }, []);
  const resultsKey = state.results.join(',');
  const routeKey = route?.id ?? '';
  // Frames the sheet's content: the results, the place, the route or the current step (nothing to frame at home).
  const frameContent = (animated: boolean) => {
    const c = camera.current();
    switch (state.panel) {
      case 'results':
        // Every result's pin and name inside the visible map, as Apple Maps frames search results (54552: it framed the
        // nearest four by their tips only, so a result fell off the side and names ran under the status bar), eased
        // natively over Apple Maps' ~1 s (the surface's camera animation; no JavaScript per frame).
        if (resultPlaces.length > 0) {
          camera.set(
            fitPinsCamera(
              resultPlaces.map(p => ({
                at: placePoint(p, metrics),
                extent: pinExtent(a, p.name),
              })),
              viewport,
              resultAreas(),
              world,
            ),
            animated,
            {durationMs: APPLE_CAMERA_MS},
          );
          if (!animated) {
            camera.commit();
          }
        }
        break;
      case 'place':
        if (place) {
          camera.set(
            focusCamera(
              placePoint(place, metrics),
              viewport,
              band(),
              world,
              Math.max(c.zoom, 1.3),
            ),
            animated,
          );
        }
        break;
      case 'directions':
        if (route && target) {
          const points: Point[] = route.path.map(n =>
            nodePoint(n[0], n[1], metrics),
          );
          if (target.place) {
            points.push(placePoint(target.place, metrics));
          }
          camera.set(fitCamera(points, viewport, band(), world, pad), animated);
        }
        break;
      case 'navigating':
        if (route) {
          const at = route.steps[state.stepIndex]?.at ?? route.path[0]!;
          camera.set(
            focusCamera(
              nodePoint(at[0], at[1], metrics),
              viewport,
              band(),
              world,
              1.8,
            ),
            animated,
          );
        }
        break;
      default:
        break;
    }
  };
  // A tap on empty map that closes the place card keeps the camera where it is (no motion; Apple Maps leaves the map
  // still when a selection clears), so the results are not framed again.
  const holdCamera = React.useRef(false);
  React.useEffect(() => {
    if (holdCamera.current) {
      holdCamera.current = false;
      return;
    }
    frameContent(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- moves only when the sheet's content changes
  }, [state.panel, state.placeId, resultsKey, routeKey, state.stepIndex]);
  // A theme switch redraws the map at the new theme's block and street sizes (QA-6: the camera kept the old theme's
  // map coordinates, so the selected pin and the route left the view). The camera keeps its place in the street grid,
  // and the sheet's content (results, place, route, step) is framed again at the new size.
  const drawnWith = React.useRef(metrics);
  React.useEffect(() => {
    const from = drawnWith.current;
    if (from === metrics) {
      return;
    }
    drawnWith.current = metrics;
    const c = camera.current();
    const centre = rescalePoint({x: c.cx, y: c.cy}, from, metrics);
    camera.set({...c, cx: centre.x, cy: centre.y}, false);
    frameContent(false);
    camera.commit();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on a metrics change only
  }, [metrics]);
  React.useEffect(() => {
    if (state.isFollowing && state.panel !== 'navigating') {
      camera.set(
        focusCamera(
          me,
          viewport,
          band(),
          world,
          Math.max(camera.current().zoom, 1.3),
        ),
        true,
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on Locate only
  }, [state.isFollowing]);

  // A pin tapped in the results: its row scrolls into view.
  React.useEffect(() => {
    if (state.panel !== 'results' || !state.highlightedId) {
      return;
    }
    const y = rowY.current.get(state.highlightedId);
    if (y !== undefined) {
      sheetRef.current?.scrollTo({y: y - a.tokens.space.s2});
    }
  }, [state.highlightedId, state.panel, a.tokens.space.s2]);

  // Leaving the edit (dragging the sheet down, opening a place) puts the keyboard away.
  React.useEffect(() => {
    if (!state.isSearching) {
      inputRef.current?.blur();
      Keyboard.dismiss();
    }
  }, [state.isSearching]);

  // Android back steps the sheet back (end navigation, close directions, the place card, the results, the edit) before
  // it leaves the app (rulebook R44: the top-most layer first). iOS has no back gesture inside the map. Registered with
  // the library's back registry (useBackHandler), not BackHandler directly: a registered consumer is what turns the
  // stack's native back off, so with the keyboard up the first back only hides it, and the next one reaches this handler
  // instead of the stack popping Maps. Enabled only while there is a layer to step back, so at rest the stack keeps the
  // system's back gesture and animation.
  const isFocused = useIsFocused();
  useBackHandler(
    () => {
      if (!navigation.isFocused()) {
        return false;
      }
      const back = backAction(stateRef.current);
      if (back === null) {
        return false;
      }
      dispatch(back);
      return true;
    },
    Platform.OS === 'android' && isFocused && backAction(state) !== null,
  );

  // ——— Actions
  const showCategory = React.useCallback(
    (category: CategoryId) => {
      dispatch({
        type: 'showResults',
        source: {kind: 'category', category},
        results: placesIn(category).map(p => p.id),
      });
    },
    [dispatch],
  );
  const submit = React.useCallback(() => {
    const query = state.query.trim();
    if (query === '') {
      return;
    }
    dispatch({
      type: 'showResults',
      source: {kind: 'query', query},
      results: searchPlaces(query, CATEGORY_LABELS).map(p => p.id),
    });
  }, [dispatch, state.query]);
  const openFavorite = React.useCallback(
    (favorite: Favorite) => {
      if (favorite.kind === 'place') {
        dispatch({type: 'openPlace', placeId: favorite.placeId});
      } else {
        dispatch({type: 'openDirections', destination: favorite});
      }
    },
    [dispatch],
  );
  // The host opens the dialer and the share sheet (the app's host services; React Native core by default).
  const {links, share: shareService} = useHostServices();
  const call = React.useCallback(
    (p: Place) => {
      links.open(`tel:${p.phone}`).then(opened => {
        if (!opened) {
          setAnnouncement(STRINGS.calling);
        }
      });
    },
    [links],
  );
  const share = React.useCallback(
    (p: Place) => {
      shareService
        .share({title: p.name, message: `${p.name}\n${p.address}`})
        .then(result => {
          if (result === 'unavailable') {
            setAnnouncement(STRINGS.sharing);
          }
        });
    },
    [shareService],
  );
  const toggleSave = React.useCallback(
    (p: Place) => {
      const wasSaved = state.saved.includes(p.id);
      dispatch({type: 'toggleSave', placeId: p.id});
      setAnnouncement(wasSaved ? STRINGS.removedToast : STRINGS.savedToast);
    },
    [dispatch, state.saved],
  );

  // The map's and the controls' callbacks are stable, so a sheet stop change (which re-renders this screen: the controls
  // follow the stop) does not re-render the map (a release once re-drew every street and the sheet felt slow).
  const onPinPress = React.useCallback(
    (id: string) => dispatch({type: 'tapPin', placeId: id}),
    [dispatch],
  );
  const onInteract = React.useCallback(
    () => dispatch({type: 'stopFollowing'}),
    [dispatch],
  );
  const onMapTap = React.useCallback(() => {
    const before = stateRef.current;
    if (mapsReducer(before, {type: 'tapMap'}) === before) {
      return;
    }
    if (before.panel === 'place') {
      holdCamera.current = true;
    }
    dispatch({type: 'tapMap'});
  }, [dispatch]);
  // A selected pin whose name would be cut by the screen edge or hidden under the sheet: the map pans just enough to show
  // it whole, as Apple Maps does (never a cut label). Runs once per selection, from the name's layout. Stable (reads the live camera, band and sizes) so the map does not re-render.
  // A host's floating control rests at the trailing edge just above the sheet, inside the band's lower corner: the
  // revealed name keeps clear of where it rests once the sheet settles on the selection's stop (where it is when the
  // camera's ease ends). That stop's top is the reported resting top when the sheet already rests near it, else the
  // stop's share of the window. None without a host.
  const hostControl = useHostControl();
  const sheetTop = useBottomAccessoryTop();
  const nubAvoid = (): Rect[] => {
    if (!hostControl) {
      return [];
    }
    const stopTop = viewport.height * (1 - DETENT_FRACTIONS[state.detent]!);
    const top =
      sheetTop !== null && Math.abs(sheetTop - stopTop) <= a.tokens.space.s12
        ? sheetTop
        : stopTop;
    const frame = hostControl.frameAbove(top);
    return frame ? [frame] : [];
  };
  const reveal = React.useRef({
    camera,
    viewport,
    world,
    metrics,
    band,
    nubAvoid,
    margin: a.tokens.space.s4,
  });
  reveal.current = {
    camera,
    viewport,
    world,
    metrics,
    band,
    nubAvoid,
    margin: a.tokens.space.s4,
  };
  const onSelectedLabelLayout = React.useCallback(
    (placeId: string, label: Rect, box: number) => {
      const {
        camera: cam,
        viewport: v,
        world: w,
        metrics: m,
        band: visible,
        nubAvoid: avoid,
        margin,
      } = reveal.current;
      const selected = placeById(placeId);
      if (!selected) {
        return;
      }
      const c = cam.current();
      const t = cameraTransform(c, v);
      const at = placePoint(selected, m);
      const boxLeft = at.x * t.scale + t.tx - box / 2;
      const boxTop = at.y * t.scale + t.ty - box;
      const left = Math.min(boxLeft, boxLeft + label.x);
      const right = Math.max(boxLeft + box, boxLeft + label.x + label.width);
      const rect: Rect = {
        x: left,
        y: boxTop,
        width: right - left,
        height: Math.max(box, label.y + label.height),
      };
      const next = revealCamera(c, rect, v, visible(), margin, w, avoid());
      if (next === c) {
        return;
      }
      // Eased as Apple Maps does (~1 s, ease-in-out), natively on the UI thread (the surface's animateTo; Reduce Motion
      // jumps): the end state is the same just-enough pan.
      cam.set(next, true, {durationMs: APPLE_CAMERA_MS});
    },
    [],
  );
  const onLocate = React.useCallback(
    () => dispatch({type: 'locate'}),
    [dispatch],
  );
  const onMapType = React.useCallback(
    (mapType: MapType) => dispatch({type: 'setMapType', mapType}),
    [dispatch],
  );
  const onDetentChange = React.useCallback(
    (detentIndex: number) =>
      dispatch({type: 'setDetent', detent: detentIndex as Detent}),
    [dispatch],
  );

  // ——— Sheet content per panel
  const resultsTitle =
    state.resultsSource?.kind === 'category' && state.resultsSource.category
      ? formatMessage(STRINGS.nearYou, {
          category: CATEGORY_LABELS[state.resultsSource.category],
        })
      : formatMessage(STRINGS.searchResultsFor, {
          query: state.resultsSource?.query ?? '',
        });
  let header: React.ReactNode = null;
  let body: React.ReactNode = null;
  switch (state.panel) {
    case 'home':
      header = (
        <HomeHeader
          query={state.query}
          isSearching={state.isSearching}
          inputRef={inputRef}
          onFocus={() => dispatch({type: 'focusSearch'})}
          onQuery={query => dispatch({type: 'typeQuery', query})}
          onSubmit={submit}
          onCancel={() => dispatch({type: 'cancelSearch'})}
          onCategory={showCategory}
        />
      );
      body = (
        <HomeBody
          query={state.query}
          matches={matches}
          onCategory={showCategory}
          onPlace={id => dispatch({type: 'openPlace', placeId: id})}
          onFavorite={openFavorite}
          onFavoriteDirections={id =>
            dispatch({
              type: 'openDirections',
              destination: {kind: 'place', placeId: id},
            })
          }
          onCall={id => call(placeById(id)!)}
          onShare={id => share(placeById(id)!)}
        />
      );
      break;
    case 'results':
      header = (
        <ResultsHeader
          title={resultsTitle}
          count={resultPlaces.length}
          onClose={() => dispatch({type: 'closeResults'})}
        />
      );
      body = (
        <ResultsBody
          category={state.resultsSource?.category ?? null}
          places={resultPlaces}
          highlightedId={state.highlightedId}
          onCategory={showCategory}
          onPlace={id => dispatch({type: 'openPlace', placeId: id})}
          onRowLayout={(id, y) => rowY.current.set(id, y)}
          onClear={() => dispatch({type: 'closeResults'})}
        />
      );
      break;
    case 'place':
      if (place) {
        header = (
          <PlaceHeader
            place={place}
            onClose={() => dispatch({type: 'closePlace'})}
          />
        );
        body = (
          <PlaceBody
            place={place}
            isSaved={state.saved.includes(place.id)}
            onDirections={() =>
              dispatch({
                type: 'openDirections',
                destination: {kind: 'place', placeId: place.id},
              })
            }
            onCall={() => call(place)}
            onSave={() => toggleSave(place)}
            onShare={() => share(place)}
            onAllPhotos={() =>
              navigation.push('MapsPhotos', {placeId: place.id})
            }
          />
        );
      }
      break;
    case 'directions':
    case 'navigating':
      if (target) {
        header = (
          <DirectionsHeader
            destination={target.name}
            onClose={() => dispatch({type: 'closeDirections'})}
          />
        );
        body = (
          <DirectionsBody
            destination={target.name}
            mode={state.travelMode}
            routes={routes}
            routeIndex={state.routeIndex}
            onMode={mode => dispatch({type: 'setTravelMode', mode})}
            onRoute={index => dispatch({type: 'pickRoute', index})}
            onGo={() => dispatch({type: 'go'})}
          />
        );
      }
      break;
  }

  return (
    <View style={s.screen} testID="maps-screen" collapsable={false}>
      <MapCanvas
        camera={camera}
        metrics={metrics}
        world={world}
        viewport={viewport}
        mapType={state.mapType}
        pins={pins}
        route={mapRoute}
        user={me}
        onPinPress={onPinPress}
        onMapTap={onMapTap}
        onInteract={onInteract}
        onSelectedLabelLayout={onSelectedLabelLayout}
      />
      <MapControls
        isVisible={!isNavigating && state.detent !== FULL}
        isFollowing={state.isFollowing}
        mapType={state.mapType}
        onLocate={onLocate}
        onMapType={onMapType}
      />
      <Animated.View
        testID="maps-sheet-slide"
        pointerEvents={isNavigating ? 'none' : 'box-none'}
        importantForAccessibility={
          isNavigating ? 'no-hide-descendants' : 'auto'
        }
        accessibilityElementsHidden={isNavigating}
        style={[StyleSheet.absoluteFill, awayStyle]}>
        <InlineSheet
          ref={sheetRef}
          id="maps-sheet"
          label={STRINGS.sheetLabel}
          height="tall"
          snapPoints={SHEET_SNAP_POINTS}
          detentIndex={state.detent}
          onDetentChange={onDetentChange}
          header={header}>
          {body}
        </InlineSheet>
      </Animated.View>
      {isNavigating ? (
        <Navigating
          route={route}
          destination={target.name}
          stepIndex={state.stepIndex}
          onNext={() =>
            dispatch({type: 'nextStep', stepCount: route.steps.length})
          }
          onEnd={() => dispatch({type: 'endNavigation'})}
        />
      ) : null}
    </View>
  );
}
