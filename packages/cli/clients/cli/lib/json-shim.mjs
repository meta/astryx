// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Commander shim that extends the --json contract to cover
 * Commander's parse-time short-circuits (parse errors, unknown options,
 * --help display, unknown subcommands).
 *
 * Background: PR #2467 set up the --json envelope and a `preAction` gate.
 * That works for the normal command-execution path, but Commander's own
 * error and help paths run BEFORE preAction:
 *
 *   - Missing required argument / unknown option → `_displayError`
 *     writes "error: ..." to stderr and calls `_exit(1)` synchronously.
 *   - `--help` → `outputHelp()` writes raw "Usage:" text to stdout
 *     and calls `_exit(0)`.
 *
 * Neither path emits the JSON envelope, and neither throws (so the
 * try/catch in `bin/astryx.mjs` never sees them). The result: a --json
 * consumer receives empty stdout + raw stderr, breaking the contract.
 *
 * The shim closes the gap by:
 *   1. Calling `exitOverride()` so Commander throws CommanderError
 *      instead of calling `process.exit` synchronously.
 *   2. Routing those errors through a single handler that emits a
 *      JSON error envelope when --json is in argv.
 *   3. Overriding each command's `outputHelp` so --help emits a
 *      structured JSON help envelope (instead of raw text) when
 *      --json is set.
 *   4. Routing unknown-subcommand attempts through the same error
 *      envelope path (so `astryx bogus-cmd --json` gets exit 1 + envelope
 *      instead of exit 0 + help envelope).
 *   5. Emitting an error envelope, not the help envelope, when Commander
 *      shows help because the invocation failed (`help <unknown>`, or a
 *      command group with no subcommand), which exits 1.
 *
 * Commander writes its own "error: ..." line via configureOutput.writeErr.
 * The shim drops that line in both modes. Under --json the error envelope
 * replaces it; in text mode `handleCommanderError` writes the Astryx line
 * instead (`Error: <message>`, the same message the envelope carries), so
 * a parse failure reads like every other CLI error. Other stderr output,
 * such as help printed as the failure report, still passes through.
 */

import {
  API_VERSION,
  isJsonMode,
  toErrorEnvelope,
} from '../../../foundation/response/json.mjs';
import {answeredBy} from '../../../foundation/release/run-context.mjs';
import {
  answerBareSubcommand,
  answersBareSubcommands,
} from './define-command.mjs';
import {ERROR_CODES} from '../../../foundation/response/error-codes.mjs';
import {
  setCommand,
  setOutcome,
  recordHelp,
  recordCommandResult,
} from '../../../foundation/debug/index.mjs';
import {formatCliCommand} from '../../../foundation/env/package-manager.mjs';
import {
  commandAvailable,
  helpBase,
  optionAvailable,
  servedHelpDescription,
  servedHelpOptionDescription,
} from './base-gate.mjs';
import {commandPath} from './command-path.mjs';

/**
 * Cheap argv check used before preAction has had a chance to engage
 * `setJsonMode`. We can't rely on `program.opts().json` here because
 * Commander throws during parse — opts may not be populated yet.
 * @returns {boolean}
 */
function argvHasJson() {
  return process.argv.slice(2).includes('--json');
}

/** @returns {boolean} */
function jsonActive() {
  return isJsonMode() || argvHasJson();
}

/**
 * Build a structured JSON help envelope for a given Commander command.
 * Mirrors the existing root help envelope shape, but works for any
 * subcommand (e.g. `astryx component --help --json`).
 *
 * @param {import('commander').Command} cmd
 * @returns {{apiVersion: number, type: 'help', data: object, meta: {answeredBy: {cli: string, core: string | null, copy: 'project' | 'starting' | 'matched' | 'carried' | 'fallback'}}}}
 */
