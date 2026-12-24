/**
 * Project framing, bible and client-work records (schema v57). All optional on
 * `Project`: a production that never opens these workspaces stores none of it.
 * Images and files are asset-store references, never inline data.
 */

/** Changes wording and defaults only. Every project keeps every workspace. */
export type ProjectType = 'fiction' | 'brand' | 'documentary' | 'event' | 'social' | 'music_video';

export interface ClientApproval { by: string; date: string; note?: string }

export interface ProjectBrief {
  client?: string;
  contactName?: string;
  contactPersonId?: string;
  goal?: string;
  audience?: string;
  keyMessage?: string;
  concept?: string;
  deliveryDate?: string;
  brandColors?: string[];
  /** Set when the client approved the concept; cleared if the concept changes. */
  approval?: ClientApproval;
}

/** Bible notes about a script character, kept apart from the derived catalogue. */
export interface CharacterProfile {
  characterId: string;
  age?: string;
  description?: string;
  backstory?: string;
  arc?: string;
  imageIds?: string[];
}

export interface WorldNote { id: string; title: string; body: string }

export interface ReferenceLink { id: string; title: string; url: string; note?: string }

export interface InterviewQuestion {
  id: string;
  /** Section heading the question sits under, e.g. "The beginning". */
  section?: string;
  text: string;
  followUp?: boolean;
  mustAsk?: boolean;
  asked?: boolean;
  goodAnswer?: boolean;
  answer?: string;
  /** Where the answer is on the footage, e.g. "01:12:30" or "card B, clip 14". */
  timecode?: string;
}

export interface Interview {
  id: string;
  name: string;
  role?: string;
  onCameraId?: string;
  questions: InterviewQuestion[];
}

export type ReleaseStatus = 'missing' | 'requested' | 'signed' | 'notice' | 'not_needed';

export interface OnCameraPerson {
  id: string;
  name: string;
  role?: string;
  organisation?: string;
  personId?: string;
  isGroup?: boolean;
  release: ReleaseStatus;
  signedOn?: string;
  releaseAssetId?: string;
  note?: string;
}

export interface ReleaseForm { name: string; assetId: string }

export type DeliverableStatus = 'todo' | 'editing' | 'review' | 'approved' | 'delivered';

export interface Deliverable {
  id: string;
  title: string;
  aspect?: string;
  durationSeconds?: number;
  version?: string;
  status: DeliverableStatus;
  dueDate?: string;
  notes?: string;
}
