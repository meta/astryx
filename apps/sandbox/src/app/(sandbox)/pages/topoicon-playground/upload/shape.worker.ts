// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file shape.worker.ts
 * @input One `ShapeJob` per job
 * @output An `IconResult`
 * @position TopoIcon playground upload; the slow Lab steps of one icon
 */

import {shapeIcon} from './shapeIcon';
import {answerJobs} from './workerPool';

answerJobs(Promise.resolve(shapeIcon));
