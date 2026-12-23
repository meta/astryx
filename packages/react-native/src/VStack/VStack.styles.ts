// Copyright (c) Meta Platforms, Inc. and affiliates.

// VStack draws through the shared stack engine (Stack/internal/StackFrame.tsx), whose spacing tables live in
// Stack.styles.ts; this file names them for VStack so every component keeps the same file set.
export {useStackStyles as useVStackStyles} from '../Stack/Stack.styles';
