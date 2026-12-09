import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  approveCoordinatorPlan,
  rejectCoordinatorPlan,
  runSwarmOrchestration,
} from '../agents/swarmOrchestrator.js';
import { isOpenWeatherConfigured } from '../config/env.js';
import { requireRoles } from '../middleware/rbac.js';
import {
  advanceSimulatedDeliveries,
  executeTransactionalDispatch,
  updateDeliveryStatus,
} from '../services/dispatchService.js';
import { getAiConfigStatus, testGeminiConnection } from '../services/geminiService.js';
import { dataStore } from '../store/dataStore.js';
import {
  DeliveryStatusSchema,
  EmergencyStatusSchema,
  EmergencyTypeSchema,
  SeveritySchema,
  SupplyCategorySchema,
  VehicleStatusSchema,
  VehicleTypeSchema,
} from '../types/domain.js';
import { calculateSafeRoute, haversineDistanceKm } from '../utils/geo.js';

export const apiRouter = Router();

// Helper for computing availability assessment of a request
function computeRequestAvailability(
  items: Array<{ category: string; requiredQuantity: number }>
): 'Fully Available' | 'Partially Available' | 'Requires Supplier Procurement' {
  const inventory = dataStore.getState().inventoryItems;
  let allFull = true;
  let anyAvailable = false;

  for (const line of items) {
    const avail = inventory
      .filter((i) => i.category === line.category)
      .reduce((sum, i) => sum + Math.max(0, i.quantity - i.reservedQuantity), 0);
    if (avail > 0) anyAvailable = true;
    if (avail < line.requiredQuantity) allFull = false;
  }

  if (allFull) return 'Fully Available';
  if (anyAvailable) return 'Partially Available';
  return 'Requires Supplier Procurement';
}

// ============================================================================
// HEALTH & SYSTEM OVERVIEW
// ============================================================================
apiRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'ResQSwarm API',
    storageMode: dataStore.getStorageMode(),
    ai: getAiConfigStatus(),
    weatherProvider: isOpenWeatherConfigured() ? 'OpenWeather Live' : 'Simulated Scenario Fallback',
    timestamp: new Date().toISOString(),
  });
});

apiRouter.get('/overview', (req, res) => {
  const severityFilter = typeof req.query.severity === 'string' ? req.query.severity : 'All';
  const state = dataStore.getState();

  const filteredEmergencies = state.emergencies.filter((e) => {
    if (severityFilter === 'All') return true;
    if (severityFilter === 'Resolved') return e.status === 'Resolved';
    return e.severity === severityFilter;
  });

  const activeEmergencies = state.emergencies.filter((e) => e.status !== 'Resolved');
  const criticalZones = activeEmergencies.filter((e) => e.severity === 'Critical');
  const availableVehicles = state.vehicles.filter((v) => v.status === 'Available');
  const activeDeliveries = state.deliveries.filter((d) =>
    ['Pending Approval', 'Approved', 'Preparing', 'Dispatched', 'In Transit'].includes(d.status)
  );
  const pendingRequests = state.emergencyRequests.filter((r) => r.fulfilmentStatus === 'Pending');

  const sumUnreserved = (category: string) =>
    state.inventoryItems
      .filter((i) => i.category === category)
      .reduce((acc, i) => acc + Math.max(0, i.quantity - i.reservedQuantity), 0);

  // Chart 1: Emergency response activity
  const emergencyActivitySeries = [
    { window: '-4h', detected: 1, dispatched: 0, resolved: 0 },
    { window: '-3h', detected: 2, dispatched: 1, resolved: 0 },
    { window: '-2h', detected: 3, dispatched: 1, resolved: 1 },
    { window: '-1h', detected: 4, dispatched: 2, resolved: 1 },
    {
      window: 'Now',
      detected: state.emergencies.length,
      dispatched: state.deliveries.filter((d) => d.status !== 'Cancelled').length,
      resolved: state.emergencies.filter((e) => e.status === 'Resolved').length,
    },
  ];

  // Chart 2: Resource distribution across categories
  const categories = SupplyCategorySchema.options;
  const resourceDistribution = categories.map((cat) => {
    const items = state.inventoryItems.filter((i) => i.category === cat);
    const total = items.reduce((s, i) => s + i.quantity, 0);
    const reserved = items.reduce((s, i) => s + i.reservedQuantity, 0);
    return {
      category: cat,
      available: Math.max(0, total - reserved),
      reserved,
    };
  });

  // Chart 3: Delivery completion statistics
  const deliveryStatuses = ['In Transit', 'Dispatched', 'Delivered', 'Pending Approval', 'Failed', 'Cancelled'];
  const deliveryStats = deliveryStatuses
    .map((status) => ({
      status,
      count: state.deliveries.filter((d) => d.status === status).length,
    }))
    .filter((d) => d.count > 0);

  // Chart 4: Vehicle utilisation
  const vehicleStatuses = VehicleStatusSchema.options.map((status) => ({
    status,
    count: state.vehicles.filter((v) => v.status === status).length,
  }));

  // Chart 5: Emergency priority distribution
  const priorityDistribution = SeveritySchema.options.map((severity) => ({
    severity,
    count: state.emergencies.filter((e) => e.severity === severity).length,
  }));

  res.json({
    storageMode: dataStore.getStorageMode(),
    aiStatus: getAiConfigStatus(),
    simulationWeather: state.simulationWeather,
    kpis: {
      totalActiveEmergencies: activeEmergencies.length,
      criticalEmergencyZones: criticalZones.length,
      availableReliefVehicles: availableVehicles.length,
      totalVehicles: state.vehicles.length,
      activeDeliveries: activeDeliveries.length,
      availableFoodSupplies: sumUnreserved('Food packets'),
      availableWaterSupplies: sumUnreserved('Drinking water'),
      availableMedicalKits: sumUnreserved('Medical kits'),
      pendingEmergencyRequests: pendingRequests.length,
    },
    charts: {
      emergencyActivitySeries,
      resourceDistribution,
      deliveryStats,
      vehicleStatuses,
      priorityDistribution,
    },
    emergencies: filteredEmergencies,
    recentActivity: state.activityLogs.slice(0, 15),
    unreadNotifications: state.notifications.filter((n) => !n.isRead).length,
  });
});

