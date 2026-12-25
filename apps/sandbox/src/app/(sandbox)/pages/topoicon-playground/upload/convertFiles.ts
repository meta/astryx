// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file convertFiles.ts
 * @input The files that a person chose
 * @output Exports `convertFiles`, which reports a growing icon library, and
 *   the reason for each file that it leaves out
 * @position TopoIcon playground upload; loaded by useUpload.ts with the first
 *   upload. It reads the files on the page, where DOMParser is, and converts
 *   them in workers. No file leaves the browser.
 */

import type {DrawnStyle} from '../engine';
import {modelBytes, MOST_FILE_BYTES, readModel} from './modelFile';
import {strokeWidthIn} from './outline';
import {
  groupFiles,
  modelFileIn,
  type IconFiles,
  type PickedFile,
} from './pickFiles';
import {LIMITS, readSvg, RefusedSvg, type SvgDrawing} from './readSvg';
import type {IconResult, ShapeJob} from './shapeIcon';
import {
  addIcon,
  emptyLibrary,
  finishLibrary,
  snapshot,
  type UploadedLibrary,
} from './uploadedLibrary';
import {workerPool, type Outcome} from './workerPool';

export interface FileNote {
  path: string;
  /** Goes after "because". */
  reason: string;
}

export interface UploadProgress {
  status: 'converting' | 'done' | 'cancelled' | 'failed';
  /** Icons that are ready or refused, of all icons. */
  done: number;
  total: number;
  /** The icons that are ready, or null before the first one. */
  library: UploadedLibrary | null;
  /** Files that are not converted. */
  refused: FileNote[];
  /** Icons that show, but whose corners cannot change. */
  fixedCorners: string[];
  /** Files that are not SVG files. */
  otherFiles: number;
  /** SVG files past the limit. */
  leftOut: number;
}

/** Workers for the Lab steps. pathkit-wasm has one worker of its own. */
const MOST_WORKERS = 3;
/** One step of one icon may take this long, in ms. Then its worker is replaced. */
const TIME_LIMIT = 15_000;
/** The page draws new icons this often, in ms. */
const SHOW_EVERY = 400;
/** The page stops reading files this often, in ms, so it stays usable. */
const SLICE = 12;
const USUAL_STROKE = 2;

const pause = (): Promise<void> => new Promise(done => setTimeout(done));

const NOT_JOINED = 'its shapes could not be joined into one outline';

const TROUBLE = {
  late: 'it took too long to convert',
  crashed: 'the converter stopped on it',
};

/** An icon that is read. A drawing of a model file is an outline already. */
interface ReadIcon {
  name: string;
  drawings: Partial<
    Record<DrawnStyle, {path: string; from: SvgDrawing | string}>
  >;
  strokeWidth: number | null;
}

const reasonOf = (error: unknown): string =>
  error instanceof RefusedSvg ? error.message : 'the browser could not read it';

async function readFile({file}: PickedFile): Promise<SvgDrawing> {
  if (file.size > LIMITS.fileBytes) {
    throw new RefusedSvg(`it is larger than ${LIMITS.fileBytes / 1024} KB`);
  }
  return readSvg(await file.text());
}

/** Reads the icons of a TopoIcon file. */
async function readModelIcons(
  {path, file}: PickedFile,
  refused: FileNote[],
): Promise<ReadIcon[]> {
  try {
    if (file.size > MOST_FILE_BYTES) {
      throw new RefusedSvg('it is too large');
    }
    const bytes = modelBytes(new Uint8Array(await file.arrayBuffer()));
    const model = readModel(bytes);
    refused.push(
      ...model.refused.map(({name, reason}) => ({path: name, reason})),
    );
    return model.icons.map(({name, drawings, strokeWidth}) => ({
      name,
      strokeWidth,
      drawings: Object.fromEntries(
        Object.entries(drawings).map(([style, from]) => [
          style,
          {path: name, from},
        ]),
      ),
    }));
  } catch (error) {
    refused.push({path, reason: reasonOf(error)});
    return [];
  }
}

/** Reads every file before the first conversion, to learn the usual stroke width. */
async function readIcons(
  icons: readonly IconFiles[],
  refused: FileNote[],
  signal: AbortSignal,
): Promise<ReadIcon[]> {
  const read = async (file: PickedFile | null): Promise<SvgDrawing | null> => {
    try {
      return file && (await readFile(file));
    } catch (error) {
      refused.push({path: file?.path ?? '', reason: reasonOf(error)});
      return null;
    }
  };
  const ready: ReadIcon[] = [];
  let since = performance.now();
  for (const files of icons) {
    if (signal.aborted) {
      break;
    }
    const outline = await read(files.outline);
    const filled = await read(files.filled);
    // A filled drawing alone is an icon too.
    const first = outline ?? filled;
    if (first) {
      const {path} = (outline ? files.outline : files.filled) ?? files.outline;
      ready.push({
        name: files.name,
        strokeWidth: strokeWidthIn(first),
        drawings: {
          outline: {path, from: first},
          ...(outline &&
            filled &&
            files.filled && {filled: {path: files.filled.path, from: filled}}),
        },
      });
    }
    if (performance.now() - since > SLICE) {
      await pause();
      since = performance.now();
    }
  }
  return ready;
}

