export type UserRole =
  | 'Administrator'
  | 'Emergency Coordinator'
  | 'Logistics Operator'
  | 'Viewer';

export type EmergencyType =
  | 'Flood'
  | 'Cyclone'
  | 'Earthquake'
  | 'Landslide'
  | 'Fire'
  | 'Supply disruption';

export type Severity = 'Critical' | 'High' | 'Medium' | 'Low';

export type EmergencyStatus =
  | 'Detected'
  | 'Assessing'
  | 'Planning'
  | 'Dispatched'
  | 'In Progress'
  | 'Resolved';

export type SupplyCategory =
  | 'Food packets'
  | 'Drinking water'
  | 'Medical kits'
  | 'Medicines'
  | 'Blankets'
  | 'Rescue equipment'
  | 'Hygiene kits';

export type VehicleType =
  | 'Mini truck'
  | 'Heavy truck'
  | 'Ambulance'
  | 'Relief van'
  | 'Utility vehicle';

export type VehicleStatus =
  | 'Available'
  | 'Assigned'
  | 'In Transit'
  | 'Maintenance'
  | 'Unavailable';

export type DeliveryStatus =
  | 'Pending Approval'
  | 'Approved'
  | 'Preparing'
  | 'Dispatched'
  | 'In Transit'
  | 'Delivered'
  | 'Failed'
  | 'Cancelled';

export interface EstimatedRequirement {
  category: SupplyCategory;
  quantity: number;
  unit: string;
}

export interface WeatherAgentOutput {
  agent: 'weather';
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  rainfallRisk: number;
  windSpeedKmh: number;
  condition: string;
  sourceType: 'OBSERVATION' | 'FORECAST' | 'SIMULATED_SCENARIO';
  recommendation: string;
  confidence: number;
}

export interface InventoryAgentOutput {
  agent: 'inventory';
  availableFoodPackets: number;
  availableWaterBottles: number;
  availableMedicalKits: number;
  shortages: Array<{
    category: SupplyCategory;
    requested: number;
    available: number;
    deficit: number;
  }>;
  recommendedWarehouseId: string;
  recommendedWarehouse: string;
  recommendedSupplierNames: string[];
  fulfilmentReadiness: 'FULL' | 'PARTIAL' | 'CRITICAL_SHORTAGE';
}

export interface RouteAgentOutput {
  agent: 'route';
  warehouseId: string;
  warehouseName: string;
  distanceKm: number;
  estimatedDurationMin: number;
  routeRiskScore: number;
  avoidedHazards: string[];
  routingProvider: 'OSRM' | 'Haversine-Fallback';
  polyline: [number, number][];
  recommendation: string;
}

export interface FleetAgentOutput {
  agent: 'fleet';
  assignedVehicleId: string | null;
  assignedVehicleName: string | null;
  vehicleType: VehicleType | null;
  registrationNumber: string | null;
  capacityUtilizationPct: number;
  suitabilityReason: string;
}

export interface CoordinatorPlanSummary {
  orchestrationId: string;
  emergencyId: string;
  emergencyTitle: string;
  situationSummary: string;
  priorityAssessment: Severity;
  operationalPlan: string[];
  allocationDecision: string;
  requiresHumanApproval: boolean;
  approvalStatus: 'Pending Approval' | 'Approved' | 'Rejected';
  executionMode: 'GEMINI_AI' | 'RULE_BASED_FALLBACK';
  weather: WeatherAgentOutput;
  inventory: InventoryAgentOutput;
  route: RouteAgentOutput;
  fleet: FleetAgentOutput;
  proposedItems: Array<{
    category: SupplyCategory;
    itemName: string;
    quantity: number;
    unit: string;
    inventoryItemId?: string;
  }>;
  createdAt: string;
  resolvedAt?: string;
  deliveryId?: string;
}

export interface Emergency {
  id: string;
  title: string;
  type: EmergencyType;
  description: string;
  location: string;
  latitude: number;
  longitude: number;
  severity: Severity;
  affectedPopulation: number;
  status: EmergencyStatus;
  estimatedRequirements: EstimatedRequirement[];
  aiRecommendation?: CoordinatorPlanSummary | null;
  createdAt: string;
  updatedAt: string;
}

export interface Warehouse {
  id: string;
  name: string;
  code: string;
  location: string;
  latitude: number;
  longitude: number;
  capacityUnits: number;
  managerName: string;
  contactPhone: string;
  status: 'Operational' | 'Limited' | 'Offline';
  totalUnits?: number;
  reservedUnits?: number;
  itemCount?: number;
}

export interface Supplier {
  id: string;
  name: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  location: string;
  latitude: number;
  longitude: number;
  availableProducts: SupplyCategory[];
  availableQuantity: number;
  reliabilityScore: number;
  availabilityStatus: 'Available' | 'Limited' | 'Unavailable';
  distanceKm?: number;
  matchScore?: number;
}