export function buildHelpEnvelope(cmd) {
  // Reconstruct the fully-qualified command name (e.g. "astryx theme build").
  const nameParts = [];
  /** @type {import('commander').Command | null} */
  let c = cmd;
  while (c) {
    nameParts.unshift(c.name());
    c = c.parent;
  }

  const base = helpBase();
  /** @type {Array<{flags: string, description: string, defaultValue?: unknown, choices?: string[]}>} */
  const options = cmd.options.filter(o => optionAvailable(cmd, o, base)).map(o => {
    /** @type {any} */
    const opt = {flags: o.flags, description: servedHelpOptionDescription(cmd, o) || ''};
    if (o.defaultValue !== undefined) opt.defaultValue = o.defaultValue;
    if (Array.isArray(o.argChoices) && o.argChoices.length)
      opt.choices = o.argChoices;
    return opt;
  });

  const subcommands = cmd.commands
    .filter(s => !(/** @type {any} */ (s)._hidden) && commandAvailable(s, base))
    // Off Core, a group's listing reads its summary, as text help does: its
    // full description can name commands the base refuses.
    .map(s => ({
      name: s.name(),
      description:
        (base != null && !base.core && s.summary()) || servedHelpDescription(s) || '',
    }));

  return {
    apiVersion: API_VERSION,
    type: 'help',
    data: {
      command: nameParts.join(' '),
      description: servedHelpDescription(cmd) || '',
      usage: `${nameParts.join(' ')} ${cmd.usage()}`.trim(),
      options,
      subcommands,
    },
    meta: {answeredBy: answeredBy()},
  };
}

/**
 * The error envelope for help Commander shows because the invocation failed
 * (it then exits 1): `help <name>` for an unknown name on the root, or a
 * command group run without a subcommand.
 *
 * @param {import('commander').Command} cmd the command whose help was shown
 * @returns {ReturnType<typeof toErrorEnvelope>}
 */
export function buildHelpErrorEnvelope(cmd) {
  const available = cmd.commands
    .filter(
      s =>
        !(/** @type {any} */ (s))._hidden &&
        s.name() !== 'help' &&
        commandAvailable(s, helpBase()),
    )
    .map(s => s.name());
  if (!cmd.parent) {
    // Commander dispatches `help <name>` with ['help', <name>, ...] in args.
    const requested = cmd.args[1];
    return toErrorEnvelope(
      requested ? `unknown command '${requested}'` : 'unknown command',
      available.map(name => ({name, reason: 'available command'})),
      ERROR_CODES.ERR_UNKNOWN_COMMAND,
    );
  }
  const group = commandPath(cmd);
  return toErrorEnvelope(
    `'${group}' needs a subcommand`,
    available.map(name => ({
      name: `${group} ${name}`,
      reason: 'available subcommand',
    })),
    ERROR_CODES.ERR_MISSING_ARGUMENT,
  );
}

/**
 * Emit a JSON error envelope to stdout (the JSON contract uses stdout
 * for both success and error).
 *
 * @param {string} message
 * @param {import('../../../foundation/response/base').Suggestion[]} [suggestions]
 * @param {string} [code] - Stable machine-readable error code (error-codes.mjs).
 */
function emitJsonError(message, suggestions, code) {
  if (process.__xdsJsonHandled) return;
  process.__xdsJsonHandled = true;
  const env = toErrorEnvelope(message, suggestions, code);
  process.stdout.write(`${JSON.stringify(env, null, 2)}\n`);
}

/**
 * Map a Commander parse-error code (and its message) to a stable Astryx error
 * code. Commander's own codes are stable enough, but they aren't part of our
 * documented contract — so we translate them into the `ERR_*` taxonomy.
 *
 * The `--lang` / `--detail` choice violations both arrive as
 * `commander.invalidArgument`; we disambiguate on the option name in the
 * message so consumers get the precise ERR_INVALID_LANG / ERR_INVALID_DETAIL.
 *
 * @param {string} commanderCode - e.g. 'commander.unknownOption'
 * @param {string} message
 * @returns {string}
 */
function commanderCodeToErrorCode(commanderCode, message) {
  switch (commanderCode) {
    case 'commander.unknownCommand':
      return ERROR_CODES.ERR_UNKNOWN_COMMAND;
    case 'commander.unknownOption':
      return ERROR_CODES.ERR_INVALID_OPTION;
    case 'commander.missingArgument':
    case 'commander.optionMissingArgument':
    case 'commander.missingMandatoryOptionValue':
      return ERROR_CODES.ERR_MISSING_ARGUMENT;
    case 'commander.excessArguments':
      return ERROR_CODES.ERR_INVALID_ARGUMENT;
    case 'commander.invalidArgument':
    case 'commander.invalidOptionArgument': {
      if (/--lang\b/.test(message)) return ERROR_CODES.ERR_INVALID_LANG;
      if (/--detail\b/.test(message)) return ERROR_CODES.ERR_INVALID_DETAIL;
      return ERROR_CODES.ERR_INVALID_ARGUMENT;
    }
    default:
      return ERROR_CODES.ERR_UNKNOWN;
  }
}

