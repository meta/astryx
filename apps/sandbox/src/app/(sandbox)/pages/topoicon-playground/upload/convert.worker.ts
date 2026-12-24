// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file convert.worker.ts
 * @input One `IconJob` per message
 * @output `'ready'` once, then one `IconResult` per job
 * @position TopoIcon playground upload; a module worker of convertFiles.ts
 */

import initPathKit from 'pathkit-wasm';
import wasmUrl from 'pathkit-wasm/bin/pathkit.wasm?url';
import {convertIcon, type IconJob, type IconResult} from './convertIcon';

const kit = initPathKit({locateFile: () => wasmUrl});

kit.then(
  () => postMessage('ready'),
  () => postMessage('failed'),
);

addEventListener('message', async ({data}: MessageEvent<IconJob>) => {
  let result: IconResult;
  try {
    result = convertIcon(await kit, data);
  } catch {
    result = {icon: null, failed: ['outline']};
  }
  postMessage(result);
});
