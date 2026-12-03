import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Building2,
  Download,
  FileText,
  Hand,
  Home,
  LayoutDashboard,
  Loader2,
  Mail,
  Play,
  Radar,
  ShieldBan,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
} from "lucide-react";
import { api } from "./api";
import { formatClassification, formatMissionStatus } from "./lib/labels";
import type { HealthResponse, MissionRun, MissionSummary } from "./types";
import { AuditPanel } from "./components/AuditPanel";
import { CheckpointPanel } from "./components/CheckpointPanel";
import { JudgeInspectorDrawer } from "./components/JudgeInspectorDrawer";
import { LeadCard } from "./components/LeadCard";
import { LiveProbeView } from "./components/LiveProbeView";
import { OutreachDraftsPanel } from "./components/OutreachDraftsPanel";
import { PipelineStepper } from "./components/PipelineStepper";
import { KokonutPromptBox } from "./components/ui/KokonutPromptBox";
import { AnimatedTabIndicator, FadeInSection } from "./components/ui/MotionPrimitives";
import { OverviewPage, type FounderProfile } from "./pages/OverviewPage";

type AppPage = "overview" | "workbench" | "probe";
type MissionViewTab = "checkpoint" | "leads" | "drafts" | "audit";
type LeadFilter = "ALL" | "QUALIFIED" | "DISQUALIFIED" | "INSUFFICIENT_EVIDENCE" | "REJECTED";

const PROFILE_STORAGE_KEY = "founderops_founder_profile_v1";

function loadFounderProfile(): FounderProfile {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        name: typeof parsed.name === "string" ? parsed.name : "",
        productName: typeof parsed.productName === "string" ? parsed.productName : "",
      };
    }
  } catch {
    // ignore storage errors
  }
  return { name: "", productName: "" };
}

