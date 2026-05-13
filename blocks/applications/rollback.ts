import { AppBlock, events } from "@slflows/sdk/v1";
import { clientFromAppConfig } from "../../lib/argocdClient.ts";
import type {
  Application,
  ApplicationRollbackRequest,
} from "../../lib/argocdTypes.ts";
import { applicationSchema } from "../../lib/argocdSchemas.ts";
import {
  suggestApplicationNames,
  suggestProjectNames,
  suggestRollbackHistoryIds,
} from "../../lib/suggestApps.ts";

export const rollbackApplication: AppBlock = {
  name: "Rollback Application",
  description:
    "Rolls an ArgoCD application back to a previous revision history entry.",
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
        id: {
          name: "History ID",
          description:
            "The numeric history entry ID to roll back to (from app.status.history).",
          type: "number",
          required: true,
          suggestValues: suggestRollbackHistoryIds,
        },
        prune: {
          name: "Prune",
          type: "boolean",
          required: false,
          default: false,
        },
        dryRun: {
          name: "Dry Run",
          type: "boolean",
          required: false,
          default: false,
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
        const id = cfg.id as number;
        const body: ApplicationRollbackRequest = { name, id };
        if (typeof cfg.prune === "boolean") body.prune = cfg.prune;
        if (typeof cfg.dryRun === "boolean") body.dryRun = cfg.dryRun;
        if (typeof cfg.project === "string" && cfg.project) {
          body.project = cfg.project;
        }
        if (typeof cfg.appNamespace === "string" && cfg.appNamespace) {
          body.appNamespace = cfg.appNamespace;
        }

        const client = clientFromAppConfig(input.app.config);
        const result = await client.post<
          Application,
          ApplicationRollbackRequest
        >(`/api/v1/applications/${encodeURIComponent(name)}/rollback`, body);
        await events.emit(result);
      },
    },
  },

  outputs: {
    default: {
      name: "Application",
      description: "The Application object after rollback was triggered.",
      default: true,
      type: applicationSchema,
    },
  },
};
