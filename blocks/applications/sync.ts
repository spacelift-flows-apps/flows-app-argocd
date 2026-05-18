import { AppBlock, events } from "@slflows/sdk/v1";
import { clientFromAppConfig } from "../../lib/argocdClient.ts";
import type {
  Application,
  ApplicationSyncRequest,
  SyncOperationResource,
} from "../../lib/argocdTypes.ts";
import {
  applicationSchema,
  syncOperationResourceSchema,
} from "../../lib/argocdSchemas.ts";
import {
  suggestApplicationNames,
  suggestProjectNames,
} from "../../lib/suggestApps.ts";

export const syncApplication: AppBlock = {
  name: "Sync Application",
  description: "Triggers a sync of the named ArgoCD application.",
  category: "Applications",

  inputs: {
    default: {
      config: {
        name: {
          name: "Application Name",
          description: "Name of the ArgoCD application to sync.",
          type: "string",
          required: true,
          suggestValues: suggestApplicationNames,
        },
        appNamespace: {
          name: "App Namespace",
          description:
            "Namespace of the Application resource (multi-tenant ArgoCD).",
          type: "string",
          required: false,
        },
        project: {
          name: "Project",
          description: "Project the Application belongs to.",
          type: "string",
          required: false,
          suggestValues: suggestProjectNames,
        },
        revision: {
          name: "Revision",
          description:
            "Git revision (commit/tag/branch) or chart version to sync to.",
          type: "string",
          required: false,
        },
        prune: {
          name: "Prune",
          description: "Delete resources that are no longer tracked.",
          type: "boolean",
          required: false,
          default: false,
        },
        dryRun: {
          name: "Dry Run",
          description: "Preview the sync without making changes.",
          type: "boolean",
          required: false,
          default: false,
        },
        resources: {
          name: "Resources",
          description:
            "Optional subset of resources to sync. Each item: { kind, name, namespace?, group? }.",
          type: {
            type: "array",
            items: syncOperationResourceSchema,
          },
          required: false,
        },
      },
      onEvent: async (input) => {
        const cfg = input.event.inputConfig;
        const body: ApplicationSyncRequest = {
          name: cfg.name as string,
        };
        if (typeof cfg.appNamespace === "string" && cfg.appNamespace) {
          body.appNamespace = cfg.appNamespace;
        }
        if (typeof cfg.project === "string" && cfg.project) {
          body.project = cfg.project;
        }
        if (typeof cfg.revision === "string" && cfg.revision) {
          body.revision = cfg.revision;
        }
        if (typeof cfg.prune === "boolean") body.prune = cfg.prune;
        if (typeof cfg.dryRun === "boolean") body.dryRun = cfg.dryRun;
        if (Array.isArray(cfg.resources) && cfg.resources.length > 0) {
          body.resources = cfg.resources as SyncOperationResource[];
        }

        const client = clientFromAppConfig(input.app.config);
        const result = await client.post<Application, ApplicationSyncRequest>(
          `/api/v1/applications/${encodeURIComponent(body.name)}/sync`,
          body,
        );
        await events.emit(result);
      },
    },
  },

  outputs: {
    default: {
      name: "Application",
      description: "The Application object after the sync request.",
      default: true,
      type: applicationSchema,
    },
  },
};