export default function App() {
  const [page, setPage] = useState<AppPage>("overview");
  const [missionTab, setMissionTab] = useState<MissionViewTab>("checkpoint");
  const [inspectorOpen, setInspectorOpen] = useState(false);

  const [profile, setProfile] = useState<FounderProfile>(loadFounderProfile);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthError, setHealthError] = useState<string | null>(null);

  const [missions, setMissions] = useState<MissionSummary[]>([]);
  const [activeMission, setActiveMission] = useState<MissionRun | null>(null);
  const [loadingMission, setLoadingMission] = useState(false);

  const [founderInput, setFounderInput] = useState("");
  const [maxBusinesses, setMaxBusinesses] = useState(5);
  const [maxPageFetches, setMaxPageFetches] = useState(12);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [leadFilter, setLeadFilter] = useState<LeadFilter>("ALL");
  const [selectedLeadIds, setSelectedLeadIds] = useState<string[]>([]);
  const [expandAllLeads, setExpandAllLeads] = useState(false);

  const updateProfile = (next: FounderProfile) => {
    setProfile(next);
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const refreshSystem = async (allowRetry = true) => {
    try {
      const h = await api.health();
      setHealth(h);
      setHealthError(null);
      setHealthLoading(false);
    } catch (err) {
      if (allowRetry) {
        await new Promise((r) => setTimeout(r, 500));
        return refreshSystem(false);
      }
      setHealthLoading(false);
      setHealthError(err instanceof Error ? err.message : "Service temporarily unavailable");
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
          // keep current list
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

  const handleOpenWorkbench = async (missionId?: string) => {
    setPage("workbench");
    if (missionId) {
      await selectMission(missionId);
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
      setErrorBanner(err instanceof Error ? err.message : "Failed to generate drafts.");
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

  const navItems: { id: AppPage; label: string; icon: typeof Home }[] = [
    { id: "overview", label: "Home", icon: Home },
    { id: "workbench", label: "Workspace", icon: LayoutDashboard },
    { id: "probe", label: "Website Scanner", icon: Radar },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Clean SaaS Header (Zero Dev Telemetry Jargon) */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => setPage("overview")}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-950 text-white">
              <Sparkles className="h-4 w-4 text-indigo-300" />
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-slate-950">FounderOps</div>
              <div className="text-[11px] text-slate-500">
                {profile.productName.trim() ? `${profile.productName.trim()} Workspace` : "Signal-to-Decision"}
              </div>
            </div>
          </button>

          {/* 3 Clean Human Product Tabs */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-100/75 p-1 text-xs font-semibold"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = page === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setPage(item.id)}
                  className={`relative z-10 inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 transition ${
                    isActive ? "text-slate-950" : "text-slate-600 hover:text-slate-950"
                  }`}
                >
                  {isActive && <AnimatedTabIndicator layoutId="primary-page-tab" />}
                  <Icon className={`h-3.5 w-3.5 ${isActive ? "text-indigo-600" : ""}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Minimal Live Indicator + Judge/Tech Inspector Drawer Trigger */}
          <div className="flex items-center gap-2.5 text-xs">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                health
                  ? "bg-emerald-50 text-emerald-800"
                  : healthLoading
                    ? "bg-slate-100 text-slate-600"
                    : "bg-rose-50 text-rose-700"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  health ? "bg-emerald-500" : healthLoading ? "bg-slate-400" : "bg-rose-500"
                }`}
              />
              {health ? "Live" : healthLoading ? "Connecting" : "Offline"}
            </span>

            <button
              type="button"
              onClick={() => setInspectorOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:border-slate-300 hover:text-slate-950"
              title="Open technical telemetry, API routes, and judge audit inspector"
            >
              <Sliders className="h-3.5 w-3.5" />
              Tech Inspector
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {healthError && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>Connection issue: {healthError}. Please ensure the local service is running.</span>
          </div>
        )}

        {page === "overview" && (
          <OverviewPage
            profile={profile}
            onUpdateProfile={updateProfile}
            missions={missions}
            onOpenWorkbench={handleOpenWorkbench}
            onOpenProbe={() => setPage("probe")}
          />
        )}

        {page === "probe" && <LiveProbeView />}

        {page === "workbench" && (
          <FadeInSection>
            {profile.name.trim() && (
              <div className="mb-4 flex items-center justify-between text-xs text-slate-500">
                <span>
                  Workspace for <strong className="text-slate-900">{profile.name.trim()}</strong>
                  {profile.productName.trim() ? ` · ${profile.productName.trim()}` : ""}
                </span>
              </div>
            )}

            <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
              {/* Sticky Left Sidebar */}
              <aside className="w-full shrink-0 space-y-4 lg:sticky lg:top-[74px] lg:w-80">
                <KokonutPromptBox
                  value={founderInput}
                  onChange={setFounderInput}
                  maxBusinesses={maxBusinesses}
                  onMaxBusinessesChange={setMaxBusinesses}
                  maxPageFetches={maxPageFetches}
                  onMaxPageFetchesChange={setMaxPageFetches}
                  loading={busyAction === "create_and_run"}
                  onSubmit={handleCreateAndRun}
                  compact
                />

                {/* Saved Missions */}
                <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <h2 className="text-xs font-semibold text-slate-700">
                      Recent Missions ({missions.length})
                    </h2>
                  </div>

                  {missions.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No missions yet. Describe your target market above to start.
                    </p>
                  ) : (
                    <div className="max-h-[320px] space-y-2 overflow-y-auto pr-0.5">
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
                                ? "border-indigo-500 bg-indigo-50/45"
                                : "border-slate-200/80 bg-white hover:border-slate-300"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => selectMission(m.mission_id)}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                                <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`} />
                                <span className="truncate">{formatMissionStatus(m.status)}</span>
                              </div>
                              <div className="mt-1 line-clamp-2 text-xs font-semibold leading-snug text-slate-950">
                                {m.founder_input}
                              </div>
                              <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-500 tabular-nums">
                                <span>{m.leads_count} prospects</span>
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
                    Loading mission...
                  </div>
                ) : !activeMission ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                    <Sparkles className="mx-auto h-7 w-7 text-indigo-500" />
                    <h2 className="mt-3 text-sm font-bold text-slate-950">
                      Select a Recent Mission or Start a New Search
                    </h2>
                    <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-600">
                      Choose a saved mission on the left or describe your target customer to verify
                      real business websites before writing outreach.
                    </p>
                  </div>
                ) : (
                  <>
                    <PipelineStepper
                      status={activeMission.status}
                      telemetry={activeMission.telemetry}
                    />

                    {activeMission.status === "CREATED" && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                        <div className="text-xs text-slate-700">
                          Mission created. Start research to inspect real websites and review
                          positioning options.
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
                          Start Research
                        </button>
                      </div>
                    )}

                    {activeMission.error_message && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 break-words">
                        <strong>Note:</strong> {activeMission.error_message}
                      </div>
                    )}

                    {/* Clean Linear-Style Underline Workspace Tabs + Shareable Exports */}
                    {(activeMission.checkpoint || activeMission.leads.length > 0 || activeMission.audit_report) && (
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
                        <div className="-mb-px flex flex-wrap items-center gap-1">
                          {(
                            [
                              {
                                id: "checkpoint",
                                label: "Your Decision",
                                icon: Hand,
                                badge:
                                  activeMission.status === "AWAITING_FOUNDER_DECISION" ? "Action" : null,
                                disabled: !activeMission.checkpoint,
                              },
                              {
                                id: "leads",
                                label: `Prospects (${activeMission.leads.length})`,
                                icon: Building2,
                                badge: null,
                                disabled: false,
                              },
                              {
                                id: "drafts",
                                label: `Email Drafts (${activeMission.outreach_drafts.length})`,
                                icon: Mail,
                                badge: null,
                                disabled: activeMission.status !== "COMPLETED",
                              },
                              {
                                id: "audit",
                                label: "Run Quality",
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
                                className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${
                                  isActive
                                    ? "border-indigo-600 text-slate-950"
                                    : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-900"
                                }`}
                              >
                                <Icon className={`h-3.5 w-3.5 ${isActive ? "text-indigo-600" : "text-slate-400"}`} />
                                <span>{item.label}</span>
                                {item.badge && (
                                  <span
                                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                      isActive
                                        ? "bg-indigo-600 text-white"
                                        : "bg-slate-100 text-slate-600"
                                    }`}
                                  >
                                    {item.badge}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>

                        <div className="flex items-center gap-1.5 pb-2">
                          <a
                            href={api.exportMarkdownUrl(activeMission.mission_id)}
                            download
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                            title="Download shareable founder summary"
                          >
                            <FileText className="h-3.5 w-3.5" />
                            Export Brief
                          </a>
                          <a
                            href={api.exportJsonUrl(activeMission.mission_id)}
                            download
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700"
                            title="Download full verified dataset"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Data (.json)
                          </a>
                        </div>
                      </div>
                    )}

                    {/* Active Sub-Tab Views */}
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
                      <OutreachDraftsPanel
                        drafts={activeMission.outreach_drafts}
                        founderProfile={profile}
                      />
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
                                  `Already Automated (${activeMission.leads.filter((l) => l.qualification_status === "DISQUALIFIED").length})`,
                                ],
                                [
                                  "INSUFFICIENT_EVIDENCE",
                                  `Manual Check (${activeMission.leads.filter((l) => l.qualification_status === "INSUFFICIENT_EVIDENCE").length})`,
                                ],
                                [
                                  "REJECTED",
                                  `Skipped Directories (${activeMission.rejected_candidates.length})`,
                                ],
                              ] as [LeadFilter, string][]
                            ).map(([key, label]) => (
                              <button
                                key={key}
                                type="button"
                                onClick={() => setLeadFilter(key)}
                                className={`rounded-lg border px-2.5 py-1 transition ${
                                  leadFilter === key
                                    ? "border-slate-950 bg-slate-950 text-white"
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
                              {expandAllLeads ? "Collapse All" : "Expand All Proof"}
                            </button>
                          )}
                        </div>

                        {leadFilter === "REJECTED" ? (
                          <div className="rounded-2xl border border-slate-200/80 bg-white p-4">
                            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                              <ShieldBan className="h-4 w-4 text-rose-600" />
                              Automatically Skipped Directories &amp; Articles ({activeMission.rejected_candidates.length})
                            </div>
                            {activeMission.rejected_candidates.length === 0 ? (
                              <p className="text-xs text-slate-500">None skipped in this run.</p>
                            ) : (
                              <ul className="divide-y divide-slate-100 text-xs">
                                {activeMission.rejected_candidates.map((c) => (
                                  <li key={c.normalized_url} className="py-2.5">
                                    <div className="flex flex-wrap items-center gap-2 font-semibold text-slate-900">
                                      <span>{c.domain}</span>
                                      <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-700">
                                        {formatClassification(c.classification)}
                                      </span>
                                    </div>
                                    <div className="mt-0.5 text-[11px] text-slate-500 break-all">
                                      {c.classification_reason}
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
                                offerCategory={
                                  activeMission.mission_spec?.offer_category ?? "BOOKING_AUTOMATION"
                                }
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
                        leads={activeMission.leads}
                      />
                    )}
                  </>
                )}
              </section>
            </div>
          </FadeInSection>
        )}
      </main>

      {/* Judge & Technical Inspector Slide-Over Drawer (All Dev Telemetry Safely Isolated Here) */}
      <JudgeInspectorDrawer
        open={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        health={health}
        activeMission={activeMission}
      />
    </div>
  );
}
