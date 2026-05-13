import { AppBlock, events } from "@slflows/sdk/v1";
import { clientFromAppConfig } from "../../lib/argocdClient.ts";
import type { ApplicationManifestQueryWithFilesWrapper } from "../../lib/argocdTypes.ts";
import { applicationManifestResponseSchema } from "../../lib/argocdSchemas.ts";
import {
  suggestApplicationNames,
  suggestProjectNames,
} from "../../lib/suggestApps.ts";

export const getApplicationManifests: AppBlock = {
  name: "Get Application Manifests",
  description:
    "Returns rendered manifests for an ArgoCD application at a given revision.",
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
        revision: {
          name: "Revision",
          description:
            "Optional revision to render. Defaults to the application's target revision.",
          type: "string",
          required: false,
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
        if (typeof cfg.revision === "string" && cfg.revision) {
          query.revision = cfg.revision;
        }
        if (typeof cfg.project === "string" && cfg.project) {
          query.project = cfg.project;
        }
        if (typeof cfg.appNamespace === "string" && cfg.appNamespace) {
          query.appNamespace = cfg.appNamespace;
        }
        const client = clientFromAppConfig(input.app.config);
        const result =
          await client.get<ApplicationManifestQueryWithFilesWrapper>(
            `/api/v1/applications/${encodeURIComponent(name)}/manifests`,
            query,
          );
        await events.emit(result);
      },
    },
  },

  outputs: {
    default: {
      name: "Manifests",
      default: true,
      type: applicationManifestResponseSchema,
    },
  },
};
