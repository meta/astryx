// Copyright (c) Meta Platforms, Inc. and affiliates.

/** The source with comments removed (string literals kept) and line endings normalised to LF. */
export function stripComments(text: string): string;
/** The source as its canonical token string (comments dropped, formatting ignored): what `specHash` is taken over. */
export function normalizeSpecSource(text: string): string;
/** The exported type and interface declarations, in source order, each normalised: what `typesHash` is taken over. */
export function exportedTypeDeclarations(text: string): string[];
/** `sha256:<64 lower-case hex>` of a string. */
export function hashOf(text: string): string;
/** The two hashes of one spec source: `specHash` over the whole normalised source, `typesHash` over its exported types. */
export function hashesOf(text: string): {specHash: string; typesHash: string};
