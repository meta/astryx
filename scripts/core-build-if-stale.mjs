// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Builds @astryxdesign/core only when its build is missing or older
 *   than its sources, as the node global setup does.
 * @input Core's sources and packages/core/dist, read by ensure-core-built.mjs.
 * @output A current packages/core/dist. A current build is left as it is.
 * @position The first step of the root `test:theme-family` script. The CI job
 *   that runs it builds Core in an earlier step, so the contract reuses that
 *   build; a stale local build is still rebuilt first.
 */

import {ensureCoreBuiltForRun} from '../packages/cli/clients/cli/commands/ensure-core-built.mjs';

await ensureCoreBuiltForRun();
