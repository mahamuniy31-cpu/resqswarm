import { randomUUID } from 'node:crypto';
import { executeTransactionalDispatch } from '../services/dispatchService.js';
import { synthesizeCoordinatorPlanWithAI } from '../services/geminiService.js';
import { assessWeatherForEmergency } from '../services/weatherService.js';
import { dataStore } from '../store/dataStore.js';
import type {
  AiAgentRun,
  CoordinatorPlanSummary,
  Delivery,
  Emergency,
  FleetAgentOutput,
  InventoryAgentOutput,
  RouteAgentOutput,
  SupplyCategory,
  WeatherAgentOutput,
} from '../types/domain.js';
import {
  CoordinatorPlanSummarySchema,
  FleetAgentOutputSchema,
  InventoryAgentOutputSchema,
  RouteAgentOutputSchema,
} from '../types/domain.js';
import { calculateSafeRoute, haversineDistanceKm } from '../utils/geo.js';

/**
 * AGENT 2: Weather Intelligence Agent
 */
async function runWeatherAgent(
  orchestrationId: string,
  emergency: Emergency
): Promise<WeatherAgentOutput> {
  const start = Date.now();
  try {
    const output = await assessWeatherForEmergency(emergency);
    dataStore.addAgentRun({
      orchestrationId,
      emergencyId: emergency.id,
      agentName: 'Weather Intelligence',
      taskDescription: `Assess rainfall, wind, and weather hazard risk around ${emergency.location}`,
      inputSummary: {
        location: emergency.location,
        latitude: emergency.latitude,
        longitude: emergency.longitude,
        emergencyType: emergency.type,
      },
      outputSummary: output as unknown as Record<string, unknown>,
      executionStatus: 'Completed',
      executionMode: output.sourceType === 'OBSERVATION' ? 'GEMINI_AI' : 'RULE_BASED_FALLBACK',
      durationMs: Math.max(12, Date.now() - start),
      errorMessage: null,
    });
    return output;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Weather assessment failed';
    dataStore.addAgentRun({
      orchestrationId,
      emergencyId: emergency.id,
      agentName: 'Weather Intelligence',
      taskDescription: `Assess weather risk for ${emergency.location}`,
      inputSummary: { location: emergency.location },
      outputSummary: {},
      executionStatus: 'Failed',
      executionMode: 'RULE_BASED_FALLBACK',
      durationMs: Math.max(5, Date.now() - start),
      errorMessage: msg,
    });
    throw err;
  }
}

/**
 * AGENT 3: Inventory Intelligence Agent
 */
