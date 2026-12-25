// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pickFiles.ts
 * @input What a person chose or dropped: files and folders
 * @output Exports `filesOfInput`, `filesOfDrop`, `modelFileIn` and
 *   `groupFiles`, which finds the icons and joins the outline and filled
 *   drawings of one icon
 * @position TopoIcon playground upload; reads names and paths, never contents
 */

export interface PickedFile {
  /** The path inside the chosen folder, or the file name. */
  path: string;
  file: File;
}

export interface IconFiles {
  name: string;
  outline: PickedFile;
  filled: PickedFile | null;
}

/** The most SVG files of one upload. */
export const MOST_FILES = 1000;
/** The most entries that a dropped folder may make the page look at. */
const MOST_ENTRIES = 20_000;

const FILLED = /^(?:fill|filled|solid)$/i;
const OUTLINE = /^(?:line|outline|outlined|regular|stroke)$/i;
const ENDING =
  /[-_ ](fill|filled|solid|line|outline|outlined|regular|stroke)$/i;

const byPath = (a: PickedFile, b: PickedFile): number =>
  a.path.localeCompare(b.path, 'en', {numeric: true});

/** The files of a file input. A folder input gives each file its path. */
export function filesOfInput(files: Iterable<File>): PickedFile[] {
  return Array.from(files, file => ({
    path: file.webkitRelativePath || file.name,
    file,
  }));
}

async function childrenOf(
  folder: FileSystemDirectoryEntry,
): Promise<FileSystemEntry[]> {
  const reader = folder.createReader();
  const all: FileSystemEntry[] = [];
  // A reader returns a part of a large folder at a time, then an empty list.
  for (;;) {
    const part = await new Promise<FileSystemEntry[]>((resolve, reject) =>
      reader.readEntries(resolve, reject),
    );
    if (!part.length || all.length > MOST_ENTRIES) {
      return all;
    }
    all.push(...part);
  }
}

/** The files of a drop, with those in its folders. Call it in the drop event. */
export async function filesOfDrop(data: DataTransfer): Promise<PickedFile[]> {
  // The browser empties the list when the event ends.
  const waiting = Array.from(data.items).flatMap(
    item => item.webkitGetAsEntry?.() ?? [],
  );
  const loose = filesOfInput(data.files);
  if (!waiting.length) {
    return loose;
  }
  const found: PickedFile[] = [];
  for (let seen = 0; waiting.length && seen < MOST_ENTRIES; seen++) {
    const entry = waiting.pop();
    if (entry?.isDirectory) {
      waiting.push(...(await childrenOf(entry as FileSystemDirectoryEntry)));
    } else if (
      entry &&
      (isSvg(entry.name) || !entry.fullPath.includes('/', 1))
    ) {
      const file = await new Promise<File>((resolve, reject) =>
        (entry as FileSystemFileEntry).file(resolve, reject),
      );
      found.push({path: entry.fullPath.replace(/^\//, ''), file});
    }
  }
  return found;
}

const isSvg = (path: string): boolean => /\.svg$/i.test(path);

/** The TopoIcon file in a choice: one file with its ending, and no SVG file. */
export function modelFileIn(files: readonly PickedFile[]): PickedFile | null {
  const [found, ...more] = files.filter(({path}) =>
    /\.(?:bin|js|mjs|ts)$/i.test(path),
  );
  return found && !more.length && !files.some(({path}) => isSvg(path))
    ? found
    : null;
}

/** Splits a path into the icon's name and the style that its ending or folder names. */
function readPath(path: string): {
  stem: string;
  base: string;
  style: 'outline' | 'filled' | null;
  folder: string;
} {
  const parts = path.split('/');
  const stem = (parts.pop() ?? '').replace(/\.svg$/i, '');
  const ending = ENDING.exec(stem)?.[1];
  const mark = ending ?? parts.findLast(p => FILLED.test(p) || OUTLINE.test(p));
  return {
    stem,
    base: ending ? stem.slice(0, -ending.length - 1) : stem,
    style: !mark ? null : FILLED.test(mark) ? 'filled' : 'outline',
    folder: parts.at(-1) ?? '',
  };
}

/**
 * Finds the icons in a list of files. `heart.svg` and `heart-fill.svg` are one
 * icon, and so are two files of one name in the folders `outline` and `solid`.
 */
export function groupFiles(files: readonly PickedFile[]): {
  icons: IconFiles[];
  /** Files with another ending. */
  otherFiles: number;
  /** SVG files past the limit. */
  leftOut: number;
} {
  const svgs = files.filter(({path}) => isSvg(path)).sort(byPath);
  const used = svgs.slice(0, MOST_FILES).map(file => ({
    file,
    ...readPath(file.path),
  }));
  // A model file cannot hold this name.
  const names = new Set(['__proto__']);
  const nameFor = (text: string, folder: string): string => {
    const stem = text.replace(/\p{Surrogate}/gu, '\ufffd') || 'icon';
    let name = names.has(stem) && folder ? `${folder}/${stem}` : stem;
    for (let i = 2; names.has(name); i++) {
      name = `${stem} ${i}`;
    }
    names.add(name);
    return name;
  };
  const icons: IconFiles[] = [];
  const open = new Map<string, IconFiles>();
  for (const {file, base, style, folder} of used) {
    if (style !== 'filled') {
      const icon = {name: nameFor(base, folder), outline: file, filled: null};
      icons.push(icon);
      if (!open.has(base)) {
        open.set(base, icon);
      }
    }
  }
  for (const {file, stem, base, style, folder} of used) {
    if (style === 'filled') {
      const icon = open.get(base);
      if (icon && !icon.filled) {
        icon.filled = file;
      } else {
        icons.push({name: nameFor(stem, folder), outline: file, filled: null});
      }
    }
  }
  return {
    icons: icons.sort((a, b) =>
      a.name.localeCompare(b.name, 'en', {numeric: true}),
    ),
    otherFiles: files.length - svgs.length,
    leftOut: svgs.length - used.length,
  };
}
