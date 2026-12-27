"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { detectJobCategory } from "@/lib/job-category";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  DEFAULT_DOMAINS,
  DEFAULT_INDUSTRIES,
  DEFAULT_RECRUITER_PROFILE,
  DEFAULT_SOURCES,
  DEFAULT_WORKSPACES,
  SEED_CVS,
  SEED_EVENTS,
  SEED_FOLDERS,
  SEED_JDS,
  SEED_POSTS,
  SEED_REPLIES,
} from "@/lib/seed";
import type {
  CtvSubmissionTemplate,
  CvEvaluation,
  CvFolder,
  InterviewEvent,
  JobDescription,
  RecruiterProfile,
  ReplyTemplate,
  SocialPost,
  WorkspaceEntity,
  WorkspaceKind,
} from "@/lib/types";

const STORAGE_KEY = "ai_recruiter_workspace_v1";

interface WorkspaceState {
  workspaces: WorkspaceEntity[];
  jds: JobDescription[];
  folders: CvFolder[];
  cvs: CvEvaluation[];
  posts: SocialPost[];
  replies: ReplyTemplate[];
  events: InterviewEvent[];
  domains: string[];
  industries: string[];
  sources: string[];
  recruiterProfile: RecruiterProfile;
  ctvProfile: RecruiterProfile;
}

export type CloudSyncStatus = "local" | "loading" | "saving" | "synced" | "error";

interface WorkspaceContextValue extends WorkspaceState {
  hydrated: boolean;
  cloudStatus: CloudSyncStatus;
  cloudError: string | null;
  darkMode: boolean;
  toggleDarkMode: () => void;
  signOut: () => Promise<void>;
  // Multi-Workspace Isolation (v2)
  activeWorkspaceId: string; // "ws-company" | "ctv_all" | "all" | specific CTV id
  setActiveWorkspaceId: (id: string) => void;
  activeWorkspaceLabel: string;
  activeProfile: RecruiterProfile;
  addWorkspace: (name: string, kind: WorkspaceKind, sheetUrl?: string | null) => WorkspaceEntity;
  updateWorkspace: (id: string, patch: Partial<WorkspaceEntity>) => void;
  deleteWorkspace: (id: string) => void;
  matchesActiveWorkspace: (workspaceId?: string) => boolean;
  getDefaultWorkspaceIdForNewItem: () => string;
  // Live Google Sheet Sync (v2)
  sheetSyncing: boolean;
  syncNotice: string | null;
  syncWorkspaceSheet: (workspaceId: string) => Promise<{ added: number; updated: number; error?: string }>;
  syncAllSheets: () => Promise<void>;
  upsertJdsFromSheetRows: (
    items: Omit<JobDescription, "id" | "deleted_at" | "created_at" | "updated_at">[]
  ) => { added: number; updated: number };
  mergeWorkspacePlaybookAndTemplates: (
    workspaceId: string,
    payload: {
      playbook?: string | null;
      adminContact?: string | null;
      applyInstruction?: string | null;
      applyInstructionLabor?: string | null;
      templates?: Omit<CtvSubmissionTemplate, "id">[];
    }
  ) => { addedTemplates: number };
  applyProfileToWorkspaceJds: (workspaceId: string) => number;
  updateRecruiterProfile: (patch: Partial<RecruiterProfile>) => void;
  addDomain: (name: string) => void;
  addIndustry: (name: string) => void;
  addSource: (name: string) => void;
  addEvent: (evt: Omit<InterviewEvent, "id" | "created_at">) => InterviewEvent;
  updateEvent: (id: string, patch: Partial<InterviewEvent>) => void;
  deleteEvent: (id: string) => void;
  // JD CRUD
  addJd: (jd: Omit<JobDescription, "id" | "deleted_at" | "created_at" | "updated_at">) => JobDescription;
  updateJd: (id: string, patch: Partial<JobDescription>) => void;
  softDeleteJd: (id: string) => void;
  softDeleteJds: (ids: string[]) => void;
  restoreJd: (id: string) => void;
  purgeJd: (id: string) => void;
  purgeJds: (ids: string[]) => void;
  purgeAllTrash: () => void;
  // Folder CRUD
  addFolder: (name: string, jd_id: string | null, color?: string) => CvFolder;
  updateFolder: (id: string, patch: Partial<CvFolder>) => void;
  softDeleteFolder: (id: string) => void;
  restoreFolder: (id: string) => void;
  purgeFolder: (id: string) => void;
  // CV CRUD
  addCv: (cv: Omit<CvEvaluation, "id" | "deleted_at" | "created_at" | "updated_at">) => CvEvaluation;
  updateCv: (id: string, patch: Partial<CvEvaluation>) => void;
  archiveCv: (id: string, reason?: string) => void;
  unarchiveCv: (id: string) => void;
  archiveAllFailedCvs: (jdId?: string) => number;
  softDeleteCv: (id: string) => void;
  restoreCv: (id: string) => void;
  purgeCv: (id: string) => void;
  // Post CRUD
  addPost: (post: Omit<SocialPost, "id" | "deleted_at" | "created_at" | "updated_at">) => SocialPost;
  updatePost: (id: string, patch: Partial<SocialPost>) => void;
  softDeletePost: (id: string) => void;
  restorePost: (id: string) => void;
  purgePost: (id: string) => void;
  // Reply CRUD
  addReply: (reply: Omit<ReplyTemplate, "id" | "deleted_at" | "created_at" | "updated_at">) => ReplyTemplate;
  updateReply: (id: string, patch: Partial<ReplyTemplate>) => void;
  softDeleteReply: (id: string) => void;
  restoreReply: (id: string) => void;
  purgeReply: (id: string) => void;
  // Backup & Restore JSON
  exportBackupJson: () => string;
  importBackupJson: (rawJson: string) => { ok: boolean; error?: string };
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

const LEGACY_FAKE_OFFICE_HOURS =
  "Thứ 2 – Thứ 6 (08:30 – 17:30), nghỉ Thứ 7 & Chủ nhật";

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>("local");
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const [activeWorkspaceId, setActiveWorkspaceIdState] = useState<string>("ctv_all");
  const [sheetSyncing, setSheetSyncing] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const userIdRef = useRef<string | null>(null);
  const skipNextCloudSaveRef = useRef(false);
  const [state, setState] = useState<WorkspaceState>({
    workspaces: DEFAULT_WORKSPACES,
    jds: SEED_JDS,
    folders: SEED_FOLDERS,
    cvs: SEED_CVS,
    posts: SEED_POSTS,
    replies: SEED_REPLIES,
    events: SEED_EVENTS,
    domains: DEFAULT_DOMAINS,
    industries: DEFAULT_INDUSTRIES,
    sources: DEFAULT_SOURCES,
    recruiterProfile: DEFAULT_RECRUITER_PROFILE,
    ctvProfile: {
      ...DEFAULT_RECRUITER_PROFILE,
      recruiter_name: "Bộ phận Tuyển dụng",
      default_working_hours: "",
      default_benefits: "",
    },
  });

