export type JdSourceType = "internal" | "external";
export type JdStatus = "urgent" | "open" | "on_hold" | "closed";

export type SocialPlatform =
  | "threads"
  | "facebook_wall"
  | "facebook_group"
  | "linkedin";

export type PostAngle = "balanced" | "salary" | "growth" | "storytelling";

export type CvVerdict = "pass" | "fail" | "review";
export type CvStage =
  | "new"
  | "contacted"
  | "interview"
  | "offer"
  | "hired"
  | "rejected";

export type ReplyCategory =
  | "invite"
  | "reject"
  | "offer"
  | "followup"
  | "qa"
  | "custom";

export interface JobDescription {
  id: string;
  title: string;
  source_type: JdSourceType;
  source_name: string;
  is_blind: boolean;
  internal_company_name: string | null;
  internal_notes: string | null;
  public_company_alias: string | null;
  domain: string;
  industry: string;
  location: string;
  experience_level: string;
  salary_range: string | null;
  status: JdStatus;
  content_markdown: string;
  google_doc_url: string | null;
  last_synced_at: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CvFolder {
  id: string;
  jd_id: string | null;
  name: string;
  color: string;
  deleted_at: string | null;
  created_at: string;
}

export interface CvEvaluation {
  id: string;
  jd_id: string;
  folder_id: string | null;
  candidate_name: string | null;
  birth_year: number | null;
  age: number | null;
  candidate_phone: string | null;
  candidate_email: string | null;
  living_location: string | null;
  expected_salary: string | null;
  candidate_source: string | null;
  experience_summary: string | null;
  cv_file_name: string;
  verdict: CvVerdict;
  match_score: number;
  matched_criteria: string[];
  missing_criteria: string[];
  red_flags: string[];
  summary: string;
  suggested_questions: string[];
  stage: CvStage;
  recruiter_notes: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SocialPost {
  id: string;
  jd_id: string | null;
  title: string;
  platform: SocialPlatform;
  angle: PostAngle;
  content: string;
  previous_content: string | null;
  hashtags: string[];
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReplyTemplate {
  id: string;
  category: ReplyCategory;
  title: string;
  body_template: string;
  previous_body: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}
