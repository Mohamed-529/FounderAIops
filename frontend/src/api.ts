import type {
  HealthResponse,
  LiveProbeResponse,
  MissionRun,
  MissionSummary,
} from "./types";

const BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    ...init,
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      if (body?.detail) detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<HealthResponse>("/health"),

  listMissions: () => request<MissionSummary[]>("/api/v1/missions"),

  getMission: (id: string) => request<MissionRun>(`/api/v1/missions/${id}`),

  createMission: (payload: {
    founder_input: string;
    max_businesses: number;
    max_page_fetches: number;
  }) =>
    request<MissionRun>("/api/v1/missions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  runToCheckpoint: (id: string) =>
    request<MissionRun>(`/api/v1/missions/${id}/run`, {
      method: "POST",
    }),

  submitDecision: (
    id: string,
    payload: {
      selected_option_id: string;
      custom_strategy_override?: string | null;
      included_lead_ids?: string[] | null;
      excluded_lead_ids?: string[];
      founder_notes?: string;
    }
  ) =>
    request<MissionRun>(`/api/v1/missions/${id}/decision`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  deleteMission: (id: string) =>
    request<{ deleted: boolean; mission_id: string }>(`/api/v1/missions/${id}`, {
      method: "DELETE",
    }),

  runLiveProbe: (payload: {
    queries: string[];
    max_businesses: number;
    max_total_fetches: number;
    max_pages_per_domain: number;
  }) =>
    request<LiveProbeResponse>("/api/v1/discovery/probe", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  exportMarkdownUrl: (id: string) => `${BASE}/api/v1/missions/${id}/export/markdown`,
  exportJsonUrl: (id: string) => `${BASE}/api/v1/missions/${id}/export/json`,
};