/**
 * Whether a command, by its words (`theme build`), answers `--json`. The
 * answer to an option a command does not take offers `--json` only then.
 * @type {(path: string) => boolean}
 */
let jsonSupported = () => true;

/**
 * Install the shim on a Commander program. Idempotent — safe to call
 * once at program-construction time.
 *
 * @param {import('commander').Command} program
 * @param {{jsonSupported?: (path: string) => boolean}} [options]
 */
export function installJsonShim(program, options = {}) {
  if (options.jsonSupported) jsonSupported = options.jsonSupported;
  // exitOverride() and configureOutput() do NOT auto-cascade to
  // subcommands that were registered BEFORE the shim runs (Commander
  // copies these settings from parent at command-creation time, not
  // at parse time). So we walk the whole tree and apply them
  // explicitly to every node.
  applyShimRecursively(program);

  // Don't tack the help text onto error output. We render help
  // ourselves (or as JSON) and don't want Commander's stderr help dump
  // interleaving with our error envelope.
  program.showHelpAfterError(false);

  // Patch outputHelp on every command (root + subcommands) so
  // `--help` emits a JSON envelope when --json is active. Commander
  // creates subcommands lazily, so wrap recursively + patch any
  // new ones added later by walking after registration.
  patchHelpRecursively(program);
}

/**
 * Apply exitOverride and JSON-aware configureOutput to a command and
 * all of its descendants. We do this recursively because Commander
 * only copies these settings to children created AFTER the parent is
 * configured — and our subcommands were already registered by the
 * time installJsonShim runs.
 *
 * @param {import('commander').Command} cmd
 */
function applyShimRecursively(cmd) {
  // The exitOverride callback is the only place that knows WHICH command
  // Commander rejected. Parse errors happen before any preAction hook runs,
  // so without this every `astryx theme build` (missing argument) would be
  // recorded against the root program instead of `theme build`.
  cmd.exitOverride(err => {
    try {
      setCommand(commandPath(cmd));
    } catch {
      // Never let recording interfere with the error path.
    }
    // The error handler names the rejected command's usage from it.
    /** @type {any} */ (err)[REJECTED_COMMAND] = cmd;
    throw err;
  });
  cmd.configureOutput({
    writeOut: str => process.stdout.write(str),
    // Commander's own "error: ..." line never reaches the user. Under --json a
    // consumer parsing both streams must not see it alongside the envelope;
    // in text mode it is Commander's format, not Astryx's, so an invalid
    // global option (`--lang zh-Hans`) printed `error: option '--lang
    // <locale>' argument 'zh-Hans' is invalid…` where every other CLI error
    // prints `Error: …`. handleCommanderError writes the Astryx line below,
    // for both modes, from the same message.
    //
    // ONLY that line. Commander also writes HELP through this channel when it
    // shows help because the invocation failed (a command group with no
    // subcommand), and that output is still wanted in text mode.
    writeErr: str => {
      if (jsonActive()) return;
      if (/^error:\s/i.test(str)) return;
      process.stderr.write(str);
    },
  });
  makeSelfInstalling(cmd);
  for (const sub of cmd.commands) {
    applyShimRecursively(sub);
  }
}

/** Carries the command Commander rejected from exitOverride to the error handler. */
const REJECTED_COMMAND = Symbol.for('astryx.jsonShim.rejectedCommand');

/**
 * The usage line of the command a parse error came from, as a suggestion, for
 * an option given without its value.
 * @param {unknown} err
 * @param {string} code
 * @returns {import('../../../foundation/response/base').Suggestion[] | undefined}
 */
function usageSuggestion(err, code) {
  const cmd = /** @type {any} */ (err)?.[REJECTED_COMMAND];
  if (!cmd) return undefined;
  const parts = [];
  for (let node = cmd; node; node = node.parent) parts.unshift(node.name());
  if (code !== 'commander.optionMissingArgument') return undefined;
  // The command's usage with the option in it, as it takes its value
  // (`astryx theme build --out <path> <files...>`).
  const flags = /option '([^']+)' argument missing/.exec(
    /** @type {any} */ (err)?.message ?? '',
  )?.[1];
  const option = flags
    ? /--[\w-]+(?:\s+[<[][^>\]]*[>\]])?/.exec(flags)?.[0]
    : undefined;
  const usage = option
    ? cmd.usage().replace('[options]', `${option} [options]`)
    : cmd.usage();
  return [{name: `${parts.join(' ')} ${usage}`.trim(), reason: 'usage'}];
}

