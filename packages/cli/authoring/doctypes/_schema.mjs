// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Sealed doc load-boundary schemas (doctypes-internal).
 *
 * Existing doctypes keep their historical top-level passthrough policy so
 * already-published docs continue to load. NamespaceDoc and every semantic
 * content block are strict: a misspelled field cannot reach a renderer as
 * missing data.
 */

import {z} from 'zod';

/** @typedef {import('./base/type.js').AuthoredDocGraphFields} AuthoredDocGraphFieldsType */
/** @typedef {import('./base/type.js').AuthoredDocKind} AuthoredDocKind */
/** @typedef {import('./namespace/type.js').NamespaceDoc} NamespaceDoc */
/** @typedef {import('./reference/type.js').ReferenceContentBlock} ReferenceContentBlock */
/** @typedef {import('./reference/type.js').GraphContentBlock} GraphContentBlock */
/** @typedef {import('./reference/type.js').ReferenceSection} ReferenceSection */
/** @typedef {import('./reference/type.js').ReferenceDoc} ReferenceDoc */
/** @typedef {import('./reference/cli-doc.js').CliReferenceSection} CliReferenceSection */
/** @typedef {import('./component/type.js').SingleComponentDoc} SingleComponentDoc */
/** @typedef {import('./base/type.js').ComponentPropDoc} ComponentPropDoc */
/** @typedef {import('./base/type.js').ExampleKind} ExampleKind */
/** @typedef {import('./hook/type.js').HookDoc} HookDoc */
/** @typedef {import('./function/type.js').FunctionDoc} FunctionDoc */
/** @typedef {import('./schema/type.js').SchemaDoc} SchemaDoc */
/** @typedef {import('./command/type.js').CommandDoc} CommandDoc */
/** @typedef {import('./enum/type.js').EnumDoc} EnumDoc */

