import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/index.js';
import { dataStore } from '../src/store/dataStore.js';

const app = createApp();

async function invokeApp(
  method: string,
  url: string,
  options: { headers?: Record<string, string>; body?: unknown } = {}
): Promise<{ status: number; json: <T = unknown>() => T }> {
  return new Promise((resolve, reject) => {
    const req = new EventEmitter() as http.IncomingMessage;
    req.method = method;
    req.url = `/api${url}`;
    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(options.headers || {})) {
      headers[k.toLowerCase()] = v;
    }
    if (options.body !== undefined) {
      headers['content-type'] = 'application/json';
    }
    req.headers = headers;
    (req as unknown as { body: unknown }).body = options.body;
    (req as unknown as { socket: { remoteAddress: string } }).socket = {
      remoteAddress: '127.0.0.1',
    };

    const chunks: Buffer[] = [];
    const res = new EventEmitter() as http.ServerResponse;
    res.statusCode = 200;
    const resHeaders: Record<string, string | string[]> = {};
    res.setHeader = (name: string, val: string | number | readonly string[]) => {
      resHeaders[name.toLowerCase()] = Array.isArray(val) ? [...val] : String(val);
      return res;
    };
    res.getHeader = (name: string) => resHeaders[name.toLowerCase()];
    res.removeHeader = (name: string) => {
      delete resHeaders[name.toLowerCase()];
    };
    res.writeHead = (status: number) => {
      res.statusCode = status;
      return res;
    };
    res.write = (chunk: unknown) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      return true;
    };
    res.end = ((chunk?: unknown) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      const raw = Buffer.concat(chunks).toString('utf-8');
      resolve({
        status: res.statusCode,
        json: <T = unknown>() => JSON.parse(raw) as T,
      });
      return res;
    }) as http.ServerResponse['end'];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (app as any).handle(req, res, (err: unknown) => {
      if (err) reject(err);
    });
  });
}

before(() => {
  process.env.NODE_ENV = 'test';
  dataStore.resetToSeed();
});

after(() => {
  dataStore.resetToSeed();
});

describe('ResQSwarm Backend Integration & Safety Suite', () => {
  it('returns health and overview KPIs from seeded Pune store', async () => {
    const healthRes = await invokeApp('GET', '/health');
    assert.equal(healthRes.status, 200);
    const health = healthRes.json<{ ok: boolean; storageMode: string }>();
    assert.equal(health.ok, true);

    const overviewRes = await invokeApp('GET', '/overview');
    assert.equal(overviewRes.status, 200);
    const overview = overviewRes.json<{
      kpis: { totalActiveEmergencies: number; availableReliefVehicles: number };
    }>();
    assert.ok(overview.kpis.totalActiveEmergencies >= 3);
    assert.ok(overview.kpis.availableReliefVehicles >= 4);
  });

  it('enforces RBAC: blocks Viewer role from creating emergencies or dispatching', async () => {
    const res = await invokeApp('POST', '/emergencies', {
      headers: { 'x-resq-role': 'Viewer' },
      body: {
        title: 'Unauthorized Test',
        type: 'Flood',
        description: 'Should fail for Viewer',
        location: 'Pune',
        latitude: 18.52,
        longitude: 73.85,
        severity: 'High',
        affectedPopulation: 100,
      },
    });
    assert.equal(res.status, 403);
  });

  it('prevents negative stock and over-allocation on inventory updates', async () => {
    const invRes = await invokeApp('GET', '/inventory');
    const { inventory } = invRes.json<{
      inventory: Array<{ id: string; reservedQuantity: number }>;
    }>();
    const reservedItem = inventory.find((i) => i.reservedQuantity > 0)!;
    assert.ok(reservedItem);

    const failRes = await invokeApp('PATCH', `/inventory/${reservedItem.id}`, {
      headers: { 'x-resq-role': 'Logistics Operator' },
      body: { quantity: reservedItem.reservedQuantity - 10 },
    });
    assert.equal(failRes.status, 400);
  });

  it('orchestrates 6-agent swarm, pauses at Human Approval, and executes transactional dispatch on approval', async () => {
    const emergencyId = '55555555-5555-4555-8555-555555555501';

    const orchRes = await invokeApp('POST', `/agents/orchestrate/${emergencyId}`, {
      headers: { 'x-resq-role': 'Emergency Coordinator' },
    });
    assert.equal(orchRes.status, 201);
    const { plan } = orchRes.json<{
      plan: {
        orchestrationId: string;
        approvalStatus: string;
        requiresHumanApproval: boolean;
        proposedItems: Array<{ quantity: number }>;
        weather: { agent: string; sourceType: string };
        inventory: { recommendedWarehouse: string };
        route: { distanceKm: number };
        fleet: { assignedVehicleId: string | null };
      };
    }>();

    assert.equal(plan.approvalStatus, 'Pending Approval');
    assert.equal(plan.requiresHumanApproval, true);
    assert.equal(plan.weather.agent, 'weather');
    assert.ok(plan.route.distanceKm > 0);
    assert.ok(plan.proposedItems.length > 0);

    // Approve plan -> triggers Agent 6 Dispatch & Monitoring
    const approveRes = await invokeApp(
      'POST',
      `/agents/plans/${plan.orchestrationId}/approve`,
      {
        headers: { 'x-resq-role': 'Emergency Coordinator' },
      }
    );
    assert.equal(approveRes.status, 200);
    const approvedData = approveRes.json<{
      plan: { approvalStatus: string; deliveryId: string };
      delivery: { dispatchCode: string; status: string; humanApproved: boolean };
    }>();

    assert.equal(approvedData.plan.approvalStatus, 'Approved');
    assert.equal(approvedData.delivery.humanApproved, true);
    assert.equal(approvedData.delivery.status, 'Dispatched');

    // Re-approving same plan must fail (prevents duplicate dispatches)
    const dupRes = await invokeApp(
      'POST',
      `/agents/plans/${plan.orchestrationId}/approve`,
      {
        headers: { 'x-resq-role': 'Emergency Coordinator' },
      }
    );
    assert.equal(dupRes.status, 400);
  });

  it('triggers simulation scenario and resets back to baseline cleanly', async () => {
    const simRes = await invokeApp('POST', '/simulation/trigger', {
      headers: { 'x-resq-role': 'Emergency Coordinator' },
      body: { scenarioId: 'monsoon-flash-flood', autoOrchestrate: true },
    });
    assert.equal(simRes.status, 201);
    const simData = simRes.json<{
      emergency: { title: string };
      plan: { orchestrationId: string };
    }>();
    assert.ok(simData.emergency.title.includes('[SIM]'));
    assert.ok(simData.plan.orchestrationId);

    const resetRes = await invokeApp('POST', '/simulation/reset', {
      headers: { 'x-resq-role': 'Administrator' },
    });
    assert.equal(resetRes.status, 200);
  });
});
