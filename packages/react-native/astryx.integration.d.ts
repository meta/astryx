// Copyright (c) Meta Platforms, Inc. and affiliates.

// The shapes astryx.integration.mjs and its docs topic are written against, copied from `@astryxdesign/cli`'s
// authoring contract (`@astryxdesign/cli/integration`, `@astryxdesign/cli/doc`) so this package has no dependency on
// the CLI. Only the fields this package uses, plus the ones every CLI release accepts.

export interface AstryxIntegrationManifest {
  providerId?: string;
  /** Makes the package a base; `base: {}` declares a base that serves content only. */
  base?: {adapters?: Record<string, string>};
  components?: string;
  templates?: string;
  codemods?: string;
  docs?: string;
  themes?: string;
  experimental?: {iconSets?: string};
  agentDocs?: {append?: readonly string[]};
  issuesUrl?: string;
  docsiteUrl?: string;
  /**
   * The prefix users type to run the ASTRYX CLI in this package's projects (`npx astryx`, a wrapper's name); the CLI
   * prints every follow-up command with it. Never this package's own bin: `astryx-react-native <astryx verb>` fails.
   */
  cliCommand?: string;
}

export type ReferenceContentBlock =
  | {type: 'prose'; text: string}
  | {type: 'heading'; level: 3 | 4 | 5 | 6; text: string}
  | {type: 'code'; lang: string; code: string; label?: string}
  | {type: 'table'; headers: string[]; rows: string[][]}
  | {
      type: 'list';
      style: 'ordered' | 'unordered' | 'do' | 'dont';
      items: string[];
    };

export interface ReferenceSection {
  id?: string;
  title: string;
  content: ReferenceContentBlock[];
}

/** A docs topic: `type` is `'generic'`, `name` the topic's word on the command line (`astryx docs <name>`). */
export interface ReferenceDoc {
  type: 'generic';
  name: string;
  title: string;
  description: string;
  category?: string;
  keywords?: string[];
  sections: ReferenceSection[];
}

export interface DiscoverCatalog {
  schemaVersion: 1;
  source: {name: string; generatedAt: string; complete: boolean};
  packages: Array<{
    package: string;
    integration: string;
    aliases: string[];
    description?: string;
    latest: string | null;
    versions: Array<{
      version: string;
      publishedAt: string | null;
      prerelease: boolean;
      status: string;
    }>;
    contributions: Array<{
      kind:
        | 'component'
        | 'template'
        | 'doc'
        | 'theme'
        | 'codemod'
        | 'agent-doc'
        | 'icon-set';
      name: string;
      title?: string;
      summary?: string;
      keywords?: string[];
    }>;
  }>;
}

export type DiscoverSource = (context: {
  readonly signal: AbortSignal;
  readonly package?: string;
  readonly version?: string;
}) => Promise<DiscoverCatalog>;
