import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Database,
  Loader2,
  Play,
  Plus,
  Radar,
  RefreshCw,
  ShieldBan,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api } from "./api";
import type { HealthResponse, MissionRun, MissionSummary } from "./types";
import { AuditPanel } from "./components/AuditPanel";
import { CheckpointPanel } from "./components/CheckpointPanel";
import { LeadCard } from "./components/LeadCard";
import { LiveProbeView } from "./components/LiveProbeView";
import { OutreachDraftsPanel } from "./components/OutreachDraftsPanel";
import { PipelineStepper } from "./components/PipelineStepper";

type TabMode = "workbench" | "probe";
type LeadFilter = "ALL" | "QUALIFIED" | "DISQUALIFIED" | "INSUFFICIENT_EVIDENCE" | "REJECTED";

export default function App() {
  const [tab, setTab] = useState<TabMode>("workbench");
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState<string | null>(null);

  const [missions, setMissions] = useState<MissionSummary[]>([]);
  const [activeMission, setActiveMission] = useState<MissionRun | null>(null);
  const [loadingMission, setLoadingMission] = useState(false);

  const [founderInput, setFounderInput] = useState(
    "I build custom AI booking and WhatsApp automation for multi-specialty clinics. Find 5 real clinics in Chennai that might be relevant prospects."
  );
  const [maxBusinesses, setMaxBusinesses] = useState(5);
  const [maxPageFetches, setMaxPageFetches] = useState(12);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [leadFilter, setLeadFilter] = useState<LeadFilter>("ALL");
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);

  const refreshSystem = async () => {
    try {
      const [h, list] = await Promise.all([api.health(), api.listMissions()]);
      setHealth(h);
      setHealthError(null);
      setMissions(list);
    } catch (err) {
      setHealthError(
        err instanceof Error ? err.message : "Backend API unreachable at http://127.0.0.1:8000"
      );
    }
  };

  useEffect(() => {
    refreshSystem();
  }, []);

  // Keep selected lead checkboxes synced when switching to an active mission
  useEffect(() => {
    if (!activeMission) {
      setSelectedLeadIds([]);
      return;
    }
    if (activeMission.founder_decision?.included_lead_ids) {
      setSelectedLeadIds(activeMission.founder_decision.included_lead_ids);
    } else {
      setSelectedLeadIds(
        activeMission.leads
          .filter((l) => l.qualification_status === "QUALIFIED")
          .map((l) => l.lead_id)
      );
    }
  }, [activeMission?.mission_id, activeMission?.leads.length]);

  const selectMission = async (missionId: string) => {
    setLoadingMission(true);
    setErrorBanner(null);
    try {
      const m = await api.getMission(missionId);
      setActiveMission(m);
      setLeadFilter("ALL");
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to load mission.");
    } finally {
      setLoadingMission(false);
    }
  };

  const handleCreateAndRun = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    setBusyAction("create_and_run");
    try {
      const created = await api.createMission({
        founder_input: founderInput,
        max_businesses: maxBusinesses,
        max_page_fetches: maxPageFetches,
      });
      setActiveMission(created);
      await refreshSystem();

      const checkpointed = await api.runToCheckpoint(created.mission_id);
      setActiveMission(checkpointed);
      await refreshSystem();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Mission execution failed.");
      await refreshSystem();
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunExisting = async (missionId: string) => {
    setErrorBanner(null);
    setBusyAction("run");
    try {
      const updated = await api.runToCheckpoint(missionId);
      setActiveMission(updated);
      await refreshSystem();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to run mission.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleSubmitDecision = async (payload: {
    selected_option_id: string;
    custom_strategy_override?: string | null;
    included_lead_ids?: string[] | null;
    founder_notes?: string;
  }) => {
    if (!activeMission) return;
    setErrorBanner(null);
    setBusyAction("decision");
    try {
      const completed = await api.submitDecision(activeMission.mission_id, payload);
      setActiveMission(completed);
      await refreshSystem();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Failed to execute Stage 6.");
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteMission = async (missionId: string) => {
    try {
      await api.deleteMission(missionId);
      if (activeMission?.mission_id === missionId) {
        setActiveMission(null);
      }
      await refreshSystem();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Delete failed.");
    }
  };

  const toggleLeadSelection = (leadId: string) => {
    setSelectedLeadIds((prev) =>
      prev.includes(leadId) ? prev.filter((id) => id !== leadId) : [...prev, leadId]
    );
  };

  const filteredLeads = useMemo(() => {
    if (!activeMission) return [];
    if (leadFilter === "ALL") return activeMission.leads;
    if (leadFilter === "REJECTED") return [];
    return activeMission.leads.filter((l) => l.qualification_status === leadFilter);
  }, [activeMission, leadFilter]);

  const canSelectLeads =
    activeMission?.status === "AWAITING_FOUNDER_DECISION" ||
    activeMission?.status === "COMPLETED";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white shadow-xs">
              <Sparkles className="h-4 w-4 text-indigo-300" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-slate-900">
                FounderOps AI
              </h1>
              <p className="text-[11px] text-slate-500">
                Signal-to-Decision Engine · Precision Over Scale
              </p>
            </div>
          </div>

          {/* Mode Switcher */}
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab("workbench")}
              className={`rounded-md px-3 py-1.5 transition ${
                tab === "workbench"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Mission Workbench
            </button>
            <button
              type="button"
              onClick={() => setTab("probe")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
                tab === "probe"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Radar className="h-3.5 w-3.5 text-indigo-600" />
              Live HTML Probe
            </button>
          </div>

          {/* System Health Indicators */}
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {health ? (
              <>
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700">
                  <Database className="h-3 w-3 text-indigo-600" />
                  {health.storage_backend === "mongodb" ? "MongoDB Atlas" : "Local JSON"}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-1 font-semibold ${
                    health.providers.gemini_configured
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  Gemini: {health.providers.gemini_configured ? "Ready" : "Key Missing"}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-1 font-medium ${
                    health.providers.tavily_configured
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-slate-200 bg-slate-50 text-slate-600"
                  }`}
                >
                  Search: {health.providers.tavily_configured ? "Tavily + DDGS" : "DDGS Free"}
                </span>
              </>
            ) : (
              <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">
                API Offline
              </span>
            )}
            <button
              type="button"
              onClick={refreshSystem}
              className="rounded-md border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
              title="Refresh backend status"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {healthError && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              Backend connection error: {healthError}. Start FastAPI with{" "}
              <code className="rounded bg-white px-1 py-0.5 font-mono">uvicorn main:app --reload</code>.
            </span>
          </div>
        )}

        {health && !health.providers.gemini_configured && tab === "workbench" && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <div>
              <strong>GEMINI_API_KEY not configured in backend `.env`.</strong> Full 7-stage LLM
              runs require a Gemini key — or switch to the{" "}
              <strong>Live HTML Probe</strong> tab right now to test real live business discovery &amp;
              deterministic HTML signal extraction with zero API key.
            </div>
            <button
              type="button"
              onClick={() => setTab("probe")}
              className="rounded-md bg-amber-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-800"
            >
              Open Live HTML Probe
            </button>
          </div>
        )}

        {tab === "probe" ? (
          <LiveProbeView />
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Sidebar: Mission Launcher & History */}
            <aside className="space-y-4 lg:col-span-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <h2 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-700 uppercase">
                  <Plus className="h-3.5 w-3.5 text-indigo-600" />
                  Launch Founder Mission
                </h2>
                <form onSubmit={handleCreateAndRun} className="mt-3 space-y-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                      Offer, Target Segment &amp; Geography
                    </label>
                    <textarea
                      value={founderInput}
                      onChange={(e) => setFounderInput(e.target.value)}
                      rows={4}
                      required
                      className="w-full rounded-lg border border-slate-300 p-2.5 text-xs leading-relaxed focus:border-indigo-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-2.5 text-[11px]">
                    <label className="block">
                      <span className="font-semibold text-slate-700">
                        Max Businesses: <strong className="text-indigo-700">{maxBusinesses}</strong>
                      </span>
                      <input
                        type="range"
                        min={1}
                        max={8}
                        value={maxBusinesses}
                        onChange={(e) => setMaxBusinesses(Number(e.target.value))}
                        className="mt-1 w-full accent-indigo-600"
                      />
                    </label>
                    <label className="block">
                      <span className="font-semibold text-slate-700">
                        Fetch Cap: <strong className="text-indigo-700">{maxPageFetches}</strong>
                      </span>
                      <input
                        type="range"
                        min={4}
                        max={15}
                        value={maxPageFetches}
                        onChange={(e) => setMaxPageFetches(Number(e.target.value))}
                        className="mt-1 w-full accent-indigo-600"
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={busyAction !== null || founderInput.trim().length < 10}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busyAction === "create_and_run" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    Create &amp; Run to Human Checkpoint
                  </button>
                </form>
              </div>

              {/* Mission History */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="mb-2.5 flex items-center justify-between">
                  <h2 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                    Saved Missions ({missions.length})
                  </h2>
                </div>
                {missions.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No missions yet. Launch one above to start discovery.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {missions.map((m) => {
                      const active = activeMission?.mission_id === m.mission_id;
                      return (
                        <div
                          key={m.mission_id}
                          className={`group flex items-start justify-between gap-2 rounded-lg border p-2.5 transition ${
                            active
                              ? "border-indigo-400 bg-indigo-50/50"
                              : "border-slate-200 bg-white hover:border-slate-300"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => selectMission(m.mission_id)}
                            className="flex-1 text-left"
                          >
                            <div className="line-clamp-2 text-xs font-semibold text-slate-900">
                              {m.founder_input}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700">
                                {m.status}
                              </span>
                              <span>{m.leads_count} leads</span>
                              <span>·</span>
                              <span>{m.drafts_count} drafts</span>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMission(m.mission_id)}
                            className="rounded p-1 text-slate-400 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
                            title="Delete mission"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </aside>

            {/* Right Main Panel: Active Mission Workbench */}
            <section className="space-y-5 lg:col-span-8">
              {errorBanner && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span>{errorBanner}</span>
                </div>
              )}

              {loadingMission ? (
                <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white p-12 text-xs text-slate-500">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
                  Loading mission state...
                </div>
              ) : !activeMission ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
                  <Sparkles className="mx-auto h-7 w-7 text-indigo-500" />
                  <h2 className="mt-3 text-sm font-bold text-slate-900">
                    Ready for Precision Signal-to-Decision Discovery
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-600">
                    Create a mission on the left to inspect 5–8 real business websites with deterministic
                    HTML signal checks, code-verified provenance, honest disqualifications, and a mandatory
                    Human Decision Checkpoint before outreach drafting.
                  </p>
                </div>
              ) : (
                <>
                  <PipelineStepper
                    status={activeMission.status}
                    telemetry={activeMission.telemetry}
                  />

                  {activeMission.status === "CREATED" && (
                    <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4">
                      <div className="text-xs text-slate-700">
                        Mission <strong>{activeMission.mission_id}</strong> created. Run Stages 1–5 to
                        reach the Human Decision Checkpoint.
                      </div>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => handleRunExisting(activeMission.mission_id)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        {busyAction === "run" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        Run to Checkpoint
                      </button>
                    </div>
                  )}

                  {activeMission.error_message && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
                      <strong>Run Error:</strong> {activeMission.error_message}
                    </div>
                  )}

                  {/* Interactive Human Decision Checkpoint */}
                  {activeMission.checkpoint && (
                    <CheckpointPanel
                      checkpoint={activeMission.checkpoint}
                      existingDecision={activeMission.founder_decision}
                      selectedLeadIds={selectedLeadIds}
                      submitting={busyAction === "decision"}
                      onSubmit={handleSubmitDecision}
                    />
                  )}

                  {/* Stage 6: Draft-Only Outreach */}
                  {activeMission.status === "COMPLETED" && (
                    <OutreachDraftsPanel drafts={activeMission.outreach_drafts} />
                  )}

                  {/* Leads & Evidence Explorer */}
                  {(activeMission.leads.length > 0 || activeMission.rejected_candidates.length > 0) && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-sm font-bold text-slate-900">
                          Inspected Businesses &amp; Verified Evidence ({activeMission.leads.length})
                        </h2>
                        <div className="flex flex-wrap gap-1 text-[11px] font-semibold">
                          {(
                            [
                              ["ALL", `All (${activeMission.leads.length})`],
                              [
                                "QUALIFIED",
                                `Qualified (${activeMission.leads.filter((l) => l.qualification_status === "QUALIFIED").length})`,
                              ],
                              [
                                "DISQUALIFIED",
                                `Disqualified (${activeMission.leads.filter((l) => l.qualification_status === "DISQUALIFIED").length})`,
                              ],
                              [
                                "INSUFFICIENT_EVIDENCE",
                                `Insufficient (${activeMission.leads.filter((l) => l.qualification_status === "INSUFFICIENT_EVIDENCE").length})`,
                              ],
                              [
                                "REJECTED",
                                `Rejected Directories (${activeMission.rejected_candidates.length})`,
                              ],
                            ] as [LeadFilter, string][]
                          ).map(([key, label]) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setLeadFilter(key)}
                              className={`rounded-md border px-2.5 py-1 transition ${
                                leadFilter === key
                                  ? "border-slate-900 bg-slate-900 text-white"
                                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {leadFilter === "REJECTED" ? (
                        <div className="rounded-xl border border-slate-200 bg-white p-4">
                          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                            <ShieldBan className="h-4 w-4 text-rose-600" />
                            Auto-Rejected Non-Business URLs ({activeMission.rejected_candidates.length})
                          </div>
                          {activeMission.rejected_candidates.length === 0 ? (
                            <p className="text-xs text-slate-500">None rejected in this run.</p>
                          ) : (
                            <ul className="divide-y divide-slate-100 text-xs">
                              {activeMission.rejected_candidates.map((c) => (
                                <li key={c.normalized_url} className="py-2">
                                  <div className="font-semibold text-slate-800">
                                    {c.domain}{" "}
                                    <span className="ml-1 rounded bg-rose-50 px-1.5 py-0.5 text-[10px] text-rose-700">
                                      {c.classification}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {c.classification_reason} · {c.normalized_url}
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {filteredLeads.map((lead) => (
                            <LeadCard
                              key={lead.lead_id}
                              lead={lead}
                              selectable={canSelectLeads}
                              selected={selectedLeadIds.includes(lead.lead_id)}
                              onToggleSelect={toggleLeadSelection}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Stage 7: Audit & 5-Point Accuracy Contract */}
                  {activeMission.audit_report && (
                    <AuditPanel
                      audit={activeMission.audit_report}
                      telemetry={activeMission.telemetry}
                    />
                  )}
                </>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
