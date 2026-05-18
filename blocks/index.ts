import { applicationBlocks } from "./applications/index.ts";
import { apiBlocks } from "./api/index.ts";

export const blocks = {
  ...applicationBlocks,
  ...apiBlocks,
} as const;
