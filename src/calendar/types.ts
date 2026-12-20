export type PostKind = 'reel' | 'carousel' | 'other';
export type PostStatus = 'idea' | 'ready' | 'posted';

/** One planned post. Dates and times are the user's own, without a time zone. */
export interface PlannedPost {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM, 24 hour */
  time?: string;
  kind: PostKind;
  title: string;
  caption: string;
  status: PostStatus;
  reelId?: string;
  /** The project whose carousel is posted. */
  projectId?: string;
}

/** What a reel or carousel hands over when it is added to the calendar. */
export type PostDraft = Partial<Omit<PlannedPost, 'id'>>;
