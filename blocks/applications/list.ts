import { AppBlock, events } from "@slflows/sdk/v1";
import { clientFromAppConfig } from "../../lib/argocdClient.ts";
import type { ApplicationList } from "../../lib/argocdTypes.ts";
import { applicationListSchema } from "../../lib/argocdSchemas.ts";
import { suggestProjectNames } from "../../lib/suggestApps.ts";

export const listApplications: AppBlock = {
  name: "List Applications",
  description:
    "Lists ArgoCD applications, optionally filtered by project or selector.",
  category: "Applications",

  inputs: {
    default: {
      config: {
        project: {
          name: "Project",
          description:
            "Filter to applications in this project. Repeat to allow multiple.",
          type: { type: "array", items: { type: "string" } },
          required: false,
          suggestValues: suggestProjectNames,
        },
        selector: {
          name: "Label Selector",
          description:
            "Kubernetes-style label selector (e.g. 'env=prod,team=platform').",
          type: "string",
          required: false,
        },
        name: {
          name: "Name Filter",
          description: "Filter by exact application name.",
          type: "string",
          required: false,
        },
      },
      onEvent: async (input) => {
        const cfg = input.event.inputConfig;
        const query: Record<string, string | string[] | undefined> = {};
        if (Array.isArray(cfg.project) && cfg.project.length > 0) {
          query.projects = cfg.project as string[];
        }
        if (typeof cfg.selector === "string" && cfg.selector) {
          query.selector = cfg.selector;
        }
        if (typeof cfg.name === "string" && cfg.name) {
          query.name = cfg.name;
        }
        const client = clientFromAppConfig(input.app.config);
        const result = await client.get<ApplicationList>(
          "/api/v1/applications",
          query,
        );
        await events.emit(result);
      },
    },
  },

  outputs: {
    default: {
      name: "Application List",
      description: "The list of matching applications.",
      default: true,
      type: applicationListSchema,
    },
  },
};
