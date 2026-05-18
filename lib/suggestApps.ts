import memoizee from "memoizee";
import { ArgoCDClient } from "./argocdClient.ts";
import type { Application, ApplicationList } from "./argocdTypes.ts";
import type { SuggestValuesInput, SuggestValuesOutput } from "@slflows/sdk/v1";
import { readAppConfig } from "./argocdClient.ts";

interface ProjectListItem {
  metadata?: { name?: string };
  spec?: { description?: string };
}
interface ProjectList {
  items?: ProjectListItem[];
}

const fetchApplicationList = async (
  serverUrl: string,
  authToken: string,
  insecureTLS: boolean,
): Promise<ApplicationList> => {
  const client = new ArgoCDClient({ serverUrl, authToken, insecureTLS });
  return client.get<ApplicationList>("/api/v1/applications");
};

const fetchProjectList = async (
  serverUrl: string,
  authToken: string,
  insecureTLS: boolean,
): Promise<ProjectList> => {
  const client = new ArgoCDClient({ serverUrl, authToken, insecureTLS });
  return client.get<ProjectList>("/api/v1/projects");
};

const fetchApplication = async (
  serverUrl: string,
  authToken: string,
  insecureTLS: boolean,
  name: string,
): Promise<Application> => {
  const client = new ArgoCDClient({ serverUrl, authToken, insecureTLS });
  return client.get<Application>(
    `/api/v1/applications/${encodeURIComponent(name)}`,
  );
};

const memoizedFetchApplications = memoizee(fetchApplicationList, {
  maxAge: 60_000,
  promise: true,
  primitive: true,
  normalizer: (args) => `${args[0]}|${args[1].slice(0, 8)}|${args[2]}`,
});

const memoizedFetchProjects = memoizee(fetchProjectList, {
  maxAge: 60_000,
  promise: true,
  primitive: true,
  normalizer: (args) => `${args[0]}|${args[1].slice(0, 8)}|${args[2]}`,
});

const memoizedFetchApplication = memoizee(fetchApplication, {
  maxAge: 30_000,
  promise: true,
  primitive: true,
  normalizer: (args) =>
    `${args[0]}|${args[1].slice(0, 8)}|${args[2]}|${args[3]}`,
});

const filterBySearch = <T>(
  items: T[],
  search: string,
  getLabel: (item: T) => string,
): T[] => {
  if (!search) return items;
  const lower = search.toLowerCase();
  return items.filter((i) => getLabel(i).toLowerCase().includes(lower));
};

/**
 * suggestValues function for the `name` field on Application-scoped blocks.
 */
export const suggestApplicationNames = async (
  input: SuggestValuesInput,
): Promise<SuggestValuesOutput> => {
  const cfg = readAppConfig(input.app.config);
  const list = await memoizedFetchApplications(
    cfg.serverUrl,
    cfg.authToken,
    cfg.insecureTLS,
  );
  const items = list.items ?? [];
  const filtered = filterBySearch(
    items,
    input.searchPhrase ?? "",
    (a) => a.metadata?.name ?? "",
  );

  return {
    suggestedValues: filtered.slice(0, 50).map((a) => ({
      label: a.metadata?.name ?? "<unnamed>",
      value: a.metadata?.name ?? "",
    })),
  };
};

/**
 * suggestValues function for any `project` field. Returns ArgoCD project names.
 */
export const suggestProjectNames = async (
  input: SuggestValuesInput,
): Promise<SuggestValuesOutput> => {
  const cfg = readAppConfig(input.app.config);
  const list = await memoizedFetchProjects(
    cfg.serverUrl,
    cfg.authToken,
    cfg.insecureTLS,
  );
  const items = list.items ?? [];
  const filtered = filterBySearch(
    items,
    input.searchPhrase ?? "",
    (p) => p.metadata?.name ?? "",
  );

  return {
    suggestedValues: filtered.slice(0, 50).map((p) => {
      const name = p.metadata?.name ?? "<unnamed>";
      const description = p.spec?.description;
      return description
        ? { label: name, value: name, description }
        : { label: name, value: name };
    }),
  };
};

const formatDeployedAt = (raw: unknown): string => {
  if (typeof raw !== "string" || !raw) return "";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  // Compact, sortable, no seconds.
  return d.toISOString().slice(0, 16).replace("T", " ");
};

/**
 * suggestValues function for the `id` field on the rollback block. Reads the
 * sibling `name` static input, fetches the application's revision history, and
 * returns each entry with a label like:
 *   "#42 — abc1234 (2026-05-12 10:15)"
 * If the user hasn't set a static Application Name, returns a guidance message.
 */
export const suggestRollbackHistoryIds = async (
  input: SuggestValuesInput,
): Promise<SuggestValuesOutput> => {
  const name = input.staticInputConfig?.name;
  if (typeof name !== "string" || name.length === 0) {
    return {
      suggestedValues: [],
      message:
        "Set a static Application Name first to see this application's revision history.",
    };
  }

  const cfg = readAppConfig(input.app.config);
  const app = await memoizedFetchApplication(
    cfg.serverUrl,
    cfg.authToken,
    cfg.insecureTLS,
    name,
  );

  const history = app.status?.history ?? [];
  // Newest first.
  const ordered = [...history].sort((a, b) => {
    const ad = typeof a.deployedAt === "string" ? Date.parse(a.deployedAt) : 0;
    const bd = typeof b.deployedAt === "string" ? Date.parse(b.deployedAt) : 0;
    return bd - ad;
  });

  const search = input.searchPhrase?.toLowerCase() ?? "";
  const filtered = ordered.filter((h) => {
    if (!search) return true;
    const hay = `${h.id ?? ""} ${h.revision ?? ""}`.toLowerCase();
    return hay.includes(search);
  });

  return {
    suggestedValues: filtered.slice(0, 50).map((h) => {
      const id = typeof h.id === "number" ? h.id : 0;
      const revision =
        typeof h.revision === "string" ? h.revision.slice(0, 7) : "";
      const at = formatDeployedAt(h.deployedAt);
      const labelBits = [`#${id}`, revision, at && `(${at})`].filter(Boolean);
      return {
        label: labelBits.join(" — "),
        value: id,
      };
    }),
  };
};
