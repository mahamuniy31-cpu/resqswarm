import type {
  ActivityLog,
  AiAgentRun,
  AiConfigStatus,
  CoordinatorPlanSummary,
  Delivery,
  DeliveryStatus,
  Emergency,
  EmergencyRequest,
  InventoryItem,
  NotificationItem,
  OverviewResponse,
  RoadHazard,
  Supplier,
  UserRole,
  Vehicle,
  Warehouse,
} from '../types/api';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '/api';

function getAuthHeaders(): Record<string, string> {
  const role = (localStorage.getItem('resqswarm_role') as UserRole | null) || 'Emergency Coordinator';
  return {
    'Content-Type': 'application/json',
    'x-resq-role': role,
    'x-resq-user': `${role} Console`,
  };
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...getAuthHeaders(),
      ...(init?.headers || {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg =
      typeof data?.error === 'string'
        ? data.error
        : data?.error
        ? JSON.stringify(data.error)
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export const api = {
  getOverview: (severity = 'All') =>
    apiFetch<OverviewResponse>(`/overview?severity=${encodeURIComponent(severity)}`),

  getAiConfig: () => apiFetch<AiConfigStatus>('/config/ai'),
  testAiConfig: () => apiFetch<AiConfigStatus>('/config/ai/test', { method: 'POST' }),

  getEmergencies: () => apiFetch<{ emergencies: Emergency[] }>('/emergencies'),
  getEmergencyDetail: (id: string) =>
    apiFetch<{
      emergency: Emergency;
      deliveries: Delivery[];
      requests: EmergencyRequest[];
      agentRuns: AiAgentRun[];
    }>(`/emergencies/${id}`),
  createEmergency: (payload: Record<string, unknown>) =>
    apiFetch<{ emergency: Emergency }>('/emergencies', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateEmergency: (id: string, payload: Record<string, unknown>) =>
    apiFetch<{ emergency: Emergency }>(`/emergencies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getWarehouses: () => apiFetch<{ warehouses: Warehouse[] }>('/warehouses'),
  getInventory: () => apiFetch<{ inventory: InventoryItem[] }>('/inventory'),
  createInventory: (payload: Record<string, unknown>) =>
    apiFetch<{ item: InventoryItem }>('/inventory', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateInventory: (id: string, payload: Record<string, unknown>) =>
    apiFetch<{ item: InventoryItem }>(`/inventory/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteInventory: (id: string) =>
    apiFetch<{ deleted: boolean }>(`/inventory/${id}`, { method: 'DELETE' }),

  getSuppliers: () => apiFetch<{ suppliers: Supplier[] }>('/suppliers'),
  matchSuppliers: (category = 'All', lat = 18.5204, lng = 73.8567) =>
    apiFetch<{ matches: Supplier[] }>(
      `/suppliers/match?category=${encodeURIComponent(category)}&lat=${lat}&lng=${lng}`
    ),
  createSupplier: (payload: Record<string, unknown>) =>
    apiFetch<{ supplier: Supplier }>('/suppliers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getVehicles: () => apiFetch<{ vehicles: Vehicle[] }>('/vehicles'),
  createVehicle: (payload: Record<string, unknown>) =>
    apiFetch<{ vehicle: Vehicle }>('/vehicles', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateVehicle: (id: string, payload: Record<string, unknown>) =>
    apiFetch<{ vehicle: Vehicle }>(`/vehicles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getRequests: () => apiFetch<{ requests: EmergencyRequest[] }>('/requests'),
  createRequest: (payload: Record<string, unknown>) =>
    apiFetch<{ request: EmergencyRequest }>('/requests', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  approveRequest: (id: string, payload?: { warehouseId?: string; vehicleId?: string }) =>
    apiFetch<{ request: EmergencyRequest; delivery: Delivery }>(`/requests/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),
  cancelRequest: (id: string) =>
    apiFetch<{ request: EmergencyRequest }>(`/requests/${id}/cancel`, { method: 'POST' }),

  getDeliveries: () => apiFetch<{ deliveries: Delivery[] }>('/deliveries'),
  manualDispatch: (payload: Record<string, unknown>) =>
    apiFetch<{ delivery: Delivery }>('/deliveries/dispatch', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateDeliveryStatus: (id: string, status: DeliveryStatus, failureReason?: string) =>
    apiFetch<{ delivery: Delivery }>(`/deliveries/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, failureReason }),
    }),
  advanceDeliverySimulation: () =>
    apiFetch<{ updatedCount: number; completedCodes: string[] }>(
      '/deliveries/advance-simulation',
      { method: 'POST' }
    ),

  getHazards: () => apiFetch<{ hazards: RoadHazard[] }>('/hazards'),
  createHazard: (payload: Record<string, unknown>) =>
    apiFetch<{ hazard: RoadHazard }>('/hazards', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  toggleHazard: (id: string, payload: { isActive?: boolean; isRoadClosed?: boolean }) =>
    apiFetch<{ hazard: RoadHazard }>(`/hazards/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getAgentRuns: () =>
    apiFetch<{
      runs: AiAgentRun[];
      plans: CoordinatorPlanSummary[];
      aiStatus: AiConfigStatus;
    }>('/agents/runs'),
  orchestrateEmergency: (emergencyId: string) =>
    apiFetch<{ plan: CoordinatorPlanSummary }>(`/agents/orchestrate/${emergencyId}`, {
      method: 'POST',
    }),
  approvePlan: (orchestrationId: string) =>
    apiFetch<{ plan: CoordinatorPlanSummary; delivery: Delivery }>(
      `/agents/plans/${orchestrationId}/approve`,
      { method: 'POST' }
    ),
  rejectPlan: (orchestrationId: string, reason?: string) =>
    apiFetch<{ plan: CoordinatorPlanSummary }>(`/agents/plans/${orchestrationId}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  getAnalytics: (params: URLSearchParams) =>
    apiFetch<{
      metrics: {
        totalEmergenciesHandled: number;
        avgResponseMinutes: number;
        deliveryCompletionRatePct: number;
        resourceUtilisationPct: number;
        vehicleUtilisationPct: number;
        inventoryShortages: number;
        failedDeliveries: number;
        totalDeliveries: number;
      };
      emergencyDistribution: Array<{ type: string; count: number; affectedPopulation: number }>;
      deliveries: Delivery[];
    }>(`/analytics?${params.toString()}`),
  exportAnalyticsCsvUrl: () => `${API_BASE}/analytics/export.csv`,

  getNotifications: () =>
    apiFetch<{ notifications: NotificationItem[]; unreadCount: number }>('/notifications'),
  markNotificationRead: (id: string) =>
    apiFetch<{ notification: NotificationItem }>(`/notifications/${id}/read`, { method: 'POST' }),
  markAllNotificationsRead: () => apiFetch<{ ok: boolean }>('/notifications/read-all', { method: 'POST' }),
  getActivity: () => apiFetch<{ activityLogs: ActivityLog[] }>('/activity'),

  getSimulationScenarios: () =>
    apiFetch<{
      scenarios: Array<{
        id: string;
        name: string;
        description: string;
        severity: string;
        type: string;
        location: string;
        affectedPopulation: number;
        rainfallMmHr: number;
        windSpeedKmh: number;
      }>;
      weather: OverviewResponse['simulationWeather'];
    }>('/simulation/scenarios'),
  triggerSimulation: (scenarioId: string, autoOrchestrate = true) =>
    apiFetch<{ emergency: Emergency; hazard: RoadHazard; plan: CoordinatorPlanSummary | null }>(
      '/simulation/trigger',
      {
        method: 'POST',
        body: JSON.stringify({ scenarioId, autoOrchestrate }),
      }
    ),
  updateSimWeather: (payload: {
    overrideActive: boolean;
    rainfallMmHr: number;
    windSpeedKmh: number;
    condition: string;
  }) =>
    apiFetch<{ weather: OverviewResponse['simulationWeather'] }>('/simulation/weather', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  resetSimulation: () => apiFetch<{ ok: boolean; message: string }>('/simulation/reset', { method: 'POST' }),
};
