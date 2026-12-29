// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file outline.worker.ts
 * @input One `SvgDrawing` per job
 * @output Its outline as path data, or null when the shapes cannot be joined
 * @position TopoIcon playground upload; the only place that runs pathkit-wasm.
 *   One such worker does all the drawings of an upload.
 */

import initPathKit from 'pathkit-wasm';
import wasmUrl from 'pathkit-wasm/bin/pathkit.wasm?url';
import {limitMemory, outlineOf} from './outline';
import type {SvgDrawing} from './readSvg';
import {answerJobs} from './workerPool';

limitMemory();

answerJobs<SvgDrawing, string | null>(
  initPathKit({locateFile: () => wasmUrl}).then(
    kit => drawing => outlineOf(kit, drawing),
  ),
);
