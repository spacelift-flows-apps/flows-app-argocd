import { AppBlock, events } from "@slflows/sdk/v1";
import { clientFromAppConfig } from "../../lib/argocdClient.ts";

const ALLOWED_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const;
type Method = (typeof ALLOWED_METHODS)[number];

const isMethod = (s: string): s is Method =>
  (ALLOWED_METHODS as ReadonlyArray<string>).includes(s);

const coerceQuery = (
  raw: unknown,
): Record<string, string | string[] | undefined> => {
  if (raw === undefined || raw === null) return {};
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("query must be an object of string or string[] values");
  }
  const out: Record<string, string | string[] | undefined> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (v === undefined || v === null) continue;
    if (
      typeof v === "string" ||
      typeof v === "number" ||
      typeof v === "boolean"
    ) {
      out[k] = String(v);
    } else if (Array.isArray(v)) {
      out[k] = v.map((x) => String(x));
    } else {
      throw new Error(
        `query value for "${k}" must be a primitive or array of primitives`,
      );
    }
  }
  return out;
};

export const makeApiRequest: AppBlock = {
  name: "Make API Request",
  description:
    "Escape hatch: send any authenticated request to the ArgoCD API. The Bearer token is injected automatically.",
  category: "API",

  inputs: {
    default: {
      config: {
        method: {
          name: "HTTP Method",
          type: {
            type: "string",
            enum: ["GET", "POST", "PUT", "PATCH", "DELETE"],
          },
          required: true,
          default: "GET",
        },
        path: {
          name: "Path",
          description:
            "API path starting with `/api/v1/...` (e.g. `/api/v1/applications`).",
          type: "string",
          required: true,
        },
        query: {
          name: "Query",
          description:
            "Object of query string parameters. Values may be strings or arrays of strings.",
          type: { type: "object", additionalProperties: true },
          required: false,
        },
        body: {
          name: "Body",
          description:
            "JSON-serializable request body. Ignored for GET/DELETE.",
          type: { type: "object", additionalProperties: true },
          required: false,
        },
      },
      onEvent: async (input) => {
        const cfg = input.event.inputConfig;
        const methodRaw =
          typeof cfg.method === "string" ? cfg.method.toUpperCase() : "GET";
        if (!isMethod(methodRaw)) {
          throw new Error(`Unsupported HTTP method: ${methodRaw}`);
        }
        const path = cfg.path;
        if (typeof path !== "string" || path.length === 0) {
          throw new Error("path is required");
        }

        const query = coerceQuery(cfg.query);
        const body =
          methodRaw === "GET" || methodRaw === "DELETE" ? undefined : cfg.body;

        const client = clientFromAppConfig(input.app.config);
        const result = await client.raw(methodRaw, path, query, body);
        await events.emit(result);
      },
    },
  },

  outputs: {
    default: {
      name: "Response",
      description: "Raw response with status, headers, and parsed body.",
      default: true,
      type: {
        type: "object",
        properties: {
          status: { type: "number" },
          headers: { type: "object", additionalProperties: { type: "string" } },
          body: {},
        },
        required: ["status", "headers"],
        additionalProperties: false,
      },
    },
  },
};