async function runInventoryAgent(
  orchestrationId: string,
  emergency: Emergency
): Promise<{
  output: InventoryAgentOutput;
  proposedItems: Array<{
    category: SupplyCategory;
    itemName: string;
    quantity: number;
    unit: string;
    inventoryItemId?: string;
  }>;
}> {
  const start = Date.now();
  const state = dataStore.getState();

  const requirements =
    emergency.estimatedRequirements.length > 0
      ? emergency.estimatedRequirements
      : [
          {
            category: 'Food packets' as SupplyCategory,
            quantity: Math.max(150, Math.round(emergency.affectedPopulation * 0.2)),
            unit: 'packets',
          },
          {
            category: 'Drinking water' as SupplyCategory,
            quantity: Math.max(250, Math.round(emergency.affectedPopulation * 0.35)),
            unit: 'bottles',
          },
          {
            category: 'Medical kits' as SupplyCategory,
            quantity: Math.max(25, Math.round(emergency.affectedPopulation * 0.03)),
            unit: 'kits',
          },
        ];

  const unreservedByCategory = (cat: SupplyCategory) =>
    state.inventoryItems
      .filter((i) => i.category === cat)
      .reduce((sum, i) => sum + Math.max(0, i.quantity - i.reservedQuantity), 0);

  // Rank operational warehouses by fulfillment match + proximity to emergency
  const warehouseScores = state.warehouses
    .filter((w) => w.status !== 'Offline')
    .map((wh) => {
      const dist = haversineDistanceKm(
        wh.latitude,
        wh.longitude,
        emergency.latitude,
        emergency.longitude
      );
      let coveredCount = 0;
      for (const req of requirements) {
        const whAvail = state.inventoryItems
          .filter((i) => i.warehouseId === wh.id && i.category === req.category)
          .reduce((s, i) => s + Math.max(0, i.quantity - i.reservedQuantity), 0);
        if (whAvail >= req.quantity) coveredCount += 2;
        else if (whAvail > 0) coveredCount += 1;
      }
      return { wh, dist, score: coveredCount * 20 - dist };
    })
    .sort((a, b) => b.score - a.score);

  const recommendedWh = warehouseScores[0]?.wh || state.warehouses[0];

  const shortages: InventoryAgentOutput['shortages'] = [];
  const proposedItems: Array<{
    category: SupplyCategory;
    itemName: string;
    quantity: number;
    unit: string;
    inventoryItemId?: string;
  }> = [];

  for (const req of requirements) {
    const totalAvail = unreservedByCategory(req.category);
    const matchingItem =
      state.inventoryItems.find(
        (i) =>
          i.warehouseId === recommendedWh.id &&
          i.category === req.category &&
          i.quantity - i.reservedQuantity > 0
      ) ||
      state.inventoryItems.find(
        (i) => i.category === req.category && i.quantity - i.reservedQuantity > 0
      );

    if (totalAvail < req.quantity) {
      shortages.push({
        category: req.category,
        requested: req.quantity,
        available: totalAvail,
        deficit: req.quantity - totalAvail,
      });
    }

    const allocQty = Math.min(
      req.quantity,
      matchingItem ? Math.max(0, matchingItem.quantity - matchingItem.reservedQuantity) : 0
    );
    if (allocQty > 0 && matchingItem) {
      proposedItems.push({
        category: req.category,
        itemName: matchingItem.name,
        quantity: allocQty,
        unit: matchingItem.unit,
        inventoryItemId: matchingItem.id,
      });
    }
  }

  // Match nearby suppliers for any shortages
  const shortageCategories = new Set(shortages.map((s) => s.category));
  const recommendedSuppliers = state.suppliers
    .filter(
      (s) =>
        s.availabilityStatus !== 'Unavailable' &&
        (shortageCategories.size === 0 ||
          s.availableProducts.some((p) => shortageCategories.has(p)))
    )
    .sort((a, b) => b.reliabilityScore - a.reliabilityScore)
    .slice(0, 2)
    .map((s) => s.name);

  const output = InventoryAgentOutputSchema.parse({
    agent: 'inventory',
    availableFoodPackets: unreservedByCategory('Food packets'),
    availableWaterBottles: unreservedByCategory('Drinking water'),
    availableMedicalKits: unreservedByCategory('Medical kits'),
    shortages,
    recommendedWarehouseId: recommendedWh.id,
    recommendedWarehouse: recommendedWh.name,
    recommendedSupplierNames: recommendedSuppliers,
    fulfilmentReadiness:
      shortages.length === 0
        ? 'FULL'
        : proposedItems.length > 0
        ? 'PARTIAL'
        : 'CRITICAL_SHORTAGE',
  });

  dataStore.addAgentRun({
    orchestrationId,
    emergencyId: emergency.id,
    agentName: 'Inventory Intelligence',
    taskDescription: 'Evaluate warehouse stock buffers, detect deficits, and match regional suppliers',
    inputSummary: { requirementsCount: requirements.length },
    outputSummary: output as unknown as Record<string, unknown>,
    executionStatus: 'Completed',
    executionMode: 'RULE_BASED_FALLBACK',
    durationMs: Math.max(10, Date.now() - start),
    errorMessage: null,
  });

  return { output, proposedItems };
}

/**
 * AGENT 4: Route Optimisation Agent
 */
