# Flows App for ArgoCD

A Flows app that wraps the [ArgoCD HTTP API](https://argo-cd.readthedocs.io/), covering common Application operations plus a generic `Make API Request` escape hatch for anything not covered by a dedicated block.

## Configuration

| Field         | Required | Description                                                            |
| ------------- | -------- | ---------------------------------------------------------------------- |
| `serverUrl`   | yes      | ArgoCD API base URL, e.g. `https://argocd.example.com`                 |
| `authToken`   | yes      | ArgoCD API token (sensitive)                                           |
| `insecureTLS` | no       | Skip TLS verification. Only for local clusters with self-signed certs. |

Generate a token with the ArgoCD CLI (the account needs `apiKey` capability in `argocd-cm`):

```sh
argocd account generate-token --account <name>
```

## Development

```sh
npm install
npm run typecheck
npm run format
npm run bundle
```

Deploy with [flowctl](https://github.com/spacelift-io/flowctl):

```sh
flowctl version update --entrypoint main.ts --watch
```

### Regenerating schemas

`lib/argocdSchemas.ts` is generated from the ArgoCD swagger spec. Re-run when your ArgoCD upgrade adds new fields. Pass a URL or a local file path:

```sh
npm run generate-schemas -- http://argocd.example.com:8090/swagger.json
```
