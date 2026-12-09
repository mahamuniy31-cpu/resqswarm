import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { env, isGeminiConfigured } from '../config/env.js';
import type {
  Emergency,
  FleetAgentOutput,
  InventoryAgentOutput,
  RouteAgentOutput,
  Severity,
  WeatherAgentOutput,
} from '../types/domain.js';
import { SeveritySchema } from '../types/domain.js';

const GeminiSynthesisSchema = z.object({
  situationSummary: z.string().min(10),
  priorityAssessment: SeveritySchema,
  operationalPlan: z.array(z.string()).min(2).max(6),
  allocationDecision: z.string().min(10),
});

export type GeminiSynthesis = z.infer<typeof GeminiSynthesisSchema>;

export interface AiServiceStatus {
  provider: string;
  model: string;
  apiConfigured: boolean;
  connectionStatus: 'Connected' | 'Fallback Active' | 'Error';
  fallbackMode: boolean;
  lastCheckedAt: string;
  lastError?: string | null;
}

let cachedLastError: string | null = null;
let lastKnownStatus: 'Connected' | 'Fallback Active' | 'Error' = isGeminiConfigured()
  ? 'Connected'
  : 'Fallback Active';

export function getAiConfigStatus(): AiServiceStatus {
  const configured = isGeminiConfigured();
  return {
    provider: 'Google Gemini API',
    model: env.geminiModel,
    apiConfigured: configured,
    connectionStatus: configured ? lastKnownStatus : 'Fallback Active',
    fallbackMode: !configured || lastKnownStatus !== 'Connected',
    lastCheckedAt: new Date().toISOString(),
    lastError: cachedLastError,
  };
}

export async function testGeminiConnection(): Promise<AiServiceStatus> {
  if (!isGeminiConfigured()) {
    lastKnownStatus = 'Fallback Active';
    cachedLastError = 'GEMINI_API_KEY is not configured. Deterministic rule-based agents are active.';
    return getAiConfigStatus();
  }
  try {
    const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
    const response = await ai.models.generateContent({
      model: env.geminiModel,
      contents: 'Reply with strict JSON: {"ok": true}',
      config: { responseMimeType: 'application/json' },
    });
    const text = response.text?.trim() || '{}';
    const parsed = JSON.parse(text) as { ok?: boolean };
    if (parsed.ok) {
      lastKnownStatus = 'Connected';
      cachedLastError = null;
    } else {
      lastKnownStatus = 'Error';
      cachedLastError = 'Unexpected response from Gemini API.';
    }
  } catch (err) {
    lastKnownStatus = 'Error';
    cachedLastError = err instanceof Error ? err.message : 'Gemini connectivity check failed.';
  }
  return getAiConfigStatus();
}

export async function synthesizeCoordinatorPlanWithAI(params: {
  emergency: Emergency;
  weather: WeatherAgentOutput;
  inventory: InventoryAgentOutput;
  route: RouteAgentOutput;
  fleet: FleetAgentOutput;
}): Promise<{
  mode: 'GEMINI_AI' | 'RULE_BASED_FALLBACK';
  synthesis: GeminiSynthesis;
  fallbackReason?: string;
}> {
  const { emergency, weather, inventory, route, fleet } = params;

  const deterministicFallback = (): GeminiSynthesis => {
    const priority: Severity =
      emergency.severity === 'Critical' || weather.riskLevel === 'CRITICAL'
        ? 'Critical'
        : emergency.severity;

    const shortageNote =
      inventory.shortages.length > 0
        ? `Shortages detected in ${inventory.shortages.map((s) => `${s.category} (-${s.deficit})`).join(', ')}; engage backup suppliers: ${inventory.recommendedSupplierNames.join(', ') || 'Regional Suppliers'}.`
        : 'All requested relief categories are available inside regional warehouse buffers.';

    return {
      situationSummary: `${emergency.severity} ${emergency.type} at ${emergency.location} affecting ~${emergency.affectedPopulation.toLocaleString()} residents. Weather intelligence reports ${weather.riskLevel} risk (${weather.rainfallRisk}% rainfall index).`,
      priorityAssessment: priority,
      operationalPlan: [
        `Stage supplies from ${inventory.recommendedWarehouse} (${inventory.fulfilmentReadiness} readiness).`,
        `Dispatch via ${route.routingProvider} corridor (${route.distanceKm} km, ~${route.estimatedDurationMin} min, risk score ${route.routeRiskScore}/100)${route.avoidedHazards.length ? ` bypassing ${route.avoidedHazards.join(', ')}` : ''}.`,
        fleet.assignedVehicleName
          ? `Assign ${fleet.assignedVehicleName} (${fleet.registrationNumber}) at ${fleet.capacityUtilizationPct}% cargo capacity.`
          : 'Flag urgent vehicle deficit — manually reassign or borrow regional relief transport.',
        'Hold final release at Human Approval Gate before executing atomic inventory deduction and dispatch.',
      ],
      allocationDecision: `${shortageNote} ${fleet.suitabilityReason}`,
    };
  };

  if (!isGeminiConfigured()) {
    lastKnownStatus = 'Fallback Active';
    return {
      mode: 'RULE_BASED_FALLBACK',
      synthesis: deterministicFallback(),
      fallbackReason: 'GEMINI_API_KEY not configured; deterministic rule-based coordinator used.',
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey: env.geminiApiKey });
    const prompt = `You are the Master Coordinator of ResQSwarm, an emergency disaster relief logistics system in Pune, Maharashtra.
Given the verified telemetry and sub-agent JSON outputs below, return a strict JSON object matching:
{
  "situationSummary": string,
  "priorityAssessment": "Critical" | "High" | "Medium" | "Low",
  "operationalPlan": string[] (3 to 5 concise actionable steps),
  "allocationDecision": string
}

Emergency: ${JSON.stringify({
      title: emergency.title,
      type: emergency.type,
      location: emergency.location,
      severity: emergency.severity,
      affectedPopulation: emergency.affectedPopulation,
      requirements: emergency.estimatedRequirements,
    })}
Weather Agent: ${JSON.stringify(weather)}
Inventory Agent: ${JSON.stringify(inventory)}
Route Agent: ${JSON.stringify({
      warehouse: route.warehouseName,
      distanceKm: route.distanceKm,
      etaMin: route.estimatedDurationMin,
      riskScore: route.routeRiskScore,
      avoidedHazards: route.avoidedHazards,
      provider: route.routingProvider,
    })}
Fleet Agent: ${JSON.stringify(fleet)}`;

    const response = await ai.models.generateContent({
      model: env.geminiModel,
      contents: prompt,
      config: { responseMimeType: 'application/json' },
    });

    const raw = response.text?.trim() || '';
    const parsed = GeminiSynthesisSchema.parse(JSON.parse(raw));
    lastKnownStatus = 'Connected';
    cachedLastError = null;
    return {
      mode: 'GEMINI_AI',
      synthesis: parsed,
    };
  } catch (err) {
    lastKnownStatus = 'Error';
    cachedLastError = err instanceof Error ? err.message : 'Gemini synthesis failed';
    return {
      mode: 'RULE_BASED_FALLBACK',
      synthesis: deterministicFallback(),
      fallbackReason: `Gemini API unavailable (${cachedLastError}); deterministic fallback active.`,
    };
  }
}
