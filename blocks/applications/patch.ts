import { AppBlock, events } from "@slflows/sdk/v1";
import { clientFromAppConfig } from "../../lib/argocdClient.ts";
import type {
  Application,
  ApplicationPatchRequest,
  PatchType,
} from "../../lib/argocdTypes.ts";
import { applicationSchema } from "../../lib/argocdSchemas.ts";
import {
  suggestApplicationNames,
  suggestProjectNames,
} from "../../lib/suggestApps.ts";

export const patchApplication: AppBlock = {
  name: "Patch Application",
  description: "Applies a JSON or merge patch to an ArgoCD application.",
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
        patch: {
          name: "Patch",
          description:
            "Raw patch document as a string (JSON Patch array or merge-patch object).",
          type: "string",
          required: true,
        },
        patchType: {
          name: "Patch Type",
          type: { type: "string", enum: ["json", "merge"] },
          required: true,
          default: "merge",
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
        const body: ApplicationPatchRequest = {
          name,
          patch: cfg.patch as string,
          patchType: cfg.patchType as PatchType,
        };
        if (typeof cfg.project === "string" && cfg.project) {
          body.project = cfg.project;
        }
        if (typeof cfg.appNamespace === "string" && cfg.appNamespace) {
          body.appNamespace = cfg.appNamespace;
        }

        const client = clientFromAppConfig(input.app.config);
        const result = await client.patch<Application, ApplicationPatchRequest>(
          `/api/v1/applications/${encodeURIComponent(name)}`,
          body,
        );
        await events.emit(result);
      },
    },
  },

  outputs: {
    default: {
      name: "Application",
      description: "The Application after patching.",
      default: true,
      type: applicationSchema,
    },
  },
};
