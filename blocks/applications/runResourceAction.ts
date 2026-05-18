import { AppBlock, events } from "@slflows/sdk/v1";
import { clientFromAppConfig } from "../../lib/argocdClient.ts";
import {
  suggestApplicationNames,
  suggestProjectNames,
} from "../../lib/suggestApps.ts";

export const runResourceAction: AppBlock = {
  name: "Run Resource Action",
  description:
    "Runs a named action against a managed resource of an ArgoCD application (e.g. restart a Deployment).",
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
        action: {
          name: "Action",
          description: "Name of the action to run (e.g. 'restart').",
          type: "string",
          required: true,
        },
        kind: {
          name: "Resource Kind",
          description:
            "Kubernetes Kind of the target resource (e.g. 'Deployment').",
          type: "string",
          required: true,
        },
        resourceName: {
          name: "Resource Name",
          type: "string",
          required: true,
        },
        namespace: {
          name: "Resource Namespace",
          type: "string",
          required: false,
        },
        group: {
          name: "API Group",
          description:
            "Kubernetes API group of the resource. Empty for core resources.",
          type: "string",
          required: false,
        },
        version: {
          name: "API Version",
          description: "Kubernetes API version (e.g. 'v1', 'apps/v1').",
          type: "string",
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
        const action = cfg.action as string;

        const query: Record<string, string | undefined> = {
          kind: cfg.kind as string,
          resourceName: cfg.resourceName as string,
        };
        if (typeof cfg.namespace === "string" && cfg.namespace) {
          query.namespace = cfg.namespace;
        }
        if (typeof cfg.group === "string" && cfg.group) {
          query.group = cfg.group;
        }
        if (typeof cfg.version === "string" && cfg.version) {
          query.version = cfg.version;
        }
        if (typeof cfg.appNamespace === "string" && cfg.appNamespace) {
          query.appNamespace = cfg.appNamespace;
        }
        if (typeof cfg.project === "string" && cfg.project) {
          query.project = cfg.project;
        }

        const client = clientFromAppConfig(input.app.config);
        // The OpenAPI spec types the body as a raw string; ArgoCD expects the
        // action name JSON-encoded as the request body.
        await client.post<unknown, string>(
          `/api/v1/applications/${encodeURIComponent(name)}/resource/actions`,
          action,
          query,
        );
        await events.emit({ name, action, success: true });
      },
    },
  },

  outputs: {
    default: {
      name: "Result",
      default: true,
      type: {
        type: "object",
        properties: {
          name: { type: "string" },
          action: { type: "string" },
          success: { type: "boolean" },
        },
        required: ["name", "action", "success"],
        additionalProperties: false,
      },
    },
  },
};
