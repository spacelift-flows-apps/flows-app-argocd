import { defineApp } from "@slflows/sdk/v1";
import { blocks } from "./blocks/index.ts";
import { ArgoCDError, clientFromAppConfig } from "./lib/argocdClient.ts";
import type { SessionUserInfo } from "./lib/argocdTypes.ts";

export const app = defineApp({
  name: "ArgoCD",
  installationInstructions: [
    "Connect Flows to your ArgoCD instance.",
    "",
    "## Required",
    "",
    "1. **Server URL** — your ArgoCD API base, e.g. `https://argocd.example.com`.",
    "2. **Auth Token** — create one with the ArgoCD CLI:",
    "",
    "   ```sh",
    "   argocd account generate-token --account <name>",
    "   ```",
    "",
    "   The account needs the API permissions for whichever blocks you plan to use.",
  ].join("\n"),

  blocks,

  config: {
    serverUrl: {
      name: "Server URL",
      description: "ArgoCD API base URL, e.g. https://argocd.example.com",
      type: "string",
      required: true,
    },
    authToken: {
      name: "Auth Token",
      description:
        "ArgoCD API token. Create with: argocd account generate-token --account <name>",
      type: "string",
      required: true,
      sensitive: true,
    },
    insecureTLS: {
      name: "Allow Insecure TLS",
      description:
        "Skip TLS certificate verification. Only enable for local clusters with self-signed certs.",
      type: "boolean",
      required: false,
      default: false,
    },
  },

  signals: {
    username: {
      name: "Username",
      description:
        "Username of the account whose token is configured. Empty until the app is ready.",
    },
  },

  async onSync(input) {
    const cfg = input.app.config;
    const serverUrl =
      typeof cfg.serverUrl === "string" ? cfg.serverUrl : "<missing>";
    const tokenLen =
      typeof cfg.authToken === "string" ? cfg.authToken.length : 0;
    console.log(
      `[argocd-app] onSync: serverUrl=${serverUrl} insecureTLS=${cfg.insecureTLS === true} tokenLen=${tokenLen}`,
    );

    try {
      const client = clientFromAppConfig(input.app.config);
      const userInfo = await client.get<SessionUserInfo>(
        "/api/v1/session/userinfo",
      );

      console.log(
        `[argocd-app] /session/userinfo → loggedIn=${userInfo.loggedIn} username=${userInfo.username ?? ""}`,
      );

      if (!userInfo.loggedIn) {
        return {
          newStatus: "failed",
          customStatusDescription:
            "Token rejected by ArgoCD (loggedIn=false). Check the auth token.",
        };
      }

      return {
        newStatus: "ready",
        signalUpdates: { username: userInfo.username ?? null },
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const stack = err instanceof Error ? err.stack : undefined;
      console.error(
        `[argocd-app] onSync failed: ${message}${stack ? `\n${stack}` : ""}`,
      );
      const description =
        err instanceof ArgoCDError
          ? `ArgoCD ${err.status}: ${message}`
          : message;
      return {
        newStatus: "failed",
        customStatusDescription: description.slice(0, 500),
      };
    }
  },
});
