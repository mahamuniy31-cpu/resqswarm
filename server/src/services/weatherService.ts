import { env, isOpenWeatherConfigured } from '../config/env.js';
import { dataStore } from '../store/dataStore.js';
import type { Emergency, WeatherAgentOutput } from '../types/domain.js';
import { WeatherAgentOutputSchema } from '../types/domain.js';

export async function assessWeatherForEmergency(emergency: Emergency): Promise<WeatherAgentOutput> {
  const simWeather = dataStore.getState().simulationWeather;

  // If the Simulation Centre has explicitly activated a weather scenario override, surface it clearly as SIMULATED_SCENARIO
  if (simWeather.overrideActive) {
    const rainfallRisk = Math.min(100, Math.round((simWeather.rainfallMmHr / 65) * 100));
    const riskLevel =
      rainfallRisk >= 80 || simWeather.windSpeedKmh >= 65
        ? 'CRITICAL'
        : rainfallRisk >= 55
        ? 'HIGH'
        : rainfallRisk >= 30
        ? 'MEDIUM'
        : 'LOW';

    return WeatherAgentOutputSchema.parse({
      agent: 'weather',
      riskLevel,
      rainfallRisk,
      windSpeedKmh: simWeather.windSpeedKmh,
      condition: `${simWeather.condition} (Simulation Override: ${simWeather.rainfallMmHr} mm/hr)`,
      sourceType: 'SIMULATED_SCENARIO',
      recommendation:
        riskLevel === 'CRITICAL' || riskLevel === 'HIGH'
          ? 'Prioritise elevated arterial bypass corridors and deploy waterproof utility/heavy vehicles.'
          : 'Standard monsoon transit precautions advised.',
      confidence: 0.94,
    });
  }

  // Try real OpenWeather current conditions API when key is configured
  if (isOpenWeatherConfigured()) {
    try {
      const url = `https://api.openweathermap.org/data/2.5/weather?lat=${emergency.latitude}&lon=${emergency.longitude}&units=metric&appid=${encodeURIComponent(env.openWeatherApiKey)}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);

      if (res.ok) {
        const json = (await res.json()) as {
          weather?: Array<{ main?: string; description?: string }>;
          wind?: { speed?: number };
          rain?: { '1h'?: number; '3h'?: number };
        };
        const rainMm = json.rain?.['1h'] ?? (json.rain?.['3h'] ? json.rain['3h'] / 3 : 0);
        const windKmh = Math.round((json.wind?.speed ?? 4) * 3.6);
        const desc = json.weather?.[0]?.description || json.weather?.[0]?.main || 'Clear';
        const rainfallRisk = Math.min(
          100,
          Math.max(
            rainMm > 0 ? Math.round((rainMm / 40) * 100) : 12,
            emergency.type === 'Flood' ? 45 : 10
          )
        );
        const riskLevel =
          rainfallRisk >= 80 || windKmh >= 65
            ? 'CRITICAL'
            : rainfallRisk >= 55 || windKmh >= 45
            ? 'HIGH'
            : rainfallRisk >= 30
            ? 'MEDIUM'
            : 'LOW';

        return WeatherAgentOutputSchema.parse({
          agent: 'weather',
          riskLevel,
          rainfallRisk,
          windSpeedKmh: windKmh,
          condition: `Live OpenWeather: ${desc} (${rainMm.toFixed(1)} mm/hr)`,
          sourceType: 'OBSERVATION',
          recommendation:
            riskLevel === 'CRITICAL' || riskLevel === 'HIGH'
              ? 'Avoid low-lying river causeways; stage high-clearance relief vehicles.'
              : 'Weather observation permits standard road dispatch.',
          confidence: 0.91,
        });
      }
    } catch {
      // Fall through to deterministic simulated baseline
    }
  }

  // Deterministic Pune scenario fallback (clearly tagged SIMULATED_SCENARIO)
  const baseRain =
    emergency.type === 'Flood'
      ? emergency.severity === 'Critical'
        ? 85
        : 68
      : emergency.type === 'Cyclone'
      ? 90
      : emergency.type === 'Landslide'
      ? 62
      : 28;
  const riskLevel =
    baseRain >= 80 ? 'CRITICAL' : baseRain >= 60 ? 'HIGH' : baseRain >= 35 ? 'MEDIUM' : 'LOW';

  return WeatherAgentOutputSchema.parse({
    agent: 'weather',
    riskLevel,
    rainfallRisk: baseRain,
    windSpeedKmh: emergency.type === 'Cyclone' ? 78 : emergency.type === 'Flood' ? 36 : 18,
    condition:
      emergency.type === 'Flood'
        ? 'Simulated Monsoon Surge (OpenWeather fallback)'
        : 'Simulated Pune Regional Baseline',
    sourceType: 'SIMULATED_SCENARIO',
    recommendation:
      riskLevel === 'CRITICAL' || riskLevel === 'HIGH'
        ? 'Prioritise alternative elevated routes and restrict low-clearance vans near riverbanks.'
        : 'Monitor local rainfall; standard delivery corridors clear.',
    confidence: 0.82,
  });
}
