// Copyright (c) Meta Platforms, Inc. and affiliates.

// HStack draws through the shared stack engine (Stack/internal/StackFrame.tsx), whose spacing tables live in
// Stack.styles.ts; this file names them for HStack so every component keeps the same file set.
export {useStackStyles as useHStackStyles} from '../Stack/Stack.styles';
