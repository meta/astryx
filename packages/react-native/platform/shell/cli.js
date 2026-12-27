#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// The older entry point of the shell generator, `node platform/shell/cli.js [shell] [flags]` (scripts and the verify
// step call it by path). The verb lives in platform/cli/verbs/shell.js under the package's command line,
// `astryx-react-native shell …` (platform/cli/index.js); this file runs the same code and re-exports it unchanged.
'use strict';

const verb = require('../cli/verbs/shell');

if (require.main === module) {
  verb.main(process.argv.slice(2)).then(
    code => process.exit(code),
    error => {
      process.stderr.write(`${error.message}\n`);
      process.exit(2);
    },
  );
}

module.exports = {main: verb.main, parse: verb.parse, USAGE: verb.USAGE};
