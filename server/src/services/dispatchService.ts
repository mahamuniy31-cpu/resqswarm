import { randomUUID } from 'node:crypto';
import { dataStore } from '../store/dataStore.js';
import type {
  Delivery,
  DeliveryItem,
  DeliveryStatus,
  SupplyCategory,
} from '../types/domain.js';
import { calculateSafeRoute } from '../utils/geo.js';

export interface ExecuteDispatchInput {
  emergencyId: string;
  requestId?: string | null;
  warehouseId?: string;
  vehicleId?: string;
  items: Array<{
    inventoryItemId?: string;
    category: SupplyCategory;
    itemName?: string;
    quantity: number;
    unit?: string;
  }>;
  humanApproved: boolean;
  approvedBy: string;
}

/**
 * 10-Step Transactional Relief Dispatch Workflow:
 * 1. Enforce human approval gate
 * 2. Prevent duplicate dispatches for same requestId
 * 3. Check & match resource availability in warehouse(s)
 * 4. Atomically reserve stock (preventing negative stock)
 * 5. Verify compatible available vehicle (preventing double assignment)
 * 6. Calculate hazard-aware safe route
 * 7. Create delivery order + delivery items
 * 8. Update vehicle status & assignment
 * 9. Update emergency & request statuses
 * 10. Record activity log & notification
 */
