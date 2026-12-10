import { GoogleGenAI } from '@google/genai';
import {
  CameraNode,
  CameraStatus,
  CorridorEdge,
  EvacuationRoute,
  ExitNode,
  FloorPlan,
  JunctionNode,
  RoomNode,
  RouteMode,
} from '../types/hospital';
import { downscaleDataUrl, parseDataUrl } from '../utils/imageUtils';

const PRIMARY_MODEL = 'gemini-3.8-flash';
const MAX_ATTEMPTS = 2;

const API_KEY_STORAGE_KEY = 'saferoute_gemini_api_key';
const PROVIDER_STORAGE_KEY = 'saferoute_ai_provider';
const OLLAMA_URL_STORAGE_KEY = 'saferoute_ollama_url';
const OLLAMA_MODEL_STORAGE_KEY = 'saferoute_ollama_model';
const GROQ_KEY_STORAGE_KEY = 'saferoute_groq_api_key';
const OPENROUTER_KEY_STORAGE_KEY = 'saferoute_openrouter_api_key';
const CLOUD_MODEL_STORAGE_KEY = 'saferoute_cloud_model';

export type AIProvider = 'auto' | 'groq' | 'openrouter' | 'ollama' | 'gemini';

export interface AISettings {
  provider: AIProvider;
  ollamaUrl: string;
  ollamaModel: string;
  groqApiKey: string;
  openrouterApiKey: string;
  cloudModel: string;
}

function getEnvGroqKey(): string {
  const k = import.meta.env.VITE_GROQ_API_KEY;
  return typeof k === 'string' ? k.trim() : '';
}

function getEnvOpenRouterKey(): string {
  const k = import.meta.env.VITE_OPENROUTER_API_KEY;
  return typeof k === 'string' ? k.trim() : '';
}

export function getAISettings(): AISettings {
  try {
    // Always route automatically across available configured providers
    const provider: AIProvider = 'auto';
    const ollamaUrl = localStorage.getItem(OLLAMA_URL_STORAGE_KEY)?.trim() || 'http://localhost:11434';
    const ollamaModel = localStorage.getItem(OLLAMA_MODEL_STORAGE_KEY)?.trim() || 'qwen2.5vl:3b';
    const groqApiKey = localStorage.getItem(GROQ_KEY_STORAGE_KEY)?.trim() || '';
    const openrouterApiKey = localStorage.getItem(OPENROUTER_KEY_STORAGE_KEY)?.trim() || '';
    const defaultCloudModel = 'google/gemma-4-31b-it:free';
    const cloudModel = localStorage.getItem(CLOUD_MODEL_STORAGE_KEY)?.trim() || defaultCloudModel;
    return { provider, ollamaUrl, ollamaModel, groqApiKey, openrouterApiKey, cloudModel };
  } catch {
    return {
      provider: 'auto',
      ollamaUrl: 'http://localhost:11434',
      ollamaModel: 'qwen2.5vl:3b',
      groqApiKey: '',
      openrouterApiKey: '',
      cloudModel: 'google/gemma-4-31b-it:free',
    };
  }
}

export function saveAISettings(settings: Partial<AISettings>): void {
  try {
    if (settings.provider) localStorage.setItem(PROVIDER_STORAGE_KEY, settings.provider);
    if (settings.ollamaUrl !== undefined) {
      localStorage.setItem(OLLAMA_URL_STORAGE_KEY, settings.ollamaUrl.trim() || 'http://localhost:11434');
    }
    if (settings.ollamaModel !== undefined) {
      localStorage.setItem(OLLAMA_MODEL_STORAGE_KEY, settings.ollamaModel.trim() || 'qwen2.5vl:3b');
    }
    if (settings.groqApiKey !== undefined) {
      const k = settings.groqApiKey.trim();
      if (k) localStorage.setItem(GROQ_KEY_STORAGE_KEY, k);
      else localStorage.removeItem(GROQ_KEY_STORAGE_KEY);
    }
    if (settings.openrouterApiKey !== undefined) {
      const k = settings.openrouterApiKey.trim();
      if (k) localStorage.setItem(OPENROUTER_KEY_STORAGE_KEY, k);
      else localStorage.removeItem(OPENROUTER_KEY_STORAGE_KEY);
    }
    if (settings.cloudModel !== undefined) {
      localStorage.setItem(CLOUD_MODEL_STORAGE_KEY, settings.cloudModel.trim());
    }
  } catch {
    // Ignore storage errors
  }
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes('503') ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('429') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('high demand')
  );
}

