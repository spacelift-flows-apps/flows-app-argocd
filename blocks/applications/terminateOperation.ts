import { AppBlock, events } from "@slflows/sdk/v1";
import { clientFromAppConfig } from "../../lib/argocdClient.ts";
import { suggestApplicationNames } from "../../lib/suggestApps.ts";

export const terminateOperation: AppBlock = {
  name: "Terminate Operation",
  description:
    "Cancels the currently running operation on an ArgoCD application.",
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
      },
      onEvent: async (input) => {
        const cfg = input.event.inputConfig;
        const name = cfg.name as string;
        const client = clientFromAppConfig(input.app.config);
        await client.delete<unknown>(
          `/api/v1/applications/${encodeURIComponent(name)}/operation`,
        );
        await events.emit({ name, terminated: true });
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
          terminated: { type: "boolean" },
        },
        required: ["name", "terminated"],
        additionalProperties: false,
      },
    },
  },
};
