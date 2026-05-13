#!/usr/bin/env node
/**
 * Generates lib/argocdSchemas.ts from the ArgoCD swagger.json.
 *
 * Resolves all $refs inline so the produced schemas are usable in Flows block
 * input/output type fields (which accept JSON Schema but not $ref). Breaks
 * recursive cycles with `{ type: "object", additionalProperties: true }`.
 *
 * Usage (either a URL or a local file path):
 *   npm run generate-schemas -- http://argocd.example.com:8090/swagger.json
 *   npm run generate-schemas -- /tmp/argocd-swagger.json
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve as resolvePath } from "node:path";
import { fileURLToPath } from "node:url";

/** @type {ReadonlyArray<readonly [string, string]>} */
const TARGETS = [
  ["application", "v1alpha1Application"],
  ["applicationList", "v1alpha1ApplicationList"],
  ["applicationSpec", "v1alpha1ApplicationSpec"],
  ["applicationSource", "v1alpha1ApplicationSource"],
  ["applicationDestination", "v1alpha1ApplicationDestination"],
  ["applicationSyncRequest", "applicationApplicationSyncRequest"],
  ["applicationRollbackRequest", "applicationApplicationRollbackRequest"],
  ["applicationPatchRequest", "applicationApplicationPatchRequest"],
  ["applicationOperationResponse", "applicationApplicationResponse"],
  ["applicationTree", "v1alpha1ApplicationTree"],
  ["applicationManifestResponse", "repositoryManifestResponse"],
  ["syncOperationResource", "v1alpha1SyncOperationResource"],
  ["sessionUserInfo", "sessionGetUserInfoResponse"],
  ["versionMessage", "versionVersionMessage"],
];

const KEEP_KEYS = new Set([
  "type",
  "title",
  "description",
  "properties",
  "items",
  "required",
  "enum",
  "default",
  "additionalProperties",
  "anyOf",
  "oneOf",
  "const",
]);

const DROP_KEYS = new Set([
  "format",
  "readOnly",
  "x-nullable",
  "example",
  "x-kubernetes-list-type",
  "x-kubernetes-patch-merge-key",
  "x-kubernetes-patch-strategy",
  "x-kubernetes-list-map-keys",
]);

const TYPE_MAP = {
  string: "string",
  number: "number",
  integer: "integer",
  boolean: "boolean",
  object: "object",
  array: "array",
  null: "null",
};

/**
 * Strip kubebuilder/protobuf/Go struct markers and squash whitespace.
 * ArgoCD's swagger descriptions come from doc comments on Go structs, so they
 * include lines like `+optional`, `+protobuf.options...`, `+kubebuilder:...`.
 * Useful when reading the Go source but noisy in the Flows UI.
 */
function cleanText(raw) {
  if (typeof raw !== "string") return raw;
  const lines = [];
  for (const line of raw.split("\n")) {
    const s = line.trim();
    if (!s) continue;
    if (s.startsWith("+")) continue;
    if (s.startsWith("// +")) continue;
    lines.push(s);
  }
  return lines.join(" ");
}

function resolve(node, defs, stack) {
  if (!node || typeof node !== "object" || Array.isArray(node)) return node;

  if ("$ref" in node) {
    const refName = String(node.$ref).split("/").pop();
    if (stack.includes(refName)) {
      return { type: "object", additionalProperties: true };
    }
    const target = defs[refName];
    if (!target) {
      return { type: "object", additionalProperties: true };
    }
    return resolve(target, defs, [...stack, refName]);
  }

  const out = {};
  for (const [key, val] of Object.entries(node)) {
    if (DROP_KEYS.has(key)) continue;

    if (key === "type") {
      const mapped = TYPE_MAP[val];
      if (mapped === undefined) continue;
      out.type = mapped;
    } else if (key === "properties") {
      const mapped = {};
      for (const [k, v] of Object.entries(val)) {
        mapped[k] = resolve(v, defs, stack);
      }
      out.properties = mapped;
    } else if (key === "items") {
      out.items = resolve(val, defs, stack);
    } else if (key === "additionalProperties") {
      if (val && typeof val === "object") {
        const resolved = resolve(val, defs, stack);
        // Flows JsonSchema only accepts `{ type: ... }` for the object form
        // of additionalProperties — collapse anything richer down to the bare
        // type, or fall back to `true` if no type.
        if (typeof resolved.type === "string") {
          out.additionalProperties = { type: resolved.type };
        } else {
          out.additionalProperties = true;
        }
      } else {
        out.additionalProperties = Boolean(val);
      }
    } else if (key === "anyOf" || key === "oneOf") {
      out[key] = val.map((v) => resolve(v, defs, stack));
    } else if (key === "title" || key === "description") {
      const cleaned = cleanText(val);
      if (cleaned) out[key] = cleaned;
    } else if (KEEP_KEYS.has(key)) {
      out[key] = val;
    }
    // else: silently drop unknown swagger-specific keys
  }

  // Collapse title into description when only one is meaningful, and drop
  // both when they're identical.
  if ("title" in out && !("description" in out)) {
    out.description = out.title;
    delete out.title;
  } else if ("title" in out && "description" in out) {
    if (out.title === out.description) delete out.title;
  }

  // If the node clearly describes an object (has properties) but no explicit
  // type, set it.
  if ("properties" in out && !("type" in out)) {
    out.type = "object";
  }

  // Default additionalProperties to true for objects without an explicit
  // setting — matches the skill guidance that extensible configs need it set
  // so the frontend type generator doesn't emit a strict TS shape.
  if (out.type === "object" && !("additionalProperties" in out)) {
    out.additionalProperties = true;
  }

  return out;
}

async function loadSwagger(source) {
  if (/^https?:\/\//.test(source)) {
    const res = await fetch(source);
    if (!res.ok) {
      throw new Error(
        `fetch ${source} failed: ${res.status} ${res.statusText}`,
      );
    }
    return res.json();
  }
  return JSON.parse(readFileSync(source, "utf8"));
}

const __filename = fileURLToPath(import.meta.url);
const OUT_PATH = resolvePath(dirname(__filename), "../lib/argocdSchemas.ts");

async function main() {
  const source = process.argv[2];
  if (!source) {
    console.error(
      "usage: generate-schemas.js <swagger-url-or-path>\n" +
        "  e.g. http://argocd.example.com:8090/swagger.json",
    );
    process.exit(1);
  }
  const swagger = await loadSwagger(source);
  const defs = swagger.definitions;

  const out = [];
  out.push(
    "// Generated from ArgoCD swagger.json. Do not edit by hand.",
    "// Regenerate via: npm run generate-schemas -- <swagger-url-or-path>",
    'import type { JsonSchema } from "@slflows/sdk/v1";',
    "",
  );

  for (const [exportName, defName] of TARGETS) {
    if (!defs[defName]) {
      console.error(`// MISSING: ${defName}`);
      continue;
    }
    const schema = resolve(defs[defName], defs, [defName]);
    const body = JSON.stringify(schema, null, 2);
    out.push(
      `export const ${exportName}Schema = ${body} as const satisfies JsonSchema;\n`,
    );
  }

  writeFileSync(OUT_PATH, out.join("\n"));
  console.error(`wrote ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
