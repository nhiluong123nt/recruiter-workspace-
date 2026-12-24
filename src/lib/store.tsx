"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  DEFAULT_DOMAINS,
  DEFAULT_INDUSTRIES,
  DEFAULT_RECRUITER_PROFILE,
  DEFAULT_SOURCES,
  SEED_CVS,
  SEED_EVENTS,
  SEED_FOLDERS,
  SEED_JDS,
  SEED_POSTS,
  SEED_REPLIES,
} from "@/lib/seed";
import type {
  CvEvaluation,
  CvFolder,
  InterviewEvent,
  JobDescription,
  RecruiterProfile,
  ReplyTemplate,
  SocialPost,
} from "@/lib/types";

const STORAGE_KEY = "ai_recruiter_workspace_v1";

interface WorkspaceState {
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
}

export type CloudSyncStatus = "local" | "loading" | "saving" | "synced" | "error";

interface WorkspaceContextValue extends WorkspaceState {
  hydrated: boolean;
  cloudStatus: CloudSyncStatus;
  cloudError: string | null;
  darkMode: boolean;
  toggleDarkMode: () => void;
  signOut: () => Promise<void>;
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
  restoreJd: (id: string) => void;
  purgeJd: (id: string) => void;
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

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>("local");
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState(false);
  const userIdRef = useRef<string | null>(null);
  const skipNextCloudSaveRef = useRef(false);
  const [state, setState] = useState<WorkspaceState>({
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
  });

  const normalizeState = (parsed: Partial<WorkspaceState>): WorkspaceState => ({
    jds: (parsed.jds ?? SEED_JDS).map((j) => ({
      ...j,
      source_name:
        j.source_name ||
        (j.source_type === "external"
          ? "Google Sheet nguồn ngoài"
          : "Công ty nội bộ"),
    })),
    folders: parsed.folders ?? SEED_FOLDERS,
    cvs: parsed.cvs ?? SEED_CVS,
    posts: parsed.posts ?? SEED_POSTS,
    replies: parsed.replies ?? SEED_REPLIES,
    events: parsed.events ?? SEED_EVENTS,
    domains: parsed.domains ?? DEFAULT_DOMAINS,
    industries: parsed.industries ?? DEFAULT_INDUSTRIES,
    sources: parsed.sources ?? DEFAULT_SOURCES,
    recruiterProfile: parsed.recruiterProfile ?? DEFAULT_RECRUITER_PROFILE,
  });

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
              const seedToPush = localInitial ?? {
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
              };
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
                setCloudError(upsertErr.message);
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

  // Persist locally + auto-sync debounced to Supabase Cloud
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }

    const userId = userIdRef.current;
    const supabase = createSupabaseBrowserClient();
    if (!userId || !supabase) return;

    if (skipNextCloudSaveRef.current) {
      skipNextCloudSaveRef.current = false;
      return;
    }

    setCloudStatus("saving");
    const timer = setTimeout(async () => {
      const { error } = await supabase.from("workspace_snapshots").upsert(
        {
          user_id: userId,
          state,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );
      if (error) {
        setCloudStatus("error");
        setCloudError(error.message);
      } else {
        setCloudStatus("synced");
        setCloudError(null);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [state, hydrated]);

  const signOut = async () => {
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

  const nowIso = () => new Date().toISOString();

  const updateRecruiterProfile = (patch: Partial<RecruiterProfile>) =>
    setState((s) => ({
      ...s,
      recruiterProfile: { ...s.recruiterProfile, ...patch },
    }));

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
        j.id === id ? { ...j, ...patch, updated_at: nowIso() } : j
      ),
    }));
  const softDeleteJd = (id: string) => updateJd(id, { deleted_at: nowIso() });
  const restoreJd = (id: string) => updateJd(id, { deleted_at: null });
  const purgeJd = (id: string) =>
    setState((s) => ({ ...s, jds: s.jds.filter((j) => j.id !== id) }));

  // Folder actions
  const addFolder: WorkspaceContextValue["addFolder"] = (
    name,
    jd_id,
    color = "#2563EB"
  ) => {
    const item: CvFolder = {
      id: makeId("folder"),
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
    const item: CvEvaluation = {
      ...input,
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
        if (!c.deleted_at && !c.archived_at && c.verdict === "fail" && matchJd) {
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
    const item: SocialPost = {
      ...input,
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
      setState({
        jds: d.jds ?? SEED_JDS,
        folders: d.folders ?? SEED_FOLDERS,
        cvs: d.cvs ?? SEED_CVS,
        posts: d.posts ?? SEED_POSTS,
        replies: d.replies ?? SEED_REPLIES,
        events: d.events ?? SEED_EVENTS,
        domains: d.domains ?? DEFAULT_DOMAINS,
        industries: d.industries ?? DEFAULT_INDUSTRIES,
        sources: d.sources ?? DEFAULT_SOURCES,
        recruiterProfile: d.recruiterProfile ?? DEFAULT_RECRUITER_PROFILE,
      });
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
        restoreJd,
        purgeJd,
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
