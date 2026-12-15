// Copyright (c) Meta Platforms, Inc. and affiliates.

// The pdf package's native handles on Android: the PDF module (a page as a picture file).
import pdfModule from '../specs/pdf/NativeAstryxPdfModule';
import type {PdfHandles} from './handles';

export const native: PdfHandles = {pdfModule: pdfModule ?? null};
