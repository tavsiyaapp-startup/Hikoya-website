// Hand-written types mirroring supabase/migrations/0001_schema.sql.
// Regenerate against a live project later with `supabase gen types typescript`.

export type UserRole = "reader" | "author" | "moderator" | "admin";
export type UserStatus = "active" | "blocked";
export type StoryStatus = "draft" | "published" | "unlisted" | "pending_review";
export type StoryProgressStatus = "ongoing" | "finished" | "dropped";
export type StoryVisibility = "public" | "unlisted" | "draft";
export type AgeRating = "0+" | "12+" | "16+" | "18+";
export type ContentLanguage = "ru" | "uz";
export type ChapterStatus = "draft" | "published" | "pending_review";
export type TagCategory = "genre" | "relationship" | "warning" | "style" | "age_rating";
export type CollectionOwnerType = "user" | "author" | "moderator";
export type RequestStatus = "open" | "in_progress" | "fulfilled" | "closed";
export type RequestResponseStatus = "proposed" | "accepted" | "declined";
export type LikeTargetType = "story" | "chapter" | "comment";
export type ReadingStatus = "want_to_read" | "read" | "dropped";
export type StoryTopTier = "day" | "week" | "month";
export type NotificationType =
  | "new_comment"
  | "comment_reply"
  | "comment_like"
  | "story_approved"
  | "story_rejected"
  | "story_hidden"
  | "chapter_approved"
  | "chapter_rejected"
  | "story_like"
  | "story_restored"
  | "admin_message"
  | "announcement"
  | "forum_comment"
  | "forum_reply";
export type ForumCategory = "muhokama" | "maslahat" | "tavsiya" | "sorov" | "elon";

export interface Profile {
  id: string; // references auth.users.id
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  role: UserRole;
  status: UserStatus;
  locale_pref: ContentLanguage;
  interests: string[];
  telegram_id: number | null;
  onboarded_at: string | null;
  is_verified: boolean;
  has_password: boolean;
  instagram_handle: string | null;
  telegram_handle: string | null;
  created_at: string;
  last_seen_at: string | null;
  // Last @username change (src/lib/actions/profile.ts). Optional: older
  // hand-built Profile literals don't set it. Added 28.10.2026.
  username_changed_at?: string | null;
  // Set when the account was deleted/anonymized (src/server/data/account.ts).
  // Optional: older hand-built Profile literals don't set it. Added 05.12.2026.
  deleted_at?: string | null;
}

// Work type: a normal text work, or a manga/comic (chapters are page images).
export type StoryKind = "text" | "manga";

// One manga/comic page stored on a chapter (chapters.pages jsonb). `url` is an
// /uploads path; w/h/bytes are the stored image's dimensions and size.
export interface MangaPageData {
  url: string;
  w?: number;
  h?: number;
  bytes?: number;
}

export interface Story {
  id: string;
  author_id: string;
  title: string;
  slug: string;
  description: string;
  cover_url: string | null;
  genres: string[];
  language: string;
  age_rating: AgeRating;
  relationship_type: string | null;
  style: string | null;
  status: StoryStatus;
  visibility: StoryVisibility;
  progress_status: StoryProgressStatus;
  announce: string | null;
  view_count: number;
  like_count: number;
  comment_count: number;
  bookmark_count: number;
  chapter_count: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  rejection_reason: string | null;
  deleted_at: string | null;
  is_translation: boolean;
  // Optional: older hand-built Story literals and existing rows default to text.
  kind?: StoryKind;
}

export interface Chapter {
  id: string;
  story_id: string;
  order_index: number;
  title: string;
  content: string;
  word_count: number;
  status: ChapterStatus;
  is_free: boolean;
  view_count: number;
  created_at: string;
  updated_at: string;
  published_at: string | null;
  rejection_reason: string | null;
  comment_count: number;
  // Manga/comic chapters: ordered page images (chapters.pages). Optional —
  // text chapters and older literals omit it.
  pages?: MangaPageData[];
}

export interface Comment {
  id: string;
  chapter_id: string | null;
  story_id: string;
  user_id: string;
  parent_id: string | null;
  text: string;
  like_count: number;
  created_at: string;
  is_spoiler: boolean;
}

export interface Like {
  id: string;
  user_id: string;
  target_type: LikeTargetType;
  target_id: string;
  created_at: string;
}

export interface Bookmark {
  id: string;
  user_id: string;
  story_id: string;
  created_at: string;
}

export interface Follow {
  id: string;
  follower_id: string;
  author_id: string;
  created_at: string;
}

export interface ReadingProgress {
  user_id: string;
  story_id: string;
  chapter_id: string;
  percent: number;
  updated_at: string;
}

export interface ReadingStatusRow {
  user_id: string;
  story_id: string;
  status: ReadingStatus;
  updated_at: string;
}

export interface Tag {
  id: string;
  category: TagCategory;
  label_ru: string;
  label_uz: string;
}

export interface StoryTag {
  story_id: string;
  tag_id: string;
}

export interface Collection {
  id: string;
  owner_id: string;
  owner_type: CollectionOwnerType;
  title: string;
  description: string | null;
  is_featured: boolean;
  is_private: boolean;
  created_at: string;
}

export interface CollectionItem {
  collection_id: string;
  story_id: string;
  position: number;
}

export interface SavedCollection {
  user_id: string;
  collection_id: string;
  created_at: string;
}

export interface Achievement {
  id: string;
  code: string;
  title_ru: string;
  title_uz: string;
  description_ru: string;
  description_uz: string;
  metric: "story_count" | "follower_count" | "total_likes" | "publish_streak_weeks";
  threshold: number;
}

export interface UserAchievement {
  user_id: string;
  achievement_id: string;
  earned_at: string;
}

export interface FeaturedStory {
  story_id: string;
  tier: StoryTopTier;
  featured_at: string;
}

export interface HeroSlide {
  id: string;
  title_ru: string | null;
  title_uz: string | null;
  body_ru: string | null;
  body_uz: string | null;
  image_url: string | null;
  image_url_mobile: string | null;
  cta_label_ru: string | null;
  cta_label_uz: string | null;
  cta_url: string | null;
  created_at: string;
}

export interface Announcement {
  id: string;
  image_url: string | null;
  text_ru: string | null;
  text_uz: string | null;
  link_url: string | null;
  created_at: string;
}

export interface Request {
  id: string;
  target_author_id: string | null;
  from_user_id: string;
  title: string;
  text: string;
  tags: string[];
  status: RequestStatus;
  story_id: string | null;
  created_at: string;
}

export interface RequestResponse {
  id: string;
  request_id: string;
  author_id: string;
  text: string;
  status: RequestResponseStatus;
  story_id: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id: string;
  actor_id: string | null;
  type: NotificationType;
  story_id: string | null;
  chapter_id: string | null;
  comment_id: string | null;
  message: string | null;
  is_read: boolean;
  created_at: string;
  forum_post_id: string | null;
  forum_comment_id: string | null;
}

export interface AdminChatMessage {
  id: string;
  user_id: string;
  sender_id: string;
  is_admin: boolean;
  text: string;
  created_at: string;
}

export interface AdminChatSummary {
  user_id: string;
  last_message_at: string;
  last_message_preview: string;
  last_sender_is_admin: boolean;
  unread_by_admin: boolean;
  unread_by_user: boolean;
}

export interface PlatformSettings {
  id: number; // singleton row, always 1
  guest_free_chapters: number;
  enabled_locales: ContentLanguage[];
  comments_require_approval: boolean;
  new_story_requires_review: boolean;
}