// ============================================================================
// AI CONFIGURATION
// ============================================================================
apiRouter.get('/config/ai', (_req, res) => {
  res.json({
    ...getAiConfigStatus(),
    weatherConfigured: isOpenWeatherConfigured(),
    storageMode: dataStore.getStorageMode(),
  });
});

apiRouter.post('/config/ai/test', async (_req, res) => {
  const status = await testGeminiConnection();
  res.json(status);
});

// ============================================================================
// EMERGENCIES (MODULE C)
// ============================================================================
const EmergencyCreateSchema = z.object({
  title: z.string().min(3).max(160),
  type: EmergencyTypeSchema,
  description: z.string().min(5).max(1200),
  location: z.string().min(2).max(160),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  severity: SeveritySchema,
  affectedPopulation: z.number().int().min(0),
  status: EmergencyStatusSchema.optional().default('Detected'),
  estimatedRequirements: z
    .array(
      z.object({
        category: SupplyCategorySchema,
        quantity: z.number().int().positive(),
        unit: z.string().min(1),
      })
    )
    .optional()
    .default([]),
});

apiRouter.get('/emergencies', (req, res) => {
  const severity = typeof req.query.severity === 'string' ? req.query.severity : undefined;
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  let items = dataStore.getState().emergencies;
  if (severity && severity !== 'All') {
    items = items.filter((e) => e.severity === severity);
  }
  if (status && status !== 'All') {
    items = items.filter((e) => e.status === status);
  }
  res.json({ emergencies: items });
});

apiRouter.get('/emergencies/:id', (req, res) => {
  const state = dataStore.getState();
  const emergency = state.emergencies.find((e) => e.id === req.params.id);
  if (!emergency) {
    res.status(404).json({ error: 'Emergency not found' });
    return;
  }
  const relatedDeliveries = state.deliveries.filter((d) => d.emergencyId === emergency.id);
  const relatedRequests = state.emergencyRequests.filter((r) => r.emergencyId === emergency.id);
  const relatedAgentRuns = state.aiAgentRuns.filter((a) => a.emergencyId === emergency.id);
  res.json({
    emergency,
    deliveries: relatedDeliveries,
    requests: relatedRequests,
    agentRuns: relatedAgentRuns,
  });
});

apiRouter.post(
  '/emergencies',
  requireRoles(['Administrator', 'Emergency Coordinator']),
  (req, res) => {
    const parsed = EmergencyCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }

    const now = new Date().toISOString();
    const emergency = {
      id: randomUUID(),
      ...parsed.data,
      aiRecommendation: null,
      createdAt: now,
      updatedAt: now,
    };

    dataStore.getState().emergencies.unshift(emergency);
    dataStore.addActivity({
      eventType: 'EMERGENCY_DETECTED',
      title: `New ${emergency.severity} ${emergency.type}: ${emergency.title}`,
      description: `${emergency.location} — ${emergency.affectedPopulation.toLocaleString()} affected.`,
      severity: emergency.severity === 'Critical' ? 'critical' : 'warning',
      entityType: 'emergency',
      entityId: emergency.id,
      actor: req.actorName || 'Emergency Coordinator',
    });

    if (emergency.severity === 'Critical' || emergency.severity === 'High') {
      dataStore.addNotification({
        type: 'CRITICAL_EMERGENCY',
        title: `${emergency.severity} Emergency: ${emergency.title}`,
        message: `${emergency.location} (${emergency.affectedPopulation.toLocaleString()} residents impacted).`,
        severity: emergency.severity === 'Critical' ? 'critical' : 'warning',
        relatedEntityType: 'emergency',
        relatedEntityId: emergency.id,
      });
    }

    dataStore.save();
    res.status(201).json({ emergency });
  }
);

apiRouter.patch(
  '/emergencies/:id',
  requireRoles(['Administrator', 'Emergency Coordinator']),
  (req, res) => {
    const parsed = EmergencyCreateSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const emergency = dataStore.getState().emergencies.find((e) => e.id === req.params.id);
    if (!emergency) {
      res.status(404).json({ error: 'Emergency not found' });
      return;
    }
    Object.assign(emergency, parsed.data, { updatedAt: new Date().toISOString() });
    dataStore.addActivity({
      eventType: 'EMERGENCY_UPDATED',
      title: `Updated emergency: ${emergency.title}`,
      description: `Status: ${emergency.status} | Severity: ${emergency.severity}`,
      severity: 'info',
      entityType: 'emergency',
      entityId: emergency.id,
      actor: req.actorName || 'Emergency Coordinator',
    });
    dataStore.save();
    res.json({ emergency });
  }
);

