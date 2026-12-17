// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file FunctionDoc for `assertResponse()`. Colocated with the consumer helper it
 * documents; the response shapes it asserts are re-exported from `index.ts`.
 * @position packages/cli/api/json — function documentation
 */

/** @type {import('@astryxdesign/cli/authoring').FunctionDoc} */
export const doc = {
  type: 'function',
  kind: 'api',
  name: 'assertResponse',
  namespace: 'cli/api',
  displayName: 'assertResponse()',
  summary:
    'Parse and assert one expected response type, throwing on an error or a mismatch.',
  description:
    'The strict alternative to parseResponse + manual narrowing: it parses, rethrows a ' +
    'CLIError as an Error carrying the CLI message, and rejects any envelope whose `type` ' +
    'is not the one you asked for. Use it when a call site expects exactly one response ' +
    'type and any other outcome is a bug worth failing on.',
  importPath: '@astryxdesign/cli/json',
  signature:
    'assertResponse<T extends string>(raw: unknown, type: T): CLIResponse & {apiVersion: number; type: T}',
  keywords: ['json', 'assert', 'narrow', 'subprocess', 'envelope'],
  params: [
    {
      name: 'raw',
      type: 'unknown',
      description:
        'The CLI stdout to parse: a JSON string, or an object that was already parsed.',
      required: true,
    },
    {
      name: 'type',
      type: 'T',
      description:
        "The response discriminant the caller requires (e.g. 'component.detail'); T extends string.",
      required: true,
    },
  ],
  returns: [
    {
      type: 'CLIResponse & {apiVersion: number; type: T}',
      description:
        "The parsed envelope, its `type` narrowed to the requested literal. `data` stays unknown: cast it to the matching *Response type's `data` for typed access.",
    },
  ],
  throws: [
    {
      code: 'Error',
      when: 'a plain Error with no code: the CLI returned an error envelope (its message is rethrown; code and suggestions are dropped), or the response `type` is not the requested type',
    },
  ],
  examples: [
    {
      label: 'Require one type',
      code: "import type {ComponentDetailResponse} from '@astryxdesign/cli/json';\n\nconst r = assertResponse(stdout, 'component.detail');\n// Any other outcome threw, so the cast is safe.\nconst data = r.data as ComponentDetailResponse['data'];\ndata.name;",
    },
  ],
  related: ['parseResponse', 'isError'],
};
