// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The network a door-conformance run sees: the pinned blog feed, and
 * nothing else.
 *
 * Each door-conformance run loads this module first (`node --import`), through
 * the bin and through the host entry alike. It makes `pinnedBlogFetch` the
 * process's fetch, so a blog example reads the same pinned feed through both
 * doors, and a run never reaches the network.
 *
 * @input blog-feed-fixture.mjs
 * @output none; it sets `globalThis.fetch`
 * @position packages/cli/test-utils; door-conformance.mjs starts each run with
 *   it
 */

import {pinnedBlogFetch} from './blog-feed-fixture.mjs';

globalThis.fetch = /** @type {typeof fetch} */ (pinnedBlogFetch);
