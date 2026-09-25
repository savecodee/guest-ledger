export type EntryStatus = "pending" | "published" | "held";
export type NoteTag = "thanks" | "visit" | "farewell";

export type PublicEntry = {
  id: string;
  authorName: string;
  place: string | null;
  body: string;
  createdAt: string;
  tag: NoteTag | null;
  hostReply: string | null;
};

export type DeskEntry = PublicEntry & { status: EntryStatus };

export type Cover = {
  houseName: string | null;
  welcome: string | null;
};

export type BookSnapshot = {
  entries: PublicEntry[];
  publishedCount: number;
  pendingCount: number;
  hostClaimed: boolean;
  cover: Cover;
};

export type FailCode =
  | "NAME"
  | "PLACE"
  | "BODY"
  | "CONTACT"
  | "RATE"
  | "DUPLICATE"
  | "KEY"
  | "BAD_KEY"
  | "TAKEN"
  | "UNCLAIMED"
  | "NOT_FOUND"
  | "INVALID"
  | "COVER";

export type Ok<T> = { ok: true } & T;
export type Err = { ok: false; code: FailCode };
export type Result<T> = Ok<T> | Err;
