import { AppBlock, events, JsonSchema } from "@slflows/sdk/v1";
import { clientFromAppConfig } from "../../lib/argocdClient.ts";
import type { Application } from "../../lib/argocdTypes.ts";
import { applicationSchema } from "../../lib/argocdSchemas.ts";

// On create, status and operation are server-managed — anything the user
// supplies for them is ignored. Strip them from the input schema so they
// don't appear in the block config UI.
const {
  status: _status,
  operation: _operation,
  ...inputProps
} = applicationSchema.properties;
const applicationInputSchema: JsonSchema = {
  ...applicationSchema,
  properties: inputProps,
};

export const createApplication: AppBlock = {
  name: "Create Application",
  description:
    "Creates a new ArgoCD application from a full Application object.",
  category: "Applications",

  inputs: {
    default: {
      config: {
        application: {
          name: "Application",
          description: "Application object with metadata and spec.",
          type: applicationInputSchema,
          required: true,
        },
        upsert: {
          name: "Upsert",
          description:
            "If an application with the same name exists, update it instead of failing.",
          type: "boolean",
          required: false,
          default: false,
        },
        validate: {
          name: "Validate",
          description: "Validate the application spec before creating.",
          type: "boolean",
          required: false,
          default: true,
        },
      },
      onEvent: async (input) => {
        const cfg = input.event.inputConfig;
        const body = cfg.application as Application;
        const query: Record<string, string | undefined> = {};
        if (typeof cfg.upsert === "boolean") query.upsert = String(cfg.upsert);
        if (typeof cfg.validate === "boolean")
          query.validate = String(cfg.validate);

        const client = clientFromAppConfig(input.app.config);
        const result = await client.post<Application, Application>(
          "/api/v1/applications",
          body,
          query,
        );
        await events.emit(result);
      },
    },
  },

  outputs: {
    default: {
      name: "Application",
      description: "The created Application resource.",
      default: true,
      type: applicationSchema,
    },
  },
};