// ============================================================================
// WAREHOUSES & INVENTORY (MODULE F)
// ============================================================================
apiRouter.get('/warehouses', (_req, res) => {
  const state = dataStore.getState();
  const warehouses = state.warehouses.map((w) => {
    const items = state.inventoryItems.filter((i) => i.warehouseId === w.id);
    const totalUnits = items.reduce((s, i) => s + i.quantity, 0);
    const reservedUnits = items.reduce((s, i) => s + i.reservedQuantity, 0);
    return { ...w, totalUnits, reservedUnits, itemCount: items.length };
  });
  res.json({ warehouses });
});

const InventoryCreateSchema = z.object({
  itemCode: z.string().min(2).max(40).optional(),
  name: z.string().min(2).max(120),
  category: SupplyCategorySchema,
  quantity: z.number().int().min(0),
  reservedQuantity: z.number().int().min(0).optional().default(0),
  unit: z.string().min(1).max(30),
  warehouseId: z.string().min(1),
  supplierId: z.string().nullable().optional(),
  lowStockThreshold: z.number().int().min(0).optional().default(100),
  expiryDate: z.string().nullable().optional(),
});

apiRouter.get('/inventory', (req, res) => {
  const state = dataStore.getState();
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const warehouseId = typeof req.query.warehouseId === 'string' ? req.query.warehouseId : undefined;
  const q = typeof req.query.q === 'string' ? req.query.q.toLowerCase().trim() : '';

  let items = state.inventoryItems;
  if (category && category !== 'All') items = items.filter((i) => i.category === category);
  if (warehouseId && warehouseId !== 'All') items = items.filter((i) => i.warehouseId === warehouseId);
  if (q) {
    items = items.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        i.itemCode.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q)
    );
  }
  res.json({ inventory: items });
});

apiRouter.post(
  '/inventory',
  requireRoles(['Administrator', 'Emergency Coordinator', 'Logistics Operator']),
  (req, res) => {
    const parsed = InventoryCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const { reservedQuantity, quantity } = parsed.data;
    if (reservedQuantity > quantity) {
      res.status(400).json({ error: 'Reserved quantity cannot exceed total stock quantity.' });
      return;
    }

    const item = {
      id: randomUUID(),
      itemCode: parsed.data.itemCode || `INV-${Math.floor(1000 + Math.random() * 9000)}`,
      name: parsed.data.name,
      category: parsed.data.category,
      quantity,
      reservedQuantity,
      unit: parsed.data.unit,
      warehouseId: parsed.data.warehouseId,
      supplierId: parsed.data.supplierId ?? null,
      lowStockThreshold: parsed.data.lowStockThreshold,
      expiryDate: parsed.data.expiryDate ?? null,
      availabilityStatus: 'In Stock' as const,
      updatedAt: new Date().toISOString(),
    };
    dataStore.recomputeAvailabilityStatus(item);
    dataStore.getState().inventoryItems.unshift(item);
    dataStore.addActivity({
      eventType: 'INVENTORY_ADDED',
      title: `Added inventory: ${item.name}`,
      description: `${item.quantity} ${item.unit} (${item.category}) registered.`,
      severity: 'info',
      entityType: 'inventory',
      entityId: item.id,
      actor: req.actorName || 'Logistics Operator',
    });
    dataStore.save();
    res.status(201).json({ item });
  }
);

apiRouter.patch(
  '/inventory/:id',
  requireRoles(['Administrator', 'Emergency Coordinator', 'Logistics Operator']),
  (req, res) => {
    const parsed = InventoryCreateSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const item = dataStore.getState().inventoryItems.find((i) => i.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Inventory item not found' });
      return;
    }

    const nextQty = parsed.data.quantity ?? item.quantity;
    const nextReserved = parsed.data.reservedQuantity ?? item.reservedQuantity;
    if (nextQty < 0 || nextReserved < 0) {
      res.status(400).json({ error: 'Negative stock quantities are strictly prohibited.' });
      return;
    }
    if (nextReserved > nextQty) {
      res.status(400).json({ error: 'Total quantity cannot be reduced below reserved quantity.' });
      return;
    }

    Object.assign(item, parsed.data);
    dataStore.recomputeAvailabilityStatus(item);
    dataStore.save();
    res.json({ item });
  }
);

apiRouter.delete(
  '/inventory/:id',
  requireRoles(['Administrator', 'Logistics Operator']),
  (req, res) => {
    const state = dataStore.getState();
    const idx = state.inventoryItems.findIndex((i) => i.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Inventory item not found' });
      return;
    }
    if (state.inventoryItems[idx].reservedQuantity > 0) {
      res.status(400).json({ error: 'Cannot remove inventory item with active reservations.' });
      return;
    }
    state.inventoryItems.splice(idx, 1);
    dataStore.save();
    res.json({ deleted: true });
  }
);

// ============================================================================
// SUPPLIERS (MODULE G)
// ============================================================================
const SupplierSchema = z.object({
  name: z.string().min(2).max(140),
  contactName: z.string().min(2).max(100),
  contactPhone: z.string().min(5).max(40),
  contactEmail: z.string().email(),
  location: z.string().min(2).max(160),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  availableProducts: z.array(SupplyCategorySchema).min(1),
  availableQuantity: z.number().int().min(0),
  reliabilityScore: z.number().min(0).max(1),
  availabilityStatus: z.enum(['Available', 'Limited', 'Unavailable']),
});

apiRouter.get('/suppliers', (_req, res) => {
  res.json({ suppliers: dataStore.getState().suppliers });
});