export interface InventoryItem {
  id: string;
  itemCode: string;
  name: string;
  category: SupplyCategory;
  quantity: number;
  reservedQuantity: number;
  unit: string;
  warehouseId: string;
  supplierId?: string | null;
  lowStockThreshold: number;
  expiryDate?: string | null;
  availabilityStatus: 'In Stock' | 'Low Stock' | 'Out of Stock';
  updatedAt: string;
}

export interface Vehicle {
  id: string;
  registrationNumber: string;
  name: string;
  type: VehicleType;
  carryingCapacityKg: number;
  carryingCapacityUnits: number;
  currentLocation: string;
  latitude: number;
  longitude: number;
  assignedWarehouseId?: string | null;
  status: VehicleStatus;
  currentDeliveryId?: string | null;
  etaMinutes?: number | null;
  isSimulatedTelemetry: boolean;
}

export interface EmergencyRequest {
  id: string;
  requestCode: string;
  emergencyId: string;
  destination: string;
  destinationLat: number;
  destinationLng: number;
  priority: Severity;
  fulfilmentStatus: 'Pending' | 'Approved' | 'Dispatched' | 'Fulfilled' | 'Cancelled';
  availabilityAssessment:
    | 'Checking'
    | 'Fully Available'
    | 'Partially Available'
    | 'Requires Supplier Procurement';
  items: Array<{
    id: string;
    category: SupplyCategory;
    itemName: string;
    requiredQuantity: number;
    allocatedQuantity: number;
    unit: string;
  }>;
  notes?: string;
  requestedAt: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
}

export interface Delivery {
  id: string;
  dispatchCode: string;
  emergencyId: string;
  requestId?: string | null;
  warehouseId: string;
  vehicleId?: string | null;
  status: DeliveryStatus;
  originName: string;
  destinationName: string;
  originLat: number;
  originLng: number;
  destinationLat: number;
  destinationLng: number;
  routePolyline: [number, number][];
  distanceKm: number;
  estimatedDurationMin: number;
  routeRiskScore: number;
  routingProvider: 'OSRM' | 'Haversine-Fallback';
  progressPct: number;
  humanApproved: boolean;
  approvedBy?: string | null;
  approvedAt?: string | null;
  dispatchedAt?: string | null;
  deliveredAt?: string | null;
  failureReason?: string | null;
  items: Array<{
    inventoryItemId?: string | null;
    category: SupplyCategory;
    itemName: string;
    quantity: number;
    unit: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface RoadHazard {
  id: string;
  title: string;
  hazardType:
    | 'Flooded Road'
    | 'Bridge Damaged'
    | 'Landslide Blockage'
    | 'Power Line Down'
    | 'Traffic Bottleneck';
  severity: 'Critical' | 'High' | 'Medium';
  latitude: number;
  longitude: number;
  radiusMeters: number;
  isRoadClosed: boolean;
  isActive: boolean;
  reportedBy: string;
  createdAt: string;
}

export interface AiAgentRun {
  id: string;
  orchestrationId: string;
  emergencyId?: string | null;
  agentName: string;
  taskDescription: string;
  inputSummary: Record<string, unknown>;
  outputSummary: Record<string, unknown>;
  executionStatus: 'Queued' | 'Running' | 'Completed' | 'Awaiting Approval' | 'Failed';
  executionMode: 'GEMINI_AI' | 'RULE_BASED_FALLBACK';
  durationMs: number;
  errorMessage?: string | null;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  eventType: string;
  title: string;
  description: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  entityType?: string;
  entityId?: string;
  actor: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  isRead: boolean;
  relatedEntityType?: string;
  relatedEntityId?: string;
  createdAt: string;
}

export interface AiConfigStatus {
  provider: string;
  model: string;
  apiConfigured: boolean;
  connectionStatus: 'Connected' | 'Fallback Active' | 'Error';
  fallbackMode: boolean;
  lastCheckedAt: string;
  lastError?: string | null;
  weatherConfigured?: boolean;
  storageMode?: string;
}

export interface OverviewResponse {
  storageMode: 'SUPABASE_POSTGRES' | 'LOCAL_SEEDED_STORE';
  aiStatus: AiConfigStatus;
  simulationWeather: {
    overrideActive: boolean;
    rainfallMmHr: number;
    windSpeedKmh: number;
    condition: string;
    alertMessage: string;
  };
  kpis: {
    totalActiveEmergencies: number;
    criticalEmergencyZones: number;
    availableReliefVehicles: number;
    totalVehicles: number;
    activeDeliveries: number;
    availableFoodSupplies: number;
    availableWaterSupplies: number;
    availableMedicalKits: number;
    pendingEmergencyRequests: number;
  };
  charts: {
    emergencyActivitySeries: Array<{ window: string; detected: number; dispatched: number; resolved: number }>;
    resourceDistribution: Array<{ category: string; available: number; reserved: number }>;
    deliveryStats: Array<{ status: string; count: number }>;
    vehicleStatuses: Array<{ status: string; count: number }>;
    priorityDistribution: Array<{ severity: string; count: number }>;
  };
  emergencies: Emergency[];
  recentActivity: ActivityLog[];
  unreadNotifications: number;
}