export async function executeTransactionalDispatch(
  input: ExecuteDispatchInput
): Promise<Delivery> {
  if (!input.humanApproved) {
    throw new Error('Human coordinator approval is mandatory before executing dispatch.');
  }

  return dataStore.withAtomicLock(async () => {
    const state = dataStore.getState();

    const emergency = state.emergencies.find((e) => e.id === input.emergencyId);
    if (!emergency) {
      throw new Error('Target emergency not found.');
    }

    if (input.requestId) {
      const existingDispatch = state.deliveries.find(
        (d) =>
          d.requestId === input.requestId &&
          !['Cancelled', 'Failed'].includes(d.status)
      );
      if (existingDispatch) {
        throw new Error(
          `Request is already covered by dispatch ${existingDispatch.dispatchCode}. Duplicate dispatch prevented.`
        );
      }
    }

    // Resolve warehouse & inventory lines
    const warehouse =
      state.warehouses.find((w) => w.id === input.warehouseId && w.status !== 'Offline') ||
      state.warehouses.find((w) => w.status === 'Operational');
    if (!warehouse) {
      throw new Error('No operational warehouse available for dispatch.');
    }

    const reservationLines: Array<{ inventoryItemId: string; quantity: number }> = [];
    const deliveryItems: DeliveryItem[] = [];

    for (const reqLine of input.items) {
      if (reqLine.quantity <= 0) continue;

      let candidate = reqLine.inventoryItemId
        ? state.inventoryItems.find((i) => i.id === reqLine.inventoryItemId)
        : undefined;

      if (!candidate) {
        // Prefer selected warehouse first, then any warehouse with sufficient unreserved stock
        candidate =
          state.inventoryItems.find(
            (i) =>
              i.warehouseId === warehouse.id &&
              i.category === reqLine.category &&
              i.quantity - i.reservedQuantity >= reqLine.quantity
          ) ||
          state.inventoryItems.find(
            (i) =>
              i.category === reqLine.category &&
              i.quantity - i.reservedQuantity >= reqLine.quantity
          );
      }

      if (!candidate) {
        throw new Error(
          `Insufficient available inventory for category "${reqLine.category}" (requested: ${reqLine.quantity}).`
        );
      }

      const available = candidate.quantity - candidate.reservedQuantity;
      if (available < reqLine.quantity) {
        throw new Error(
          `Insufficient unreserved stock for "${candidate.name}" (available: ${available}, requested: ${reqLine.quantity}).`
        );
      }

      reservationLines.push({ inventoryItemId: candidate.id, quantity: reqLine.quantity });
      deliveryItems.push({
        inventoryItemId: candidate.id,
        category: candidate.category,
        itemName: reqLine.itemName || candidate.name,
        quantity: reqLine.quantity,
        unit: reqLine.unit || candidate.unit,
      });
    }

    if (deliveryItems.length === 0) {
      throw new Error('At least one valid relief item is required for dispatch.');
    }

    const totalUnits = deliveryItems.reduce((acc, item) => acc + item.quantity, 0);

    // Find compatible available vehicle (preventing double assignment)
    let vehicle = input.vehicleId
      ? state.vehicles.find((v) => v.id === input.vehicleId)
      : undefined;

    if (vehicle) {
      if (vehicle.status !== 'Available' || vehicle.currentDeliveryId) {
        throw new Error(
          `Vehicle ${vehicle.registrationNumber} is currently "${vehicle.status}" and cannot be double-assigned.`
        );
      }
    } else {
      vehicle =
        state.vehicles
          .filter(
            (v) =>
              v.status === 'Available' &&
              !v.currentDeliveryId &&
              v.carryingCapacityUnits >= totalUnits
          )
          .sort((a, b) => {
            const aSameWh = a.assignedWarehouseId === warehouse.id ? 0 : 1;
            const bSameWh = b.assignedWarehouseId === warehouse.id ? 0 : 1;
            if (aSameWh !== bSameWh) return aSameWh - bSameWh;
            return a.carryingCapacityUnits - b.carryingCapacityUnits;
          })[0] ||
        state.vehicles.find((v) => v.status === 'Available' && !v.currentDeliveryId);
    }

    if (!vehicle) {
      throw new Error('No available relief vehicle is currently free for assignment.');
    }

    // Reserve stock atomically before finalizing dispatch
    dataStore.reserveInventoryLines(reservationLines);

    // Calculate hazard-aware safe route
    const route = await calculateSafeRoute({
      originLat: warehouse.latitude,
      originLng: warehouse.longitude,
      destLat: emergency.latitude,
      destLng: emergency.longitude,
      hazards: state.roadHazards,
      vehicleType: vehicle.type,
      weatherRiskScore: emergency.severity === 'Critical' ? 75 : 35,
    });

    const now = new Date().toISOString();
    const deliveryId = randomUUID();
    const dispatchCode = `DSP-PNQ-${Math.floor(100 + Math.random() * 899)}`;

    const delivery: Delivery = {
      id: deliveryId,
      dispatchCode,
      emergencyId: emergency.id,
      requestId: input.requestId || null,
      warehouseId: warehouse.id,
      vehicleId: vehicle.id,
      status: 'Dispatched',
      originName: warehouse.name,
      destinationName: emergency.location,
      originLat: warehouse.latitude,
      originLng: warehouse.longitude,
      destinationLat: emergency.latitude,
      destinationLng: emergency.longitude,
      routePolyline: route.polyline,
      distanceKm: route.distanceKm,
      estimatedDurationMin: route.durationMin,
      routeRiskScore: route.routeRiskScore,
      routingProvider: route.routingProvider,
      progressPct: 10,
      humanApproved: true,
      approvedBy: input.approvedBy,
      approvedAt: now,
      dispatchedAt: now,
      deliveredAt: null,
      failureReason: null,
      items: deliveryItems,
      createdAt: now,
      updatedAt: now,
    };

    state.deliveries.unshift(delivery);

    // Update vehicle
    vehicle.status = 'In Transit';
    vehicle.currentDeliveryId = delivery.id;
    vehicle.etaMinutes = route.durationMin;
    vehicle.currentLocation = `En route: ${warehouse.code} → ${emergency.location}`;

    // Update request if linked
    if (input.requestId) {
      const req = state.emergencyRequests.find((r) => r.id === input.requestId);
      if (req) {
        req.fulfilmentStatus = 'Dispatched';
        req.approvedBy = input.approvedBy;
        req.approvedAt = now;
        for (const ri of req.items) {
          const matched = deliveryItems.find((di) => di.category === ri.category);
          if (matched) ri.allocatedQuantity = matched.quantity;
        }
      }
    }

    // Update emergency status
    if (['Detected', 'Assessing', 'Planning'].includes(emergency.status)) {
      emergency.status = 'Dispatched';
      emergency.updatedAt = now;
    }

    dataStore.addActivity({
      eventType: 'DELIVERY_DISPATCHED',
      title: `Dispatch ${dispatchCode} launched to ${emergency.location}`,
      description: `${vehicle.name} (${vehicle.registrationNumber}) carrying ${totalUnits} relief units via ${route.routingProvider} (${route.distanceKm} km, risk ${route.routeRiskScore}/100).`,
      severity: 'info',
      entityType: 'delivery',
      entityId: delivery.id,
      actor: input.approvedBy,
    });

    dataStore.addNotification({
      type: 'DISPATCH_APPROVED',
      title: `Dispatch Approved: ${dispatchCode}`,
      message: `${vehicle.registrationNumber} dispatched from ${warehouse.name} to ${emergency.title}.`,
      severity: 'success',
      relatedEntityType: 'delivery',
      relatedEntityId: delivery.id,
    });

    return delivery;
  });
}