  const normalizeState = (parsed: Partial<WorkspaceState>): WorkspaceState => {
    const rawWorkspaces =
      parsed.workspaces && parsed.workspaces.length > 0
        ? parsed.workspaces
        : DEFAULT_WORKSPACES;
    const ctvOnly = rawWorkspaces.filter(
      (w) => w.kind === "ctv" && w.id !== "ws-company"
    );
    const workspaces = ctvOnly.length > 0 ? ctvOnly : DEFAULT_WORKSPACES;
    const defaultCtvId = workspaces[0]?.id ?? "ws-ctv-a";
    const jds = (parsed.jds ?? SEED_JDS)
      .filter((j) => j.workspace_id !== "ws-company")
      .map((j) => ({
        ...j,
        workspace_id: j.workspace_id || defaultCtvId,
        source_name: j.source_name || "CTV Công ty A",
      }));
    const jdWsMap = new Map(jds.map((j) => [j.id, j.workspace_id || defaultCtvId]));

    return {
      workspaces,
      jds,
      folders: (parsed.folders ?? SEED_FOLDERS)
        .filter((f) => f.workspace_id !== "ws-company")
        .map((f) => ({
          ...f,
          workspace_id:
            f.workspace_id || (f.jd_id ? jdWsMap.get(f.jd_id) : undefined) || defaultCtvId,
        })),
      cvs: (parsed.cvs ?? SEED_CVS)
        .filter((c) => c.workspace_id !== "ws-company")
        .map((c) => ({
          ...c,
          workspace_id: c.workspace_id || jdWsMap.get(c.jd_id) || defaultCtvId,
        })),
      posts: (parsed.posts ?? SEED_POSTS)
        .filter((p) => p.workspace_id !== "ws-company")
        .map((p) => ({
          ...p,
          workspace_id:
            p.workspace_id || (p.jd_id ? jdWsMap.get(p.jd_id) : undefined) || defaultCtvId,
        })),
      replies: parsed.replies ?? SEED_REPLIES,
      events: (parsed.events ?? SEED_EVENTS)
        .filter((e) => e.workspace_id !== "ws-company")
        .map((e) => ({
          ...e,
          workspace_id:
            e.workspace_id || (e.jd_id ? jdWsMap.get(e.jd_id) : undefined) || defaultCtvId,
        })),
      domains: (parsed.domains ?? DEFAULT_DOMAINS).filter(
        (d) => !/câu hỏi thường gặp|thắc mắc|trang tính/i.test(d)
      ),
      industries: (parsed.industries ?? DEFAULT_INDUSTRIES).filter(
        (i) => !/câu hỏi thường gặp|thắc mắc|trang tính/i.test(i)
      ),
      sources: parsed.sources ?? DEFAULT_SOURCES,
      recruiterProfile: parsed.recruiterProfile ?? DEFAULT_RECRUITER_PROFILE,
      ctvProfile: parsed.ctvProfile
        ? {
            ...parsed.ctvProfile,
            default_working_hours:
              parsed.ctvProfile.default_working_hours === LEGACY_FAKE_OFFICE_HOURS
                ? ""
                : parsed.ctvProfile.default_working_hours,
          }
        : {
            ...DEFAULT_RECRUITER_PROFILE,
            recruiter_name: "Bộ phận Tuyển dụng",
            default_working_hours: "",
            default_benefits: "",
          },
    };
  };

  useEffect(() => {
    let active = true;

    async function init() {
      let localInitial: WorkspaceState | null = null;
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          localInitial = normalizeState(JSON.parse(saved) as Partial<WorkspaceState>);
          if (active) setState(localInitial);
        }
        const savedTheme = localStorage.getItem("ai_recruiter_theme");
        if (savedTheme === "dark") {
          setDarkMode(true);
          document.documentElement.classList.add("dark");
        }
      } catch {
        // Fallback safely to seed state
      }

      const supabase = createSupabaseBrowserClient();
      if (supabase) {
        setCloudStatus("loading");
        try {
          const {
            data: { user },
          } = await supabase.auth.getUser();

          if (user && active) {
            userIdRef.current = user.id;
            const { data, error } = await supabase
              .from("workspace_snapshots")
              .select("state")
              .eq("user_id", user.id)
              .maybeSingle();

            if (error) {
              setCloudStatus("error");
              setCloudError(
                "Chưa tạo bảng workspace_snapshots (chạy file 002_workspace_state.sql trên Supabase)."
              );
            } else if (data?.state && Object.keys(data.state).length > 0) {
              skipNextCloudSaveRef.current = true;
              setState(normalizeState(data.state as Partial<WorkspaceState>));
              setCloudStatus("synced");
              setCloudError(null);
            } else {
              // First login on Cloud: push initial/local state up to Supabase immediately
              const seedToPush = localInitial ?? normalizeState({});
              const { error: upsertErr } = await supabase
                .from("workspace_snapshots")
                .upsert(
                  {
                    user_id: user.id,
                    state: seedToPush,
                    updated_at: new Date().toISOString(),
                  },
                  { onConflict: "user_id" }
                );
              if (upsertErr) {
                setCloudStatus("error");
                setCloudError("Không thể lưu dữ liệu Cloud lúc này.");
              } else {
                setCloudStatus("synced");
              }
            }
          } else if (active) {
            setCloudStatus("local");
          }
        } catch {
          if (active) {
            setCloudStatus("error");
            setCloudError("Không thể kết nối Cloud Supabase.");
          }
        }
      }

      if (active) setHydrated(true);
    }