function formatGeminiError(err: unknown, fallback: string): Error {
  const raw = err instanceof Error ? err.message : String(err);
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      return new Error(parsed.error.message);
    }
  } catch {
    // Not raw JSON
  }
  return new Error(raw || fallback);
}

async function generateContentWithRetry(
  ai: GoogleGenAI,
  params: {
    contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'];
    config?: Parameters<GoogleGenAI['models']['generateContent']>[0]['config'];
  }
) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      return await ai.models.generateContent({
        model: PRIMARY_MODEL,
        contents: params.contents,
        config: params.config,
      });
    } catch (err) {
      lastError = err;
      if (!isTransientError(err) || attempt === MAX_ATTEMPTS) {
        throw formatGeminiError(err, 'Gemini request failed.');
      }
      const delayMs = 1000 + attempt * 800 + Math.round(Math.random() * 400);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw formatGeminiError(lastError, 'Gemini model is temporarily busy.');
}

export function getRuntimeApiKey(): string {
  try {
    return localStorage.getItem(API_KEY_STORAGE_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function saveRuntimeApiKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(API_KEY_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(API_KEY_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function getApiKey(): string | undefined {
  const runtimeKey = getRuntimeApiKey();
  if (runtimeKey.length > 0) {
    return runtimeKey;
  }
  const envKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (typeof envKey === 'string' && envKey.trim().length > 0) {
    return envKey.trim();
  }
  return undefined;
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

function pickInstalledOllamaModel(
  models: Array<{ name?: string }>,
  preferred: string
): string {
  const names = models.map((m) => m.name?.trim()).filter((n): n is string => Boolean(n));
  if (names.length === 0) {
    throw new Error('Ollama is running but no models are installed.');
  }

  const prefBase = preferred.split(':')[0].toLowerCase();
  const exactOrPrefix =
    names.find((n) => n.toLowerCase() === preferred.toLowerCase()) ??
    names.find((n) => n.split(':')[0].toLowerCase() === prefBase);
  if (exactOrPrefix) return exactOrPrefix;

  const visionPriority = ['qwen2.5vl', 'gemma3', 'llava', 'moondream', 'minicpm-v', 'llama3.2-vision'];
  for (const v of visionPriority) {
    const match = names.find((n) => n.toLowerCase().includes(v));
    if (match) return match;
  }

  return names[0];
}

async function raceFirstSuccess<T>(promises: Promise<T>[]): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (promises.length === 0) {
      reject(new Error('No candidates to race.'));
      return;
    }
    let remaining = promises.length;
    let lastError: unknown;
    for (const p of promises) {
      p.then(resolve).catch((err) => {
        lastError = err;
        remaining -= 1;
        if (remaining === 0) {
          reject(lastError instanceof Error ? lastError : new Error('All providers failed.'));
        }
      });
    }
  });
}

function isLocalhostOrigin(): boolean {
  return (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  );
}

async function resolveOllamaEndpoint(ollamaUrl: string): Promise<{
  cleanBase: string;
  tagsData: { models?: Array<{ name?: string }> };
}> {
  const configuredBase = ollamaUrl.replace(/\/+$/, '');
  const isDefaultLocal =
    configuredBase === 'http://localhost:11434' ||
    configuredBase === 'http://127.0.0.1:11434';

  const candidates =
    isLocalhostOrigin() && isDefaultLocal ? ['/ollama', configuredBase] : [configuredBase];

  for (const base of candidates) {
    try {
      const tagsRes = await fetchWithTimeout(`${base}/api/tags`, { method: 'GET' }, 1500);
      if (tagsRes.ok) {
        const contentType = tagsRes.headers.get('content-type') ?? '';
        if (contentType.includes('application/json') || base === configuredBase) {
          const tagsData = (await tagsRes.json()) as { models?: Array<{ name?: string }> };
          return { cleanBase: base, tagsData };
        }
      }
    } catch {
      // Try next candidate
    }
  }

  throw new Error('Ollama unavailable on localhost:11434.');
}

async function callOllama(
  prompt: string,
  base64Image?: string,
  expectJson = false,
  maxTokens?: number
): Promise<string> {
  const { ollamaUrl, ollamaModel } = getAISettings();
  const { cleanBase, tagsData } = await resolveOllamaEndpoint(ollamaUrl);
  const resolvedModel = pickInstalledOllamaModel(tagsData.models ?? [], ollamaModel);

  const message: { role: string; content: string; images?: string[] } = {
    role: 'user',
    content: prompt,
  };
  if (base64Image) {
    const scaled = await downscaleDataUrl(base64Image, 512, 0.7);
    message.images = [parseDataUrl(scaled).data];
  }

  const res = await fetchWithTimeout(
    `${cleanBase}/api/chat`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: resolvedModel,
        messages: [message],
        stream: false,
        keep_alive: '30m',
        options: {
          temperature: 0.1,
          num_ctx: 2048,
          num_predict: maxTokens ?? (expectJson ? 900 : 240),
        },
        ...(expectJson ? { format: 'json' } : {}),
      }),
    },
    120000
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Ollama error (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { message?: { content?: string } };
  const text = data.message?.content?.trim();
  if (!text) throw new Error('Ollama returned an empty response.');
  if (expectJson) {
    try {
      JSON.parse(stripJsonFences(text));
    } catch {
      throw new Error('Ollama returned incomplete or invalid JSON.');
    }
  }
  return text;
}

async function callOpenAICompatible(
  endpoint: string,
  apiKey: string,
  model: string,
  prompt: string,
  base64Image?: string,
  expectJson = false,
  maxTokens?: number,
  timeoutMs?: number
): Promise<string> {
  if (!apiKey) {
    throw new Error('Please enter your Groq / OpenRouter API key in Hospital Setup.');
  }

  const content: Array<{ type: string; text?: string; image_url?: { url: string } }> = [
    { type: 'text', text: prompt },
  ];
  if (base64Image) {
    content.push({ type: 'image_url', image_url: { url: base64Image } });
  }

  const isOpenRouter = endpoint.includes('openrouter.ai');
  const resolvedTimeout = timeoutMs ?? (base64Image ? 22000 : 8000);

  const makeRequest = async (useOptionalHints: boolean) => {
    const body: Record<string, unknown> = {
      model,
      messages: [{ role: 'user', content }],
      temperature: 0.2,
      max_tokens: maxTokens ?? (expectJson ? 1200 : 300),
    };
    if (useOptionalHints) {
      if (expectJson) {
        body.response_format = { type: 'json_object' };
      }
      if (isOpenRouter) {
        body.reasoning = { enabled: false };
      }
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    };
    if (isOpenRouter) {
      headers['HTTP-Referer'] =
        typeof window !== 'undefined'
          ? window.location.origin
          : 'https://saferoute-ai-chi.vercel.app';
      headers['X-Title'] = 'SafeRoute AI';
    }

    return fetchWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      },
      resolvedTimeout
    );
  };

  let res = await makeRequest(true);
  if (!res.ok && (res.status === 400 || res.status === 422)) {
    res = await makeRequest(false);
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`API error (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error('Provider returned an empty response.');
  if (expectJson) {
    try {
      JSON.parse(stripJsonFences(text));
    } catch {
      throw new Error('Model returned incomplete or invalid JSON.');
    }
  }
  return text;
}

async function runVisionOrText(
  prompt: string,
  options: { base64DataUrl?: string; expectJson?: boolean; maxTokens?: number } = {}
): Promise<string> {
  const { provider, groqApiKey, openrouterApiKey, cloudModel } = getAISettings();
  const { base64DataUrl, expectJson = false, maxTokens } = options;

  const groqKey = (groqApiKey.startsWith('gsk_') ? groqApiKey : '') || getEnvGroqKey();
  const openRouterKey =
    (openrouterApiKey.startsWith('sk-or-') ? openrouterApiKey : '') || getEnvOpenRouterKey();

  if (provider === 'ollama') {
    return callOllama(prompt, base64DataUrl, expectJson, maxTokens);
  }

  if (provider === 'groq') {
    return callOpenAICompatible(
      'https://api.groq.com/openai/v1/chat/completions',
      groqKey,
      cloudModel || 'qwen/qwen3.8-27b',
      prompt,
      base64DataUrl,
      expectJson,
      maxTokens,
      8000
    );
  }

  const openRouterCandidates = [
    'nvidia/nemotron-3.5-super-vl:free',
    'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free',
    'google/gemma-4-31b-it:free',
    'google/gemma-4-26b-a4b-it:free',
  ];

  if (provider === 'openrouter') {
    const candidates =
      cloudModel && !openRouterCandidates.includes(cloudModel)
        ? [cloudModel, ...openRouterCandidates]
        : openRouterCandidates;
    return raceFirstSuccess(
      candidates.map((m) =>
        callOpenAICompatible(
          'https://openrouter.ai/api/v1/chat/completions',
          openRouterKey,
          m,
          prompt,
          base64DataUrl,
          expectJson,
          maxTokens,
          22000
        )
      )
    );
  }

  const tryGemini = async (): Promise<string> => {
    const ai = getClient();
    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (base64DataUrl) {
      const { mimeType, data } = parseDataUrl(base64DataUrl);
      parts.push({ inlineData: { mimeType, data } });
    }
    parts.push({ text: prompt });

    const response = await generateContentWithRetry(ai, {
      contents: [{ role: 'user', parts }],
      config: expectJson ? { responseMimeType: 'application/json' } : undefined,
    });
    const text = response.text?.trim();
    if (!text) throw new Error('Gemini returned an empty response.');
    return text;
  };

  if (provider === 'gemini') {
    return tryGemini();
  }

  // Auto mode:
  // - On localhost, try local Ollama FIRST (fast 1.5s probe if stopped; unlimited qwen2.5vl:3b if running)
  // - For text-only Q&A: fast Groq (qwen/qwen3.8-27b)
  // - For Vision (images): race all free OpenRouter vision models in parallel
  let lastErr: unknown;
  if (isLocalhostOrigin()) {
    try {
      return await callOllama(prompt, base64DataUrl, expectJson, maxTokens);
    } catch (err) {
      lastErr = err;
    }
  }

  if (!base64DataUrl && groqKey) {
    try {
      return await callOpenAICompatible(
        'https://api.groq.com/openai/v1/chat/completions',
        groqKey,
        'qwen/qwen3.8-27b',
        prompt,
        undefined,
        expectJson,
        maxTokens ?? 260,
        8000
      );
    } catch (err) {
      lastErr = err;
    }
  }

  if (openRouterKey) {
    try {
      return await raceFirstSuccess(
        openRouterCandidates.map((m) =>
          callOpenAICompatible(
            'https://openrouter.ai/api/v1/chat/completions',
            openRouterKey,
            m,
            prompt,
            base64DataUrl,
            expectJson,
            maxTokens,
            22000
          )
        )
      );
    } catch (err) {
      lastErr = err;
    }
  }

  if (getApiKey()) {
    try {
      return await tryGemini();
    } catch (err) {
      lastErr = err;
    }
  }

  try {
    return await callOllama(prompt, base64DataUrl, expectJson, maxTokens);
  } catch {
    throw lastErr instanceof Error ? lastErr : new Error('No AI provider succeeded.');
  }
}

export function isGeminiConfigured(): boolean {
  if (
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
  ) {
    return true;
  }
  const { provider, groqApiKey, openrouterApiKey } = getAISettings();
  if (provider === 'ollama') return true;
  if (provider === 'groq') return Boolean(groqApiKey || getEnvGroqKey());
  if (provider === 'openrouter') return Boolean(openrouterApiKey || getEnvOpenRouterKey());
  return Boolean(
    getApiKey() || groqApiKey || openrouterApiKey || getEnvGroqKey() || getEnvOpenRouterKey()
  );
}

function getClient(): GoogleGenAI {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error(
      'Missing VITE_GEMINI_API_KEY in .env.local. Add your Gemini API key and restart the dev server.'
    );
  }
  return new GoogleGenAI({ apiKey });
}

function clampCoord(value: unknown, fallback = 50): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(98, Math.max(2, Math.round(num * 10) / 10));
}

function stripJsonFences(raw: string): string {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return cleaned.slice(firstBrace, lastBrace + 1);
  }
  return cleaned;
}

interface RawGeminiFloorPlan {
  rooms?: Array<{
    id?: string;
    name?: string;
    label?: string;
    type?: string;
    category?: string;
    x?: number;
    y?: number;
    capacityNote?: string;
  }>;
  exits?: Array<{
    id?: string;
    name?: string;
    label?: string;
    x?: number;
    y?: number;
    stretcherAccessible?: boolean;
    exitType?: string;
    note?: string;
  }>;
  junctions?: Array<{
    id?: string;
    name?: string;
    label?: string;
    x?: number;
    y?: number;
  }>;
  edges?: Array<{
    id?: string;
    fromId?: string;
    toId?: string;
    distanceMeters?: number;
    stretcherAccessible?: boolean;
    landmarkNote?: string;
  }>;
  cameras?: Array<{
    id?: string;
    label?: string;
    zoneName?: string;
    x?: number;
    y?: number;
    linkedEdgeId?: string;
  }>;
}

function mapCategory(raw?: string): RoomNode['category'] {
  const val = (raw ?? '').toLowerCase();
  if (val.includes('icu')) return 'icu';
  if (val.includes('er') || val.includes('emerg')) return 'er';
  if (val.includes('surg') || val.includes('or')) return 'surgery';
  if (val.includes('pharm')) return 'pharmacy';
  if (val.includes('out')) return 'outpatient';
  if (val.includes('ward')) return 'ward';
  return 'other';
}

function mapExitType(raw?: string, stretcher?: boolean): ExitNode['exitType'] {
  const val = (raw ?? '').toLowerCase();
  if (val.includes('ramp')) return 'ramp';
  if (val.includes('stair')) return 'stairs';
  if (val.includes('elev')) return 'elevator';
  return stretcher ? 'doors' : 'stairs';
}

/**
 * Sends an uploaded floor plan image to Gemini 2.5 Flash and returns a sanitized,
 * fully connected FloorPlan object with normalized 0-100 coordinates.
 */
export async function analyzeFloorPlanImage(
  base64DataUrl: string,
  hospitalName: string,
  floorLabel: string
): Promise<FloorPlan> {
  const prompt = `You are an expert hospital safety architect and emergency evacuation planner.
Inspect this hospital floor plan image carefully and extract a faithful, fully connected evacuation graph using normalized percentage coordinates (0 to 100, where 0,0 is top-left and 100,100 is bottom-right).

Return ONLY valid JSON with this exact structure:
{
  "rooms": [
    { "id": "room-1", "name": "ICU", "type": "icu", "x": 20, "y": 35, "capacityNote": "Critical Care" }
  ],
  "exits": [
    { "id": "exit-1", "name": "EXIT 1 (WEST RAMP)", "x": 6, "y": 50, "stretcherAccessible": true, "exitType": "ramp", "note": "Ground ramp" }
  ],
  "junctions": [
    { "id": "j-1", "name": "Central Hallway", "x": 50, "y": 50 }
  ],
  "edges": [
    { "id": "edge-1", "fromId": "room-1", "toId": "j-1", "distanceMeters": 18, "stretcherAccessible": true, "landmarkNote": "Main Corridor" }
  ],
  "cameras": [
    { "id": "cam-01", "label": "CAM 01", "zoneName": "Main Corridor", "x": 45, "y": 48, "linkedEdgeId": "edge-1" }
  ]
}

Rules:
- Read the blueprint carefully and detect 6 to 10 major labeled departments/wards visible on the floor plan (do NOT list individual numbered patient bays or tiny closets — focus on main named departments/zones).
- Use the EXACT room, ward, or department names printed on the blueprint whenever legible (for example: "EMERGENCY (ER)", "ICU", "SURGERY", "PEDIATRICS", "CARDIOLOGY", "LABORATORY", "PHARMACY", "MAIN RECEPTION", "RECOVERY", etc.), placing each (x, y) accurately at the center of that room/department on the image.
- Detect ALL visible exits, entrances, stairwells, and ramps around the perimeter with their EXACT printed names (for example: "EXIT 1 (WEST RAMP)", "EXIT 2 (NORTH)", "EXIT 3 (EAST STAIRS)", "EXIT 4 (SOUTH MAIN)") and accurate (x, y) coordinates right on the exit doorway/arrow. Set stretcherAccessible to false if labeled STAIRS, and true for ramps or main ground exits.
- Place corridor junctions along the actual central hallways and intersections, and connect EVERY detected room and EVERY detected exit cleanly to the nearest corridor junctions so edges follow real hallways without cutting through walls and the graph is 100% connected.
- Recommend 4 CCTV camera positions along key main corridors/intersections, each with a valid "linkedEdgeId" from "edges".
- Keep all x and y numbers strictly between 2 and 98.`;

  const rawText = await runVisionOrText(prompt, {
    base64DataUrl,
    expectJson: true,
    maxTokens: 2600,
  });

  let parsed: RawGeminiFloorPlan;
  try {
    parsed = JSON.parse(stripJsonFences(rawText)) as RawGeminiFloorPlan;
  } catch {
    throw new Error('AI returned invalid JSON for this floor plan. Please try analyzing again.');
  }

  // Auto-normalize 0..1000 coordinates returned by some vision models into 0..100 percentages
  const allCoordValues: number[] = [];
  for (const list of [parsed.rooms, parsed.exits, parsed.junctions, parsed.cameras]) {
    for (const item of list ?? []) {
      if (typeof item.x === 'number' && Number.isFinite(item.x)) allCoordValues.push(item.x);
      if (typeof item.y === 'number' && Number.isFinite(item.y)) allCoordValues.push(item.y);
    }
  }
  const maxCoord = allCoordValues.length > 0 ? Math.max(...allCoordValues) : 0;
  if (maxCoord > 100 && maxCoord <= 1000) {
    for (const list of [parsed.rooms, parsed.exits, parsed.junctions, parsed.cameras]) {
      for (const item of list ?? []) {
        if (typeof item.x === 'number') item.x = item.x / 10;
        if (typeof item.y === 'number') item.y = item.y / 10;
      }
    }
  }

  const planId = `ai-${Date.now()}`;

  const rooms: RoomNode[] = (parsed.rooms ?? []).slice(0, 12).map((r, idx) => {
    const label = (r.name || r.label || `Sector ${idx + 1}`).trim();
    const x = clampCoord(r.x, 20 + (idx % 3) * 25);
    const y = clampCoord(r.y, 25 + Math.floor(idx / 3) * 25);
    return {
      id: (r.id || `room-${idx + 1}`).trim(),
      label,
      shortLabel: label.length > 22 ? label.slice(0, 20).trim() : label,
      category: mapCategory(r.type || r.category || label),
      x,
      y,
      capacityNote: r.capacityNote || 'AI Detected Sector',
    };
  });

  if (rooms.length === 0) {
    rooms.push({
      id: 'room-1',
      label: 'Primary Ward',
      shortLabel: 'Primary Ward',
      category: 'ward',
      x: 20,
      y: 50,
      capacityNote: 'Default Origin',
    });
  }

  const exits: ExitNode[] = (parsed.exits ?? []).slice(0, 8).map((ex, idx) => {
    const label = (ex.name || ex.label || `EXIT ${idx + 1}`).trim();
    const stretcher = Boolean(ex.stretcherAccessible ?? true);
    return {
      id: (ex.id || `exit-${idx + 1}`).trim(),
      label,
      shortLabel: label.length > 22 ? label.slice(0, 20).trim() : label,
      x: clampCoord(ex.x, 90),
      y: clampCoord(ex.y, 20 + idx * 30),
      exitType: mapExitType(ex.exitType || label, stretcher),
      stretcherAccessible: stretcher,
      status: 'open',
      note: ex.note || (stretcher ? 'Step-free / Gurney Ready' : 'Stairs / Standard Exit'),
    };
  });

  if (exits.length === 0) {
    exits.push({
      id: 'exit-1',
      label: 'EXIT 1 (Main)',
      shortLabel: 'Exit 1',
      x: 92,
      y: 50,
      exitType: 'doors',
      stretcherAccessible: true,
      status: 'open',
      note: 'Primary Exit',
    });
  }

  const junctions: JunctionNode[] = (parsed.junctions ?? []).slice(0, 16).map((j, idx) => ({
    id: (j.id || `j-${idx + 1}`).trim(),
    label: (j.name || j.label || `Corridor ${idx + 1}`).trim(),
    x: clampCoord(j.x, 50),
    y: clampCoord(j.y, 50),
  }));

  const validNodeIds = new Set<string>([
    ...rooms.map((r) => r.id),
    ...exits.map((e) => e.id),
    ...junctions.map((j) => j.id),
  ]);

  const edges: CorridorEdge[] = (parsed.edges ?? [])
    .filter(
      (e) =>
        e.fromId &&
        e.toId &&
        e.fromId !== e.toId &&
        validNodeIds.has(e.fromId) &&
        validNodeIds.has(e.toId)
    )
    .map((e, idx) => ({
      id: (e.id || `edge-${idx + 1}`).trim(),
      fromId: e.fromId!,
      toId: e.toId!,
      distanceMeters: Math.max(4, Math.min(120, Math.round(Number(e.distanceMeters) || 15))),
      stretcherAccessible: e.stretcherAccessible !== false,
      landmarkNote: e.landmarkNote || 'Hospital Corridor',
    }));

  // Guarantee fallback connectivity if Gemini omitted edges
  if (edges.length === 0) {
    const anchor = junctions[0]?.id ?? exits[0].id;
    rooms.forEach((r, idx) => {
      edges.push({
        id: `edge-auto-r-${idx + 1}`,
        fromId: r.id,
        toId: anchor,
        distanceMeters: 18,
        stretcherAccessible: true,
        landmarkNote: `${r.shortLabel} Corridor`,
      });
    });
    if (junctions[0]) {
      exits.forEach((ex, idx) => {
        edges.push({
          id: `edge-auto-e-${idx + 1}`,
          fromId: junctions[0].id,
          toId: ex.id,
          distanceMeters: 20,
          stretcherAccessible: ex.stretcherAccessible,
          landmarkNote: `Route to ${ex.shortLabel}`,
        });
      });
    }
  }

  const validEdgeIds = new Set(edges.map((e) => e.id));
  const fallbackEdgeId = edges[0]?.id ?? '';

  const cameras: CameraNode[] = (parsed.cameras ?? []).slice(0, 4).map((c, idx) => ({
    id: (c.id || `cam-${String(idx + 1).padStart(2, '0')}`).trim(),
    label: (c.label || `CAM ${String(idx + 1).padStart(2, '0')}`).trim(),
    zoneName: (c.zoneName || `Corridor ${idx + 1}`).trim(),
    x: clampCoord(c.x, 30 + idx * 15),
    y: clampCoord(c.y, 45),
    coneAngleDeg: 90,
    linkedEdgeId: c.linkedEdgeId && validEdgeIds.has(c.linkedEdgeId) ? c.linkedEdgeId : fallbackEdgeId,
    status: 'clear',
    referencePhotos: [],
  }));

  while (cameras.length < 4) {
    const idx = cameras.length;
    cameras.push({
      id: `cam-${String(idx + 1).padStart(2, '0')}`,
      label: `CAM ${String(idx + 1).padStart(2, '0')}`,
      zoneName: `Corridor ${idx + 1}`,
      x: clampCoord(25 + idx * 18, 50),
      y: 50,
      coneAngleDeg: 90,
      linkedEdgeId: edges[idx % edges.length]?.id ?? fallbackEdgeId,
      status: 'clear',
      referencePhotos: [],
    });
  }

  const primaryCam = cameras[0];

  return {
    id: planId,
    hospitalName: hospitalName.trim(),
    floorLabel: floorLabel.trim(),
    subtitle: `${floorLabel.trim()} • AI-parsed evacuation blueprint`,
    imageUrl: base64DataUrl,
    rooms,
    exits,
    junctions,
    edges,
    cameras,
    defaultOriginRoomId: rooms[0].id,
    simulatedHazard: {
      cameraId: primaryCam.id,
      status: 'fire',
      hazardTitle: 'HAZARD: ACTIVE FIRE',
      hazardDetail: `${primaryCam.zoneName} Blocked • ${primaryCam.label} Alert`,
      zoneBox: {
        x: Math.max(2, Math.min(80, primaryCam.x - 9)),
        y: Math.max(2, Math.min(78, primaryCam.y - 9)),
        width: 18,
        height: 18,
      },
    },
  };
}

export interface CorridorPhotoAnalysis {
  description: string;
  stretcherAccessible: boolean;
}

/**
 * Analyzes a corridor, door, or hallway photo with Gemini Vision to produce
 * a concise 1-sentence landmark description and stretcher accessibility assessment.
 */
export async function describeCorridorPhoto(
  base64DataUrl: string
): Promise<CorridorPhotoAnalysis> {
  const prompt = `Inspect this hospital corridor, doorway, or hallway photo for emergency evacuation guidance.
Return ONLY valid JSON:
{
  "description": "One concise sentence describing physical landmarks, doors, signage, and obstacles (e.g., 'Wide double doors with green exit sign, wheelchair-accessible hallway, fire extinguisher on left wall').",
  "stretcherAccessible": true
}`;

  const rawText = await runVisionOrText(prompt, {
    base64DataUrl,
    expectJson: true,
    maxTokens: 220,
  });

  try {
    const parsed = JSON.parse(stripJsonFences(rawText)) as Partial<CorridorPhotoAnalysis>;
    return {
      description:
        typeof parsed.description === 'string' && parsed.description.trim()
          ? parsed.description.trim()
          : 'Hospital corridor segment inspected.',
      stretcherAccessible: Boolean(parsed.stretcherAccessible ?? true),
    };
  } catch {
    throw new Error('Could not parse corridor photo analysis JSON from Gemini.');
  }
}

export interface CameraFrameAnalysis {
  status: CameraStatus;
  summary: string;
}

/**
 * Analyzes a live or test CCTV snapshot for fire, smoke, or physical blockage.
 */
export async function analyzeCameraFrame(
  base64DataUrl: string,
  cameraLabel: string,
  zoneName: string
): Promise<CameraFrameAnalysis> {
  const prompt = `You are SafeRoute AI's hospital CCTV hazard detection model.
Inspect this camera frame from ${cameraLabel} (${zoneName}).
Classify the corridor state strictly as one of: "clear", "smoke", "fire", or "blocked".
Return ONLY valid JSON:
{
  "status": "clear",
  "summary": "Short 1-sentence clinical observation (e.g., 'Active fire and dense smoke blocking corridor' or 'Corridor clear and unobstructed')."
}`;

  const rawText = await runVisionOrText(prompt, {
    base64DataUrl,
    expectJson: true,
    maxTokens: 200,
  });

  try {
    const parsed = JSON.parse(stripJsonFences(rawText)) as {
      status?: string;
      summary?: string;
    };
    const s = (parsed.status ?? 'clear').toLowerCase();
    const status: CameraStatus =
      s === 'fire' || s === 'smoke' || s === 'blocked' ? s : 'clear';
    return {
      status,
      summary:
        typeof parsed.summary === 'string' && parsed.summary.trim()
          ? parsed.summary.trim()
          : status === 'clear'
          ? 'Corridor clear and unobstructed.'
          : `${status.toUpperCase()} detected in ${zoneName}.`,
    };
  } catch {
    throw new Error('Could not parse CCTV frame analysis JSON from Gemini.');
  }
}

/**
 * Answers incident commander questions using the active floor plan, camera statuses,
 * corridor reference descriptions, and computed evacuation route.
 */
export async function askGuidanceAgent(
  question: string,
  floorPlan: FloorPlan,
  route: EvacuationRoute | null,
  routeMode: RouteMode,
  isEmergency: boolean
): Promise<string> {
  const contextSummary = {
    hospital: `${floorPlan.hospitalName} — ${floorPlan.floorLabel}`,
    mode: isEmergency ? 'EVACUATION ACTIVE' : 'ALL CLEAR / STANDBY',
    routePreference: routeMode === 'stretcher' ? 'Stretcher / Wheelchair Safe' : 'Standard Walking',
    rooms: floorPlan.rooms.map((r) => ({
      name: r.label,
      capacity: r.capacityNote,
      beds: r.bedCount ?? null,
    })),
    exits: floorPlan.exits.map((e) => ({
      name: e.label,
      status: e.status,
      stretcherAccessible: e.stretcherAccessible,
      note: e.note,
    })),
    cameras: floorPlan.cameras.map((c) => ({
      label: c.label,
      zone: c.zoneName,
      status: c.status,
      lastAnalysis: c.lastAnalysis ?? null,
      landmarks: c.referencePhotos.map((p) => p.caption),
    })),
    computedRoute: route
      ? {
          origin: route.originRoom.label,
          exit: route.exit.label,
          distanceMeters: route.totalMeters,
          estimatedSeconds: route.estimatedSeconds,
          steps: route.steps.map((s) => s.text),
        }
      : null,
  };

  const prompt = `You are SafeRoute AI, a clinical hospital emergency evacuation assistant.
Answer the operator's question concisely (2-3 sentences max) using ONLY the verified floor plan telemetry below. Be direct, calm, and actionable.

TELEMETRY:
${JSON.stringify(contextSummary)}

OPERATOR QUESTION:
${question}`;

  const text = await runVisionOrText(prompt, { expectJson: false, maxTokens: 260 });
  return text || 'Unable to generate guidance at this moment.';
}
