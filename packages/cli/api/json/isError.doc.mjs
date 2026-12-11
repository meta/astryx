// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file FunctionDoc for `isError()`. Colocated with the consumer helper it
 * documents; the CLIError shape is re-exported from `index.ts`.
 * @position packages/cli/api/json — function documentation
 */

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export const doc = {
  type: 'function',
  kind: 'api',
  name: 'isError',
  namespace: 'cli/api',
  displayName: 'isError()',
  summary: 'Did the CLI return an error envelope?',
  description:
    'Tests a parsed response for an `error` key. Branch on this before touching `data`, ' +
    'and prefer the stable `code` field over matching the human-readable message, which is ' +
    'not a contract. It is a TypeScript type predicate: inside the branch the result is a ' +
    'CLIError or a CLIUnsupportedError, and after it the success envelope.',
  importPath: '@astryxdesign/cli/json',
  signature:
    'isError(result: unknown): result is CLIError | CLIUnsupportedError',
  keywords: ['json', 'error', 'guard', 'narrow', 'subprocess'],
  params: [
    {
      name: 'result',
      type: 'unknown',
      description:
        'A parsed response envelope, typically from parseResponse().',
      required: true,
    },
  ],
  returns: [
    {
      type: 'result is CLIError | CLIUnsupportedError',
      description:
        'True when the value is a non-null object carrying an `error` key (a CLIError or CLIUnsupportedError envelope).',
    },
  ],
  examples: [
    {
      label: 'Branch on the stable code',
      code: "const result = parseResponse(stdout);\nif (isError(result)) {\n  // Only a CLIError carries suggestions.\n  if (result.code === 'ERR_UNKNOWN_COMPONENT' && 'suggestions' in result) {\n    suggest(result.suggestions ?? []);\n  }\n}",
    },
  ],
  related: ['parseResponse', 'assertResponse'],
};
