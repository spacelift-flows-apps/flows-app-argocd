import { AppBlock, events } from "@slflows/sdk/v1";
import { clientFromAppConfig } from "../../lib/argocdClient.ts";
import type { Application, RefreshType } from "../../lib/argocdTypes.ts";
import { applicationSchema } from "../../lib/argocdSchemas.ts";
import {
  suggestApplicationNames,
  suggestProjectNames,
} from "../../lib/suggestApps.ts";

export const getApplication: AppBlock = {
  name: "Get Application",
  description: "Fetches a single ArgoCD application by name.",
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
          description: "Filter to applications in this project.",
          type: "string",
          required: false,
          suggestValues: suggestProjectNames,
        },
        appNamespace: {
          name: "App Namespace",
          type: "string",
          required: false,
        },
        refresh: {
          name: "Refresh",
          description:
            "Trigger a refresh of the application before returning. Leave blank to skip.",
          type: {
            type: "string",
            enum: ["normal", "hard"],
          },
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
        if (typeof cfg.refresh === "string" && cfg.refresh) {
          query.refresh = cfg.refresh as RefreshType;
        }
        const client = clientFromAppConfig(input.app.config);
        const result = await client.get<Application>(
          `/api/v1/applications/${encodeURIComponent(name)}`,
          query,
        );
        await events.emit(result);
      },
    },
  },

  outputs: {
    default: {
      name: "Application",
      description: "The Application resource.",
      default: true,
      type: applicationSchema,
    },
  },
};
