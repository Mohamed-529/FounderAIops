import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Building2,
  Database,
  Download,
  FileText,
  Hand,
  Loader2,
  Mail,
  Play,
  Plus,
  Radar,
  RefreshCw,
  ShieldBan,
  ShieldCheck,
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

type AppMode = "workbench" | "probe";
type MissionViewTab = "checkpoint" | "leads" | "drafts" | "audit";
type LeadFilter = "ALL" | "QUALIFIED" | "DISQUALIFIED" | "INSUFFICIENT_EVIDENCE" | "REJECTED";

export default function App() {
  const [tab, setTab] = useState<AppMode>("workbench");
  const [missionTab, setMissionTab] = useState<MissionViewTab>("checkpoint");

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
  const [expandAllLeads, setExpandAllLeads] = useState(false);

  const refreshSystem = async (allowRetry = true) => {
    try {
      const h = await api.health();
      setHealth(h);
      setHealthError(null);
    } catch (err) {
      if (allowRetry) {
        await new Promise((r) => setTimeout(r, 500));
        return refreshSystem(false);
      }
      setHealthError(
        err instanceof Error ? err.message : "Backend API unreachable at http://127.0.0.1:8000"
      );
      return;
    }

    try {
      const list = await api.listMissions();
      setMissions(list);
    } catch {
      if (allowRetry) {
        await new Promise((r) => setTimeout(r, 500));
        try {
          const list = await api.listMissions();
          setMissions(list);
        } catch {
          // keep current missions list
        }
      }
    }
  };

  useEffect(() => {
    refreshSystem(true);
  }, []);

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
      setExpandAllLeads(false);
      if (m.status === "AWAITING_FOUNDER_DECISION") {
        setMissionTab("checkpoint");
      } else if (m.status === "COMPLETED") {
        setMissionTab("drafts");
      } else {
        setMissionTab("leads");
      }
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
      await refreshSystem(false);

      const checkpointed = await api.runToCheckpoint(created.mission_id);
      setActiveMission(checkpointed);
      setMissionTab("checkpoint");
      await refreshSystem(false);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Mission execution failed.");
      await refreshSystem(false);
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
      setMissionTab("checkpoint");
      await refreshSystem(false);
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
      setMissionTab(completed.outreach_drafts.length > 0 ? "drafts" : "audit");
      await refreshSystem(false);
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
      await refreshSystem(false);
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
      {/* Top Command Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200/90 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs">
              <Sparkles className="h-4 w-4 text-indigo-300" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-slate-900">FounderOps AI</h1>
              <p className="text-[11px] text-slate-500">
                Signal-to-Decision Engine · Precision Over Scale
              </p>
            </div>
          </div>

          {/* Primary Mode Switcher */}
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-100/80 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab("workbench")}
              className={`rounded-lg px-3 py-1.5 transition ${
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
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition ${
                tab === "probe"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Radar className="h-3.5 w-3.5 text-indigo-600" />
              Live HTML Probe
            </button>
          </div>

          {/* System Health Pills */}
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
              onClick={() => refreshSystem(false)}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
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
              <strong>GEMINI_API_KEY not configured in backend `.env`.</strong> Switch to the{" "}
              <strong>Live HTML Probe</strong> tab to inspect real business websites right now with zero API key.
            </div>
            <button
              type="button"
              onClick={() => setTab("probe")}
              className="rounded-lg bg-amber-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-800"
            >
              Open Live HTML Probe
            </button>
          </div>
        )}

        {tab === "probe" ? (
          <LiveProbeView />
        ) : (
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
            {/* Sticky Left Sidebar */}
            <aside className="w-full shrink-0 space-y-4 lg:sticky lg:top-[76px] lg:w-80">
              {/* Mission Launcher */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
                <h2 className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-slate-600 uppercase">
                  <Plus className="h-3.5 w-3.5 text-indigo-600" />
                  New Founder Mission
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
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/40 p-2.5 text-xs leading-relaxed focus:border-indigo-500 focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-slate-50 p-2.5 text-[11px]">
                    <label className="block">
                      <span className="font-semibold text-slate-700">
                        Targets: <strong className="text-indigo-700">{maxBusinesses}</strong>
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
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busyAction === "create_and_run" ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    Create &amp; Run to Checkpoint
                  </button>
                </form>
              </div>

              {/* Saved Missions List */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-[11px] font-bold tracking-wider text-slate-600 uppercase">
                    Saved Missions ({missions.length})
                  </h2>
                </div>

                {missions.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No missions saved yet. Launch one above to begin.
                  </p>
                ) : (
                  <div className="max-h-[340px] space-y-2 overflow-y-auto pr-0.5">
                    {missions.map((m) => {
                      const active = activeMission?.mission_id === m.mission_id;
                      const dotColor =
                        m.status === "COMPLETED"
                          ? "bg-emerald-500"
                          : m.status === "AWAITING_FOUNDER_DECISION"
                            ? "bg-indigo-500"
                            : m.status === "FAILED"
                              ? "bg-rose-500"
                              : "bg-slate-400";

                      return (
                        <div
                          key={m.mission_id}
                          className={`group flex items-start justify-between gap-2 rounded-xl border p-3 transition ${
                            active
                              ? "border-indigo-500 bg-indigo-50/50 shadow-2xs"
                              : "border-slate-200/80 bg-white hover:border-slate-300"
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => selectMission(m.mission_id)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-500">
                              <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`} />
                              <span className="font-mono">#{m.mission_id.slice(0, 8)}</span>
                              <span className="text-slate-300">·</span>
                              <span className="truncate">{m.status.replaceAll("_", " ")}</span>
                            </div>
                            <div className="mt-1 line-clamp-2 text-xs font-semibold leading-snug text-slate-900">
                              {m.founder_input}
                            </div>
                            <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-500 tabular-nums">
                              <span>{m.leads_count} leads</span>
                              <span className="text-slate-300">·</span>
                              <span>{m.drafts_count} drafts</span>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteMission(m.mission_id)}
                            className="shrink-0 rounded-lg p-1.5 text-slate-400 opacity-0 transition hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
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

            {/* Main Right Workspace */}
            <section className="min-w-0 flex-1 space-y-5">
              {errorBanner && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  <span className="break-words">{errorBanner}</span>
                </div>
              )}

              {loadingMission ? (
                <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14 text-xs text-slate-500">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-600" />
                  Loading mission state from storage...
                </div>
              ) : !activeMission ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                  <Sparkles className="mx-auto h-7 w-7 text-indigo-500" />
                  <h2 className="mt-3 text-sm font-bold text-slate-900">
                    Select a Saved Mission or Launch a New Run
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-600">
                    Every run enforces strict real-business separation, raw HTML signal extraction,
                    verbatim provenance verification, honest adversarial qualification, and a mandatory
                    Human Decision Checkpoint before outreach drafting.
                  </p>
                </div>
              ) : (
                <>
                  {/* 7-Stage Pipeline Stepper */}
                  <PipelineStepper
                    status={activeMission.status}
                    telemetry={activeMission.telemetry}
                  />

                  {activeMission.status === "CREATED" && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                      <div className="text-xs text-slate-700">
                        Mission <strong className="font-mono">#{activeMission.mission_id}</strong> created.
                        Run Stages 1–5 to reach the Human Decision Checkpoint.
                      </div>
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => handleRunExisting(activeMission.mission_id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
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
                    <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 break-words">
                      <strong>Run Error:</strong> {activeMission.error_message}
                    </div>
                  )}

                  {/* Focused Workspace Sub-Navigation Tabs + Export Actions */}
                  {(activeMission.checkpoint || activeMission.leads.length > 0 || activeMission.audit_report) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            {
                              id: "checkpoint",
                              label: "Decision Checkpoint",
                              icon: Hand,
                              badge:
                                activeMission.status === "AWAITING_FOUNDER_DECISION" ? "Action" : null,
                              disabled: !activeMission.checkpoint,
                            },
                            {
                              id: "leads",
                              label: `Evidence & Leads (${activeMission.leads.length})`,
                              icon: Building2,
                              badge: null,
                              disabled: false,
                            },
                            {
                              id: "drafts",
                              label: `Outreach Drafts (${activeMission.outreach_drafts.length})`,
                              icon: Mail,
                              badge: null,
                              disabled: activeMission.status !== "COMPLETED",
                            },
                            {
                              id: "audit",
                              label: "Audit & Accuracy",
                              icon: ShieldCheck,
                              badge: activeMission.audit_report ? "5/5" : null,
                              disabled: !activeMission.audit_report,
                            },
                          ] as const
                        ).map((item) => {
                          const Icon = item.icon;
                          const isActive = missionTab === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              disabled={item.disabled}
                              onClick={() => setMissionTab(item.id)}
                              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
                                isActive
                                  ? "bg-slate-900 text-white shadow-xs"
                                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-100 hover:text-slate-900"
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                              <span>{item.label}</span>
                              {item.badge && (
                                <span
                                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                    isActive
                                      ? "bg-indigo-500 text-white"
                                      : "bg-indigo-50 text-indigo-700"
                                  }`}
                                >
                                  {item.badge}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <a
                          href={api.exportMarkdownUrl(activeMission.mission_id)}
                          download
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                          title="Download founder-ready Markdown Decision Brief"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          Brief (.md)
                        </a>
                        <a
                          href={api.exportJsonUrl(activeMission.mission_id)}
                          download
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                          title="Download full machine-readable provenance JSON"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Provenance (.json)
                        </a>
                      </div>
                    </div>
                  )}

                  {/* Active Tab Panel */}
                  {missionTab === "checkpoint" && activeMission.checkpoint && (
                    <CheckpointPanel
                      checkpoint={activeMission.checkpoint}
                      existingDecision={activeMission.founder_decision}
                      selectedLeadIds={selectedLeadIds}
                      submitting={busyAction === "decision"}
                      onSubmit={handleSubmitDecision}
                    />
                  )}

                  {missionTab === "drafts" && (
                    <OutreachDraftsPanel drafts={activeMission.outreach_drafts} />
                  )}

                  {missionTab === "leads" && (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5 text-[11px] font-semibold">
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
                                `Filtered Directories (${activeMission.rejected_candidates.length})`,
                              ],
                            ] as [LeadFilter, string][]
                          ).map(([key, label]) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setLeadFilter(key)}
                              className={`rounded-lg border px-2.5 py-1 transition ${
                                leadFilter === key
                                  ? "border-slate-900 bg-slate-900 text-white"
                                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        {leadFilter !== "REJECTED" && filteredLeads.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setExpandAllLeads((v) => !v)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            {expandAllLeads ? "Collapse All" : "Expand All Evidence"}
                          </button>
                        )}
                      </div>

                      {leadFilter === "REJECTED" ? (
                        <div className="rounded-2xl border border-slate-200 bg-white p-4">
                          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                            <ShieldBan className="h-4 w-4 text-rose-600" />
                            Auto-Rejected Non-Business URLs ({activeMission.rejected_candidates.length})
                          </div>
                          {activeMission.rejected_candidates.length === 0 ? (
                            <p className="text-xs text-slate-500">None rejected in this run.</p>
                          ) : (
                            <ul className="divide-y divide-slate-100 text-xs">
                              {activeMission.rejected_candidates.map((c) => (
                                <li key={c.normalized_url} className="py-2.5">
                                  <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-800">
                                    <span>{c.domain}</span>
                                    <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                                      {c.classification}
                                    </span>
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-slate-500 break-all">
                                    {c.classification_reason} · {c.normalized_url}
                                  </div>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {filteredLeads.map((lead, idx) => (
                            <LeadCard
                              key={`${lead.lead_id}-${expandAllLeads ? "open" : "closed"}`}
                              lead={lead}
                              defaultExpanded={expandAllLeads || idx === 0}
                              selectable={canSelectLeads}
                              selected={selectedLeadIds.includes(lead.lead_id)}
                              onToggleSelect={toggleLeadSelection}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {missionTab === "audit" && activeMission.audit_report && (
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
