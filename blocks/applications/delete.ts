import { AppBlock, events } from "@slflows/sdk/v1";
import { clientFromAppConfig } from "../../lib/argocdClient.ts";
import {
  suggestApplicationNames,
  suggestProjectNames,
} from "../../lib/suggestApps.ts";

export const deleteApplication: AppBlock = {
  name: "Delete Application",
  description: "Deletes an ArgoCD application.",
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
        cascade: {
          name: "Cascade",
          description: "Cascade deletion to managed resources.",
          type: "boolean",
          required: false,
          default: true,
        },
        propagationPolicy: {
          name: "Propagation Policy",
          description:
            "How to propagate the deletion (e.g. 'foreground', 'background', 'orphan').",
          type: {
            type: "string",
            enum: ["foreground", "background", "orphan"],
          },
          required: false,
        },
        appNamespace: {
          name: "App Namespace",
          type: "string",
          required: false,
        },
        project: {
          name: "Project",
          type: "string",
          required: false,
          suggestValues: suggestProjectNames,
        },
      },
      onEvent: async (input) => {
        const cfg = input.event.inputConfig;
        const name = cfg.name as string;
        const query: Record<string, string | undefined> = {};
        if (typeof cfg.cascade === "boolean")
          query.cascade = String(cfg.cascade);
        if (
          typeof cfg.propagationPolicy === "string" &&
          cfg.propagationPolicy
        ) {
          query.propagationPolicy = cfg.propagationPolicy;
        }
        if (typeof cfg.appNamespace === "string" && cfg.appNamespace) {
          query.appNamespace = cfg.appNamespace;
        }
        if (typeof cfg.project === "string" && cfg.project) {
          query.project = cfg.project;
        }
        const client = clientFromAppConfig(input.app.config);
        await client.delete<unknown>(
          `/api/v1/applications/${encodeURIComponent(name)}`,
          query,
        );
        await events.emit({ name, deleted: true });
      },
    },
  },

  outputs: {
    default: {
      name: "Result",
      description: "Confirmation that the delete was accepted.",
      default: true,
      type: {
        type: "object",
        properties: {
          name: { type: "string" },
          deleted: { type: "boolean" },
        },
        required: ["name", "deleted"],
        additionalProperties: false,
      },
    },
  },
};
