// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/Chat/chatTypes.ts
 * @input None (type definitions)
 * @output Named Chat types the generated contracts import (RNAdditions.typeImports) because no portable PropMap can
 *   declare them: an action that returns a promise, and a render function for the transcript's scroll view.
 * @position Read by ChatMessageList.contract.ts; exported from the Chat folder index so callers can name the type.
 */

import type * as React from 'react';
import type {ScrollViewProps} from 'react-native';

/**
 * core ChatMessageList `scrollToTopAction`: loads older messages; the list shows a spinner until it settles. Put the
 * older rows into the list's children BEFORE the promise resolves (set the state, then resolve): the list holds the
 * visible row in place through the commit that adds them for as long as the load runs and until the size report after
 * it; rows set a frame or more after the resolve land outside that hold.
 */
export type ChatScrollToTopAction = () => Promise<void>;

/**
 * ChatMessageList `renderScrollComponent` (library addition): renders the transcript's scroll view from the props the
 * list gives it (React Native FlatList's `renderScrollComponent`), so a navigation tier can wrap it (react-native-screens'
 * ScrollViewMarker hides the iOS 26 bar's scroll-edge effect on it). The list clones the returned element with its ref
 * and its cells as children, so return a ScrollView, or a component that hands the ref, the props and the children to one.
 */
export type ChatScrollComponent = (
  props: ScrollViewProps,
) => React.ReactElement;
