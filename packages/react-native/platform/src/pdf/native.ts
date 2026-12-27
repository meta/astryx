// Copyright (c) Meta Platforms, Inc. and affiliates.

// The pdf package's native handles everywhere without them (web, Jest without a binary): none. The iOS and Android
// files pick the codegen spec.
import type {PdfHandles} from './handles';

export const native: PdfHandles = {pdfModule: null};
