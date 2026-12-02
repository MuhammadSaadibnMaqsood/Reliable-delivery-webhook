// === Enums ===
export type DeliveryStatus =
  | "pending"
  | "processing"
  | "succeeded"
  | "failed"
  | "dead_lettered"
  | "cancelled";

// === API Response helpers ===
export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface HealthReport {
  status: "ok" | "degraded";
  uptimeSeconds: number;
  timestamp: string;
  checks: {
    api: "ok";
    database: "connected" | "unreachable";
  };
}

// === Domain models ===
export interface User {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectDeletionSummary {
  apiKeysRevoked: number;
  endpointsDeactivated: number;
  pendingDeliveriesCancelled: number;
}

export interface ApiKeyRecord {
  id: string;
  name: string;
  keyPrefix: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export interface Endpoint {
  id: string;
  url: string;
  description: string | null;
  isActive: boolean;
  timeoutMs: number | null;
  maxAttempts: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface DeactivateEndpointResponse {
  endpoint: Endpoint;
  pendingDeliveriesCancelled: number;
}

export interface EndpointDeletionSummary {
  pendingDeliveriesCancelled: number;
}

export interface EventType {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
}

export interface Subscription {
  id: string;
  endpointId: string;
  createdAt: string;
  eventType: {
    id: string;
    name: string;
    description: string | null;
  };
}

export interface Delivery {
  id: string;
  status: DeliveryStatus;
  attemptCount: number;
  maxAttempts: number;
  nextAttemptAt: string | null;
  lastError: string | null;
}

export interface IngestedEvent {
  id: string;
  eventType: string;
  receivedAt: string;
}

export interface IngestEventResponse {
  event: IngestedEvent;
  idempotentReplay: boolean;
  deliveriesCreated?: number;
}

// === Request payloads ===
export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface CreateProjectPayload {
  name: string;
  description?: string;
}

export interface UpdateProjectPayload {
  name?: string;
  description?: string | null;
}

export interface CreateApiKeyPayload {
  name: string;
}

export interface CreateEndpointPayload {
  url: string;
  description?: string;
  timeoutMs?: number;
  maxAttempts?: number;
}

export interface UpdateEndpointPayload {
  url?: string;
  description?: string | null;
  timeoutMs?: number | null;
  maxAttempts?: number | null;
}

export interface CreateEventTypePayload {
  name: string;
  description?: string;
}

export interface CreateSubscriptionPayload {
  eventTypeId: string;
}

export interface IngestEventPayload {
  eventType: string;
  payload: Record<string, unknown>;
}