apiRouter.get('/suppliers/match', (req, res) => {
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const lat = Number(req.query.lat || 18.5204);
  const lng = Number(req.query.lng || 73.8567);

  const matches = dataStore
    .getState()
    .suppliers.filter((s) => {
      if (s.availabilityStatus === 'Unavailable') return false;
      if (!category || category === 'All') return true;
      return s.availableProducts.includes(category as z.infer<typeof SupplyCategorySchema>);
    })
    .map((s) => {
      const distanceKm = haversineDistanceKm(lat, lng, s.latitude, s.longitude);
      const matchScore = Math.round(
        s.reliabilityScore * 60 + Math.max(0, 30 - distanceKm) + (s.availableQuantity > 1000 ? 10 : 4)
      );
      return { ...s, distanceKm, matchScore };
    })
    .sort((a, b) => b.matchScore - a.matchScore);

  res.json({ matches });
});

apiRouter.post(
  '/suppliers',
  requireRoles(['Administrator', 'Logistics Operator']),
  (req, res) => {
    const parsed = SupplierSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const supplier = { id: randomUUID(), ...parsed.data };
    dataStore.getState().suppliers.unshift(supplier);
    dataStore.addActivity({
      eventType: 'SUPPLIER_IDENTIFIED',
      title: `Supplier registered: ${supplier.name}`,
      description: `${supplier.availableProducts.join(', ')} (${supplier.availableQuantity} units) at ${supplier.location}.`,
      severity: 'info',
      entityType: 'supplier',
      entityId: supplier.id,
      actor: req.actorName || 'Logistics Operator',
    });
    dataStore.save();
    res.status(201).json({ supplier });
  }
);

apiRouter.patch(
  '/suppliers/:id',
  requireRoles(['Administrator', 'Logistics Operator']),
  (req, res) => {
    const parsed = SupplierSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const supplier = dataStore.getState().suppliers.find((s) => s.id === req.params.id);
    if (!supplier) {
      res.status(404).json({ error: 'Supplier not found' });
      return;
    }
    Object.assign(supplier, parsed.data);
    dataStore.save();
    res.json({ supplier });
  }
);

// ============================================================================
// FLEET MANAGEMENT (MODULE H)
// ============================================================================
const VehicleCreateSchema = z.object({
  registrationNumber: z.string().min(3).max(30),
  name: z.string().min(2).max(100),
  type: VehicleTypeSchema,
  carryingCapacityKg: z.number().int().positive(),
  carryingCapacityUnits: z.number().int().positive(),
  currentLocation: z.string().min(2).max(160),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  assignedWarehouseId: z.string().nullable().optional(),
  status: VehicleStatusSchema.optional().default('Available'),
});

apiRouter.get('/vehicles', (_req, res) => {
  res.json({ vehicles: dataStore.getState().vehicles });
});

apiRouter.post(
  '/vehicles',
  requireRoles(['Administrator', 'Logistics Operator']),
  (req, res) => {
    const parsed = VehicleCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const vehicle = {
      id: randomUUID(),
      ...parsed.data,
      assignedWarehouseId: parsed.data.assignedWarehouseId ?? null,
      currentDeliveryId: null,
      etaMinutes: null,
      isSimulatedTelemetry: true,
    };
    dataStore.getState().vehicles.unshift(vehicle);
    dataStore.save();
    res.status(201).json({ vehicle });
  }
);

apiRouter.patch(
  '/vehicles/:id',
  requireRoles(['Administrator', 'Emergency Coordinator', 'Logistics Operator']),
  (req, res) => {
    const parsed = VehicleCreateSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const vehicle = dataStore.getState().vehicles.find((v) => v.id === req.params.id);
    if (!vehicle) {
      res.status(404).json({ error: 'Vehicle not found' });
      return;
    }
    Object.assign(vehicle, parsed.data);
    dataStore.save();
    res.json({ vehicle });
  }
);

// ============================================================================
// EMERGENCY REQUESTS (MODULE I)
// ============================================================================
const RequestCreateSchema = z.object({
  emergencyId: z.string().min(1),
  destination: z.string().min(2).max(160),
  destinationLat: z.number().min(-90).max(90),
  destinationLng: z.number().min(-180).max(180),
  priority: SeveritySchema,
  notes: z.string().max(600).optional(),
  items: z
    .array(
      z.object({
        category: SupplyCategorySchema,
        itemName: z.string().min(2),
        requiredQuantity: z.number().int().positive(),
        unit: z.string().min(1),
      })
    )
    .min(1),
});

apiRouter.get('/requests', (_req, res) => {
  const requests = dataStore.getState().emergencyRequests.map((r) => ({
    ...r,
    availabilityAssessment: computeRequestAvailability(r.items),
  }));
  res.json({ requests });
});

apiRouter.post(
  '/requests',
  requireRoles(['Administrator', 'Emergency Coordinator', 'Logistics Operator']),
  (req, res) => {
    const parsed = RequestCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const items = parsed.data.items.map((item) => ({
      id: randomUUID(),
      ...item,
      allocatedQuantity: 0,
    }));
    const request = {
      id: randomUUID(),
      requestCode: `REQ-PNQ-${Math.floor(200 + Math.random() * 799)}`,
      emergencyId: parsed.data.emergencyId,
      destination: parsed.data.destination,
      destinationLat: parsed.data.destinationLat,
      destinationLng: parsed.data.destinationLng,
      priority: parsed.data.priority,
      fulfilmentStatus: 'Pending' as const,
      availabilityAssessment: computeRequestAvailability(items),
      items,
      notes: parsed.data.notes,
      requestedAt: new Date().toISOString(),
      approvedBy: null,
      approvedAt: null,
    };
    dataStore.getState().emergencyRequests.unshift(request);
    dataStore.addActivity({
      eventType: 'REQUEST_CREATED',
      title: `Relief request ${request.requestCode} submitted`,
      description: `${request.destination} (${request.availabilityAssessment})`,
      severity: request.priority === 'Critical' ? 'warning' : 'info',
      entityType: 'request',
      entityId: request.id,
      actor: req.actorName || 'Emergency Coordinator',
    });
    dataStore.save();
    res.status(201).json({ request });
  }
);

