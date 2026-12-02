import type {
  User,
  Project,
  ProjectDeletionSummary,
  ApiKeyRecord,
  Endpoint,
  DeactivateEndpointResponse,
  EndpointDeletionSummary,
  EventType,
  Subscription,
  Delivery,
  HealthReport,
  IngestEventPayload,
  IngestEventResponse,
  PaginationMeta,
  LoginPayload,
  RegisterPayload,
  CreateProjectPayload,
  UpdateProjectPayload,
  CreateApiKeyPayload,
  CreateEndpointPayload,
  UpdateEndpointPayload,
  CreateEventTypePayload,
  CreateSubscriptionPayload,
} from "./types";

export class ApiError extends Error {
  code: string;
  status: number;
  details?: Array<{ path: string; message: string }>;

  constructor(
    message: string,
    code: string,
    status: number,
    details?: Array<{ path: string; message: string }>
  ) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  options?: {
    extraHeaders?: Record<string, string>;
    skipAuth?: boolean;
  }
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.extraHeaders ?? {}),
  };

  if (!options?.skipAuth && typeof window !== "undefined") {
    const token = localStorage.getItem("auth_token");
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }
  }

  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new ApiError(
      err instanceof Error
        ? `Network error: ${err.message}`
        : "Unable to reach the API server",
      "NETWORK_ERROR",
      0
    );
  }

  let json: {
    success?: boolean;
    message?: string;
    data?: T;
    error?: {
      code?: string;
      details?: Array<{ path: string; message: string }>;
    };
  };

  try {
    json = await res.json();
  } catch {
    throw new ApiError(
      `Unexpected server response (HTTP ${res.status})`,
      "INVALID_RESPONSE",
      res.status
    );
  }

  if (!res.ok || !json.success) {
    // If JWT is rejected on an authenticated request, clear stale credentials
    if (
      res.status === 401 &&
      !options?.skipAuth &&
      typeof window !== "undefined" &&
      !path.startsWith("/api/v1/auth/")
    ) {
      localStorage.removeItem("auth_token");
      localStorage.removeItem("auth_user");
      window.dispatchEvent(new Event("auth:unauthorized"));
    }

    throw new ApiError(
      json.message || "Request failed",
      json.error?.code || "UNKNOWN",
      res.status,
      json.error?.details
    );
  }

  return json.data as T;
}

