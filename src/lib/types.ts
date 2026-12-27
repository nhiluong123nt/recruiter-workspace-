export type JdSourceType = "internal" | "external";
export type JdStatus = "urgent" | "open" | "on_hold" | "closed";
export type JdJobCategory = "office" | "labor";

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
  | "no_show"
  | "offer"
  | "offer_declined"
  | "probation"
  | "hired"
  | "rejected";

export type ProbationStatus = "none" | "in_probation" | "passed" | "failed";
export type CommissionStatus =
  | "none"
  | "submitted"
  | "warranty"
  | "eligible"
  | "paid";

export interface InterviewScorecard {
  technical: number; // 1-5
  attitude: number; // 1-5
  communication: number; // 1-5
  culture_fit: number; // 1-5
  result: "pending" | "pass" | "consider" | "fail";
  agreed_salary: string | null;
  interviewer_notes: string | null;
}

export interface SuggestedOtherJd {
  jd_id: string;
  jd_title: string;
  match_score: number;
  reason: string;
}

export type ReplyCategory =
  | "invite"
  | "reject"
  | "offer"
  | "followup"
  | "qa"
  | "custom";

export type PostStatus = "draft" | "published" | "expired";
export type InterviewMode = "online" | "offline";
export type OnlinePlatform = "google_meet" | "zoom" | "teams" | "zalo" | "other";
export type MeetingType = "google_meet" | "zoom" | "onsite" | "phone";
export type EventTone = "lilac" | "peach" | "mint" | "periwinkle";
export type EventStatus = "scheduled" | "done" | "cancelled";

export type WorkspaceKind = "company" | "ctv";

export type CtvTemplateKind =
  | "submit_cv"
  | "interview_zalo"
  | "interview_email"
  | "result_cv"
  | "result_interview"
  | "other";

export interface CtvSubmissionTemplate {
  id: string;
  name: string;
  kind: CtvTemplateKind;
  job_code_tag?: string | null;
  channel?: string | null;
  body: string;
}

export interface WorkspaceEntity {
  id: string;
  name: string;
  kind: WorkspaceKind;
  sheet_url: string | null;
  auto_blind: boolean;
  last_synced_at: string | null;
  profile?: RecruiterProfile;
  playbook?: string | null;
  admin_contact?: string | null;
  submission_templates?: CtvSubmissionTemplate[];
}

export type JdOutputSectionKey =
  | "header_info"
  | "responsibilities"
  | "requirements"
  | "working_hours"
  | "benefits"
  | "apply_info";

export interface RecruiterProfile {
  recruiter_name: string;
  apply_email: string;
  apply_phone_zalo: string;
  apply_instruction: string;
  apply_instruction_labor?: string;
  default_working_hours: string;
  default_benefits: string;
  jd_header_prefix?: string;
  jd_section_order?: JdOutputSectionKey[];
  jd_hidden_sections?: JdOutputSectionKey[];
}

export interface JobDescription {
  id: string;
  workspace_id?: string;
  job_code?: string | null;
  job_category?: JdJobCategory;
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
  working_hours?: string | null;
  benefits?: string | null;
  apply_instruction?: string | null;
  headcount?: number;
  deadline?: string | null;
  status: JdStatus;
  content_markdown: string;
  sheet_row_key?: string | null;
  sheet_raw_content?: string | null;
  is_edited_by_me?: boolean;
  is_new_from_sheet?: boolean;
  google_doc_url: string | null;
  public_share_slug?: string | null;
  public_share_url?: string | null;
  last_synced_at: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface InterviewEvent {
  id: string;
  workspace_id?: string;
  cv_id: string | null;
  jd_id: string | null;
  title: string;
  candidate_name: string;
  date: string; // YYYY-MM-DD
  start_time: string; // HH:mm
  end_time: string; // HH:mm
  mode?: InterviewMode;
  online_platform?: OnlinePlatform;
  meeting_type: MeetingType;
  meeting_link: string | null;
  offline_location?: string | null;
  color_tone: EventTone;
  status: EventStatus;
  notes: string | null;
  created_at: string;
}

export interface CvFolder {
  id: string;
  workspace_id?: string;
  jd_id: string | null;
  name: string;
  color: string;
  deleted_at: string | null;
  created_at: string;
}

export interface CvEvaluation {
  id: string;
  workspace_id?: string;
  applicant_code?: string;
  jd_id: string;
  folder_id: string | null;
  candidate_name: string | null;
  birth_year: number | null;
  age: number | null;
  candidate_phone: string | null;
  candidate_email: string | null;
  social_link?: string | null;
  living_location: string | null;
  expected_salary: string | null;
  candidate_source: string | null;
  experience_summary: string | null;
  cv_file_name: string;
  verdict: CvVerdict;
  is_talent_pool?: boolean;
  match_score: number;
  matched_criteria: string[];
  missing_criteria: string[];
  red_flags: string[];
  summary: string;
  suggested_questions: string[];
  suggested_other_jds?: SuggestedOtherJd[];
  stage: CvStage;
  probation_start_date?: string | null;
  probation_days?: number | null;
  probation_status?: ProbationStatus;
  submitted_to_partner_at?: string | null;
  commission_amount?: number | null;
  commission_status?: CommissionStatus;
  warranty_end_date?: string | null;
  commission_paid_at?: string | null;
  interview_scorecard?: InterviewScorecard | null;
  activity_log?: { id: string; at: string; text: string }[];
  recruiter_notes: string | null;
  archived_at?: string | null;
  archive_reason?: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface SocialPost {
  id: string;
  workspace_id?: string;
  jd_id: string | null;
  title: string;
  platform: SocialPlatform;
  angle: PostAngle;
  content: string;
  previous_content: string | null;
  hashtags: string[];
  post_status?: PostStatus;
  published_at?: string | null;
  post_url?: string | null;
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