async function runRouteAgent(
  orchestrationId: string,
  emergency: Emergency,
  warehouseId: string,
  weather: WeatherAgentOutput
): Promise<RouteAgentOutput> {
  const start = Date.now();
  const state = dataStore.getState();
  const warehouse =
    state.warehouses.find((w) => w.id === warehouseId) || state.warehouses[0];

  const route = await calculateSafeRoute({
    originLat: warehouse.latitude,
    originLng: warehouse.longitude,
    destLat: emergency.latitude,
    destLng: emergency.longitude,
    hazards: state.roadHazards,
    weatherRiskScore: weather.rainfallRisk,
  });

  const avoidedHazards = state.roadHazards
    .filter((h) => h.isActive && h.isRoadClosed)
    .map((h) => h.title);

  const output = RouteAgentOutputSchema.parse({
    agent: 'route',
    warehouseId: warehouse.id,
    warehouseName: warehouse.name,
    distanceKm: route.distanceKm,
    estimatedDurationMin: route.durationMin,
    routeRiskScore: route.routeRiskScore,
    avoidedHazards: route.detourApplied ? avoidedHazards : [],
    routingProvider: route.routingProvider,
    polyline: route.polyline,
    recommendation: route.detourApplied
      ? `Detour corridor selected avoiding active road closures (${avoidedHazards.join(', ')}). Note: Closures reflect ResQSwarm hazard registry.`
      : `Primary ${route.routingProvider} corridor clear with ${route.routeRiskScore}/100 composite risk score.`,
  });

  dataStore.addAgentRun({
    orchestrationId,
    emergencyId: emergency.id,
    agentName: 'Route Optimisation',
    taskDescription: `Compute hazard-aware delivery route from ${warehouse.name} to ${emergency.location}`,
    inputSummary: {
      warehouse: warehouse.name,
      activeHazards: state.roadHazards.filter((h) => h.isActive).length,
      weatherRisk: weather.rainfallRisk,
    },
    outputSummary: {
      distanceKm: output.distanceKm,
      estimatedDurationMin: output.estimatedDurationMin,
      routeRiskScore: output.routeRiskScore,
      routingProvider: output.routingProvider,
      avoidedHazards: output.avoidedHazards,
    },
    executionStatus: 'Completed',
    executionMode: 'RULE_BASED_FALLBACK',
    durationMs: Math.max(15, Date.now() - start),
    errorMessage: null,
  });

  return output;
}

/**
 * AGENT 5: Fleet Management Agent
 */
async function runFleetAgent(
  orchestrationId: string,
  emergency: Emergency,
  warehouseId: string,
  totalUnits: number,
  weather: WeatherAgentOutput
): Promise<FleetAgentOutput> {
  const start = Date.now();
  const state = dataStore.getState();

  const availableVehicles = state.vehicles.filter(
    (v) => v.status === 'Available' && !v.currentDeliveryId
  );

  // Score vehicles on capacity match, warehouse co-location, and weather suitability
  const ranked = availableVehicles
    .map((v) => {
      const fitsUnits = v.carryingCapacityUnits >= totalUnits;
      const sameWh = v.assignedWarehouseId === warehouseId;
      const highWeatherBonus =
        weather.riskLevel === 'HIGH' || weather.riskLevel === 'CRITICAL'
          ? v.type === 'Utility vehicle' || v.type === 'Heavy truck'
            ? 15
            : 0
          : 0;
      const medicalBonus =
        emergency.estimatedRequirements.some((r) => r.category === 'Medical kits') &&
        v.type === 'Ambulance'
          ? 12
          : 0;
      const wastePenalty = Math.abs(v.carryingCapacityUnits - totalUnits) / 500;
      const score =
        (fitsUnits ? 50 : 10) +
        (sameWh ? 25 : 0) +
        highWeatherBonus +
        medicalBonus -
        wastePenalty;
      return { v, score, fitsUnits };
    })
    .sort((a, b) => b.score - a.score);

  const chosen = ranked[0]?.v || null;
  const utilization = chosen
    ? Math.min(100, Math.round((Math.max(1, totalUnits) / chosen.carryingCapacityUnits) * 100))
    : 0;

  const output = FleetAgentOutputSchema.parse({
    agent: 'fleet',
    assignedVehicleId: chosen?.id ?? null,
    assignedVehicleName: chosen?.name ?? null,
    vehicleType: chosen?.type ?? null,
    registrationNumber: chosen?.registrationNumber ?? null,
    capacityUtilizationPct: utilization,
    suitabilityReason: chosen
      ? `Selected ${chosen.type} (${chosen.registrationNumber}, capacity ${chosen.carryingCapacityUnits} units) with zero double-assignment conflict.`
      : 'No available fleet vehicle currently idle; awaiting vehicle return or manual assignment.',
  });

  dataStore.addAgentRun({
    orchestrationId,
    emergencyId: emergency.id,
    agentName: 'Fleet Management',
    taskDescription: 'Select optimal unallocated relief vehicle matching cargo volume and route conditions',
    inputSummary: {
      totalRequestedUnits: totalUnits,
      availableFleetCount: availableVehicles.length,
    },
    outputSummary: output as unknown as Record<string, unknown>,
    executionStatus: 'Completed',
    executionMode: 'RULE_BASED_FALLBACK',
    durationMs: Math.max(8, Date.now() - start),
    errorMessage: null,
  });

  return output;
}

