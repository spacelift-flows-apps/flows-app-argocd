import { syncApplication } from "./sync.ts";
import { getApplication } from "./get.ts";
import { listApplications } from "./list.ts";
import { createApplication } from "./create.ts";
import { deleteApplication } from "./delete.ts";
import { rollbackApplication } from "./rollback.ts";
import { patchApplication } from "./patch.ts";
import { terminateOperation } from "./terminateOperation.ts";
import { getApplicationManifests } from "./getManifests.ts";
import { getApplicationResourceTree } from "./getResourceTree.ts";
import { runResourceAction } from "./runResourceAction.ts";

export const applicationBlocks = {
  syncApplication,
  getApplication,
  listApplications,
  createApplication,
  deleteApplication,
  rollbackApplication,
  patchApplication,
  terminateOperation,
  getApplicationManifests,
  getApplicationResourceTree,
  runResourceAction,
} as const;

export {
  syncApplication,
  getApplication,
  listApplications,
  createApplication,
  deleteApplication,
  rollbackApplication,
  patchApplication,
  terminateOperation,
  getApplicationManifests,
  getApplicationResourceTree,
  runResourceAction,
};