function usualWidthOf(icons: readonly ReadIcon[]): number {
  const widths = icons
    .flatMap(({strokeWidth}) => strokeWidth ?? [])
    .sort((a, b) => a - b);
  return widths[widths.length >> 1] ?? USUAL_STROKE;
}

/** The two steps of the conversion, each in its own workers. */
function openConverter() {
  const cores = (navigator.hardwareConcurrency || 2) - 1;
  const outlines = workerPool<SvgDrawing, string | null>(
    () =>
      new Worker(new URL('./outline.worker.ts', import.meta.url), {
        type: 'module',
      }),
    1,
    TIME_LIMIT,
  );
  const shapes = workerPool<ShapeJob, IconResult>(
    () =>
      new Worker(new URL('./shape.worker.ts', import.meta.url), {
        type: 'module',
      }),
    Math.min(MOST_WORKERS, Math.max(1, cores)),
    TIME_LIMIT,
  );
  return {
    outlines,
    shapes,
    close: () => {
      outlines.close();
      shapes.close();
    },
  };
}

/** Converts files and reports the icons as they are ready. */
export async function convertFiles(
  files: readonly PickedFile[],
  signal: AbortSignal,
  onProgress: (progress: UploadProgress) => void,
): Promise<void> {
  const modelFile = modelFileIn(files);
  const {icons, otherFiles, leftOut} = modelFile
    ? {icons: [], otherFiles: files.length - 1, leftOut: 0}
    : groupFiles(files);
  const refused: FileNote[] = [];
  const fixedCorners: string[] = [];
  let library = emptyLibrary();
  let done = 0;
  let total = modelFile ? 1 : icons.length;
  const report = (status: UploadProgress['status']): void =>
    onProgress({
      status,
      done,
      total,
      library: library.names.length ? snapshot(library) : null,
      refused: [...refused],
      fixedCorners: [...fixedCorners],
      otherFiles,
      leftOut,
    });
  report('converting');
  const read = modelFile
    ? await readModelIcons(modelFile, refused)
    : await readIcons(icons, refused, signal);
  if (modelFile) {
    total = Math.max(1, read.length);
  }
  library = emptyLibrary(usualWidthOf(read));
  done = total - read.length;
  let shownAt = -Infinity;

  const converter = openConverter();
  /** The result of a step, or null with a note about the file. */
  const resultOf = <Result>(
    outcome: Outcome<Result>,
    path: string,
  ): Result | null => {
    if ('result' in outcome) {
      return outcome.result;
    }
    if (outcome.trouble !== 'closed') {
      refused.push({path, reason: TROUBLE[outcome.trouble]});
    }
    return null;
  };
  /** Gives the drawings that failed. Without its outline, no icon is added. */
  const convertDrawings = async (icon: ReadIcon): Promise<Set<DrawnStyle>> => {
    const {name, strokeWidth} = icon;
    const failed = new Set<DrawnStyle>();
    const drawings: ShapeJob['drawings'] = {};
    for (const style of ['outline', 'filled'] as const) {
      const drawing = icon.drawings[style];
      if (!drawing) {
        continue;
      }
      const {path, from} = drawing;
      if (typeof from === 'string') {
        drawings[style] = from;
        continue;
      }
      const outcome = await converter.outlines.run(from);
      const d = resultOf(outcome, path);
      if (d) {
        drawings[style] = d;
        continue;
      }
      if ('result' in outcome) {
        refused.push({path, reason: NOT_JOINED});
      }
      failed.add(style);
      if (style === 'outline') {
        return failed;
      }
    }
    const path = icon.drawings.outline?.path ?? name;
    const shaped = resultOf(
      await converter.shapes.run({name, drawings, strokeWidth}),
      path,
    );
    if (!shaped) {
      return failed.add('outline');
    }
    for (const style of shaped.failed) {
      failed.add(style);
      refused.push({
        path: icon.drawings[style]?.path ?? name,
        reason: NOT_JOINED,
      });
    }
    if (shaped.icon) {
      addIcon(library, shaped.icon);
      if (!shaped.icon.strokes.outline) {
        fixedCorners.push(name);
      }
    }
    return failed;
  };
  const convert = async (icon: ReadIcon): Promise<void> => {
    const failed = await convertDrawings(icon);
    const {filled} = icon.drawings;
    if (
      filled &&
      failed.has('outline') &&
      !failed.has('filled') &&
      !signal.aborted
    ) {
      // A filled drawing alone is an icon too, as in readIcons.
      await convertDrawings({
        name: icon.name,
        strokeWidth:
          typeof filled.from === 'string' ? null : strokeWidthIn(filled.from),
        drawings: {outline: filled},
      });
    }
  };

  signal.addEventListener('abort', converter.close);
  if (signal.aborted) {
    converter.close();
  }
  try {
    await Promise.all(
      read.map(async icon => {
        await convert(icon);
        if (signal.aborted) {
          return;
        }
        done++;
        if (performance.now() - shownAt > SHOW_EVERY) {
          shownAt = performance.now();
          report('converting');
        }
      }),
    );
    library = finishLibrary(library);
  } catch {
    report('failed');
    return;
  } finally {
    signal.removeEventListener('abort', converter.close);
    converter.close();
  }
  report(signal.aborted ? 'cancelled' : 'done');
}