function buildDocSchemas() {
  const nonEmptyString = z.string().min(1);

  /** Every authored doc-kind discriminant accepted by parseDoc. */
  const AuthoredDocKindSchema = z.enum([
    'component',
    'function',
    'generic',
    'page',
    'block',
    'schema',
    'command',
    'enum',
    'namespace',
    'icon-definition',
  ]);

  /**
   * @typedef {import('../_shared/contract.js').Expect<
   *   import('../_shared/contract.js').Equal<z.infer<typeof AuthoredDocKindSchema>, AuthoredDocKind>
   * >} _AuthoredDocKindDriftLock
   */

  /** Shared optional graph fields for every authored doc kind. */
  const AuthoredDocGraphFields = {
    placement: z
      .object({
        parent: nonEmptyString,
        slot: nonEmptyString.optional(),
        order: z.number().int().safe().optional(),
      })
      .strict()
      .optional(),
    aliases: z.array(nonEmptyString).optional(),
    audience: z.enum(['public', 'internal']).optional(),
    stability: z.literal('experimental').optional(),
  };

  const _AuthoredDocGraphSchema = z.object(AuthoredDocGraphFields).strict();

  /**
   * @typedef {import('../_shared/contract.js').Expect<
   *   import('../_shared/contract.js').MutuallyAssignable<
   *     z.infer<typeof _AuthoredDocGraphSchema>,
   *     AuthoredDocGraphFieldsType
   *   >
   * >} _AuthoredDocGraphDriftLock
   */

  const ProseBlockSchema = z
    .object({type: z.literal('prose'), text: nonEmptyString})
    .strict();
  const HeadingBlockSchema = z
    .object({
      type: z.literal('heading'),
      level: z.union([z.literal(3), z.literal(4), z.literal(5), z.literal(6)]),
      text: nonEmptyString,
    })
    .strict();
  const CodeBlockSchema = z
    .object({
      type: z.literal('code'),
      lang: nonEmptyString,
      code: z.string(),
      label: nonEmptyString.optional(),
    })
    .strict();
  const TableBlockSchema = z
    .object({
      type: z.literal('table'),
      headers: z.array(z.string()).min(1),
      rows: z.array(z.array(z.string())),
    })
    .strict()
    .superRefine((table, context) => {
      table.rows.forEach((row, index) => {
        if (row.length !== table.headers.length) {
          context.addIssue({
            code: 'custom',
            path: ['rows', index],
            message: `expected ${table.headers.length} cells`,
          });
        }
      });
    });
  const ListBlockSchema = z
    .object({
      type: z.literal('list'),
      style: z.enum(['ordered', 'unordered', 'do', 'dont']),
      items: z.array(nonEmptyString).min(1),
    })
    .strict();
  const TokenReferenceBlockSchema = z
    .object({
      type: z.literal('token-ref'),
      topic: nonEmptyString,
      section: nonEmptyString,
    })
    .strict();
  const WorkflowBlockSchema = z
    .object({
      type: z.literal('workflow'),
      title: nonEmptyString.optional(),
      steps: z
        .array(
          z
            .object({
              title: nonEmptyString,
              description: nonEmptyString.optional(),
              references: z.array(nonEmptyString).min(1).optional(),
            })
            .strict(),
        )
        .min(1),
    })
    .strict();
  const CollectionBlockSchema = z
    .object({
      type: z.literal('collection'),
      title: nonEmptyString.optional(),
      source: z.object({slot: nonEmptyString}).strict(),
      presentation: z.enum(['list', 'cards', 'compact']).optional(),
      whenEmpty: z.enum(['show', 'omit']).optional(),
    })
    .strict();
  const ReferenceBlockSchema = z
    .object({
      type: z.literal('reference'),
      target: nonEmptyString,
      projection: z
        .object({
          fields: z.array(nonEmptyString).min(1).optional(),
          sections: z.array(nonEmptyString).min(1).optional(),
        })
        .strict()
        .optional(),
      presentation: z.enum(['summary', 'compact', 'full']).optional(),
    })
    .strict();

  /** Runtime schema for the stable content-block union published in 0.6.x. */
  const ReferenceContentBlockSchema = z.discriminatedUnion('type', [
    ProseBlockSchema,
    HeadingBlockSchema,
    CodeBlockSchema,
    TableBlockSchema,
    ListBlockSchema,
    TokenReferenceBlockSchema,
  ]);

  /** Runtime schema for graph-only blocks used by NamespaceDoc. */
  const GraphContentBlockSchema = z.discriminatedUnion('type', [
    WorkflowBlockSchema,
    CollectionBlockSchema,
    ReferenceBlockSchema,
  ]);

  /**
   * A topic section's blocks: the stable union, plus a reference block, which a
   * read inlines as the doc it includes.
   */
  const SectionContentBlockSchema = z.discriminatedUnion('type', [
    ProseBlockSchema,
    HeadingBlockSchema,
    CodeBlockSchema,
    TableBlockSchema,
    ListBlockSchema,
    TokenReferenceBlockSchema,
    ReferenceBlockSchema,
  ]);

  /** Namespace content accepts both stable reference blocks and graph-only blocks. */
  const NamespaceContentBlockSchema = z.discriminatedUnion('type', [
    ProseBlockSchema,
    HeadingBlockSchema,
    CodeBlockSchema,
    TableBlockSchema,
    ListBlockSchema,
    TokenReferenceBlockSchema,
    WorkflowBlockSchema,
    CollectionBlockSchema,
    ReferenceBlockSchema,
  ]);

  /**
   * @typedef {import('../_shared/contract.js').Expect<
   *   import('../_shared/contract.js').Equal<
   *     z.infer<typeof ReferenceContentBlockSchema>,
   *     ReferenceContentBlock
   *   >
   * >} _ReferenceContentBlockDriftLock
   */

  /**
   * @typedef {import('../_shared/contract.js').Expect<
   *   import('../_shared/contract.js').Equal<
   *     z.infer<typeof GraphContentBlockSchema>,
   *     GraphContentBlock
   *   >
   * >} _GraphContentBlockDriftLock
   */

  /**
   * @typedef {import('../_shared/contract.js').Expect<
   *   import('../_shared/contract.js').Equal<
   *     z.infer<typeof SectionContentBlockSchema>,
   *     ReferenceSection['content'][number]
   *   >
   * >} _SectionContentBlockDriftLock
   */

  /**
   * A section whose blocks `contentSchema` checks.
   * @template {z.ZodType} T
   * @param {T} contentSchema
   */
  const referenceSection = contentSchema =>
    z
      .object({
        id: nonEmptyString.optional(),
        title: nonEmptyString,
        category: z.string().optional(),
        content: z.array(contentSchema),
        // Where an extension adds this section to the topic it extends: before
        // or after the section with this key. Ignored on any other section.
        before: nonEmptyString.optional(),
        after: nonEmptyString.optional(),
        previewType: z
          .enum([
            'swatch',
            'shadow-box',
            'radius-box',
            'spacing-bar',
            'size-bar',
            'border-line',
            'duration-bar',
            'easing-curve',
            'font-sample',
          ])
          .optional(),
      })
      .strict();

  const ReferenceSectionSchema = referenceSection(SectionContentBlockSchema);

  /**
   * A picture in a doc the CLI ships: an image block, or a do or dont item
   * with an image. The schema matches only its kind; every field is checked
   * where the doc is read (`problemsInTopic`, foundation/discovery/doc-images.mjs),
   * which knows the doc's name and names each mistake and its fix.
   * @param {unknown} value
   */
  const isRecord = value =>
    value != null && typeof value === 'object' && !Array.isArray(value);
  const ImageBlockSchema = z.looseObject({type: z.literal('image')});
  const ImageItemSchema =
    /** @type {z.ZodType<Exclude<import('./reference/cli-doc.js').GuidanceItem, string>>} */ (
      z.custom(isRecord)
    );
  // An object item in an ordered or unordered list passes here, so that the
  // read names the mistake ("only an item of a do or dont list may carry an
  // image") instead of the schema's "Invalid input".
  const MisplacedItemSchema = /** @type {z.ZodType<never>} */ (
    /** @type {unknown} */ (z.custom(isRecord))
  );
  const CliListBlockSchema = z.discriminatedUnion('style', [
    z
      .object({
        type: z.literal('list'),
        style: z.enum(['ordered', 'unordered']),
        items: z.array(z.union([nonEmptyString, MisplacedItemSchema])).min(1),
      })
      .strict(),
    z
      .object({
        type: z.literal('list'),
        style: z.enum(['do', 'dont']),
        items: z.array(z.union([nonEmptyString, ImageItemSchema])).min(1),
      })
      .strict(),
  ]);

  /**
   * A section block of a doc the CLI ships: the section blocks, and images.
   * Keyed by `type`, so a mistake names its field and the value expected.
   */
  const CliSectionContentBlockKeyed = z.discriminatedUnion('type', [
    ProseBlockSchema,
    HeadingBlockSchema,
    CodeBlockSchema,
    TableBlockSchema,
    CliListBlockSchema,
    TokenReferenceBlockSchema,
    ReferenceBlockSchema,
    ImageBlockSchema,
  ]);
  const CliSectionContentBlockSchema =
    /** @type {z.ZodType<Exclude<z.infer<typeof CliSectionContentBlockKeyed>, {type: 'image'}> | import('./reference/cli-doc.js').ImageDocBlock>} */ (
      /** @type {unknown} */ (CliSectionContentBlockKeyed)
    );

  /**
   * @typedef {import('../_shared/contract.js').Expect<
   *   import('../_shared/contract.js').MutuallyAssignable<
   *     z.infer<typeof CliSectionContentBlockSchema>,
   *     CliReferenceSection['content'][number]
   *   >
   * >} _CliSectionContentBlockDriftLock
   */

  const CliReferenceSectionSchema = referenceSection(
    CliSectionContentBlockSchema,
  );

  const PropSchema = z
    .object({
      name: z.string().min(1, 'prop name is required'),
      type: z.string().min(1, 'prop type is required'),
      description: z.string(),
      default: z.string().optional(),
      required: z.boolean().optional(),
    })
    .passthrough();

  const ParamSchema = z
    .object({
      name: z.string().min(1, 'param name is required'),
      type: z.string().min(1, 'param type is required'),
      description: z.string(),
      default: z.string().optional(),
      required: z.boolean().optional(),
    })
    .passthrough();

  const ReturnSchema = z
    .object({
      name: z.string().min(1, 'return name is required'),
      type: z.string().min(1, 'return type is required'),
      description: z.string(),
    })
    .passthrough();

  /** Every example kind, in the order the docs list them. */
  const EXAMPLE_KINDS = /** @type {const} */ (['demo', 'setup']);

  /**
   * An example's `kind`. The message names both values and what each one does,
   * because an author who misspells it needs to pick again.
   */
  const ExampleKindSchema = z.enum(EXAMPLE_KINDS, {
    error: issue =>
      `unknown example kind ${JSON.stringify(issue.input)}; use 'demo' (may render as a live preview) or 'setup' (code only)`,
  });

  /**
   * One component example as it loads. Only `kind` is checked: the rest passes
   * through unchecked, as component examples always have.
   */
  const ComponentExampleSchema = z
    .object({kind: ExampleKindSchema.optional()})
    .passthrough();

  /**
   * The example fields of any doc, checked before the permissive legacy union so
   * a bad `kind` fails with its own message, not as a union mismatch.
   */
  const DocExampleKindsSchema = z
    .object({
      examples: z.array(ComponentExampleSchema).optional(),
      components: z
        .array(
          z
            .object({examples: z.array(ComponentExampleSchema).optional()})
            .passthrough(),
        )
        .optional(),
    })
    .passthrough();

  const BaseDocFields = {
    ...AuthoredDocGraphFields,
    name: z.string().min(1, 'name is required'),
    displayName: z.string().optional(),
    description: z.string().optional(),
    usage: z.unknown().optional(),
    import: z.string().min(1).optional(),
    group: z.string().optional(),
    category: z.string().optional(),
    keywords: z.array(z.string()).optional(),
    parent: z.string().optional(),
    relatedDocs: z.array(z.string()).optional(),
    hidden: z.boolean().optional(),
    isHiddenFromOverview: z.boolean().optional(),
  };

  /**
   * A deprecated component's replacement (`ComponentBaseDoc.deprecated`). Strict:
   * the docsite and search read both fields, so a misspelled one fails to load.
   */
  const ComponentDeprecationSchema = z
    .object({
      replacement: nonEmptyString,
      description: nonEmptyString,
    })
    .strict();

  const ComponentBaseSchema = z
    .object({
      ...BaseDocFields,
      type: z.literal('component'),
      theming: z.unknown().optional(),
      playground: z.unknown().optional(),
      examples: z.array(ComponentExampleSchema).optional(),
      replaces: z.string().min(1).optional(),
      deprecated: ComponentDeprecationSchema.optional(),
    })
    .passthrough();

  /**
   * One entry in a group doc's `components`: a full ComponentEntry or a
   * name-only ComponentRef. Readers look every entry up by `name`, so that much
   * is checked here; the rest passes through, as on an unstamped doc.
   */
  const ComponentGroupEntrySchema = z
    .object({
      name: z.string().min(1, 'component name is required'),
      examples: z.array(ComponentExampleSchema).optional(),
    })
    .passthrough();

  /**
   * New-format stamped component doc (`type: 'component'`): one component's
   * `props`, or the `components` a group doc documents together. These are the
   * shapes the published ComponentDoc type allows, and the ones an unstamped doc
   * may already take.
   */
  const ComponentDocKindSchema = ComponentBaseSchema.extend({
    props: z.array(PropSchema).optional(),
    components: z.array(ComponentGroupEntrySchema).optional(),
  }).superRefine((doc, context) => {
    if (doc.props == null && doc.components == null) {
      context.addIssue({
        code: 'custom',
        path: ['props'],
        message:
          'expected the props array, or `components` for a doc that groups several components',
      });
    }
  });

  /**
   * A stamped component doc as it loads. The loader accepts what the unstamped
   * format always accepted, so stamping an existing doc never breaks it:
   * `displayName` may be missing, `category` is any string, `usage`, `theming`
   * and `playground` pass through unchecked, an example is checked only for its
   * `kind`, and a doc has `props`, `components`, or both; each `components` entry
   * needs only a `name`. Every
   * other field matches the published type.
   *
   * @typedef {Omit<SingleComponentDoc,
   *     'type' | 'displayName' | 'category' | 'usage' | 'theming' | 'examples' | 'playground' | 'props'>
   *   & {type: 'component', displayName?: string, category?: string, usage?: unknown,
   *     theming?: unknown, examples?: Array<{kind?: ExampleKind}>, playground?: unknown,
   *     props?: ComponentPropDoc[],
   *     components?: Array<{name: string, examples?: Array<{kind?: ExampleKind}>}>}} LoadedComponentDoc
   */
  /**
   * @typedef {import('../_shared/contract.js').Expect<
   *   import('../_shared/contract.js').MutuallyAssignable<
   *     import('../_shared/contract.js').NamedFields<z.infer<typeof ComponentDocKindSchema>>,
   *     import('../_shared/contract.js').NamedFields<LoadedComponentDoc>
   *   >
   * >} _ComponentDocDriftLock
   */

  /** Return entry for generalized function docs. */
  const FunctionReturnSchema = z
    .object({
      name: z.string().min(1).optional(),
      type: z.string().min(1, 'return type is required'),
      description: z.string(),
    })
    .passthrough();

  /** New-format stamped function doc (`type: 'function'`). */
  const FunctionDocKindSchema = z
    .object({
      ...BaseDocFields,
      type: z.literal('function'),
      params: z.array(ParamSchema),
      returns: z.array(FunctionReturnSchema),
      examples: z
        .array(
          z
            .object({
              label: z.string().optional(),
              code: z.string(),
              result: z.string().optional(),
              kind: ExampleKindSchema.optional(),
            })
            .passthrough(),
        )
        .optional(),
    })
    .passthrough();

  /**
   * A stamped function doc as it loads: as with components, `displayName` may be
   * missing and `usage` passes through unchecked.
   *
   * @typedef {Omit<FunctionDoc, 'type' | 'displayName' | 'usage'>
   *   & {type: 'function', displayName?: string, usage?: unknown}} LoadedFunctionDoc
   */
  /**
   * @typedef {import('../_shared/contract.js').Expect<
   *   import('../_shared/contract.js').MutuallyAssignable<
   *     import('../_shared/contract.js').NamedFields<z.infer<typeof FunctionDocKindSchema>>,
   *     import('../_shared/contract.js').NamedFields<LoadedFunctionDoc>
   *   >
   * >} _FunctionDocDriftLock
   */

  /**
   * Every HookDoc is a FunctionDoc, so the one function schema covers both.
   *
   * @typedef {import('../_shared/contract.js').Expect<[HookDoc] extends [FunctionDoc] ? true : false>} _HookDocIsFunctionDocLock
   */

  /**
   * Stamped generic reference/topic doc (`type: 'generic'`). `title` and
   * `sections` stay optional at this parser boundary for docs produced by the
   * shipped v0.3.0 factory-removal codemod. When present, all rich fields and
   * semantic blocks are validated.
   */
  /**
   * A stamped generic doc whose sections `sectionSchema` checks.
   * @template {z.ZodType<{id?: string}>} T
   * @param {T} sectionSchema
   */
  const genericDocKind = sectionSchema =>
    z
      .object({
        ...BaseDocFields,
        type: z.literal('generic'),
        title: nonEmptyString.optional(),
        // Search terms the title and sections do not use; `astryx search` matches
        // them as keywords of the whole topic (ReferenceDoc `keywords`).
        keywords: z.array(z.string()).optional(),
        sections: z.array(sectionSchema).min(1).optional(),
        replaces: nonEmptyString.optional(),
        extends: nonEmptyString.optional(),
        tokenCategory: z.string().optional(),
        // The skill's own rules are checked where skills are gathered
        // (authoring/doctypes/reference/skill.mjs), so a skill that breaks one
        // is left out while the doc still loads; any value is accepted here,
        // and skillProblem reports a wrong shape.
        skill: /** @type {z.ZodType<{name: string, description: string}>} */ (
          z.custom(() => true)
        ).optional(),
        searchable: z.literal(true).optional(),
      })
      .passthrough()
      .superRefine((doc, context) => {
        if (doc.replaces != null && doc.extends != null) {
          context.addIssue({
            code: 'custom',
            path: ['extends'],
            message: 'declares both `replaces` and `extends`; choose one',
          });
        }
        const sectionIds = new Set();
        doc.sections?.forEach((section, index) => {
          if (section.id == null) return;
          if (sectionIds.has(section.id)) {
            context.addIssue({
              code: 'custom',
              path: ['sections', index, 'id'],
              message: `duplicate section id "${section.id}"`,
            });
          }
          sectionIds.add(section.id);
        });
      });

  const GenericDocKindSchema = genericDocKind(ReferenceSectionSchema);

  /** A stamped generic doc the CLI ships: its sections may hold images. */
  const CliGenericDocKindSchema = genericDocKind(CliReferenceSectionSchema);

  /**
   * A stamped generic doc as the load check accepts it. `title`, `description`
   * and `sections` may be missing, as in docs the v0.3.0 factory-removal codemod
   * produced; `parseReference` then fills them (title from `displayName` or
   * `name`, an empty description, no sections), so its result is a full
   * ReferenceDoc. Only a doc with a description and sections is a usable topic
   * (see `problemsInTopic`).
   *
   * @typedef {Omit<ReferenceDoc, 'type' | 'title' | 'description' | 'sections'>
   *   & {type: 'generic'}
   *   & Partial<Pick<ReferenceDoc, 'title' | 'description' | 'sections'>>} LoadedReferenceDoc
   */
  /**
   * @typedef {import('../_shared/contract.js').Expect<
   *   import('../_shared/contract.js').MutuallyAssignable<
   *     import('../_shared/contract.js').NamedFields<z.infer<typeof GenericDocKindSchema>>,
   *     import('../_shared/contract.js').NamedFields<LoadedReferenceDoc>
   *   >
   * >} _ReferenceDocDriftLock
   */

  /** Recursive field descriptor for a SchemaDoc. */
  const SchemaFieldSchema =
    /** @type {import('zod').ZodType<import('./schema/type.js').SchemaFieldDoc>} */ (
      z.lazy(() =>
        z
          .object({
            name: z.string().min(1, 'field name is required'),
            type: z
              .string({error: 'field type is required'})
              .min(1, 'field type is required'),
            description: z.string(),
            required: z.boolean().optional(),
            default: z.string().optional(),
            example: z.string().optional(),
            deprecated: z.string().optional(),
            stability: z.literal('experimental').optional(),
            fields: z.array(SchemaFieldSchema).optional(),
          })
          .passthrough(),
      )
    );

  /** New stamped schema doc (`type: 'schema'`). */
  const SchemaDocKindSchema = z
    .object({
      ...AuthoredDocGraphFields,
      type: z.literal('schema'),
      name: z.string().min(1, 'name is required'),
      displayName: z.string().min(1, 'displayName is required'),
      description: z.string(),
      namespace: z.string().optional(),
      appliesTo: z.string().optional(),
      fields: z.array(SchemaFieldSchema),
      examples: z
        .array(
          z
            .object({label: z.string().optional(), code: z.string()})
            .passthrough(),
        )
        .optional(),
      notes: z.array(ReferenceContentBlockSchema).optional(),
    })
    .passthrough();

  /**
   * @typedef {import('../_shared/contract.js').Expect<
   *   import('../_shared/contract.js').MutuallyAssignable<
   *     import('../_shared/contract.js').NamedFields<z.infer<typeof SchemaDocKindSchema>>,
   *     import('../_shared/contract.js').NamedFields<SchemaDoc & {type: 'schema'}>
   *   >
   * >} _SchemaDocDriftLock
   */

  /**
   * A platform step a base serves, named `<capability>.<step>`. The schema
   * checks the shape; the closed list lives with the CLI's requirement check,
   * and a test holds every command declaration to it.
   * @type {z.ZodType<import('../integration/type.js').BaseStep>}
   */
  const BaseStepSchema = z.custom(
    value => typeof value === 'string' && /^[a-z]+\.[a-zA-Z]+$/u.test(value),
    {
      message:
        'a step is named `<capability>.<step>`, such as `themes.compile`',
    },
  );

  /** New stamped command doc (`type: 'command'`). */
  const CommandDocKindSchema = z
    .object({
      ...AuthoredDocGraphFields,
      type: z.literal('command'),
      name: z.string().min(1, 'name is required'),
      displayName: z.string().min(1, 'displayName is required'),
      summary: z.string(),
      description: z.string().optional(),
      namespace: z.string().optional(),
      fn: z.string().optional(),
      args: z
        .array(
          z
            .object({
              name: z.string().min(1),
              param: z.string().optional(),
              description: z.string().optional(),
              required: z.boolean().optional(),
              variadic: z.boolean().optional(),
              requires: z
                .record(z.string(), z.array(BaseStepSchema))
                .optional(),
              names: z
                .enum(['component', 'hook', 'topic', 'template', 'theme'])
                .optional(),
            })
            .passthrough(),
        )
        .optional(),
      options: z
        .array(
          z
            .object({
              flag: z.string().min(1),
              param: z.string().optional(),
              description: z.string().optional(),
              choices: z.array(z.string()).optional(),
              default: z
                .union([z.string(), z.boolean(), z.array(z.string())])
                .optional(),
              cliOnly: z.boolean().optional(),
              requires: z.array(BaseStepSchema).optional(),
              names: z
                .enum(['component', 'hook', 'topic', 'template', 'theme'])
                .optional(),
              pointers: z
                .array(
                  z.union([
                    z.string().min(1),
                    z
                      .object({
                        commands: z.array(z.string().min(1)).min(1),
                        text: z.string().min(1),
                      })
                      .strict(),
                  ]),
                )
                .optional(),
            })
            .passthrough(),
        )
        .optional(),
      subcommands: z.array(z.string()).optional(),
      examples: z
        .array(
          z
            .object({
              label: z.string().optional(),
              cli: z.string(),
              output: z.string().optional(),
            })
            .passthrough(),
        )
        .optional(),
      exitCodes: z
        .array(z.object({code: z.number(), when: z.string()}).passthrough())
        .optional(),
      outsideProject: z.enum(['same', 'refuse', 'own']).optional(),
      replaces: z.array(z.string()).optional(),
      requires: z.array(BaseStepSchema).optional(),
      pointers: z
        .array(
          z
            .object({
              commands: z.array(z.string().min(1)).min(1),
              text: z.string().min(1),
            })
            .strict(),
        )
        .optional(),
      related: z.array(z.string()).optional(),
      notes: z.array(ReferenceContentBlockSchema).optional(),
    })
    .passthrough();

  /**
   * @typedef {import('../_shared/contract.js').Expect<
   *   import('../_shared/contract.js').MutuallyAssignable<
   *     import('../_shared/contract.js').NamedFields<z.infer<typeof CommandDocKindSchema>>,
   *     import('../_shared/contract.js').NamedFields<CommandDoc & {type: 'command'}>
   *   >
   * >} _CommandDocDriftLock
   */

  /** New stamped enum doc (`type: 'enum'`). */
  const EnumDocKindSchema = z
    .object({
      ...AuthoredDocGraphFields,
      type: z.literal('enum'),
      name: z.string().min(1, 'name is required'),
      displayName: z.string().min(1, 'displayName is required'),
      description: z.string(),
      namespace: z.string().optional(),
      members: z.array(
        z
          .object({
            value: z.string().min(1, 'member value is required'),
            description: z.string(),
            deprecated: z.string().optional(),
            stability: z.literal('experimental').optional(),
          })
          .passthrough(),
      ),
    })
    .passthrough();

  /**
   * @typedef {import('../_shared/contract.js').Expect<
   *   import('../_shared/contract.js').MutuallyAssignable<
   *     import('../_shared/contract.js').NamedFields<z.infer<typeof EnumDocKindSchema>>,
   *     import('../_shared/contract.js').NamedFields<EnumDoc & {type: 'enum'}>
   *   >
   * >} _EnumDocDriftLock
   */

  const NamespaceSlotSchema = z
    .object({
      title: nonEmptyString,
      accepts: z
        .object({
          kinds: z.array(AuthoredDocKindSchema).min(1),
          providers: z.enum(['same', 'configured']).optional(),
        })
        .strict(),
    })
    .strict();

  /** The one new authored doctype: a hierarchy and layout owner. */
  const NamespaceDocKindSchema = z
    .object({
      ...AuthoredDocGraphFields,
      type: z.literal('namespace'),
      name: nonEmptyString,
      title: nonEmptyString,
      summary: nonEmptyString,
      keywords: z.array(nonEmptyString).optional(),
      describes: z.literal('cli').optional(),
      slots: z
        .record(nonEmptyString, NamespaceSlotSchema)
        .refine(slots => Object.keys(slots).length > 0, {
          message: 'at least one slot is required',
        }),
      adopts: z
        .array(
          z
            .object({
              source: z
                .object({
                  group: nonEmptyString,
                  kinds: z.array(AuthoredDocKindSchema).min(1).optional(),
                  packages: z.literal('all').optional(),
                })
                .strict(),
              into: nonEmptyString,
              groupBy: z.literal('kind').optional(),
            })
            .strict(),
        )
        .optional(),
      blocks: z.array(NamespaceContentBlockSchema).optional(),
    })
    .strict()
    .superRefine((doc, context) => {
      const slots = new Set(Object.keys(doc.slots));
      doc.adopts?.forEach((rule, index) => {
        const slot = doc.slots[rule.into];
        if (slot == null) {
          context.addIssue({
            code: 'custom',
            path: ['adopts', index, 'into'],
            message: `must name a declared slot; received "${rule.into}"`,
          });
          return;
        }
        /** @type {AuthoredDocKind[]} */
        const adoptedKinds =
          rule.groupBy === 'kind' ? ['namespace'] : (rule.source.kinds ?? []);
        adoptedKinds.forEach(kind => {
          if (!slot.accepts.kinds.includes(kind)) {
            context.addIssue({
              code: 'custom',
              path: ['adopts', index, 'into'],
              message: `slot "${rule.into}" does not accept adopted kind "${kind}"`,
            });
          }
        });
      });
      doc.blocks?.forEach((block, index) => {
        if (block.type === 'collection' && !slots.has(block.source.slot)) {
          context.addIssue({
            code: 'custom',
            path: ['blocks', index, 'source', 'slot'],
            message: `must name a declared slot; received "${block.source.slot}"`,
          });
        }
      });
    });

  /**
   * @typedef {import('../_shared/contract.js').Expect<
   *   import('../_shared/contract.js').Equal<
   *     z.infer<typeof NamespaceDocKindSchema>,
   *     NamespaceDoc
   *   >
   * >} _NamespaceDocDriftLock
   */

  // Legacy loose format stays permissive for backward compatibility.
  const LegacyBaseDocSchema = z.object({
    ...AuthoredDocGraphFields,
    name: z.string().min(1, 'name is required'),
    displayName: z.string().optional(),
    description: z.string().optional(),
    group: z.string().optional(),
    category: z.string().optional(),
    keywords: z.array(z.string()).optional(),
    isHiddenFromOverview: z.boolean().optional(),
    hidden: z.boolean().optional(),
    hiddenComponents: z.array(z.string()).optional(),
    usage: z.unknown().optional(),
    playground: z.unknown().optional(),
    theming: z.unknown().optional(),
    examples: z.array(z.unknown()).optional(),
    showcase: z.unknown().optional(),
    parent: z.string().optional(),
    relatedDocs: z.array(z.string()).optional(),
    relatedComponents: z.array(z.string()).optional(),
    relatedHooks: z.array(z.string()).optional(),
  });

  /**
   * An unstamped reference doc whose sections `sectionSchema` checks.
   * @template {z.ZodType<{id?: string}>} T
   * @param {T} sectionSchema
   */
  const legacyReferenceDoc = sectionSchema =>
    LegacyBaseDocSchema.extend({
      title: nonEmptyString,
      description: z.string(),
      // As on the stamped schema: search terms for the whole topic.
      keywords: z.array(z.string()).optional(),
      sections: z.array(sectionSchema).min(1),
      replaces: nonEmptyString.optional(),
      extends: nonEmptyString.optional(),
      tokenCategory: z.string().optional(),
      // The skill's own rules are checked where skills are gathered
      // (authoring/doctypes/reference/skill.mjs), so a skill that breaks one
      // is left out while the doc still loads; any value is accepted here,
      // and skillProblem reports a wrong shape.
      skill: /** @type {z.ZodType<{name: string, description: string}>} */ (
        z.custom(() => true)
      ).optional(),
      searchable: z.literal(true).optional(),
    })
      .passthrough()
      .superRefine((doc, context) => {
        if (doc.replaces != null && doc.extends != null) {
          context.addIssue({
            code: 'custom',
            path: ['extends'],
            message: 'declares both `replaces` and `extends`; choose one',
          });
        }
        const sectionIds = new Set();
        doc.sections.forEach((section, index) => {
          if (section.id == null) return;
          if (sectionIds.has(section.id)) {
            context.addIssue({
              code: 'custom',
              path: ['sections', index, 'id'],
              message: `duplicate section id "${section.id}"`,
            });
          }
          sectionIds.add(section.id);
        });
      });

  const LegacyReferenceDocSchema = legacyReferenceDoc(ReferenceSectionSchema);

  const LegacySingleComponentDocSchema = LegacyBaseDocSchema.extend({
    props: z.array(PropSchema),
    deprecated: ComponentDeprecationSchema.optional(),
  }).passthrough();

  const LegacyMultiComponentDocSchema = LegacyBaseDocSchema.extend({
    components: z.array(z.unknown()),
    deprecated: ComponentDeprecationSchema.optional(),
  }).passthrough();

  const LegacyHookDocSchema = LegacyBaseDocSchema.extend({
    params: z.array(ParamSchema),
    returns: z.array(ReturnSchema),
  }).passthrough();

  const LegacySubComponentDocSchema = LegacyBaseDocSchema.extend({
    subComponentOf: z.string().min(1, 'subComponentOf is required'),
    description: z.string(),
    props: z.array(PropSchema),
    deprecated: ComponentDeprecationSchema.optional(),
  }).passthrough();

  /** The permissive legacy union (sub-component, hook, multi, single, then reference). */
  const LegacyDocSchema = z.union([
    LegacySubComponentDocSchema,
    LegacyHookDocSchema,
    LegacyMultiComponentDocSchema,
    LegacySingleComponentDocSchema,
    LegacyReferenceDocSchema,
  ]);

  /** The legacy union for a doc the CLI ships: a reference doc's sections may hold images. */
  const CliLegacyDocSchema = z.union([
    LegacySubComponentDocSchema,
    LegacyHookDocSchema,
    LegacyMultiComponentDocSchema,
    LegacySingleComponentDocSchema,
    legacyReferenceDoc(CliReferenceSectionSchema),
  ]);

  return {
    AuthoredDocKindSchema,
    AuthoredDocGraphFields,
    ReferenceContentBlockSchema,
    GraphContentBlockSchema,
    SectionContentBlockSchema,
    NamespaceContentBlockSchema,
    DocExampleKindsSchema,
    ComponentDocKindSchema,
    FunctionDocKindSchema,
    GenericDocKindSchema,
    CliGenericDocKindSchema,
    SchemaDocKindSchema,
    CommandDocKindSchema,
    EnumDocKindSchema,
    NamespaceDocKindSchema,
    LegacyDocSchema,
    CliLegacyDocSchema,
  };
}

/** @type {ReturnType<typeof buildDocSchemas> | undefined} */
let builtDocSchemas;

/**
 * The sealed schemas. They are built when a doc is first parsed, not when
 * this module loads: a read whose docs all have a stored or kept parse
 * parses nothing, so it builds none of them.
 * @returns {ReturnType<typeof buildDocSchemas>}
 */
export function docSchemas() {
  return (builtDocSchemas ??= buildDocSchemas());
}
