import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, isSupabaseConfigured } from '../config/env.js';
import type {
  ActivityLog,
  AiAgentRun,
  CoordinatorPlanSummary,
  Delivery,
  Emergency,
  EmergencyRequest,
  InventoryItem,
  NotificationItem,
  RoadHazard,
  Supplier,
  Vehicle,
  Warehouse,
} from '../types/domain.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SNAPSHOT_FILE = path.resolve(__dirname, '../../data/runtime-db.json');

export interface SimulationWeatherState {
  overrideActive: boolean;
  rainfallMmHr: number;
  windSpeedKmh: number;
  condition: string;
  alertMessage: string;
}

export interface DatabaseState {
  warehouses: Warehouse[];
  suppliers: Supplier[];
  inventoryItems: InventoryItem[];
  vehicles: Vehicle[];
  emergencies: Emergency[];
  emergencyRequests: EmergencyRequest[];
  deliveries: Delivery[];
  roadHazards: RoadHazard[];
  aiAgentRuns: AiAgentRun[];
  coordinatorPlans: CoordinatorPlanSummary[];
  activityLogs: ActivityLog[];
  notifications: NotificationItem[];
  simulationWeather: SimulationWeatherState;
}

function isoMinutesAgo(mins: number): string {
  return new Date(Date.now() - mins * 60_000).toISOString();
}