apiRouter.post(
  '/requests/:id/approve',
  requireRoles(['Administrator', 'Emergency Coordinator']),
  async (req, res) => {
    const request = dataStore.getState().emergencyRequests.find((r) => r.id === req.params.id);
    if (!request) {
      res.status(404).json({ error: 'Emergency request not found' });
      return;
    }
    if (request.fulfilmentStatus !== 'Pending') {
      res.status(400).json({ error: `Request is already "${request.fulfilmentStatus}".` });
      return;
    }
    try {
      const delivery = await executeTransactionalDispatch({
        emergencyId: request.emergencyId,
        requestId: request.id,
        warehouseId: typeof req.body?.warehouseId === 'string' ? req.body.warehouseId : undefined,
        vehicleId: typeof req.body?.vehicleId === 'string' ? req.body.vehicleId : undefined,
        items: request.items.map((i) => ({
          category: i.category,
          itemName: i.itemName,
          quantity: i.requiredQuantity,
          unit: i.unit,
        })),
        humanApproved: true,
        approvedBy: req.actorName || 'Emergency Coordinator',
      });
      res.json({ request, delivery });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Approval dispatch failed' });
    }
  }
);

apiRouter.post(
  '/requests/:id/cancel',
  requireRoles(['Administrator', 'Emergency Coordinator']),
  (req, res) => {
    const request = dataStore.getState().emergencyRequests.find((r) => r.id === req.params.id);
    if (!request) {
      res.status(404).json({ error: 'Emergency request not found' });
      return;
    }
    request.fulfilmentStatus = 'Cancelled';
    dataStore.save();
    res.json({ request });
  }
);

// ============================================================================
// DELIVERIES & DISPATCH (MODULE J)
// ============================================================================
const ManualDispatchSchema = z.object({
  emergencyId: z.string().min(1),
  requestId: z.string().nullable().optional(),
  warehouseId: z.string().optional(),
  vehicleId: z.string().optional(),
  humanApproved: z.boolean(),
  items: z
    .array(
      z.object({
        inventoryItemId: z.string().optional(),
        category: SupplyCategorySchema,
        itemName: z.string().optional(),
        quantity: z.number().int().positive(),
        unit: z.string().optional(),
      })
    )
    .min(1),
});

apiRouter.get('/deliveries', (_req, res) => {
  res.json({ deliveries: dataStore.getState().deliveries });
});

apiRouter.post(
  '/deliveries/dispatch',
  requireRoles(['Administrator', 'Emergency Coordinator', 'Logistics Operator']),
  async (req, res) => {
    const parsed = ManualDispatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    try {
      const delivery = await executeTransactionalDispatch({
        ...parsed.data,
        approvedBy: req.actorName || 'Emergency Coordinator',
      });
      res.status(201).json({ delivery });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Dispatch error' });
    }
  }
);