/** Marks a command whose `command`/`addCommand` already self-install the shim. */
const SELF_INSTALLING = Symbol.for('astryx.jsonShim.selfInstalling');

/**
 * Make a shimmed command shim anything attached to it later.
 *
 * A one-time recursive walk is order-dependent: it only covers commands that
 * exist when `installJsonShim` runs, so anything registered afterwards keeps
 * Commander's default `_exit` and silently drops out of the --json contract
 * AND out of parse-error attribution. Wrapping the two registration methods
 * removes the ordering requirement entirely — a command is shimmed the moment
 * it joins the tree, whenever that happens and at whatever depth.
 *
 * @param {import('commander').Command} cmd
 */
function makeSelfInstalling(cmd) {
  const node = /** @type {any} */ (cmd);
  if (node[SELF_INSTALLING]) return;
  node[SELF_INSTALLING] = true;

  const originalCommand = node.command.bind(node);
  const originalAddCommand = node.addCommand.bind(node);

  /** @param {...any} args */
  node.command = (...args) => {
    const created = originalCommand(...args);
    // The `.command(name, description)` executable form returns `this`, not a
    // new command — only recurse when we actually got a child back.
    if (created && created !== node) applyShimRecursively(created);
    return created;
  };

  /** @param {any} sub @param {any} [opts] */
  node.addCommand = (sub, opts) => {
    const result = originalAddCommand(sub, opts);
    if (sub) applyShimRecursively(sub);
    return result;
  };
}

/**
 * Walk the command tree and override outputHelp on every command so that
 * `--help --json` emits a structured help envelope instead of raw text.
 *
 * @param {import('commander').Command} cmd
 */
function patchHelpRecursively(cmd) {
  patchOutputHelp(cmd);
  for (const sub of cmd.commands) {
    patchHelpRecursively(sub);
  }
  // If new subcommands are added later (via commands.push or
  // .command(...)), patch them on first .help()/--help. Commander
  // doesn't fire an event for command registration, so we hook into
  // Command.prototype here (one-time, idempotent).
  if (!Command_outputHelp_patched) {
    patchPrototype(cmd.constructor);
    Command_outputHelp_patched = true;
  }
}

let Command_outputHelp_patched = false;

/**
 * Replace outputHelp on a single Command instance.
 * @param {import('commander').Command} cmd
 */
function patchOutputHelp(cmd) {
  // Commander instances are monkeypatched at runtime with an internal
  // `__xdsHelpPatched` marker and a replacement `outputHelp`, neither of which
  // is in commander's public types — treat the instance as untyped here.
  const anyCmd = /** @type {any} */ (cmd);
  if (anyCmd.__xdsHelpPatched) return;
  anyCmd.__xdsHelpPatched = true;
  const original = cmd.outputHelp.bind(cmd);
  anyCmd.outputHelp = function patchedOutputHelp(
    /** @type {any} */ contextOptions,
  ) {
    if (jsonActive()) {
      if (!process.__xdsJsonHandled) {
        process.__xdsJsonHandled = true;
        const env = contextOptions?.error
          ? buildHelpErrorEnvelope(cmd)
          : buildHelpEnvelope(cmd);
        process.stdout.write(`${JSON.stringify(env, null, 2)}\n`);
      }
      return;
    }
    return original(contextOptions);
  };
}

/**
 * Patch Command.prototype so that any subcommand created after install
 * also gets the JSON help override. Belt-and-suspenders for late-bound
 * commands.
 * @param {Function} CommandCtor
 */
function patchPrototype(CommandCtor) {
  const proto = CommandCtor.prototype;
  if (proto.__xdsHelpPatched) return;
  proto.__xdsHelpPatched = true;
  const original = proto.outputHelp;
  proto.outputHelp = function patchedProtoOutputHelp(
    /** @type {any} */ contextOptions,
  ) {
    if (jsonActive()) {
      if (!process.__xdsJsonHandled) {
        process.__xdsJsonHandled = true;
        const env = contextOptions?.error
          ? buildHelpErrorEnvelope(this)
          : buildHelpEnvelope(this);
        process.stdout.write(`${JSON.stringify(env, null, 2)}\n`);
      }
      return;
    }
    return original.call(this, contextOptions);
  };
}

