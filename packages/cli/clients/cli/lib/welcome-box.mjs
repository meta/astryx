// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The welcome box `astryx postinstall` prints after the package installs.
 *
 * A fixed banner, not tabular output, so it is drawn here rather than with the
 * formatter kit; the command prints it verbatim through `emit(code(...))`.
 * @input The CLI invocation for this project (e.g. `pnpm exec astryx`).
 * @output {@link welcomeBox}
 * @position clients/cli/lib — presentation helper for commands/postinstall.mjs
 */

/**
 * @param {string} s
 * @param {number} len
 */
const pad = (s, len) => s + ' '.repeat(Math.max(0, len - s.length));

/** @type {Array<[string, string]>} */
const GET_STARTED = [
  ['init', 'Setup + AI agent docs'],
  ['--help', 'See all commands'],
];

/** @type {Array<[string, string]>} */
const RUN_DIRECTLY = [
  ['component', 'Browse component docs'],
  ['hook', 'Browse hook docs'],
  ['docs', 'Design system reference'],
  ['swizzle', 'Customize a component'],
  ['template', 'Add a page template'],
];

/**
 * The welcome box, with a blank line before and after it. The box is as wide
 * as its longest row, which depends on the invocation's length.
 * @param {string} r the CLI invocation, e.g. `pnpm exec astryx`
 * @returns {string}
 */
export function welcomeBox(r) {
  const nameWidth =
    Math.max(...[...GET_STARTED, ...RUN_DIRECTLY].map(([name]) => name.length)) +
    5;
  const command = (/** @type {[string, string]} */ [name, what]) =>
    `    ${r} ${pad(name, nameWidth)}${what}`;
  const rows = [
    '',
    '  Design system installed!',
    '',
    '  Get started:',
    ...GET_STARTED.map(command),
    '',
    '  Or run directly:',
    ...RUN_DIRECTLY.map(command),
    '',
  ];
  const width = Math.max(...rows.map(row => row.length)) + 1;
  const rule = '─'.repeat(width + 1);
  return [
    '',
    `  ╭${rule}╮`,
    ...rows.map(row => `  │ ${pad(row, width)}│`),
    `  ╰${rule}╯`,
    '',
  ].join('\n');
}