/**
 * AGENT 1: Master Coordinator — orchestrates full swarm up to Human Approval Gate.
 */
export async function runSwarmOrchestration(
  emergencyId: string,
  actor = 'Master Coordinator'
): Promise<CoordinatorPlanSummary> {
  const state = dataStore.getState();
  const emergency = state.emergencies.find((e) => e.id === emergencyId);
  if (!emergency) {
    throw new Error('Emergency not found.');
  }

  const orchestrationId = randomUUID();
  const coordStart = Date.now();

  // Step 1: Master Coordinator initiates assessment
  emergency.status = 'Planning';
  emergency.updatedAt = new Date().toISOString();

  // Step 2: Invoke Weather Intelligence & Inventory Intelligence concurrently
  const [weather, inventoryResult] = await Promise.all([
    runWeatherAgent(orchestrationId, emergency),
    runInventoryAgent(orchestrationId, emergency),
  ]);

  const totalUnits = inventoryResult.proposedItems.reduce((s, i) => s + i.quantity, 0);

  // Step 3: Route Optimisation Agent
  const route = await runRouteAgent(
    orchestrationId,
    emergency,
    inventoryResult.output.recommendedWarehouseId,
    weather
  );

  // Step 4: Fleet Management Agent
  const fleet = await runFleetAgent(
    orchestrationId,
    emergency,
    inventoryResult.output.recommendedWarehouseId,
    totalUnits,
    weather
  );

  // Step 5: Master Coordinator synthesizes operational plan (Gemini AI or Rule-Based Fallback)
  const { mode, synthesis, fallbackReason } = await synthesizeCoordinatorPlanWithAI({
    emergency,
    weather,
    inventory: inventoryResult.output,
    route,
    fleet,
  });

  const plan = CoordinatorPlanSummarySchema.parse({
    orchestrationId,
    emergencyId: emergency.id,
    emergencyTitle: emergency.title,
    situationSummary: synthesis.situationSummary,
    priorityAssessment: synthesis.priorityAssessment,
    operationalPlan: synthesis.operationalPlan,
    allocationDecision: synthesis.allocationDecision,
    requiresHumanApproval: true,
    approvalStatus: 'Pending Approval',
    executionMode: mode,
    weather,
    inventory: inventoryResult.output,
    route,
    fleet,
    proposedItems: inventoryResult.proposedItems,
    createdAt: new Date().toISOString(),
  });

  // Record Master Coordinator run
  dataStore.addAgentRun({
    orchestrationId,
    emergencyId: emergency.id,
    agentName: 'Master Coordinator',
    taskDescription: `Synthesize multi-agent emergency response plan for "${emergency.title}"`,
    inputSummary: {
      emergencySeverity: emergency.severity,
      weatherRisk: weather.riskLevel,
      inventoryReadiness: inventoryResult.output.fulfilmentReadiness,
      routeDistanceKm: route.distanceKm,
      vehicle: fleet.registrationNumber,
    },
    outputSummary: {
      situationSummary: plan.situationSummary,
      priorityAssessment: plan.priorityAssessment,
      operationalPlan: plan.operationalPlan,
      approvalStatus: plan.approvalStatus,
      fallbackReason: fallbackReason || null,
    },
    executionStatus: 'Awaiting Approval',
    executionMode: mode,
    durationMs: Math.max(25, Date.now() - coordStart),
    errorMessage: null,
  });

  // Persist plan on emergency and plans list
  emergency.aiRecommendation = plan;
  state.coordinatorPlans.unshift(plan);

  dataStore.addActivity({
    eventType: 'AI_PLAN_READY',
    title: `AI Swarm plan ready for "${emergency.title}"`,
    description: `${mode === 'GEMINI_AI' ? 'Gemini AI' : 'Rule-based fallback'} coordinator staged plan from ${inventoryResult.output.recommendedWarehouse} (${fleet.registrationNumber || 'pending vehicle'}). Awaiting human approval.`,
    severity: plan.priorityAssessment === 'Critical' ? 'critical' : 'info',
    entityType: 'emergency',
    entityId: emergency.id,
    actor,
  });

  dataStore.addNotification({
    type: 'APPROVAL_REQUIRED',
    title: `Human Approval Needed: ${emergency.title}`,
    message: `Master Coordinator staged dispatch plan (${plan.proposedItems.length} supply lines). Review and approve in AI Agent Control Centre.`,
    severity: 'warning',
    relatedEntityType: 'emergency',
    relatedEntityId: emergency.id,
  });

  dataStore.save();
  return plan;
}

