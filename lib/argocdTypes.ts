/**
 * Types modelling the subset of the ArgoCD HTTP API surface we use.
 * Names mirror the swagger definitions in /api/v1/* (definitions.v1alpha1.*).
 *
 * For nested shapes the app does not introspect (e.g. Helm/Kustomize source
 * details, low-level sync strategies), we keep the structure open with
 * Record<string, unknown> so caller-supplied JSON passes through unchanged.
 */

export type SyncStatusCode = "Synced" | "OutOfSync" | "Unknown";

export type HealthStatusCode =
  | "Healthy"
  | "Progressing"
  | "Degraded"
  | "Suspended"
  | "Missing"
  | "Unknown";

export type OperationPhase =
  | "Running"
  | "Succeeded"
  | "Failed"
  | "Error"
  | "Terminating";

export type RefreshType = "normal" | "hard";

export type PatchType = "json" | "merge";

export interface ObjectMeta {
  name?: string;
  namespace?: string;
  uid?: string;
  resourceVersion?: string;
  generation?: number;
  creationTimestamp?: string;
  deletionTimestamp?: string;
  labels?: Record<string, string>;
  annotations?: Record<string, string>;
  finalizers?: string[];
}

export interface ApplicationDestination {
  name?: string;
  namespace?: string;
  server?: string;
}

export interface ApplicationSource {
  repoURL?: string;
  path?: string;
  targetRevision?: string;
  chart?: string;
  ref?: string;
  helm?: Record<string, unknown>;
  kustomize?: Record<string, unknown>;
  directory?: Record<string, unknown>;
  plugin?: Record<string, unknown>;
}

export interface ApplicationSpec {
  project?: string;
  source?: ApplicationSource;
  sources?: ApplicationSource[];
  destination?: ApplicationDestination;
  syncPolicy?: Record<string, unknown>;
  ignoreDifferences?: Array<Record<string, unknown>>;
  info?: Array<{ name?: string; value?: string }>;
  revisionHistoryLimit?: number;
}

export interface SyncStatus {
  status?: SyncStatusCode | string;
  revision?: string;
  revisions?: string[];
  comparedTo?: Record<string, unknown>;
}

export interface HealthStatus {
  status?: HealthStatusCode | string;
  message?: string;
  lastTransitionTime?: string;
}

export interface OperationState {
  phase?: OperationPhase | string;
  message?: string;
  startedAt?: string;
  finishedAt?: string;
  retryCount?: number;
  operation?: Record<string, unknown>;
  syncResult?: Record<string, unknown>;
}

export interface ApplicationCondition {
  type?: string;
  message?: string;
  lastTransitionTime?: string;
}

export interface ApplicationStatus {
  sync?: SyncStatus;
  health?: HealthStatus;
  operationState?: OperationState;
  conditions?: ApplicationCondition[];
  history?: Array<Record<string, unknown>>;
  resources?: Array<Record<string, unknown>>;
  reconciledAt?: string;
  observedAt?: string;
  sourceType?: string;
  summary?: Record<string, unknown>;
}

export interface Application {
  metadata?: ObjectMeta;
  spec?: ApplicationSpec;
  status?: ApplicationStatus;
  operation?: Record<string, unknown>;
}

export interface ApplicationList {
  items?: Application[];
  metadata?: { resourceVersion?: string };
}

export interface SyncOperationResource {
  group?: string;
  kind: string;
  name: string;
  namespace?: string;
}

export interface ApplicationSyncRequest {
  name: string;
  appNamespace?: string;
  project?: string;
  revision?: string;
  revisions?: string[];
  prune?: boolean;
  dryRun?: boolean;
  manifests?: string[];
  resources?: SyncOperationResource[];
  strategy?: Record<string, unknown>;
  syncOptions?: { items?: string[] };
  retryStrategy?: Record<string, unknown>;
}

export interface ApplicationRollbackRequest {
  name: string;
  appNamespace?: string;
  project?: string;
  id: number;
  prune?: boolean;
  dryRun?: boolean;
}

export interface ApplicationPatchRequest {
  name: string;
  appNamespace?: string;
  project?: string;
  patch: string;
  patchType: PatchType;
}

export interface ApplicationManifestQueryWithFilesWrapper {
  manifests?: string[];
  revision?: string;
  sourceType?: string;
}

export interface ApplicationResourceTree {
  nodes?: Array<Record<string, unknown>>;
  orphanedNodes?: Array<Record<string, unknown>>;
  hosts?: Array<Record<string, unknown>>;
}

export interface SessionUserInfo {
  loggedIn?: boolean;
  username?: string;
  iss?: string;
  groups?: string[];
}

export interface ApplicationOperationResponse {
  name?: string;
  server?: string;
  namespace?: string;
}