/**
 * Convert a CommanderError thrown during parse into either a JSON
 * envelope (under --json) or the legacy stderr behavior, then exit
 * with the right code.
 *
 * Codes we care about (Commander 14):
 *   commander.helpDisplayed       — `--help` was used (exit 0)
 *   commander.help                — same family (exit 0)
 *   commander.version             — `--version` was used (exit 0)
 *   commander.unknownCommand      — `astryx bogus-cmd`
 *   commander.unknownOption       — `--bogus-flag`
 *   commander.missingArgument     — `astryx theme build` (no <file>)
 *   commander.invalidArgument     — bad value for argParser
 *   commander.invalidOptionArgument
 *   commander.excessArguments
 *
 * @param {unknown} err
 * @returns {boolean | Promise<boolean>} true if handled (caller should not
 *   re-throw); a promise when the answer is written once its suggestions
 *   are checked
 */
export function handleCommanderError(err) {
  if (!err || typeof err !== 'object' || !('code' in err)) return false;
  const code =
    /** @type {{code?: string, exitCode?: number, message?: string}} */ (err)
      .code;
  if (typeof code !== 'string' || !code.startsWith('commander.')) return false;

  const exitCode = /** @type {{exitCode?: number}} */ (err).exitCode ?? 1;
  const message = /** @type {{message?: string}} */ (err).message ?? '';

  // Help / version success paths — Commander already wrote the output
  // (via our patched outputHelp for help; via its own writer for version,
  // which we handle separately in index.mjs argv preflight). Just exit
  // with the right code.
  if (
    code === 'commander.helpDisplayed' ||
    code === 'commander.help' ||
    code === 'commander.version'
  ) {
    // Showing help is a success by the exit-code contract, but it is also the
    // best available signal that someone could not find what they needed — so
    // it is flagged on the event rather than being lost in the `ok` bucket.
    recordHelp();
    setOutcome('ok', {exitCode});
    process.exit(exitCode);
  }

  // Parse failures never reach a preAction hook, so this is the only place
  // that sees them. Commander's own code (e.g. commander.unknownOption) is
  // more specific than anything we could infer, so keep it.
  setOutcome('parse-error', {
    exitCode: exitCode || 1,
    error: new Error(message.replace(/^error:\s*/i, '')),
    code: commanderCodeToErrorCode(code, message),
  });

  const rejected = /** @type {any} */ (err)?.[REJECTED_COMMAND];
  // An option a command does not take: the options the command takes and
  // the run as meant.
  if (code === 'commander.unknownOption' && rejected)
    return answerStrayOption(err, rejected, message, exitCode);

  // A subcommand called bare without the argument it needs: its group may
  // answer in its place, or add a suggestion to the error.
  if (
    code === 'commander.missingArgument' &&
    answersBareSubcommands(rejected?.parent)
  )
    return answerBareMissingArgument(err, rejected, message, exitCode);

  // Real error paths. Strip Commander's "error: " prefix once: in the envelope
  // the key is already `error`, and in text mode the Astryx prefix replaces it.
  return finishParseError(err, code, message, exitCode, undefined);
}

/**
 * The answer to an option a command does not take, loaded only for this
 * error. On the program itself, before a word that names no command
 * (`astryx describe Table --format json`), the unknown command is the fault
 * to report, and its answer names the command meant. Otherwise the command
 * gets the options it takes and the run as meant (./stray-option.mjs).
 * @param {unknown} err
 * @param {any} rejected the command that refused the option
 * @param {string} message Commander's message
 * @param {number} exitCode
 * @returns {Promise<boolean>}
 */