/**
 * AGENT 6: Dispatch & Monitoring Agent — executes ONLY after explicit Human Approval.
 */
export async function approveCoordinatorPlan(
  orchestrationId: string,
  actor: string
): Promise<{ plan: CoordinatorPlanSummary; delivery: Delivery }> {
  const start = Date.now();
  const state = dataStore.getState();
  const plan = state.coordinatorPlans.find((p) => p.orchestrationId === orchestrationId);
  if (!plan) {
    throw new Error('Orchestration plan not found.');
  }
  if (plan.approvalStatus !== 'Pending Approval') {
    throw new Error(`Plan is already "${plan.approvalStatus}" and cannot be re-approved.`);
  }
  if (plan.proposedItems.length === 0) {
    throw new Error('Cannot dispatch plan with zero allocatable inventory items.');
  }

  try {
    const delivery = await executeTransactionalDispatch({
      emergencyId: plan.emergencyId,
      warehouseId: plan.inventory.recommendedWarehouseId,
      vehicleId: plan.fleet.assignedVehicleId || undefined,
      items: plan.proposedItems,
      humanApproved: true,
      approvedBy: actor,
    });

    plan.approvalStatus = 'Approved';
    plan.resolvedAt = new Date().toISOString();
    plan.deliveryId = delivery.id;

    const emergency = state.emergencies.find((e) => e.id === plan.emergencyId);
    if (emergency && emergency.aiRecommendation?.orchestrationId === orchestrationId) {
      emergency.aiRecommendation = plan;
    }

    dataStore.addAgentRun({
      orchestrationId,
      emergencyId: plan.emergencyId,
      agentName: 'Dispatch & Monitoring',
      taskDescription: `Execute approved transactional dispatch ${delivery.dispatchCode}`,
      inputSummary: {
        approvedBy: actor,
        warehouse: plan.inventory.recommendedWarehouse,
        vehicle: plan.fleet.registrationNumber,
      },
      outputSummary: {
        deliveryId: delivery.id,
        dispatchCode: delivery.dispatchCode,
        status: delivery.status,
        distanceKm: delivery.distanceKm,
      },
      executionStatus: 'Completed',
      executionMode: plan.executionMode,
      durationMs: Math.max(15, Date.now() - start),
      errorMessage: null,
    });

    dataStore.save();
    return { plan, delivery };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Dispatch execution failed';
    dataStore.addAgentRun({
      orchestrationId,
      emergencyId: plan.emergencyId,
      agentName: 'Dispatch & Monitoring',
      taskDescription: 'Execute approved transactional dispatch',
      inputSummary: { approvedBy: actor },
      outputSummary: {},
      executionStatus: 'Failed',
      executionMode: plan.executionMode,
      durationMs: Math.max(10, Date.now() - start),
      errorMessage: msg,
    });
    throw err;
  }
}

export function rejectCoordinatorPlan(
  orchestrationId: string,
  actor: string,
  reason?: string
): CoordinatorPlanSummary {
  const state = dataStore.getState();
  const plan = state.coordinatorPlans.find((p) => p.orchestrationId === orchestrationId);
  if (!plan) {
    throw new Error('Orchestration plan not found.');
  }
  plan.approvalStatus = 'Rejected';
  plan.resolvedAt = new Date().toISOString();

  dataStore.addActivity({
    eventType: 'AI_PLAN_REJECTED',
    title: `Dispatch plan rejected for "${plan.emergencyTitle}"`,
    description: reason || 'Coordinator declined proposed allocation; manual revision requested.',
    severity: 'warning',
    entityType: 'emergency',
    entityId: plan.emergencyId,
    actor,
  });

  dataStore.save();
  return plan;
}