function createInitialSeedState(): DatabaseState {
  const warehouses: Warehouse[] = [
    {
      id: '11111111-1111-4111-8111-111111111101',
      name: 'Warehouse Pune North (Bhosari)',
      code: 'WH-PNQ-N',
      location: 'MIDC Bhosari Sector 7, Pimpri-Chinchwad, Pune',
      latitude: 18.6298,
      longitude: 73.8475,
      capacityUnits: 25000,
      managerName: 'Rajesh Kulkarni',
      contactPhone: '+91-20-2712-4401',
      status: 'Operational',
    },
    {
      id: '11111111-1111-4111-8111-111111111102',
      name: 'Warehouse Pune Central (Shivajinagar)',
      code: 'WH-PNQ-C',
      location: 'Ghole Road Depot, Shivajinagar, Pune',
      latitude: 18.5262,
      longitude: 73.8412,
      capacityUnits: 16000,
      managerName: 'Meera Deshmukh',
      contactPhone: '+91-20-2553-8820',
      status: 'Operational',
    },
    {
      id: '11111111-1111-4111-8111-111111111103',
      name: 'Warehouse Pune East (Hadapsar)',
      code: 'WH-PNQ-E',
      location: 'Magarpatta Logistics Park, Hadapsar, Pune',
      latitude: 18.5089,
      longitude: 73.9259,
      capacityUnits: 22000,
      managerName: 'Vikram Joshi',
      contactPhone: '+91-20-2689-1190',
      status: 'Operational',
    },
    {
      id: '11111111-1111-4111-8111-111111111104',
      name: 'Warehouse Pune South (Katraj)',
      code: 'WH-PNQ-S',
      location: 'Katraj Bypass Hub, Ambegaon, Pune',
      latitude: 18.4529,
      longitude: 73.8652,
      capacityUnits: 18000,
      managerName: 'Ananya Patwardhan',
      contactPhone: '+91-20-2437-9045',
      status: 'Operational',
    },
  ];

  const suppliers: Supplier[] = [
    {
      id: '22222222-2222-4222-8222-222222222201',
      name: 'Sahyadri Relief Foods & Rations',
      contactName: 'Suresh Bhosale',
      contactPhone: '+91-98220-11401',
      contactEmail: 'dispatch@sahyadrifoods.example.in',
      location: 'Market Yard, Gultekdi, Pune',
      latitude: 18.4878,
      longitude: 73.8698,
      availableProducts: ['Food packets', 'Drinking water'],
      availableQuantity: 6500,
      reliabilityScore: 0.96,
      availabilityStatus: 'Available',
    },
    {
      id: '22222222-2222-4222-8222-222222222202',
      name: 'Deccan MedTech & Trauma Supply',
      contactName: 'Dr. Kavita Gokhale',
      contactPhone: '+91-98220-22890',
      contactEmail: 'emergency@deccanmed.example.in',
      location: 'Erandwane Industrial Estate, Pune',
      latitude: 18.5071,
      longitude: 73.8294,
      availableProducts: ['Medical kits', 'Medicines', 'Hygiene kits'],
      availableQuantity: 2800,
      reliabilityScore: 0.94,
      availabilityStatus: 'Available',
    },
    {
      id: '22222222-2222-4222-8222-222222222203',
      name: 'Pavana Aqua & Hydration Co.',
      contactName: 'Nitin Chavan',
      contactPhone: '+91-98220-33512',
      contactEmail: 'logistics@pavanaaqua.example.in',
      location: 'Chinchwad MIDC, Pune',
      latitude: 18.6442,
      longitude: 73.8004,
      availableProducts: ['Drinking water', 'Hygiene kits'],
      availableQuantity: 9000,
      reliabilityScore: 0.92,
      availabilityStatus: 'Available',
    },
    {
      id: '22222222-2222-4222-8222-222222222204',
      name: 'Western Ghats Rescue & Shelter Gear',
      contactName: 'Prashant Sawant',
      contactPhone: '+91-98220-44771',
      contactEmail: 'ops@wgrescue.example.in',
      location: 'Hinjewadi Phase 2, Pune',
      latitude: 18.5913,
      longitude: 73.7389,
      availableProducts: ['Blankets', 'Rescue equipment'],
      availableQuantity: 1900,
      reliabilityScore: 0.89,
      availabilityStatus: 'Limited',
    },
  ];

  const inventoryItems: InventoryItem[] = [
    {
      id: '33333333-3333-4333-8333-333333333301',
      itemCode: 'INV-FP-001',
      name: 'Ready-to-Eat High-Energy Ration Pack',
      category: 'Food packets',
      quantity: 2400,
      reservedQuantity: 300,
      unit: 'packets',
      warehouseId: '11111111-1111-4111-8111-111111111101',
      supplierId: '22222222-2222-4222-8222-222222222201',
      lowStockThreshold: 400,
      expiryDate: '2027-08-30',
      availabilityStatus: 'In Stock',
      updatedAt: isoMinutesAgo(20),
    },
    {
      id: '33333333-3333-4333-8333-333333333302',
      itemCode: 'INV-DW-001',
      name: 'Purified Drinking Water (1L Sealed)',
      category: 'Drinking water',
      quantity: 4200,
      reservedQuantity: 600,
      unit: 'bottles',
      warehouseId: '11111111-1111-4111-8111-111111111101',
      supplierId: '22222222-2222-4222-8222-222222222203',
      lowStockThreshold: 600,
      expiryDate: '2027-12-31',
      availabilityStatus: 'In Stock',
      updatedAt: isoMinutesAgo(18),
    },
    {
      id: '33333333-3333-4333-8333-333333333303',
      itemCode: 'INV-MK-001',
      name: 'Field Trauma & First-Aid Kit',
      category: 'Medical kits',
      quantity: 420,
      reservedQuantity: 60,
      unit: 'kits',
      warehouseId: '11111111-1111-4111-8111-111111111102',
      supplierId: '22222222-2222-4222-8222-222222222202',
      lowStockThreshold: 100,
      expiryDate: '2027-06-15',
      availabilityStatus: 'In Stock',
      updatedAt: isoMinutesAgo(15),
    },
    {
      id: '33333333-3333-4333-8333-333333333304',
      itemCode: 'INV-MD-001',
      name: 'ORS & Waterborne Antibiotic Pack',
      category: 'Medicines',
      quantity: 310,
      reservedQuantity: 40,
      unit: 'packs',
      warehouseId: '11111111-1111-4111-8111-111111111102',
      supplierId: '22222222-2222-4222-8222-222222222202',
      lowStockThreshold: 120,
      expiryDate: '2027-05-20',
      availabilityStatus: 'In Stock',
      updatedAt: isoMinutesAgo(15),
    },
    {
      id: '33333333-3333-4333-8333-333333333305',
      itemCode: 'INV-BL-001',
      name: 'Thermal Waterproof Relief Blanket',
      category: 'Blankets',
      quantity: 950,
      reservedQuantity: 250,
      unit: 'blankets',
      warehouseId: '11111111-1111-4111-8111-111111111103',
      supplierId: '22222222-2222-4222-8222-222222222204',
      lowStockThreshold: 200,
      expiryDate: null,
      availabilityStatus: 'In Stock',
      updatedAt: isoMinutesAgo(12),
    },
    {
      id: '33333333-3333-4333-8333-333333333306',
      itemCode: 'INV-RE-001',
      name: 'Inflatable Raft & Rope Rescue Kit',
      category: 'Rescue equipment',
      quantity: 65,
      reservedQuantity: 40,
      unit: 'kits',
      warehouseId: '11111111-1111-4111-8111-111111111103',
      supplierId: '22222222-2222-4222-8222-222222222204',
      lowStockThreshold: 30,
      expiryDate: null,
      availabilityStatus: 'Low Stock',
      updatedAt: isoMinutesAgo(10),
    },
    {
      id: '33333333-3333-4333-8333-333333333307',
      itemCode: 'INV-HK-001',
      name: 'Sanitation & Flood Hygiene Kit',
      category: 'Hygiene kits',
      quantity: 1100,
      reservedQuantity: 200,
      unit: 'kits',
      warehouseId: '11111111-1111-4111-8111-111111111104',
      supplierId: '22222222-2222-4222-8222-222222222203',
      lowStockThreshold: 200,
      expiryDate: '2028-01-15',
      availabilityStatus: 'In Stock',
      updatedAt: isoMinutesAgo(9),
    },
    {
      id: '33333333-3333-4333-8333-333333333308',
      itemCode: 'INV-FP-002',
      name: 'Family Dry Grain Emergency Box',
      category: 'Food packets',
      quantity: 1250,
      reservedQuantity: 0,
      unit: 'boxes',
      warehouseId: '11111111-1111-4111-8111-111111111104',
      supplierId: '22222222-2222-4222-8222-222222222201',
      lowStockThreshold: 250,
      expiryDate: '2027-09-10',
      availabilityStatus: 'In Stock',
      updatedAt: isoMinutesAgo(8),
    },
  ];

  const vehicles: Vehicle[] = [
    {
      id: '44444444-4444-4444-8444-444444444401',
      registrationNumber: 'MH-12-RS-101',
      name: 'Sahyadri Heavy Carrier 01',
      type: 'Heavy truck',
      carryingCapacityKg: 8000,
      carryingCapacityUnits: 3500,
      currentLocation: 'Warehouse Pune North (Bhosari)',
      latitude: 18.6298,
      longitude: 73.8475,
      assignedWarehouseId: '11111111-1111-4111-8111-111111111101',
      status: 'Available',
      currentDeliveryId: null,
      etaMinutes: null,
      isSimulatedTelemetry: true,
    },
    {
      id: '44444444-4444-4444-8444-444444444402',
      registrationNumber: 'MH-12-RS-102',
      name: 'Deccan Rapid Van 02',
      type: 'Relief van',
      carryingCapacityKg: 2500,
      carryingCapacityUnits: 1200,
      currentLocation: 'En route: Shivajinagar → Kasba Peth',
      latitude: 18.5238,
      longitude: 73.8489,
      assignedWarehouseId: '11111111-1111-4111-8111-111111111102',
      status: 'In Transit',
      currentDeliveryId: '88888888-8888-4888-8888-888888888801',
      etaMinutes: 9,
      isSimulatedTelemetry: true,
    },
    {
      id: '44444444-4444-4444-8444-444444444403',
      registrationNumber: 'MH-12-RS-103',
      name: 'Trauma Med-Unit Alpha',
      type: 'Ambulance',
      carryingCapacityKg: 1200,
      carryingCapacityUnits: 500,
      currentLocation: 'Warehouse Pune Central (Shivajinagar)',
      latitude: 18.5262,
      longitude: 73.8412,
      assignedWarehouseId: '11111111-1111-4111-8111-111111111102',
      status: 'Available',
      currentDeliveryId: null,
      etaMinutes: null,
      isSimulatedTelemetry: true,
    },
    {
      id: '44444444-4444-4444-8444-444444444404',
      registrationNumber: 'MH-12-RS-104',
      name: 'Hadapsar Utility 4x4',
      type: 'Utility vehicle',
      carryingCapacityKg: 1800,
      carryingCapacityUnits: 800,
      currentLocation: 'Warehouse Pune East (Hadapsar)',
      latitude: 18.5089,
      longitude: 73.9259,
      assignedWarehouseId: '11111111-1111-4111-8111-111111111103',
      status: 'Available',
      currentDeliveryId: null,
      etaMinutes: null,
      isSimulatedTelemetry: true,
    },
    {
      id: '44444444-4444-4444-8444-444444444405',
      registrationNumber: 'MH-12-RS-105',
      name: 'Katraj Mini Hauler 05',
      type: 'Mini truck',
      carryingCapacityKg: 3500,
      carryingCapacityUnits: 1600,
      currentLocation: 'Warehouse Pune South (Katraj)',
      latitude: 18.4529,
      longitude: 73.8652,
      assignedWarehouseId: '11111111-1111-4111-8111-111111111104',
      status: 'Available',
      currentDeliveryId: null,
      etaMinutes: null,
      isSimulatedTelemetry: true,
    },
    {
      id: '44444444-4444-4444-8444-444444444406',
      registrationNumber: 'MH-12-RS-106',
      name: 'Pimpri Reserve Truck 06',
      type: 'Heavy truck',
      carryingCapacityKg: 7500,
      carryingCapacityUnits: 3200,
      currentLocation: 'Warehouse Pune North (Bhosari)',
      latitude: 18.6298,
      longitude: 73.8475,
      assignedWarehouseId: '11111111-1111-4111-8111-111111111101',
      status: 'Maintenance',
      currentDeliveryId: null,
      etaMinutes: null,
      isSimulatedTelemetry: true,
    },
  ];

  const emergencies: Emergency[] = [
    {
      id: '55555555-5555-4555-8555-555555555501',
      title: 'Mutha Riverbank Flash Flooding — Sinhagad Rd',
      type: 'Flood',
      description:
        'Sudden discharge from Khadakwasla reservoir inundated low-lying housing clusters along Sinhagad Road and Ekta Nagari.',
      location: 'Ekta Nagari, Sinhagad Road, Pune',
      latitude: 18.4774,
      longitude: 73.8226,
      severity: 'Critical',
      affectedPopulation: 4800,
      status: 'Planning',
      estimatedRequirements: [
        { category: 'Food packets', quantity: 900, unit: 'packets' },
        { category: 'Drinking water', quantity: 1400, unit: 'bottles' },
        { category: 'Medical kits', quantity: 120, unit: 'kits' },
      ],
      aiRecommendation: null,
      createdAt: isoMinutesAgo(52),
      updatedAt: isoMinutesAgo(12),
    },
    {
      id: '55555555-5555-4555-8555-555555555502',
      title: 'Kasba Peth & Shaniwar Wada Waterlogging',
      type: 'Flood',
      description:
        'Storm drain overflow isolating senior-citizen wards and community shelters near Mutha right bank.',
      location: 'Kasba Peth, Central Pune',
      latitude: 18.5214,
      longitude: 73.8565,
      severity: 'High',
      affectedPopulation: 2100,
      status: 'Dispatched',
      estimatedRequirements: [
        { category: 'Drinking water', quantity: 600, unit: 'bottles' },
        { category: 'Blankets', quantity: 250, unit: 'blankets' },
        { category: 'Hygiene kits', quantity: 200, unit: 'kits' },
      ],
      aiRecommendation: null,
      createdAt: isoMinutesAgo(95),
      updatedAt: isoMinutesAgo(15),
    },
    {
      id: '55555555-5555-4555-8555-555555555503',
      title: 'Pashan–Sus Hill Slope Landslide Alert',
      type: 'Landslide',
      description:
        'Saturated hillside debris partially obstructed local access road; 340 residents relocated to temporary school shelter.',
      location: 'Sus Road, Pashan, Pune',
      latitude: 18.5457,
      longitude: 73.7745,
      severity: 'Medium',
      affectedPopulation: 850,
      status: 'Assessing',
      estimatedRequirements: [
        { category: 'Food packets', quantity: 300, unit: 'packets' },
        { category: 'Rescue equipment', quantity: 20, unit: 'kits' },
      ],
      aiRecommendation: null,
      createdAt: isoMinutesAgo(140),
      updatedAt: isoMinutesAgo(40),
    },
    {
      id: '55555555-5555-4555-8555-555555555504',
      title: 'Kharadi Substation Supply Corridor Disruption',
      type: 'Supply disruption',
      description:
        'Water pumping station outage affected medical cold-chain storage; emergency backup hydration delivered and stabilized.',
      location: 'Kharadi Bypass, East Pune',
      latitude: 18.5515,
      longitude: 73.9422,
      severity: 'Low',
      affectedPopulation: 620,
      status: 'Resolved',
      estimatedRequirements: [
        { category: 'Drinking water', quantity: 400, unit: 'bottles' },
        { category: 'Medical kits', quantity: 40, unit: 'kits' },
      ],
      aiRecommendation: null,
      createdAt: isoMinutesAgo(320),
      updatedAt: isoMinutesAgo(75),
    },
  ];

  const emergencyRequests: EmergencyRequest[] = [
    {
      id: '77777777-7777-4777-8777-777777777701',
      requestCode: 'REQ-PNQ-101',
      emergencyId: '55555555-5555-4555-8555-555555555501',
      destination: 'Ekta Nagari Relief Camp, Sinhagad Road',
      destinationLat: 18.4774,
      destinationLng: 73.8226,
      priority: 'Critical',
      fulfilmentStatus: 'Pending',
      availabilityAssessment: 'Fully Available',
      items: [
        {
          id: 'ri-1',
          category: 'Food packets',
          itemName: 'Ready-to-Eat High-Energy Ration Pack',
          requiredQuantity: 600,
          allocatedQuantity: 0,
          unit: 'packets',
        },
        {
          id: 'ri-2',
          category: 'Drinking water',
          itemName: 'Purified Drinking Water (1L Sealed)',
          requiredQuantity: 900,
          allocatedQuantity: 0,
          unit: 'bottles',
        },
        {
          id: 'ri-3',
          category: 'Medical kits',
          itemName: 'Field Trauma & First-Aid Kit',
          requiredQuantity: 80,
          allocatedQuantity: 0,
          unit: 'kits',
        },
      ],
      notes: 'Rajaram Bridge approach is submerged; route via Katraj Bypass or Navale Bridge recommended.',
      requestedAt: isoMinutesAgo(28),
      approvedBy: null,
      approvedAt: null,
    },
    {
      id: '77777777-7777-4777-8777-777777777702',
      requestCode: 'REQ-PNQ-102',
      emergencyId: '55555555-5555-4555-8555-555555555502',
      destination: 'Kasba Peth Municipal School Shelter',
      destinationLat: 18.5214,
      destinationLng: 73.8565,
      priority: 'High',
      fulfilmentStatus: 'Dispatched',
      availabilityAssessment: 'Fully Available',
      items: [
        {
          id: 'ri-4',
          category: 'Blankets',
          itemName: 'Thermal Waterproof Relief Blanket',
          requiredQuantity: 250,
          allocatedQuantity: 250,
          unit: 'blankets',
        },
        {
          id: 'ri-5',
          category: 'Hygiene kits',
          itemName: 'Sanitation & Flood Hygiene Kit',
          requiredQuantity: 200,
          allocatedQuantity: 200,
          unit: 'kits',
        },
      ],
      notes: 'Priority elder-care shelter dispatch.',
      requestedAt: isoMinutesAgo(64),
      approvedBy: 'Coordinator (Seeded)',
      approvedAt: isoMinutesAgo(48),
    },
    {
      id: '77777777-7777-4777-8777-777777777703',
      requestCode: 'REQ-PNQ-103',
      emergencyId: '55555555-5555-4555-8555-555555555503',
      destination: 'Sus Hilltop Community Hall',
      destinationLat: 18.5457,
      destinationLng: 73.7745,
      priority: 'Medium',
      fulfilmentStatus: 'Pending',
      availabilityAssessment: 'Partially Available',
      items: [
        {
          id: 'ri-6',
          category: 'Rescue equipment',
          itemName: 'Inflatable Raft & Rope Rescue Kit',
          requiredQuantity: 45,
          allocatedQuantity: 0,
          unit: 'kits',
        },
        {
          id: 'ri-7',
          category: 'Food packets',
          itemName: 'Family Dry Grain Emergency Box',
          requiredQuantity: 300,
          allocatedQuantity: 0,
          unit: 'boxes',
        },
      ],
      notes: 'Rescue kit quantity exceeds remaining unreserved warehouse buffer; supplier replenishment suggested.',
      requestedAt: isoMinutesAgo(19),
      approvedBy: null,
      approvedAt: null,
    },
  ];

  const deliveries: Delivery[] = [
    {
      id: '88888888-8888-4888-8888-888888888801',
      dispatchCode: 'DSP-PNQ-901',
      emergencyId: '55555555-5555-4555-8555-555555555502',
      requestId: '77777777-7777-4777-8777-777777777702',
      warehouseId: '11111111-1111-4111-8111-111111111102',
      vehicleId: '44444444-4444-4444-8444-444444444402',
      status: 'In Transit',
      originName: 'Warehouse Pune Central (Shivajinagar)',
      destinationName: 'Kasba Peth Municipal School Shelter',
      originLat: 18.5262,
      originLng: 73.8412,
      destinationLat: 18.5214,
      destinationLng: 73.8565,
      routePolyline: [
        [18.5262, 73.8412],
        [18.5256, 73.8454],
        [18.5238, 73.8489],
        [18.5224, 73.8528],
        [18.5214, 73.8565],
      ],
      distanceKm: 2.35,
      estimatedDurationMin: 12,
      routeRiskScore: 22,
      routingProvider: 'Haversine-Fallback',
      progressPct: 50,
      humanApproved: true,
      approvedBy: 'Emergency Coordinator',
      approvedAt: isoMinutesAgo(48),
      dispatchedAt: isoMinutesAgo(35),
      deliveredAt: null,
      failureReason: null,
      items: [
        {
          inventoryItemId: '33333333-3333-4333-8333-333333333305',
          category: 'Blankets',
          itemName: 'Thermal Waterproof Relief Blanket',
          quantity: 250,
          unit: 'blankets',
        },
        {
          inventoryItemId: '33333333-3333-4333-8333-333333333307',
          category: 'Hygiene kits',
          itemName: 'Sanitation & Flood Hygiene Kit',
          quantity: 200,
          unit: 'kits',
        },
      ],
      createdAt: isoMinutesAgo(48),
      updatedAt: isoMinutesAgo(5),
    },
    {
      id: '88888888-8888-4888-8888-888888888802',
      dispatchCode: 'DSP-PNQ-900',
      emergencyId: '55555555-5555-4555-8555-555555555504',
      requestId: null,
      warehouseId: '11111111-1111-4111-8111-111111111103',
      vehicleId: '44444444-4444-4444-8444-444444444404',
      status: 'Delivered',
      originName: 'Warehouse Pune East (Hadapsar)',
      destinationName: 'Kharadi Bypass Medical Cold-Chain Hub',
      originLat: 18.5089,
      originLng: 73.9259,
      destinationLat: 18.5515,
      destinationLng: 73.9422,
      routePolyline: [
        [18.5089, 73.9259],
        [18.5241, 73.9312],
        [18.5389, 73.9371],
        [18.5515, 73.9422],
      ],
      distanceKm: 5.4,
      estimatedDurationMin: 18,
      routeRiskScore: 14,
      routingProvider: 'OSRM',
      progressPct: 100,
      humanApproved: true,
      approvedBy: 'Emergency Coordinator',
      approvedAt: isoMinutesAgo(160),
      dispatchedAt: isoMinutesAgo(145),
      deliveredAt: isoMinutesAgo(90),
      failureReason: null,
      items: [
        {
          inventoryItemId: '33333333-3333-4333-8333-333333333302',
          category: 'Drinking water',
          itemName: 'Purified Drinking Water (1L Sealed)',
          quantity: 400,
          unit: 'bottles',
        },
        {
          inventoryItemId: '33333333-3333-4333-8333-333333333303',
          category: 'Medical kits',
          itemName: 'Field Trauma & First-Aid Kit',
          quantity: 40,
          unit: 'kits',
        },
      ],
      createdAt: isoMinutesAgo(160),
      updatedAt: isoMinutesAgo(90),
    },
  ];

  const roadHazards: RoadHazard[] = [
    {
      id: '66666666-6666-4666-8666-666666666601',
      title: 'Rajaram Bridge Submerged Approach',
      hazardType: 'Flooded Road',
      severity: 'Critical',
      latitude: 18.4882,
      longitude: 73.8342,
      radiusMeters: 700,
      isRoadClosed: true,
      isActive: true,
      reportedBy: 'Pune Municipal Disaster Cell',
      createdAt: isoMinutesAgo(45),
    },
    {
      id: '66666666-6666-4666-8666-666666666602',
      title: 'Mula-Mutha Bund Garden Causeway Waterlogging',
      hazardType: 'Flooded Road',
      severity: 'High',
      latitude: 18.5389,
      longitude: 73.8809,
      radiusMeters: 500,
      isRoadClosed: true,
      isActive: true,
      reportedBy: 'Traffic Police Control',
      createdAt: isoMinutesAgo(60),
    },
  ];

  const activityLogs: ActivityLog[] = [
    {
      id: 'act-1',
      eventType: 'EMERGENCY_DETECTED',
      title: 'Critical flood event registered — Sinhagad Road',
      description: 'Mutha Riverbank Flash Flooding impacting ~4,800 residents at Ekta Nagari.',
      severity: 'critical',
      entityType: 'emergency',
      entityId: '55555555-5555-4555-8555-555555555501',
      actor: 'Emergency Coordinator',
      createdAt: isoMinutesAgo(52),
    },
    {
      id: 'act-2',
      eventType: 'WEATHER_RISK_INCREASED',
      title: 'Heavy rainfall corridor detected over Mutha basin',
      description: 'Weather Intelligence flagged HIGH precipitation risk near Khadakwasla–Sinhagad corridor.',
      severity: 'warning',
      entityType: 'emergency',
      entityId: '55555555-5555-4555-8555-555555555501',
      actor: 'Weather Intelligence Agent',
      createdAt: isoMinutesAgo(44),
    },
    {
      id: 'act-3',
      eventType: 'ROUTE_CALCULATED',
      title: 'Safe detour computed avoiding Rajaram Bridge closure',
      description: 'Route Optimisation applied hazard penalty (+45) to submerged bridge corridor.',
      severity: 'info',
      entityType: 'delivery',
      entityId: '88888888-8888-4888-8888-888888888801',
      actor: 'Route Optimisation Agent',
      createdAt: isoMinutesAgo(39),
    },
    {
      id: 'act-4',
      eventType: 'VEHICLE_ASSIGNED',
      title: 'Deccan Rapid Van 02 (MH-12-RS-102) assigned',
      description: 'Matched capacity for 450 relief units from Warehouse Pune Central.',
      severity: 'info',
      entityType: 'vehicle',
      entityId: '44444444-4444-4444-8444-444444444402',
      actor: 'Fleet Management Agent',
      createdAt: isoMinutesAgo(37),
    },
    {
      id: 'act-5',
      eventType: 'DELIVERY_DISPATCHED',
      title: 'Dispatch DSP-PNQ-901 en route to Kasba Peth',
      description: 'Human approval verified. Carrying 250 thermal blankets & 200 hygiene kits.',
      severity: 'info',
      entityType: 'delivery',
      entityId: '88888888-8888-4888-8888-888888888801',
      actor: 'Dispatch & Monitoring Agent',
      createdAt: isoMinutesAgo(35),
    },
    {
      id: 'act-6',
      eventType: 'DELIVERY_COMPLETED',
      title: 'Dispatch DSP-PNQ-900 completed at Kharadi Hub',
      description: '400 water bottles and 40 medical kits delivered safely; vehicle released.',
      severity: 'success',
      entityType: 'delivery',
      entityId: '88888888-8888-4888-8888-888888888802',
      actor: 'Dispatch & Monitoring Agent',
      createdAt: isoMinutesAgo(90),
    },
  ];

  const notifications: NotificationItem[] = [
    {
      id: 'notif-1',
      type: 'CRITICAL_EMERGENCY',
      title: 'Critical Emergency: Sinhagad Rd Flash Flood',
      message: '4,800 residents affected. Run AI Multi-Agent Swarm to synthesize relief dispatch plan.',
      severity: 'critical',
      isRead: false,
      relatedEntityType: 'emergency',
      relatedEntityId: '55555555-5555-4555-8555-555555555501',
      createdAt: isoMinutesAgo(50),
    },
    {
      id: 'notif-2',
      type: 'ROUTE_BLOCKED',
      title: 'Road Closure Active: Rajaram Bridge',
      message: 'Flooded approach flagged as impassable; automated routing enforces bypass.',
      severity: 'warning',
      isRead: false,
      relatedEntityType: 'hazard',
      relatedEntityId: '66666666-6666-4666-8666-666666666601',
      createdAt: isoMinutesAgo(45),
    },
    {
      id: 'notif-3',
      type: 'INVENTORY_SHORTAGE',
      title: 'Low Stock Alert: Rescue Equipment',
      message: 'Only 25 unreserved Inflatable Raft & Rope Rescue Kits remain at Hadapsar Warehouse.',
      severity: 'warning',
      isRead: false,
      relatedEntityType: 'inventory',
      relatedEntityId: '33333333-3333-4333-8333-333333333306',
      createdAt: isoMinutesAgo(19),
    },
  ];

  return {
    warehouses,
    suppliers,
    inventoryItems,
    vehicles,
    emergencies,
    emergencyRequests,
    deliveries,
    roadHazards,
    aiAgentRuns: [],
    coordinatorPlans: [],
    activityLogs,
    notifications,
    simulationWeather: {
      overrideActive: false,
      rainfallMmHr: 32,
      windSpeedKmh: 28,
      condition: 'Monsoon Heavy Showers',
      alertMessage: 'Simulated Pune monsoon baseline active unless OpenWeather API key is configured.',
    },
  };
}