apiRouter.patch(
  '/deliveries/:id/status',
  requireRoles(['Administrator', 'Emergency Coordinator', 'Logistics Operator']),
  async (req, res) => {
    const parsed = z
      .object({
        status: DeliveryStatusSchema,
        failureReason: z.string().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    try {
      const delivery = await updateDeliveryStatus(
        req.params.id,
        parsed.data.status,
        req.actorName || 'Logistics Operator',
        parsed.data.failureReason
      );
      res.json({ delivery });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Update failed' });
    }
  }
);

apiRouter.post(
  '/deliveries/advance-simulation',
  requireRoles(['Administrator', 'Emergency Coordinator', 'Logistics Operator']),
  async (_req, res) => {
    const result = await advanceSimulatedDeliveries(25);
    res.json(result);
  }
);

// ============================================================================
// ROAD HAZARDS & ROUTING (MODULE D)
// ============================================================================
const HazardSchema = z.object({
  title: z.string().min(3).max(140),
  hazardType: z.enum([
    'Flooded Road',
    'Bridge Damaged',
    'Landslide Blockage',
    'Power Line Down',
    'Traffic Bottleneck',
  ]),
  severity: z.enum(['Critical', 'High', 'Medium']),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  radiusMeters: z.number().int().min(100).max(5000).default(600),
  isRoadClosed: z.boolean().default(true),
});

apiRouter.get('/hazards', (_req, res) => {
  res.json({ hazards: dataStore.getState().roadHazards });
});

apiRouter.post(
  '/hazards',
  requireRoles(['Administrator', 'Emergency Coordinator', 'Logistics Operator']),
  (req, res) => {
    const parsed = HazardSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    const hazard = {
      id: randomUUID(),
      ...parsed.data,
      isActive: true,
      reportedBy: req.actorName || 'Field Operations',
      createdAt: new Date().toISOString(),
    };
    dataStore.getState().roadHazards.unshift(hazard);
    dataStore.addActivity({
      eventType: 'ROUTE_BLOCKED',
      title: `Road hazard flagged: ${hazard.title}`,
      description: `${hazard.hazardType} (${hazard.severity}) — road closure: ${hazard.isRoadClosed ? 'YES' : 'NO'}.`,
      severity: hazard.severity === 'Critical' ? 'critical' : 'warning',
      entityType: 'hazard',
      entityId: hazard.id,
      actor: req.actorName || 'Field Operations',
    });
    dataStore.addNotification({
      type: 'ROUTE_BLOCKED',
      title: `Hazard Alert: ${hazard.title}`,
      message: `${hazard.hazardType} reported; route optimization penalties updated.`,
      severity: 'warning',
      relatedEntityType: 'hazard',
      relatedEntityId: hazard.id,
    });
    dataStore.save();
    res.status(201).json({ hazard });
  }
);

apiRouter.patch(
  '/hazards/:id',
  requireRoles(['Administrator', 'Emergency Coordinator', 'Logistics Operator']),
  (req, res) => {
    const hazard = dataStore.getState().roadHazards.find((h) => h.id === req.params.id);
    if (!hazard) {
      res.status(404).json({ error: 'Hazard not found' });
      return;
    }
    if (typeof req.body?.isActive === 'boolean') hazard.isActive = req.body.isActive;
    if (typeof req.body?.isRoadClosed === 'boolean') hazard.isRoadClosed = req.body.isRoadClosed;
    dataStore.save();
    res.json({ hazard });
  }
);

apiRouter.post('/routes/calculate', async (req, res) => {
  const parsed = z
    .object({
      originLat: z.number(),
      originLng: z.number(),
      destLat: z.number(),
      destLng: z.number(),
      vehicleType: VehicleTypeSchema.optional(),
    })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const route = await calculateSafeRoute({
    ...parsed.data,
    hazards: dataStore.getState().roadHazards,
  });
  res.json({ route });
});

// ============================================================================
// AI MULTI-AGENT ORCHESTRATION (MODULE E)
// ============================================================================
apiRouter.get('/agents/runs', (_req, res) => {
  const state = dataStore.getState();
  res.json({
    runs: state.aiAgentRuns,
    plans: state.coordinatorPlans,
    aiStatus: getAiConfigStatus(),
  });
});

apiRouter.post(
  '/agents/orchestrate/:emergencyId',
  requireRoles(['Administrator', 'Emergency Coordinator']),
  async (req, res) => {
    try {
      const plan = await runSwarmOrchestration(
        req.params.emergencyId,
        req.actorName || 'Emergency Coordinator'
      );
      res.status(201).json({ plan });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Orchestration failed' });
    }
  }
);

apiRouter.post(
  '/agents/plans/:orchestrationId/approve',
  requireRoles(['Administrator', 'Emergency Coordinator']),
  async (req, res) => {
    try {
      const result = await approveCoordinatorPlan(
        req.params.orchestrationId,
        req.actorName || 'Emergency Coordinator'
      );
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Approval failed' });
    }
  }
);

apiRouter.post(
  '/agents/plans/:orchestrationId/reject',
  requireRoles(['Administrator', 'Emergency Coordinator']),
  (req, res) => {
    try {
      const plan = rejectCoordinatorPlan(
        req.params.orchestrationId,
        req.actorName || 'Emergency Coordinator',
        typeof req.body?.reason === 'string' ? req.body.reason : undefined
      );
      res.json({ plan });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Rejection failed' });
    }
  }
);

// ============================================================================
// ANALYTICS & CSV REPORTING (MODULE K)
// ============================================================================
apiRouter.get('/analytics', (req, res) => {
  const state = dataStore.getState();
  const typeFilter = typeof req.query.type === 'string' ? req.query.type : 'All';
  const severityFilter = typeof req.query.severity === 'string' ? req.query.severity : 'All';
  const warehouseFilter = typeof req.query.warehouseId === 'string' ? req.query.warehouseId : 'All';
  const deliveryStatusFilter =
    typeof req.query.deliveryStatus === 'string' ? req.query.deliveryStatus : 'All';

  const emergencies = state.emergencies.filter(
    (e) =>
      (typeFilter === 'All' || e.type === typeFilter) &&
      (severityFilter === 'All' || e.severity === severityFilter)
  );
  const emergencyIds = new Set(emergencies.map((e) => e.id));

  const deliveries = state.deliveries.filter(
    (d) =>
      emergencyIds.has(d.emergencyId) &&
      (warehouseFilter === 'All' || d.warehouseId === warehouseFilter) &&
      (deliveryStatusFilter === 'All' || d.status === deliveryStatusFilter)
  );

  const deliveredCount = deliveries.filter((d) => d.status === 'Delivered').length;
  const failedCount = deliveries.filter((d) => d.status === 'Failed').length;
  const terminalCount = deliveredCount + failedCount;
  const completionRatePct =
    terminalCount > 0 ? Math.round((deliveredCount / terminalCount) * 100) : 100;

  const avgResponseMinutes =
    deliveries.length > 0
      ? Math.round(
          deliveries.reduce((sum, d) => sum + d.estimatedDurationMin, 0) / deliveries.length
        )
      : 0;

  const totalInventory = state.inventoryItems.reduce((s, i) => s + i.quantity, 0);
  const reservedInventory = state.inventoryItems.reduce((s, i) => s + i.reservedQuantity, 0);
  const resourceUtilisationPct =
    totalInventory > 0 ? Math.round((reservedInventory / totalInventory) * 100) : 0;

  const busyVehicles = state.vehicles.filter((v) =>
    ['Assigned', 'In Transit'].includes(v.status)
  ).length;
  const vehicleUtilisationPct =
    state.vehicles.length > 0 ? Math.round((busyVehicles / state.vehicles.length) * 100) : 0;

  const shortagesCount = state.inventoryItems.filter(
    (i) => i.availabilityStatus !== 'In Stock'
  ).length;

  const emergencyDistribution = EmergencyTypeSchema.options.map((type) => ({
    type,
    count: emergencies.filter((e) => e.type === type).length,
    affectedPopulation: emergencies
      .filter((e) => e.type === type)
      .reduce((s, e) => s + e.affectedPopulation, 0),
  }));

  res.json({
    metrics: {
      totalEmergenciesHandled: emergencies.length,
      avgResponseMinutes,
      deliveryCompletionRatePct: completionRatePct,
      resourceUtilisationPct,
      vehicleUtilisationPct,
      inventoryShortages: shortagesCount,
      failedDeliveries: failedCount,
      totalDeliveries: deliveries.length,
    },
    emergencyDistribution,
    deliveries,
  });
});

apiRouter.get('/analytics/export.csv', (_req, res) => {
  const state = dataStore.getState();
  const header = [
    'DispatchCode',
    'Status',
    'OriginWarehouse',
    'Destination',
    'DistanceKm',
    'EstimatedMinutes',
    'RouteRiskScore',
    'RoutingProvider',
    'HumanApproved',
    'CreatedAt',
  ].join(',');

  const rows = state.deliveries.map((d) =>
    [
      d.dispatchCode,
      d.status,
      `"${d.originName.replace(/"/g, '""')}"`,
      `"${d.destinationName.replace(/"/g, '""')}"`,
      d.distanceKm,
      d.estimatedDurationMin,
      d.routeRiskScore,
      d.routingProvider,
      d.humanApproved,
      d.createdAt,
    ].join(',')
  );

  const csv = [header, ...rows].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="resqswarm-operational-report.csv"');
  res.send(csv);
});

// ============================================================================
// NOTIFICATIONS & ACTIVITY LOGS (MODULE L)
// ============================================================================
apiRouter.get('/notifications', (_req, res) => {
  const state = dataStore.getState();
  res.json({
    notifications: state.notifications,
    unreadCount: state.notifications.filter((n) => !n.isRead).length,
  });
});

apiRouter.post('/notifications/:id/read', (req, res) => {
  const n = dataStore.getState().notifications.find((item) => item.id === req.params.id);
  if (!n) {
    res.status(404).json({ error: 'Notification not found' });
    return;
  }
  n.isRead = true;
  dataStore.save();
  res.json({ notification: n });
});

apiRouter.post('/notifications/read-all', (_req, res) => {
  for (const n of dataStore.getState().notifications) {
    n.isRead = true;
  }
  dataStore.save();
  res.json({ ok: true });
});

apiRouter.get('/activity', (_req, res) => {
  res.json({ activityLogs: dataStore.getState().activityLogs });
});

// ============================================================================
// SIMULATION CENTRE (MODULE 7)
// ============================================================================
const SIMULATION_SCENARIOS = [
  {
    id: 'monsoon-flash-flood',
    name: 'Mula-Mutha Monsoon Flash Flood',
    description:
      'Simulates extreme Pune monsoon discharge (62 mm/hr) inundating Wakad-Hinjewadi riverfront and closing Sangamwadi Bridge.',
    severity: 'Critical' as const,
    type: 'Flood' as const,
    location: 'Wakad Riverside Colony, Pimpri-Chinchwad, Pune',
    latitude: 18.5987,
    longitude: 73.7604,
    affectedPopulation: 6200,
    rainfallMmHr: 62,
    windSpeedKmh: 48,
    hazard: {
      title: 'Sangamwadi Bridge Flood Overtopping (Simulated)',
      hazardType: 'Bridge Damaged' as const,
      latitude: 18.5326,
      longitude: 73.8689,
    },
    requirements: [
      { category: 'Food packets' as const, quantity: 1100, unit: 'packets' },
      { category: 'Drinking water' as const, quantity: 1800, unit: 'bottles' },
      { category: 'Medical kits' as const, quantity: 140, unit: 'kits' },
    ],
  },
  {
    id: 'khadakwasla-landslide',
    name: 'Khadakwasla–Sinhagad Ghat Landslide',
    description:
      'Heavy hillside runoff triggers a mudslide blocking Sinhagad Ghat access, stranding 1,450 villagers needing rapid rescue gear.',
    severity: 'High' as const,
    type: 'Landslide' as const,
    location: 'Donje–Khadakwasla Foothills, Pune',
    latitude: 18.4368,
    longitude: 73.7641,
    affectedPopulation: 1450,
    rainfallMmHr: 46,
    windSpeedKmh: 34,
    hazard: {
      title: 'Khadakwasla Dam Road Debris Blockage (Simulated)',
      hazardType: 'Landslide Blockage' as const,
      latitude: 18.4508,
      longitude: 73.7824,
    },
    requirements: [
      { category: 'Food packets' as const, quantity: 400, unit: 'packets' },
      { category: 'Rescue equipment' as const, quantity: 35, unit: 'kits' },
      { category: 'Blankets' as const, quantity: 300, unit: 'blankets' },
    ],
  },
  {
    id: 'sahyadri-medical-surge',
    name: 'Sahyadri Tremor & Trauma Medical Surge',
    description:
      'Localized 4.6 seismic event causes structural damage in Kondhwa–NIBM zone, triggering urgent trauma kit & medicine demand.',
    severity: 'Critical' as const,
    type: 'Earthquake' as const,
    location: 'Kondhwa Khurd, South-East Pune',
    latitude: 18.4702,
    longitude: 73.8906,
    affectedPopulation: 3400,
    rainfallMmHr: 12,
    windSpeedKmh: 19,
    hazard: {
      title: 'Katraj–Kondhwa Underpass Structural Cracks (Simulated)',
      hazardType: 'Bridge Damaged' as const,
      latitude: 18.4596,
      longitude: 73.8768,
    },
    requirements: [
      { category: 'Medical kits' as const, quantity: 220, unit: 'kits' },
      { category: 'Medicines' as const, quantity: 180, unit: 'packs' },
      { category: 'Drinking water' as const, quantity: 1000, unit: 'bottles' },
    ],
  },
];

apiRouter.get('/simulation/scenarios', (_req, res) => {
  res.json({
    scenarios: SIMULATION_SCENARIOS,
    weather: dataStore.getState().simulationWeather,
  });
});

apiRouter.post(
  '/simulation/trigger',
  requireRoles(['Administrator', 'Emergency Coordinator']),
  async (req, res) => {
    const scenarioId = String(req.body?.scenarioId || '');
    const scenario = SIMULATION_SCENARIOS.find((s) => s.id === scenarioId);
    if (!scenario) {
      res.status(404).json({ error: 'Simulation scenario not found' });
      return;
    }

    const state = dataStore.getState();
    const now = new Date().toISOString();

    state.simulationWeather = {
      overrideActive: true,
      rainfallMmHr: scenario.rainfallMmHr,
      windSpeedKmh: scenario.windSpeedKmh,
      condition: `Simulated ${scenario.type} Storm Cell`,
      alertMessage: `Simulation scenario "${scenario.name}" active.`,
    };

    const emergency = {
      id: randomUUID(),
      title: `[SIM] ${scenario.name}`,
      type: scenario.type,
      description: scenario.description,
      location: scenario.location,
      latitude: scenario.latitude,
      longitude: scenario.longitude,
      severity: scenario.severity,
      affectedPopulation: scenario.affectedPopulation,
      status: 'Detected' as const,
      estimatedRequirements: scenario.requirements,
      aiRecommendation: null,
      createdAt: now,
      updatedAt: now,
    };
    state.emergencies.unshift(emergency);

    const hazard = {
      id: randomUUID(),
      title: scenario.hazard.title,
      hazardType: scenario.hazard.hazardType,
      severity: scenario.severity === 'Critical' ? ('Critical' as const) : ('High' as const),
      latitude: scenario.hazard.latitude,
      longitude: scenario.hazard.longitude,
      radiusMeters: 650,
      isRoadClosed: true,
      isActive: true,
      reportedBy: 'Simulation Engine',
      createdAt: now,
    };
    state.roadHazards.unshift(hazard);

    dataStore.addActivity({
      eventType: 'SIMULATION_TRIGGERED',
      title: `Simulation triggered: ${scenario.name}`,
      description: `Injected emergency, weather spike (${scenario.rainfallMmHr} mm/hr), and road closure.`,
      severity: 'critical',
      entityType: 'emergency',
      entityId: emergency.id,
      actor: 'Simulation Centre',
    });

    dataStore.addNotification({
      type: 'CRITICAL_EMERGENCY',
      title: `Simulated Scenario Active: ${scenario.name}`,
      message: `Weather & hazard telemetry overridden. Run AI Swarm to stage response.`,
      severity: 'critical',
      relatedEntityType: 'emergency',
      relatedEntityId: emergency.id,
    });

    const autoOrchestrate = Boolean(req.body?.autoOrchestrate);
    let plan = null;
    if (autoOrchestrate) {
      plan = await runSwarmOrchestration(emergency.id, 'Simulation Engine');
    }

    dataStore.save();
    res.status(201).json({ emergency, hazard, plan, weather: state.simulationWeather });
  }
);

apiRouter.post(
  '/simulation/weather',
  requireRoles(['Administrator', 'Emergency Coordinator', 'Logistics Operator']),
  (req, res) => {
    const parsed = z
      .object({
        overrideActive: z.boolean(),
        rainfallMmHr: z.number().min(0).max(200),
        windSpeedKmh: z.number().min(0).max(180),
        condition: z.string().min(2).max(120),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.flatten() });
      return;
    }
    dataStore.getState().simulationWeather = {
      ...parsed.data,
      alertMessage: parsed.data.overrideActive
        ? `Manual Simulation Weather Override (${parsed.data.rainfallMmHr} mm/hr)`
        : 'Simulation weather override disabled.',
    };
    dataStore.save();
    res.json({ weather: dataStore.getState().simulationWeather });
  }
);

apiRouter.post(
  '/simulation/tick',
  requireRoles(['Administrator', 'Emergency Coordinator', 'Logistics Operator']),
  async (_req, res) => {
    const result = await advanceSimulatedDeliveries(25);
    res.json(result);
  }
);

apiRouter.post(
  '/simulation/reset',
  requireRoles(['Administrator', 'Emergency Coordinator']),
  (_req, res) => {
    dataStore.resetToSeed();
    res.json({ ok: true, message: 'Simulation reset to clean Pune baseline.' });
  }
);