    init();
    return () => {
      active = false;
    };
  }, []);

  const latestStateRef = useRef<WorkspaceState>(state);
  latestStateRef.current = state;

  const flushCloudSnapshot = useCallback(async (snapshot: WorkspaceState) => {
    const userId = userIdRef.current;
    const supabase = createSupabaseBrowserClient();
    if (!userId || !supabase) return;
    const { error } = await supabase.from("workspace_snapshots").upsert(
      {
        user_id: userId,
        state: snapshot,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );
    if (error) {
      setCloudStatus("error");
      setCloudError("Không thể đồng bộ dữ liệu Cloud lúc này.");
    } else {
      setCloudStatus("synced");
      setCloudError(null);
    }
  }, []);

  // Persist locally + auto-sync debounced to Supabase Cloud
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      setCloudError("Bộ nhớ trình duyệt gần đầy — dữ liệu vẫn được đồng bộ lên Cloud.");
    }

    const userId = userIdRef.current;
    const supabase = createSupabaseBrowserClient();
    if (!userId || !supabase) return;

    if (skipNextCloudSaveRef.current) {
      skipNextCloudSaveRef.current = false;
      return;
    }

    setCloudStatus("saving");
    const timer = setTimeout(() => {
      void flushCloudSnapshot(state);
    }, 600);

    return () => clearTimeout(timer);
  }, [state, hydrated, flushCloudSnapshot]);

  // Flush khi đóng tab / chuyển trang để không mất thay đổi trong 600ms debounce
  useEffect(() => {
    const handlePageHide = () => {
      if (!hydrated) return;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(latestStateRef.current));
      } catch {
        // ignore
      }
      void flushCloudSnapshot(latestStateRef.current);
    };
    window.addEventListener("pagehide", handlePageHide);
    return () => window.removeEventListener("pagehide", handlePageHide);
  }, [hydrated, flushCloudSnapshot]);

  const signOut = async () => {
    // Đẩy bản mới nhất lên Cloud trước khi xóa cache cục bộ và đăng xuất
    if (hydrated && userIdRef.current) {
      try {
        await flushCloudSnapshot(latestStateRef.current);
      } catch {
        // ignore
      }
    }
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem("ai_recruiter_active_ws");
    } catch {
      // ignore
    }
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
      window.location.href = "/login";
    }
  };

  const toggleDarkMode = () => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      localStorage.setItem("ai_recruiter_theme", next ? "dark" : "light");
      return next;
    });
  };

  const setActiveWorkspaceId = (id: string) => {
    setActiveWorkspaceIdState(id);
    try {
      localStorage.setItem("ai_recruiter_active_ws", id);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    try {
      const savedWs = localStorage.getItem("ai_recruiter_active_ws");
      if (savedWs && savedWs !== "ws-company" && savedWs !== "all") {
        setActiveWorkspaceIdState(savedWs);
      }
    } catch {
      // ignore
    }
  }, []);

  const ctvWorkspaceIds = useMemo(
    () =>
      new Set(
        state.workspaces.filter((w) => w.kind === "ctv").map((w) => w.id)
      ),
    [state.workspaces]
  );

  const matchesActiveWorkspace = useCallback(
    (workspaceId?: string) => {
      const wsId = workspaceId || state.workspaces[0]?.id || "ws-ctv-a";
      if (activeWorkspaceId === "all" || activeWorkspaceId === "ctv_all") {
        return ctvWorkspaceIds.has(wsId);
      }
      return wsId === activeWorkspaceId;
    },
    [activeWorkspaceId, ctvWorkspaceIds, state.workspaces]
  );

  const getDefaultWorkspaceIdForNewItem = () => {
    if (activeWorkspaceId === "all" || activeWorkspaceId === "ctv_all") {
      return state.workspaces.find((w) => w.kind === "ctv")?.id ?? "ws-ctv-a";
    }
    return activeWorkspaceId;
  };

  const activeWorkspaceObj = state.workspaces.find(
    (w) => w.id === activeWorkspaceId
  );
  const activeWorkspaceLabel =
    activeWorkspaceId === "all" || activeWorkspaceId === "ctv_all"
      ? "Tất cả đối tác CTV"
      : activeWorkspaceObj?.name ?? "Đối tác CTV";

  const isCtvMode = true;
  const baseProfile = state.ctvProfile;
  const activeProfile: RecruiterProfile = activeWorkspaceObj?.profile
    ? { ...baseProfile, ...activeWorkspaceObj.profile }
    : baseProfile;

  const addWorkspace = (
    name: string,
    kind: WorkspaceKind,
    sheetUrl: string | null = null
  ) => {
    const ws: WorkspaceEntity = {
      id: makeId(kind === "ctv" ? "ws-ctv" : "ws-co"),
      name: name.trim(),
      kind,
      sheet_url: sheetUrl?.trim() || null,
      auto_blind: kind === "ctv",
      last_synced_at: null,
    };
    setState((s) => ({
      ...s,
      workspaces: [...s.workspaces, ws],
      sources: s.sources.includes(ws.name) ? s.sources : [...s.sources, ws.name],
    }));
    return ws;
  };

  const updateWorkspace = (id: string, patch: Partial<WorkspaceEntity>) =>
    setState((s) => ({
      ...s,
      workspaces: s.workspaces.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    }));

  const deleteWorkspace = (id: string) => {
    if (id === "ws-company") return; // Never delete primary company workspace
    const ts = new Date().toISOString();
    setState((s) => ({
      ...s,
      workspaces: s.workspaces.filter((w) => w.id !== id),
      // Chuyển các dữ liệu cũ của workspace vừa xóa vào Thùng rác để tránh mồ côi
      jds: s.jds.map((j) =>
        j.workspace_id === id && !j.deleted_at ? { ...j, deleted_at: ts } : j
      ),
      folders: s.folders.map((f) =>
        f.workspace_id === id && !f.deleted_at ? { ...f, deleted_at: ts } : f
      ),
      cvs: s.cvs.map((c) =>
        c.workspace_id === id && !c.deleted_at ? { ...c, deleted_at: ts } : c
      ),
      posts: s.posts.map((p) =>
        p.workspace_id === id && !p.deleted_at ? { ...p, deleted_at: ts } : p
      ),
    }));
    if (activeWorkspaceId === id) setActiveWorkspaceId("ws-company");
  };

  const syncWorkspaceSheet = async (workspaceId: string) => {
    const ws = state.workspaces.find((w) => w.id === workspaceId);
    if (!ws?.sheet_url) {
      return { added: 0, updated: 0, error: "Chưa gắn link Google Sheet cho nguồn này." };
    }
    setSheetSyncing(true);
    try {
      const res = await fetch("/api/sheets/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sheetUrl: ws.sheet_url }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSyncNotice(json.error || "Lỗi đồng bộ Google Sheet.");
        return { added: 0, updated: 0, error: json.error || "Lỗi đồng bộ Sheet" };
      }

      const rows = (json.data?.rows ?? []) as {
        row_key: string;
        title: string;
        domain: string;
        industry: string;
        location: string;
        experience_level: string;
        salary_range: string | null;
        status: "urgent" | "open" | "on_hold" | "closed";
        google_doc_url: string | null;
        sheet_raw_content: string;
      }[];

      let added = 0;
      let updated = 0;
      const syncedAt = new Date().toISOString();

      setState((s) => {
        const nextJds = [...s.jds];
        for (const r of rows) {
          const existingIdx = nextJds.findIndex(
            (j) =>
              !j.deleted_at &&
              (j.workspace_id || "ws-company") === ws.id &&
              ((j.sheet_row_key && j.sheet_row_key === r.row_key) ||
                j.title.trim().toLowerCase() === r.row_key)
          );

          if (existingIdx >= 0) {
            const cur = nextJds[existingIdx];
            // DUAL-LAYER PROTECTION: Never overwrite user's edited JD version!
            nextJds[existingIdx] = {
              ...cur,
              status: r.status,
              sheet_row_key: r.row_key,
              sheet_raw_content: r.sheet_raw_content,
              google_doc_url: r.google_doc_url || cur.google_doc_url,
              last_synced_at: syncedAt,
              ...(cur.is_edited_by_me
                ? {}
                : {
                    domain: r.domain || cur.domain,
                    industry: r.industry || cur.industry,
                    location: r.location || cur.location,
                    experience_level: r.experience_level || cur.experience_level,
                    salary_range: r.salary_range ?? cur.salary_range,
                    content_markdown: r.sheet_raw_content || cur.content_markdown,
                  }),
            };
            updated += 1;
          } else {
            const baseProf = ws.kind === "ctv" ? s.ctvProfile : s.recruiterProfile;
            const profile = ws.profile ? { ...baseProf, ...ws.profile } : baseProf;
            const cat = detectJobCategory(r.title, r.industry, r.sheet_raw_content);
            const matchedApply =
              cat === "labor" && profile.apply_instruction_labor?.trim()
                ? profile.apply_instruction_labor.trim()
                : profile.apply_instruction;
            nextJds.unshift({
              id: makeId("jd"),
              workspace_id: ws.id,
              job_category: cat,
              title: r.title,
              source_type: ws.kind === "ctv" ? "external" : "internal",
              source_name: ws.name,
              is_blind: ws.auto_blind,
              internal_company_name: ws.kind === "ctv" ? ws.name : null,
              internal_notes: ws.auto_blind ? r.sheet_raw_content : null,
              public_company_alias: ws.auto_blind ? "Doanh nghiệp đối tác" : null,
              domain: r.domain,
              industry: r.industry,
              location: r.location,
              experience_level: r.experience_level,
              salary_range: r.salary_range,
              working_hours:
                ws.kind === "company" ? profile.default_working_hours : "",
              benefits: ws.kind === "company" ? profile.default_benefits : "",
              apply_instruction: matchedApply,
              headcount: 1,
              deadline: null,
              status: r.status,
              content_markdown: ws.auto_blind
                ? `Vị trí: ${r.title}\nXem bản gốc từ Sheet ở mục đối chiếu để biên tập lại trước khi đăng công khai.`
                : r.sheet_raw_content,
              sheet_row_key: r.row_key,
              sheet_raw_content: r.sheet_raw_content,
              is_edited_by_me: false,
              is_new_from_sheet: true,
              google_doc_url: r.google_doc_url,
              last_synced_at: syncedAt,
              deleted_at: null,
              created_at: syncedAt,
              updated_at: syncedAt,
            });
            added += 1;
          }
        }

        return {
          ...s,
          jds: nextJds,
          workspaces: s.workspaces.map((w) =>
            w.id === ws.id ? { ...w, last_synced_at: syncedAt } : w
          ),
        };
      });

      setSyncNotice(
        `Đã đồng bộ ${ws.name}: +${added} job mới, cập nhật ${updated} job (giữ nguyên các bản JD bạn đã sửa).`
      );
      setTimeout(() => setSyncNotice(null), 5000);
      return { added, updated };
    } catch {
      const msg = "Không thể đồng bộ Google Sheet lúc này. Vui lòng thử lại sau.";
      setSyncNotice(msg);
      return { added: 0, updated: 0, error: msg };
    } finally {
      setSheetSyncing(false);
    }
  };

  const syncAllSheets = async () => {
    const linked = state.workspaces.filter((w) => Boolean(w.sheet_url));
    if (linked.length === 0) {
      setSyncNotice("Chưa có nguồn nào gắn link Google Sheet. Bấm Quản lý nguồn để gắn link!");
      setTimeout(() => setSyncNotice(null), 4000);
      return;
    }
    for (const ws of linked) {
      await syncWorkspaceSheet(ws.id);
    }
  };

  const upsertJdsFromSheetRows: WorkspaceContextValue["upsertJdsFromSheetRows"] = (
    items
  ) => {
    const targetWsId = getDefaultWorkspaceIdForNewItem();
    const ws = state.workspaces.find((w) => w.id === targetWsId);
    const baseProf = ws?.kind === "ctv" ? state.ctvProfile : state.recruiterProfile;
    const profile = ws?.profile ? { ...baseProf, ...ws.profile } : baseProf;
    const syncedAt = new Date().toISOString();
    let added = 0;
    let updated = 0;

    setState((s) => {
      const nextJds = [...s.jds];
      const nextDomains = [...s.domains];
      const nextIndustries = [...s.industries];
      const nextSources = [...s.sources];

      for (const item of items) {
        if (item.domain && !nextDomains.includes(item.domain)) {
          nextDomains.push(item.domain);
        }
        if (item.industry && !nextIndustries.includes(item.industry)) {
          nextIndustries.push(item.industry);
        }
        if (item.source_name && !nextSources.includes(item.source_name)) {
          nextSources.push(item.source_name);
        }

        // Giữ nguyên sheet_row_key (nguồn::tab::tiêu đề::công ty) để 2 công ty cùng tên vị trí không ghi đè nhau!
        const normalizedTitle = item.title.trim().toLowerCase().replace(/\s+/g, " ");
        const rowKey = item.sheet_row_key?.trim() || normalizedTitle;
        const existingIdx = nextJds.findIndex((j) => {
          if (j.deleted_at || (j.workspace_id || "ws-company") !== targetWsId) {
            return false;
          }
          if (item.sheet_row_key && j.sheet_row_key) {
            return j.sheet_row_key === item.sheet_row_key;
          }
          const sameTitle =
            j.title.trim().toLowerCase().replace(/\s+/g, " ") === normalizedTitle;
          const sameCompany =
            (j.internal_company_name || "").trim().toLowerCase() ===
            (item.internal_company_name || "").trim().toLowerCase();
          return sameTitle && sameCompany;
        });

        const resolvedCategory =
          item.job_category ??
          detectJobCategory(item.title, item.industry, item.content_markdown);
        const resolvedApplyInstruction =
          item.apply_instruction?.trim() ||
          (resolvedCategory === "labor" && profile.apply_instruction_labor?.trim()
            ? profile.apply_instruction_labor.trim()
            : profile.apply_instruction);

        if (existingIdx >= 0) {
          const cur = nextJds[existingIdx];
          nextJds[existingIdx] = {
            ...cur,
            status: item.status || cur.status,
            job_category: resolvedCategory,
            sheet_row_key: rowKey,
            sheet_raw_content: item.sheet_raw_content || item.content_markdown,
            google_doc_url: item.google_doc_url || cur.google_doc_url,
            last_synced_at: syncedAt,
            updated_at: syncedAt,
            ...(cur.is_edited_by_me
              ? {}
              : {
                  domain: item.domain || cur.domain,
                  industry: item.industry || cur.industry,
                  location: item.location || cur.location,
                  experience_level: item.experience_level || cur.experience_level,
                  salary_range: item.salary_range ?? cur.salary_range,
                  working_hours: item.working_hours || cur.working_hours,
                  benefits: item.benefits || cur.benefits,
                  apply_instruction: resolvedApplyInstruction,
                  internal_notes: item.internal_notes ?? cur.internal_notes,
                  content_markdown: item.content_markdown || cur.content_markdown,
                }),
          };
          updated += 1;
        } else {
          nextJds.unshift({
            ...item,
            id: makeId("jd"),
            workspace_id: targetWsId,
            job_category: resolvedCategory,
            source_type: ws?.kind === "company" ? "internal" : "external",
            source_name: item.source_name || ws?.name || "Google Sheet nguồn ngoài",
            is_blind: item.is_blind ?? (ws?.auto_blind ?? true),
            // KHÔNG tự bịa Giờ làm việc (T2-T6) / Đãi ngộ cho JD nhập từ Sheet ngoài nếu Sheet không ghi!
            working_hours:
              item.working_hours ||
              (ws?.kind === "company" ? profile.default_working_hours : ""),
            benefits:
              item.benefits ||
              (ws?.kind === "company" ? profile.default_benefits : ""),
            apply_instruction: resolvedApplyInstruction,
            sheet_row_key: rowKey,
            sheet_raw_content: item.sheet_raw_content || item.content_markdown,
            is_edited_by_me: false,
            is_new_from_sheet: true,
            last_synced_at: syncedAt,
            deleted_at: null,
            created_at: syncedAt,
            updated_at: syncedAt,
          });
          added += 1;
        }
      }

      return {
        ...s,
        jds: nextJds,
        domains: nextDomains,
        industries: nextIndustries,
        sources: nextSources,
      };
    });

    return { added, updated };
  };

  const mergeWorkspacePlaybookAndTemplates: WorkspaceContextValue["mergeWorkspacePlaybookAndTemplates"] = (
    workspaceId,
    payload
  ) => {
    let addedTemplates = 0;
    setState((s) => ({
      ...s,
      workspaces: s.workspaces.map((w) => {
        if (w.id !== workspaceId) return w;
        const existing = w.submission_templates ?? [];
        const nextTemplates = [...existing];
        for (const tpl of payload.templates ?? []) {
          const key = tpl.name.trim().toLowerCase();
          const idx = nextTemplates.findIndex(
            (t) => t.name.trim().toLowerCase() === key
          );
          if (idx >= 0) {
            // Cập nhật lại mẫu cũ bằng mẫu mới nhất từ file Excel (đã gắn biến tự điền)
            nextTemplates[idx] = { ...nextTemplates[idx], ...tpl };
          } else {
            nextTemplates.push({ ...tpl, id: makeId("tpl") });
            addedTemplates += 1;
          }
        }
        const baseProf =
          w.kind === "ctv" ? s.ctvProfile : s.recruiterProfile;
        const hasApplyPatch =
          Boolean(payload.applyInstruction?.trim()) ||
          Boolean(payload.applyInstructionLabor?.trim());
        const nextProfile = hasApplyPatch
          ? {
              ...baseProf,
              ...(w.profile ?? {}),
              ...(payload.applyInstruction?.trim()
                ? { apply_instruction: payload.applyInstruction.trim() }
                : {}),
              ...(payload.applyInstructionLabor?.trim()
                ? {
                    apply_instruction_labor:
                      payload.applyInstructionLabor.trim(),
                  }
                : {}),
            }
          : w.profile;
        return {
          ...w,
          profile: nextProfile,
          playbook:
            payload.playbook !== undefined && payload.playbook !== null
              ? payload.playbook
              : w.playbook,
          admin_contact:
            payload.adminContact && payload.adminContact.trim()
              ? payload.adminContact.trim()
              : w.admin_contact,
          submission_templates: nextTemplates,
          last_synced_at: new Date().toISOString(),
        };
      }),
    }));
    return { addedTemplates };
  };

  const applyProfileToWorkspaceJds = (workspaceId: string) => {
    let count = 0;
    const ts = new Date().toISOString();
    setState((s) => {
      const ws = s.workspaces.find((w) => w.id === workspaceId);
      const isCompany = ws?.kind === "company";
      const fallback = isCompany ? s.recruiterProfile : s.ctvProfile;
      const prof = ws?.profile ? { ...fallback, ...ws.profile } : fallback;
      const nextJds = s.jds.map((j) => {
        if (j.deleted_at || (j.workspace_id || "ws-company") !== workspaceId) {
          return j;
        }
        count += 1;
        const cat =
          j.job_category ??
          detectJobCategory(j.title, j.industry, j.content_markdown);
        const matchedInstruction =
          cat === "labor" && prof.apply_instruction_labor?.trim()
            ? prof.apply_instruction_labor.trim()
            : prof.apply_instruction;

        // Với Công ty nội bộ: cập nhật đồng loạt giờ làm & đãi ngộ theo Cấu hình Mẫu.
        // Với CTV: xóa bỏ giờ hành chính mặc định bị điền nhầm trước đó (nếu có), chỉ cập nhật nếu bạn tự cấu hình riêng!
        let nextHours = j.working_hours ?? "";
        if (isCompany && prof.default_working_hours?.trim()) {
          nextHours = prof.default_working_hours.trim();
        } else if (!isCompany) {
          if (nextHours.trim() === LEGACY_FAKE_OFFICE_HOURS) {
            nextHours = "";
          }
          if (
            prof.default_working_hours?.trim() &&
            prof.default_working_hours.trim() !== LEGACY_FAKE_OFFICE_HOURS
          ) {
            nextHours = nextHours || prof.default_working_hours.trim();
          }
        }

        let nextBenefits = j.benefits ?? "";
        if (isCompany && prof.default_benefits?.trim()) {
          nextBenefits = prof.default_benefits.trim();
        } else if (!isCompany && prof.default_benefits?.trim()) {
          nextBenefits = nextBenefits || prof.default_benefits.trim();
        }

        return {
          ...j,
          job_category: cat,
          apply_instruction: matchedInstruction,
          working_hours: nextHours,
          benefits: nextBenefits,
          updated_at: ts,
        };
      });
      return { ...s, jds: nextJds };
    });
    return count;
  };

  const nowIso = () => new Date().toISOString();

  const updateRecruiterProfile = (patch: Partial<RecruiterProfile>) =>
    setState((s) => {
      // Nếu đang đứng ở 1 workspace cụ thể (Team Ly, Trường Minh, Công ty tôi...), lưu riêng cho bên đó!
      if (activeWorkspaceId !== "all" && activeWorkspaceId !== "ctv_all") {
        const wsExists = s.workspaces.some((w) => w.id === activeWorkspaceId);
        if (wsExists) {
          return {
            ...s,
            workspaces: s.workspaces.map((w) => {
              if (w.id !== activeWorkspaceId) return w;
              const fallback =
                w.kind === "ctv" ? s.ctvProfile : s.recruiterProfile;
              return {
                ...w,
                profile: { ...fallback, ...(w.profile ?? {}), ...patch },
              };
            }),
          };
        }
      }
      return isCtvMode
        ? { ...s, ctvProfile: { ...s.ctvProfile, ...patch } }
        : { ...s, recruiterProfile: { ...s.recruiterProfile, ...patch } };
    });

  // Taxonomy helpers
  const addDomain = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setState((s) =>
      s.domains.includes(trimmed) ? s : { ...s, domains: [...s.domains, trimmed] }
    );
  };
  const addIndustry = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setState((s) =>
      s.industries.includes(trimmed)
        ? s
        : { ...s, industries: [...s.industries, trimmed] }
    );
  };
  const addSource = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setState((s) =>
      s.sources.includes(trimmed) ? s : { ...s, sources: [...s.sources, trimmed] }
    );
  };

  // JD actions
  const addJd: WorkspaceContextValue["addJd"] = (input) => {
    const item: JobDescription = {
      ...input,
      workspace_id: input.workspace_id || getDefaultWorkspaceIdForNewItem(),
      is_edited_by_me: input.is_edited_by_me ?? true,
      id: makeId("jd"),
      deleted_at: null,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    setState((s) => ({ ...s, jds: [item, ...s.jds] }));
    return item;
  };
  const updateJd: WorkspaceContextValue["updateJd"] = (id, patch) =>
    setState((s) => ({
      ...s,
      jds: s.jds.map((j) =>
        j.id === id
          ? {
              ...j,
              ...patch,
              is_edited_by_me:
                patch.deleted_at !== undefined ? j.is_edited_by_me : true,
              is_new_from_sheet:
                patch.deleted_at !== undefined ? j.is_new_from_sheet : false,
              updated_at: nowIso(),
            }
          : j
      ),
    }));
  const softDeleteJd = (id: string) => updateJd(id, { deleted_at: nowIso() });
  const softDeleteJds = (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const ts = nowIso();
    setState((s) => ({
      ...s,
      jds: s.jds.map((j) =>
        idSet.has(j.id) ? { ...j, deleted_at: ts, updated_at: ts } : j
      ),
    }));
  };
  const restoreJd = (id: string) => updateJd(id, { deleted_at: null });
  const purgeJd = (id: string) =>
    setState((s) => ({ ...s, jds: s.jds.filter((j) => j.id !== id) }));
  const purgeJds = (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    setState((s) => ({
      ...s,
      jds: s.jds.filter((j) => !idSet.has(j.id)),
    }));
  };
  const purgeAllTrash = () =>
    setState((s) => ({
      ...s,
      jds: s.jds.filter(
        (j) => !j.deleted_at || !matchesActiveWorkspace(j.workspace_id)
      ),
      folders: s.folders.filter(
        (f) => !f.deleted_at || !matchesActiveWorkspace(f.workspace_id)
      ),
      cvs: s.cvs.filter(
        (c) => !c.deleted_at || !matchesActiveWorkspace(c.workspace_id)
      ),
      posts: s.posts.filter(
        (p) => !p.deleted_at || !matchesActiveWorkspace(p.workspace_id)
      ),
      replies: s.replies.filter((r) => !r.deleted_at),
    }));

  // Folder actions
  const addFolder: WorkspaceContextValue["addFolder"] = (
    name,
    jd_id,
    color = "#2563EB"
  ) => {
    const item: CvFolder = {
      id: makeId("folder"),
      workspace_id: getDefaultWorkspaceIdForNewItem(),
      jd_id,
      name,
      color,
      deleted_at: null,
      created_at: nowIso(),
    };
    setState((s) => ({ ...s, folders: [...s.folders, item] }));
    return item;
  };
  const updateFolder: WorkspaceContextValue["updateFolder"] = (id, patch) =>
    setState((s) => ({
      ...s,
      folders: s.folders.map((f) => (f.id === id ? { ...f, ...patch } : f)),
    }));
  const softDeleteFolder = (id: string) =>
    updateFolder(id, { deleted_at: nowIso() });
  const restoreFolder = (id: string) => updateFolder(id, { deleted_at: null });
  const purgeFolder = (id: string) =>
    setState((s) => ({ ...s, folders: s.folders.filter((f) => f.id !== id) }));

  // Event CRUD
  const addEvent: WorkspaceContextValue["addEvent"] = (input) => {
    const item: InterviewEvent = {
      ...input,
      workspace_id: input.workspace_id || getDefaultWorkspaceIdForNewItem(),
      id: makeId("evt"),
      created_at: nowIso(),
    };
    setState((s) => ({ ...s, events: [item, ...s.events] }));
    return item;
  };
  const updateEvent: WorkspaceContextValue["updateEvent"] = (id, patch) =>
    setState((s) => ({
      ...s,
      events: s.events.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  const deleteEvent = (id: string) =>
    setState((s) => ({ ...s, events: s.events.filter((e) => e.id !== id) }));

  // CV actions
  const addCv: WorkspaceContextValue["addCv"] = (input) => {
    const nextNum = state.cvs.length + 1;
    const parentJd = state.jds.find((j) => j.id === input.jd_id);
    const item: CvEvaluation = {
      ...input,
      workspace_id:
        input.workspace_id ||
        parentJd?.workspace_id ||
        getDefaultWorkspaceIdForNewItem(),
      applicant_code:
        input.applicant_code || `UV-${String(nextNum).padStart(3, "0")}`,
      id: makeId("cv"),
      deleted_at: null,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    setState((s) => ({ ...s, cvs: [item, ...s.cvs] }));
    return item;
  };
  const updateCv: WorkspaceContextValue["updateCv"] = (id, patch) =>
    setState((s) => ({
      ...s,
      cvs: s.cvs.map((c) => {
        if (c.id !== id) return c;
        const next = { ...c, ...patch, updated_at: nowIso() };
        if (
          patch.birth_year !== undefined &&
          patch.birth_year !== null &&
          patch.age === undefined
        ) {
          next.age = new Date().getFullYear() - patch.birth_year;
        }
        return next;
      }),
    }));
  const archiveCv = (id: string, reason?: string) =>
    updateCv(id, {
      archived_at: nowIso(),
      archive_reason: reason ?? "Lưu trữ lâu dài",
    });
  const unarchiveCv = (id: string) =>
    updateCv(id, { archived_at: null, archive_reason: null });
  const archiveAllFailedCvs = (jdId?: string) => {
    let count = 0;
    const ts = nowIso();
    setState((s) => ({
      ...s,
      cvs: s.cvs.map((c) => {
        const matchJd = !jdId || c.jd_id === jdId;
        if (
          !c.deleted_at &&
          !c.archived_at &&
          c.verdict === "fail" &&
          matchJd &&
          matchesActiveWorkspace(c.workspace_id)
        ) {
          count += 1;
          return {
            ...c,
            archived_at: ts,
            archive_reason: "CV Không đạt — Lưu trữ định kỳ",
            updated_at: ts,
          };
        }
        return c;
      }),
    }));
    return count;
  };
  const softDeleteCv = (id: string) => updateCv(id, { deleted_at: nowIso() });
  const restoreCv = (id: string) => updateCv(id, { deleted_at: null });
  const purgeCv = (id: string) =>
    setState((s) => ({ ...s, cvs: s.cvs.filter((c) => c.id !== id) }));

  // Post actions
  const addPost: WorkspaceContextValue["addPost"] = (input) => {
    const parentJd = state.jds.find((j) => j.id === input.jd_id);
    const item: SocialPost = {
      ...input,
      workspace_id:
        input.workspace_id ||
        parentJd?.workspace_id ||
        getDefaultWorkspaceIdForNewItem(),
      id: makeId("post"),
      deleted_at: null,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    setState((s) => ({ ...s, posts: [item, ...s.posts] }));
    return item;
  };
  const updatePost: WorkspaceContextValue["updatePost"] = (id, patch) =>
    setState((s) => ({
      ...s,
      posts: s.posts.map((p) =>
        p.id === id ? { ...p, ...patch, updated_at: nowIso() } : p
      ),
    }));
  const softDeletePost = (id: string) =>
    updatePost(id, { deleted_at: nowIso() });
  const restorePost = (id: string) => updatePost(id, { deleted_at: null });
  const purgePost = (id: string) =>
    setState((s) => ({ ...s, posts: s.posts.filter((p) => p.id !== id) }));

  // Reply actions
  const addReply: WorkspaceContextValue["addReply"] = (input) => {
    const item: ReplyTemplate = {
      ...input,
      id: makeId("reply"),
      deleted_at: null,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    setState((s) => ({ ...s, replies: [item, ...s.replies] }));
    return item;
  };
  const updateReply: WorkspaceContextValue["updateReply"] = (id, patch) =>
    setState((s) => ({
      ...s,
      replies: s.replies.map((r) =>
        r.id === id ? { ...r, ...patch, updated_at: nowIso() } : r
      ),
    }));
  const softDeleteReply = (id: string) =>
    updateReply(id, { deleted_at: nowIso() });
  const restoreReply = (id: string) => updateReply(id, { deleted_at: null });
  const purgeReply = (id: string) =>
    setState((s) => ({ ...s, replies: s.replies.filter((r) => r.id !== id) }));

  // Backup & Restore
  const exportBackupJson = () =>
    JSON.stringify(
      {
        version: "1.0",
        exported_at: nowIso(),
        data: state,
      },
      null,
      2
    );

  const importBackupJson = (rawJson: string) => {
    try {
      const parsed = JSON.parse(rawJson) as { data?: Partial<WorkspaceState> };
      const d = parsed.data ?? (parsed as Partial<WorkspaceState>);
      if (!Array.isArray(d.jds) || !Array.isArray(d.cvs)) {
        return { ok: false, error: "File JSON không đúng định dạng sao lưu RecruitApp." };
      }
      setState(normalizeState(d));
      return { ok: true };
    } catch {
      return { ok: false, error: "Không thể đọc file JSON. Vui lòng kiểm tra lại file sao lưu." };
    }
  };

  return (
    <WorkspaceContext.Provider
      value={{
        ...state,
        hydrated,
        cloudStatus,
        cloudError,
        darkMode,
        toggleDarkMode,
        signOut,
        activeWorkspaceId,
        setActiveWorkspaceId,
        activeWorkspaceLabel,
        activeProfile,
        addWorkspace,
        updateWorkspace,
        deleteWorkspace,
        matchesActiveWorkspace,
        getDefaultWorkspaceIdForNewItem,
        sheetSyncing,
        syncNotice,
        syncWorkspaceSheet,
        syncAllSheets,
        upsertJdsFromSheetRows,
        mergeWorkspacePlaybookAndTemplates,
        applyProfileToWorkspaceJds,
        updateRecruiterProfile,
        addDomain,
        addIndustry,
        addSource,
        addEvent,
        updateEvent,
        deleteEvent,
        addJd,
        updateJd,
        softDeleteJd,
        softDeleteJds,
        restoreJd,
        purgeJd,
        purgeJds,
        purgeAllTrash,
        addFolder,
        updateFolder,
        softDeleteFolder,
        restoreFolder,
        purgeFolder,
        addCv,
        updateCv,
        archiveCv,
        unarchiveCv,
        archiveAllFailedCvs,
        softDeleteCv,
        restoreCv,
        purgeCv,
        addPost,
        updatePost,
        softDeletePost,
        restorePost,
        purgePost,
        addReply,
        updateReply,
        softDeleteReply,
        restoreReply,
        purgeReply,
        exportBackupJson,
        importBackupJson,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used inside WorkspaceProvider");
  }
  return ctx;
}