class DataStore {
  private state: DatabaseState;
  private supabase: SupabaseClient | null = null;
  private stockMutex: Promise<void> = Promise.resolve();

  constructor() {
    if (isSupabaseConfigured()) {
      const key = env.supabaseServiceRoleKey || env.supabaseAnonKey;
      this.supabase = createClient(env.supabaseUrl, key, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
    }
    this.state = this.loadState();
  }

  private loadState(): DatabaseState {
    try {
      if (fs.existsSync(SNAPSHOT_FILE)) {
        const raw = fs.readFileSync(SNAPSHOT_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as DatabaseState;
        if (parsed && Array.isArray(parsed.emergencies) && Array.isArray(parsed.warehouses)) {
          return parsed;
        }
      }
    } catch {
      // Fall back to fresh seed state if snapshot unreadable
    }
    const seed = createInitialSeedState();
    this.persistSnapshot(seed);
    return seed;
  }

  private persistSnapshot(targetState: DatabaseState = this.state): void {
    try {
      const dir = path.dirname(SNAPSHOT_FILE);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(SNAPSHOT_FILE, JSON.stringify(targetState, null, 2), 'utf-8');
    } catch {
      // Non-fatal in read-only environments
    }
  }

  public getStorageMode(): 'SUPABASE_POSTGRES' | 'LOCAL_SEEDED_STORE' {
    return this.supabase ? 'SUPABASE_POSTGRES' : 'LOCAL_SEEDED_STORE';
  }

  public getSupabaseClient(): SupabaseClient | null {
    return this.supabase;
  }

  public getState(): DatabaseState {
    return this.state;
  }

  public save(): void {
    this.persistSnapshot();
  }

  public resetToSeed(): DatabaseState {
    this.state = createInitialSeedState();
    this.persistSnapshot();
    this.addActivity({
      eventType: 'SIMULATION_RESET',
      title: 'Operational state reset to Pune baseline',
      description: 'All emergencies, inventory reservations, fleet positions, and hazards restored.',
      severity: 'info',
      actor: 'Simulation Centre',
    });
    return this.state;
  }

  public recomputeAvailabilityStatus(item: InventoryItem): void {
    const unreserved = item.quantity - item.reservedQuantity;
    if (unreserved <= 0) {
      item.availabilityStatus = 'Out of Stock';
    } else if (unreserved <= item.lowStockThreshold) {
      item.availabilityStatus = 'Low Stock';
    } else {
      item.availabilityStatus = 'In Stock';
    }
    item.updatedAt = new Date().toISOString();
  }

  /**
   * Serialized atomic reservation to guarantee zero negative stock and zero double-allocation.
   */
  public async withAtomicLock<T>(fn: () => Promise<T> | T): Promise<T> {
    let release!: () => void;
    const next = new Promise<void>((resolve) => {
      release = resolve;
    });
    const prev = this.stockMutex;
    this.stockMutex = prev.then(() => next);
    await prev;
    try {
      const result = await fn();
      this.save();
      return result;
    } finally {
      release();
    }
  }

  public reserveInventoryLines(
    lines: Array<{ inventoryItemId: string; quantity: number }>
  ): InventoryItem[] {
    // Pre-validate all lines before mutating any line (all-or-nothing transaction)
    const resolved: Array<{ item: InventoryItem; qty: number }> = [];
    for (const line of lines) {
      if (line.quantity <= 0) {
        throw new Error('Reservation quantity must be greater than zero.');
      }
      const item = this.state.inventoryItems.find((i) => i.id === line.inventoryItemId);
      if (!item) {
        throw new Error(`Inventory item ${line.inventoryItemId} not found.`);
      }
      const available = item.quantity - item.reservedQuantity;
      if (available < line.quantity) {
        throw new Error(
          `Insufficient available stock for "${item.name}" (available: ${available}, requested: ${line.quantity}).`
        );
      }
      resolved.push({ item, qty: line.quantity });
    }

    for (const { item, qty } of resolved) {
      item.reservedQuantity += qty;
      this.recomputeAvailabilityStatus(item);
      if (item.availabilityStatus === 'Low Stock' || item.availabilityStatus === 'Out of Stock') {
        this.addNotification({
          type: 'INVENTORY_SHORTAGE',
          title: `${item.availabilityStatus}: ${item.name}`,
          message: `Only ${item.quantity - item.reservedQuantity} ${item.unit} unreserved remaining.`,
          severity: item.availabilityStatus === 'Out of Stock' ? 'critical' : 'warning',
          relatedEntityType: 'inventory',
          relatedEntityId: item.id,
        });
      }
    }
    this.save();
    return resolved.map((r) => r.item);
  }

  public finalizeDeliveredInventory(
    lines: Array<{ inventoryItemId?: string | null; quantity: number }>
  ): void {
    for (const line of lines) {
      if (!line.inventoryItemId) continue;
      const item = this.state.inventoryItems.find((i) => i.id === line.inventoryItemId);
      if (!item) continue;
      const deduct = Math.min(item.quantity, line.quantity);
      item.quantity = Math.max(0, item.quantity - deduct);
      item.reservedQuantity = Math.max(0, item.reservedQuantity - deduct);
      this.recomputeAvailabilityStatus(item);
    }
    this.save();
  }

  public releaseReservedInventory(
    lines: Array<{ inventoryItemId?: string | null; quantity: number }>
  ): void {
    for (const line of lines) {
      if (!line.inventoryItemId) continue;
      const item = this.state.inventoryItems.find((i) => i.id === line.inventoryItemId);
      if (!item) continue;
      item.reservedQuantity = Math.max(0, item.reservedQuantity - line.quantity);
      this.recomputeAvailabilityStatus(item);
    }
    this.save();
  }

  public addActivity(input: Omit<ActivityLog, 'id' | 'createdAt'>): ActivityLog {
    const entry: ActivityLog = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      ...input,
    };
    this.state.activityLogs.unshift(entry);
    if (this.state.activityLogs.length > 250) {
      this.state.activityLogs = this.state.activityLogs.slice(0, 250);
    }
    this.save();
    return entry;
  }

  public addNotification(
    input: Omit<NotificationItem, 'id' | 'createdAt' | 'isRead'>
  ): NotificationItem {
    const entry: NotificationItem = {
      id: randomUUID(),
      isRead: false,
      createdAt: new Date().toISOString(),
      ...input,
    };
    this.state.notifications.unshift(entry);
    if (this.state.notifications.length > 150) {
      this.state.notifications = this.state.notifications.slice(0, 150);
    }
    this.save();
    return entry;
  }

  public addAgentRun(run: Omit<AiAgentRun, 'id' | 'createdAt'>): AiAgentRun {
    const entry: AiAgentRun = {
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      ...run,
    };
    this.state.aiAgentRuns.unshift(entry);
    if (this.state.aiAgentRuns.length > 300) {
      this.state.aiAgentRuns = this.state.aiAgentRuns.slice(0, 300);
    }
    this.save();
    return entry;
  }
}

export const dataStore = new DataStore();