export async function updateDeliveryStatus(
  deliveryId: string,
  nextStatus: DeliveryStatus,
  actor: string,
  failureReason?: string
): Promise<Delivery> {
  return dataStore.withAtomicLock(() => {
    const state = dataStore.getState();
    const delivery = state.deliveries.find((d) => d.id === deliveryId);
    if (!delivery) {
      throw new Error('Delivery order not found.');
    }

    const now = new Date().toISOString();
    delivery.status = nextStatus;
    delivery.updatedAt = now;

    const vehicle = delivery.vehicleId
      ? state.vehicles.find((v) => v.id === delivery.vehicleId)
      : undefined;

    if (nextStatus === 'Delivered') {
      delivery.progressPct = 100;
      delivery.deliveredAt = now;
      dataStore.finalizeDeliveredInventory(delivery.items);

      if (vehicle) {
        vehicle.status = 'Available';
        vehicle.currentDeliveryId = null;
        vehicle.etaMinutes = 0;
        vehicle.latitude = delivery.destinationLat;
        vehicle.longitude = delivery.destinationLng;
        vehicle.currentLocation = `Delivered at ${delivery.destinationName} (Returning to base)`;
      }

      if (delivery.requestId) {
        const req = state.emergencyRequests.find((r) => r.id === delivery.requestId);
        if (req) req.fulfilmentStatus = 'Fulfilled';
      }

      dataStore.addActivity({
        eventType: 'DELIVERY_COMPLETED',
        title: `${delivery.dispatchCode} delivered successfully`,
        description: `Supplies confirmed received at ${delivery.destinationName}.`,
        severity: 'success',
        entityType: 'delivery',
        entityId: delivery.id,
        actor,
      });

      dataStore.addNotification({
        type: 'DELIVERY_COMPLETED',
        title: `Delivery Completed: ${delivery.dispatchCode}`,
        message: `Relief cargo delivered to ${delivery.destinationName}.`,
        severity: 'success',
        relatedEntityType: 'delivery',
        relatedEntityId: delivery.id,
      });
    } else if (nextStatus === 'Cancelled' || nextStatus === 'Failed') {
      delivery.failureReason = failureReason || (nextStatus === 'Failed' ? 'Route disruption' : 'Cancelled by coordinator');
      dataStore.releaseReservedInventory(delivery.items);

      if (vehicle) {
        vehicle.status = 'Available';
        vehicle.currentDeliveryId = null;
        vehicle.etaMinutes = null;
        vehicle.currentLocation = 'Standby (Dispatch released)';
      }

      dataStore.addActivity({
        eventType: nextStatus === 'Failed' ? 'DELIVERY_FAILED' : 'DELIVERY_CANCELLED',
        title: `${delivery.dispatchCode} marked ${nextStatus}`,
        description: `${delivery.failureReason}. Reserved stock released back to warehouse.`,
        severity: nextStatus === 'Failed' ? 'critical' : 'warning',
        entityType: 'delivery',
        entityId: delivery.id,
        actor,
      });

      dataStore.addNotification({
        type: nextStatus === 'Failed' ? 'DELIVERY_DELAYED' : 'DELIVERY_CANCELLED',
        title: `Delivery ${nextStatus}: ${delivery.dispatchCode}`,
        message: delivery.failureReason,
        severity: nextStatus === 'Failed' ? 'critical' : 'warning',
        relatedEntityType: 'delivery',
        relatedEntityId: delivery.id,
      });
    } else if (nextStatus === 'In Transit') {
      delivery.progressPct = Math.max(delivery.progressPct, 25);
      if (vehicle) {
        vehicle.status = 'In Transit';
      }
    }

    return delivery;
  });
}

/**
 * Advances simulated vehicle positions along active In Transit delivery polylines.
 */
export async function advanceSimulatedDeliveries(stepPct = 25): Promise<{
  updatedCount: number;
  completedCodes: string[];
}> {
  return dataStore.withAtomicLock(() => {
    const state = dataStore.getState();
    let updatedCount = 0;
    const completedCodes: string[] = [];

    for (const delivery of state.deliveries) {
      if (!['Dispatched', 'In Transit'].includes(delivery.status)) continue;
      delivery.status = 'In Transit';
      delivery.progressPct = Math.min(100, delivery.progressPct + stepPct);
      delivery.updatedAt = new Date().toISOString();
      updatedCount++;

      const vehicle = delivery.vehicleId
        ? state.vehicles.find((v) => v.id === delivery.vehicleId)
        : undefined;

      if (delivery.routePolyline.length >= 2) {
        const idx = Math.min(
          delivery.routePolyline.length - 1,
          Math.floor((delivery.progressPct / 100) * (delivery.routePolyline.length - 1))
        );
        const [lat, lng] = delivery.routePolyline[idx];
        if (vehicle) {
          vehicle.latitude = lat;
          vehicle.longitude = lng;
          vehicle.isSimulatedTelemetry = true;
          vehicle.etaMinutes = Math.max(
            0,
            Math.round(delivery.estimatedDurationMin * (1 - delivery.progressPct / 100))
          );
        }
      }

      if (delivery.progressPct >= 100) {
        delivery.status = 'Delivered';
        delivery.deliveredAt = new Date().toISOString();
        dataStore.finalizeDeliveredInventory(delivery.items);
        completedCodes.push(delivery.dispatchCode);
        if (vehicle) {
          vehicle.status = 'Available';
          vehicle.currentDeliveryId = null;
          vehicle.etaMinutes = 0;
          vehicle.currentLocation = `Delivered at ${delivery.destinationName}`;
        }
        dataStore.addActivity({
          eventType: 'DELIVERY_COMPLETED',
          title: `${delivery.dispatchCode} reached destination`,
          description: `Simulated transit reached 100% at ${delivery.destinationName}.`,
          severity: 'success',
          entityType: 'delivery',
          entityId: delivery.id,
          actor: 'Dispatch & Monitoring Agent',
        });
      }
    }

    return { updatedCount, completedCodes };
  });
}
