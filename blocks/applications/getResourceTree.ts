import { AppBlock, events } from "@slflows/sdk/v1";
import { clientFromAppConfig } from "../../lib/argocdClient.ts";
import type { ApplicationResourceTree } from "../../lib/argocdTypes.ts";
import { applicationTreeSchema } from "../../lib/argocdSchemas.ts";
import {
  suggestApplicationNames,
  suggestProjectNames,
} from "../../lib/suggestApps.ts";

export const getApplicationResourceTree: AppBlock = {
  name: "Get Application Resource Tree",
  description:
    "Returns the live resource tree (managed Kubernetes resources) for an application.",
  category: "Applications",

  inputs: {
    default: {
      config: {
        name: {
          name: "Application Name",
          type: "string",
          required: true,
          suggestValues: suggestApplicationNames,
        },
        project: {
          name: "Project",
          type: "string",
          required: false,
          suggestValues: suggestProjectNames,
        },
        appNamespace: {
          name: "App Namespace",
          type: "string",
          required: false,
        },
      },
      onEvent: async (input) => {
        const cfg = input.event.inputConfig;
        const name = cfg.name as string;
        const query: Record<string, string | undefined> = {};
        if (typeof cfg.project === "string" && cfg.project) {
          query.project = cfg.project;
        }
        if (typeof cfg.appNamespace === "string" && cfg.appNamespace) {
          query.appNamespace = cfg.appNamespace;
        }
        const client = clientFromAppConfig(input.app.config);
        const result = await client.get<ApplicationResourceTree>(
          `/api/v1/applications/${encodeURIComponent(name)}/resource-tree`,
          query,
        );
        await events.emit(result);
      },
    },
  },

  outputs: {
    default: {
      name: "Resource Tree",
      default: true,
      type: applicationTreeSchema,
    },
  },
};