async function answerStrayOption(err, rejected, message, exitCode) {
  const code = 'commander.unknownOption';
  const words = process.argv.slice(2);
  const stray = /unknown option '([^']+)'/.exec(message)?.[1] ?? '';
  const {strayOptionAnswer, withoutStray} = await import('./stray-option.mjs');
  if (!rejected.parent) {
    const {
      findEntry,
      firstWord,
      iconFeaturesOn,
      projectScript,
      unknownCommandAnswer,
    } = await import('./unknown-command.mjs');
    const context = {findEntry, iconFeatures: iconFeaturesOn, projectScript};
    // Only a word before the stray option is read as the command: after it,
    // the word may be the option's value (`astryx --format text component
    // Table`), and the unknown option stays the fault.
    const at = words.indexOf(stray);
    const first = firstWord(at < 0 ? words : words.slice(0, at), rejected);
    const cleaned = withoutStray(words, stray, rejected.options);
    if (
      first &&
      !rejected.commands.some((/** @type {any} */ c) => c.name() === first.word)
    ) {
      /** @param {Awaited<ReturnType<typeof unknownCommandAnswer>>} a */
      const withRun = a =>
        a && !a.fallback && a.suggestions.some(s => !a.near?.includes(s.name))
          ? a
          : null;
      // The whole run first: a command the words point at can take the
      // option (`migrate --from 0.6.0` is `upgrade --from 0.6.0`). Without a
      // run, the run without the option.
      const answer =
        withRun(await unknownCommandAnswer(rejected, words, context)) ??
        (await unknownCommandAnswer(rejected, cleaned, context));
      setOutcome('parse-error', {
        exitCode: exitCode || 1,
        error: new Error(answer?.message ?? message),
        code: ERROR_CODES.ERR_UNKNOWN_COMMAND,
      });
      return finishParseError(
        err,
        code,
        message,
        exitCode,
        answer && {
          message: answer.message,
          // Only runs: a near command name is no run to print after `Run:`,
          // so the help run, with the options typed, stands in for those. A
          // run of the project's own script keeps its package manager.
          suggestions: [
            ...answer.suggestions
              .filter(s => !answer.near?.includes(s.name))
              .map(s => ({
                name: s.name.startsWith('astryx ')
                  ? formatCliCommand(s.name)
                  : s.name,
                reason: s.reason,
              })),
            ...(answer.near
              ? [
                  {
                    name: formatCliCommand(answer.help.name),
                    reason: answer.help.reason,
                  },
                ]
              : []),
          ],
        },
        ERROR_CODES.ERR_UNKNOWN_COMMAND,
      );
    }
  }
  return finishParseError(
    err,
    code,
    message,
    exitCode,
    strayOptionAnswer(rejected, message.replace(/^error:\s*/i, ''), words, {
      jsonSupported,
    }),
  );
}

/**
 * The answer to a missing argument. When the subcommand was called bare and
 * its group answers in its place, that answer is the run's result and the
 * run succeeds. Otherwise the error is Commander's, with the group's
 * suggestion after the usage when it gives one.
 * @param {unknown} err
 * @param {any} rejected the command that is missing its argument
 * @param {string} message Commander's message
 * @param {number} exitCode
 * @returns {Promise<boolean>}
 */
async function answerBareMissingArgument(err, rejected, message, exitCode) {
  const code = 'commander.missingArgument';
  const bare = await answerBareSubcommand(rejected);
  if (bare && 'result' in bare) {
    recordCommandResult(bare.result);
    setOutcome('ok', {exitCode: 0});
    process.exit(0);
    return true;
  }
  return finishParseError(
    err,
    code,
    message,
    exitCode,
    bare && {
      message: message.replace(/^error:\s*/i, ''),
      // Text prints a suggestion's name as the run to type.
      suggestions: [
        ...(usageSuggestion(err, code) ?? []),
        jsonActive()
          ? bare.suggestion
          : {...bare.suggestion, name: formatCliCommand(bare.suggestion.name)},
      ],
    },
  );
}

/**
 * The rest of {@link handleCommanderError} for a parse failure: the message
 * and suggestions written (the reader's answer when one read the error), and
 * the exit.
 * @param {unknown} err
 * @param {string} code
 * @param {string} message
 * @param {number} exitCode
 * @param {{message: string, suggestions: import('../../../foundation/response/base').Suggestion[]} | undefined | null} read
 * @param {string} [errorCode] the code the answer reports, when it is not
 *   the one Commander's code maps to
 * @returns {boolean}
 */
function finishParseError(err, code, message, exitCode, read, errorCode) {
  const answer = read ?? undefined;
  const suggestions = answer?.suggestions ?? usageSuggestion(err, code);
  const cleaned = answer
    ? answer.message
    : message.replace(/^error:\s*/i, '');
  if (jsonActive()) {
    emitJsonError(
      cleaned,
      suggestions,
      errorCode ?? commanderCodeToErrorCode(code, cleaned),
    );
  } else {
    // Commander's own line was suppressed above, so a parse failure reads the
    // same as every other CLI error — the `Error: …` line cliError prints.
    process.stderr.write(`Error: ${cleaned}\n`);
    if (suggestions)
      process.stderr.write(
        `${suggestions[0].reason === 'usage' ? 'Usage' : 'Run'}: ${suggestions[0].name}\n`,
      );
    if (suggestions?.[1]) process.stderr.write(`Run: ${suggestions[1].name}\n`);
  }
  process.exit(exitCode || 1);
}
