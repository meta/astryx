// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file answeredRequests.ts
 * @input Menu events, keys and touches that a context request answers
 * @output answeredRequests: the one record of the context requests already
 *   answered
 * @position Read and written by the context request module (contextRequest.ts)
 *   and by ContextMenu's engine. It imports no gesture code, so a page that
 *   renders ContextMenu loads none.
 */

import {sharedWeakSet} from '../utils/sharedRealm';

/**
 * Menu events, keys and touches a context request already answered: one
 * inside nested requests reaches only the innermost, as a hold resolves to
 * one winner. Every copy of Core shares the set, so nested requests from two
 * copies still answer once.
 */
export const answeredRequests = sharedWeakSet<Event>(
  'gestures/context-request/answered',
  1,
);