export const api = {
  // ── Health ──
  health: () => request<HealthReport>("GET", "/health", undefined, { skipAuth: true }),

  // ── Auth ──
  login: (data: LoginPayload) =>
    request<{ token: string; user: User }>("POST", "/api/v1/auth/login", data, {
      skipAuth: true,
    }),

  register: (data: RegisterPayload) =>
    request<{ user: User }>("POST", "/api/v1/auth/register", data, {
      skipAuth: true,
    }),

  // ── Projects ──
  listProjects: (page = 1, pageSize = 20) =>
    request<{ items: Project[]; pagination: PaginationMeta }>(
      "GET",
      `/api/v1/projects?page=${page}&pageSize=${pageSize}`
    ),

  getProject: (id: string) =>
    request<{ project: Project }>("GET", `/api/v1/projects/${id}`),

  createProject: (data: CreateProjectPayload) =>
    request<{ project: Project }>("POST", "/api/v1/projects", data),

  updateProject: (id: string, data: UpdateProjectPayload) =>
    request<{ project: Project }>("PATCH", `/api/v1/projects/${id}`, data),

  deleteProject: (id: string) =>
    request<{ summary: ProjectDeletionSummary }>(
      "DELETE",
      `/api/v1/projects/${id}`
    ),

  // ── API Keys ──
  listApiKeys: (projectId: string) =>
    request<{ apiKeys: ApiKeyRecord[] }>(
      "GET",
      `/api/v1/projects/${projectId}/api-keys`
    ),

  createApiKey: (projectId: string, data: CreateApiKeyPayload) =>
    request<{ apiKey: ApiKeyRecord; plaintextKey: string }>(
      "POST",
      `/api/v1/projects/${projectId}/api-keys`,
      data
    ),

  revokeApiKey: (projectId: string, keyId: string) =>
    request<{ apiKey: ApiKeyRecord }>(
      "DELETE",
      `/api/v1/projects/${projectId}/api-keys/${keyId}`
    ),

  // ── Endpoints ──
  listEndpoints: (projectId: string) =>
    request<{ endpoints: Endpoint[] }>(
      "GET",
      `/api/v1/projects/${projectId}/endpoints`
    ),

  getEndpoint: (projectId: string, endpointId: string) =>
    request<{ endpoint: Endpoint }>(
      "GET",
      `/api/v1/projects/${projectId}/endpoints/${endpointId}`
    ),

  createEndpoint: (projectId: string, data: CreateEndpointPayload) =>
    request<{ endpoint: Endpoint; signingSecret: string }>(
      "POST",
      `/api/v1/projects/${projectId}/endpoints`,
      data
    ),

  updateEndpoint: (
    projectId: string,
    endpointId: string,
    data: UpdateEndpointPayload
  ) =>
    request<{ endpoint: Endpoint }>(
      "PATCH",
      `/api/v1/projects/${projectId}/endpoints/${endpointId}`,
      data
    ),

  activateEndpoint: (projectId: string, endpointId: string) =>
    request<{ endpoint: Endpoint }>(
      "POST",
      `/api/v1/projects/${projectId}/endpoints/${endpointId}/activate`
    ),

  deactivateEndpoint: (projectId: string, endpointId: string) =>
    request<DeactivateEndpointResponse>(
      "POST",
      `/api/v1/projects/${projectId}/endpoints/${endpointId}/deactivate`
    ),

  deleteEndpoint: (projectId: string, endpointId: string) =>
    request<{ summary: EndpointDeletionSummary }>(
      "DELETE",
      `/api/v1/projects/${projectId}/endpoints/${endpointId}`
    ),

  // ── Event Types ──
  listEventTypes: (projectId: string) =>
    request<{ eventTypes: EventType[] }>(
      "GET",
      `/api/v1/projects/${projectId}/event-types`
    ),

  createEventType: (projectId: string, data: CreateEventTypePayload) =>
    request<{ eventType: EventType }>(
      "POST",
      `/api/v1/projects/${projectId}/event-types`,
      data
    ),

  deleteEventType: (projectId: string, eventTypeId: string) =>
    request<{ deleted: boolean }>(
      "DELETE",
      `/api/v1/projects/${projectId}/event-types/${eventTypeId}`
    ),

  // ── Subscriptions ──
  listSubscriptions: (projectId: string, endpointId: string) =>
    request<{ subscriptions: Subscription[] }>(
      "GET",
      `/api/v1/projects/${projectId}/endpoints/${endpointId}/subscriptions`
    ),

  createSubscription: (
    projectId: string,
    endpointId: string,
    data: CreateSubscriptionPayload
  ) =>
    request<{ subscription: Subscription }>(
      "POST",
      `/api/v1/projects/${projectId}/endpoints/${endpointId}/subscriptions`,
      data
    ),

  deleteSubscription: (
    projectId: string,
    endpointId: string,
    subscriptionId: string
  ) =>
    request<{ deleted: boolean }>(
      "DELETE",
      `/api/v1/projects/${projectId}/endpoints/${endpointId}/subscriptions/${subscriptionId}`
    ),

  // ── Events (API Key Auth) ──
  ingestEvent: (
    apiKey: string,
    idempotencyKey: string,
    data: IngestEventPayload
  ) =>
    request<IngestEventResponse>("POST", "/api/v1/events", data, {
      skipAuth: true,
      extraHeaders: {
        "X-API-Key": apiKey,
        "Idempotency-Key": idempotencyKey,
      },
    }),

  // ── Deliveries ──
  retryDelivery: (projectId: string, deliveryId: string) =>
    request<{ delivery: Delivery }>(
      "POST",
      `/api/v1/projects/${projectId}/deliveries/${deliveryId}/retry`
    ),
};
