import { Agent, fetch as undiciFetch } from "undici";

export interface ArgoCDClientConfig {
  serverUrl: string;
  authToken: string;
  insecureTLS?: boolean;
}

export type QueryValue = string | number | boolean | string[] | undefined;
export type Query = Record<string, QueryValue>;

export interface RawResponse {
  status: number;
  headers: Record<string, string>;
  body: unknown;
}

export class ArgoCDError extends Error {
  readonly status: number;
  readonly path: string;
  readonly responseBody: unknown;

  constructor(
    status: number,
    path: string,
    message: string,
    responseBody: unknown,
  ) {
    super(`ArgoCD ${status} ${path}: ${message}`);
    this.name = "ArgoCDError";
    this.status = status;
    this.path = path;
    this.responseBody = responseBody;
  }
}

const trimTrailingSlash = (s: string): string => s.replace(/\/+$/, "");

const buildQueryString = (query?: Query): string => {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const v of value) params.append(key, String(v));
    } else {
      params.append(key, String(value));
    }
  }
  const s = params.toString();
  return s ? `?${s}` : "";
};

interface HeadersLike {
  forEach(cb: (value: string, key: string) => void): void;
}

const headersToObject = (headers: HeadersLike): Record<string, string> => {
  const out: Record<string, string> = {};
  headers.forEach((v, k) => {
    out[k] = v;
  });
  return out;
};

export class ArgoCDClient {
  private readonly baseUrl: string;
  private readonly authToken: string;
  private readonly dispatcher: Agent | undefined;

  constructor(config: ArgoCDClientConfig) {
    this.baseUrl = trimTrailingSlash(config.serverUrl);
    this.authToken = config.authToken;
    this.dispatcher = config.insecureTLS
      ? new Agent({ connect: { rejectUnauthorized: false } })
      : undefined;
  }

  async get<TResp>(path: string, query?: Query): Promise<TResp> {
    return this.request<TResp>("GET", path, query);
  }

  async post<TResp, TBody = unknown>(
    path: string,
    body?: TBody,
    query?: Query,
  ): Promise<TResp> {
    return this.request<TResp>("POST", path, query, body);
  }

  async put<TResp, TBody = unknown>(
    path: string,
    body?: TBody,
    query?: Query,
  ): Promise<TResp> {
    return this.request<TResp>("PUT", path, query, body);
  }

  async patch<TResp, TBody = unknown>(
    path: string,
    body?: TBody,
    query?: Query,
  ): Promise<TResp> {
    return this.request<TResp>("PATCH", path, query, body);
  }

  async delete<TResp>(path: string, query?: Query): Promise<TResp> {
    return this.request<TResp>("DELETE", path, query);
  }

  /**
   * Generic request used by the escape-hatch block. Returns status, headers,
   * and parsed body without throwing on non-2xx, so callers can inspect.
   */
  async raw(
    method: string,
    path: string,
    query?: Query,
    body?: unknown,
  ): Promise<RawResponse> {
    const url = `${this.baseUrl}${path.startsWith("/") ? "" : "/"}${path}${buildQueryString(query)}`;
    const init: Parameters<typeof undiciFetch>[1] = {
      method,
      headers: this.buildHeaders(body !== undefined),
      dispatcher: this.dispatcher,
    };
    if (body !== undefined) init.body = JSON.stringify(body);

    const res = await undiciFetch(url, init);
    const text = await res.text();
    const parsed = parseJsonOrText(text);
    return {
      status: res.status,
      headers: headersToObject(res.headers),
      body: parsed,
    };
  }

  private buildHeaders(_hasBody: boolean): Record<string, string> {
    // ArgoCD's grpc-gateway requires Content-Type on every request, even
    // body-less DELETEs (otherwise it returns 415 "Invalid content type").
    return {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.authToken}`,
    };
  }

  private async request<TResp>(
    method: string,
    path: string,
    query?: Query,
    body?: unknown,
  ): Promise<TResp> {
    const url = `${this.baseUrl}${path.startsWith("/") ? "" : "/"}${path}${buildQueryString(query)}`;
    const init: Parameters<typeof undiciFetch>[1] = {
      method,
      headers: this.buildHeaders(body !== undefined),
      dispatcher: this.dispatcher,
    };
    if (body !== undefined) init.body = JSON.stringify(body);

    console.log(`[argocd-client] ${method} ${url}`);

    let res: Awaited<ReturnType<typeof undiciFetch>>;
    try {
      res = await undiciFetch(url, init);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[argocd-client] ${method} ${url} — network error: ${msg}`);
      throw err;
    }

    const text = await res.text();
    const parsed = parseJsonOrText(text);

    if (!res.ok) {
      const errMsg = extractErrorMessage(parsed) ?? res.statusText;
      const preview =
        typeof text === "string" && text.length > 0
          ? text.slice(0, 500)
          : "<empty>";
      console.error(
        `[argocd-client] ${method} ${url} → ${res.status} ${res.statusText}: ${errMsg} | body=${preview}`,
      );
      throw new ArgoCDError(res.status, path, errMsg, parsed);
    }

    console.log(`[argocd-client] ${method} ${url} → ${res.status}`);
    return parsed as TResp;
  }
}

const parseJsonOrText = (text: string): unknown => {
  if (text.length === 0) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
};

const extractErrorMessage = (body: unknown): string | undefined => {
  if (body === null || typeof body !== "object") return undefined;
  const obj = body as Record<string, unknown>;
  if (typeof obj.error === "string" && obj.error.trim().length > 0) {
    return obj.error;
  }
  if (typeof obj.message === "string" && obj.message.trim().length > 0) {
    return obj.message;
  }
  return undefined;
};

/**
 * Read app config values into a strongly-typed shape. Centralized so blocks
 * don't litter the codebase with `as string` casts at every boundary.
 */
export interface AppConfig {
  serverUrl: string;
  authToken: string;
  insecureTLS: boolean;
}

export const readAppConfig = (config: Record<string, unknown>): AppConfig => {
  const serverUrl = config.serverUrl;
  const authToken = config.authToken;
  const insecureTLS = config.insecureTLS;
  if (typeof serverUrl !== "string" || serverUrl.length === 0) {
    throw new Error("App config 'serverUrl' is missing or not a string");
  }
  if (typeof authToken !== "string" || authToken.length === 0) {
    throw new Error("App config 'authToken' is missing or not a string");
  }
  return {
    serverUrl,
    authToken,
    insecureTLS: insecureTLS === true,
  };
};

export const clientFromAppConfig = (
  config: Record<string, unknown>,
): ArgoCDClient => new ArgoCDClient(readAppConfig(config));
