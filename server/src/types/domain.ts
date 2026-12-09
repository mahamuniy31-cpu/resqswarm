import { z } from 'zod';

export const RoleSchema = z.enum([
  'Administrator',
  'Emergency Coordinator',
  'Logistics Operator',
  'Viewer',
]);
export type UserRole = z.infer<typeof RoleSchema>;

export const EmergencyTypeSchema = z.enum([
  'Flood',
  'Cyclone',
  'Earthquake',
  'Landslide',
  'Fire',
  'Supply disruption',
]);
export type EmergencyType = z.infer<typeof EmergencyTypeSchema>;

export const SeveritySchema = z.enum(['Critical', 'High', 'Medium', 'Low']);
export type Severity = z.infer<typeof SeveritySchema>;

export const EmergencyStatusSchema = z.enum([
  'Detected',
  'Assessing',
  'Planning',
  'Dispatched',
  'In Progress',
  'Resolved',
]);
export type EmergencyStatus = z.infer<typeof EmergencyStatusSchema>;

export const SupplyCategorySchema = z.enum([
  'Food packets',
  'Drinking water',
  'Medical kits',
  'Medicines',
  'Blankets',
  'Rescue equipment',
  'Hygiene kits',
]);
export type SupplyCategory = z.infer<typeof SupplyCategorySchema>;

export const VehicleTypeSchema = z.enum([
  'Mini truck',
  'Heavy truck',
  'Ambulance',
  'Relief van',
  'Utility vehicle',
]);
export type VehicleType = z.infer<typeof VehicleTypeSchema>;

export const VehicleStatusSchema = z.enum([
  'Available',
  'Assigned',
  'In Transit',
  'Maintenance',
  'Unavailable',
]);
export type VehicleStatus = z.infer<typeof VehicleStatusSchema>;

export const DeliveryStatusSchema = z.enum([
  'Pending Approval',
  'Approved',
  'Preparing',
  'Dispatched',
  'In Transit',
  'Delivered',
  'Failed',
  'Cancelled',
]);
export type DeliveryStatus = z.infer<typeof DeliveryStatusSchema>;

export interface EstimatedRequirement {
  category: SupplyCategory;
  quantity: number;
  unit: string;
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

export interface RequestItem {
  id: string;
  category: SupplyCategory;
  itemName: string;
  requiredQuantity: number;
  allocatedQuantity: number;
  unit: string;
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
  items: RequestItem[];
  notes?: string;
  requestedAt: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
}

export interface DeliveryItem {
  inventoryItemId?: string | null;
  category: SupplyCategory;
  itemName: string;
  quantity: number;
  unit: string;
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
  items: DeliveryItem[];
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

export type AgentName =
  | 'Master Coordinator'
  | 'Weather Intelligence'
  | 'Inventory Intelligence'
  | 'Route Optimisation'
  | 'Fleet Management'
  | 'Dispatch & Monitoring';

export interface AiAgentRun {
  id: string;
  orchestrationId: string;
  emergencyId?: string | null;
  agentName: AgentName;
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

// Structured Agent Output Schemas (Zod-validated)
export const WeatherAgentOutputSchema = z.object({
  agent: z.literal('weather'),
  riskLevel: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']),
  rainfallRisk: z.number().min(0).max(100),
  windSpeedKmh: z.number().min(0),
  condition: z.string(),
  sourceType: z.enum(['OBSERVATION', 'FORECAST', 'SIMULATED_SCENARIO']),
  recommendation: z.string(),
  confidence: z.number().min(0).max(1),
});
export type WeatherAgentOutput = z.infer<typeof WeatherAgentOutputSchema>;

export const InventoryAgentOutputSchema = z.object({
  agent: z.literal('inventory'),
  availableFoodPackets: z.number().int().min(0),
  availableWaterBottles: z.number().int().min(0),
  availableMedicalKits: z.number().int().min(0),
  shortages: z.array(
    z.object({
      category: SupplyCategorySchema,
      requested: z.number().int(),
      available: z.number().int(),
      deficit: z.number().int(),
    })
  ),
  recommendedWarehouseId: z.string(),
  recommendedWarehouse: z.string(),
  recommendedSupplierNames: z.array(z.string()),
  fulfilmentReadiness: z.enum(['FULL', 'PARTIAL', 'CRITICAL_SHORTAGE']),
});
export type InventoryAgentOutput = z.infer<typeof InventoryAgentOutputSchema>;

export const RouteAgentOutputSchema = z.object({
  agent: z.literal('route'),
  warehouseId: z.string(),
  warehouseName: z.string(),
  distanceKm: z.number().min(0),
  estimatedDurationMin: z.number().min(0),
  routeRiskScore: z.number().min(0).max(100),
  avoidedHazards: z.array(z.string()),
  routingProvider: z.enum(['OSRM', 'Haversine-Fallback']),
  polyline: z.array(z.tuple([z.number(), z.number()])),
  recommendation: z.string(),
});
export type RouteAgentOutput = z.infer<typeof RouteAgentOutputSchema>;

export const FleetAgentOutputSchema = z.object({
  agent: z.literal('fleet'),
  assignedVehicleId: z.string().nullable(),
  assignedVehicleName: z.string().nullable(),
  vehicleType: VehicleTypeSchema.nullable(),
  registrationNumber: z.string().nullable(),
  capacityUtilizationPct: z.number().min(0).max(100),
  suitabilityReason: z.string(),
});
export type FleetAgentOutput = z.infer<typeof FleetAgentOutputSchema>;

export const CoordinatorPlanSummarySchema = z.object({
  orchestrationId: z.string(),
  emergencyId: z.string(),
  emergencyTitle: z.string(),
  situationSummary: z.string(),
  priorityAssessment: SeveritySchema,
  operationalPlan: z.array(z.string()),
  allocationDecision: z.string(),
  requiresHumanApproval: z.boolean(),
  approvalStatus: z.enum(['Pending Approval', 'Approved', 'Rejected']),
  executionMode: z.enum(['GEMINI_AI', 'RULE_BASED_FALLBACK']),
  weather: WeatherAgentOutputSchema,
  inventory: InventoryAgentOutputSchema,
  route: RouteAgentOutputSchema,
  fleet: FleetAgentOutputSchema,
  proposedItems: z.array(
    z.object({
      category: SupplyCategorySchema,
      itemName: z.string(),
      quantity: z.number().int().positive(),
      unit: z.string(),
      inventoryItemId: z.string().optional(),
    })
  ),
  createdAt: z.string(),
  resolvedAt: z.string().optional(),
  deliveryId: z.string().optional(),
});
export type CoordinatorPlanSummary = z.infer<typeof CoordinatorPlanSummarySchema>;
