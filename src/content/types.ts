export interface Link {
  label: string;
  url: string;
  handle?: string;
}

export interface Entry {
  id: string;
  /** false = shown only in the film, never on /cv */
  cv?: boolean;
  role: string;
  org: string;
  meta?: string;
  place?: string;
  dates?: string;
  bullets?: string[];
  links?: Link[];
}

export interface Section {
  id: string;
  title: string;
  entries: Entry[];
}

export interface Frame {
  n: number;
  value: string;
  /** passages from Angel's essays: `from` is the essay's title, `text` her words */
  story: { from: string; text: string }[];
  cta?: { label: string; href: string };
}

export interface CV {
  meta: { title: string; description: string; /** the live site's address, for link previews */ url: string; updated: string };
  identity: { name: string; monogram: string; headline: string; location: string };
  contact: { email: string; links: Link[]; cvPdf: string };
  profile: string;
  interests: string;
  sections: Section[];
  skills: { label: string; value: string }[];
  frames: Frame[];
  epilogue: { label: string; line: string };
  info: { draft: boolean; body: string[]; credits: string };
}

export interface RollPhoto {
  id: string;
  file: string;
  width: number;
  height: number;
  alt: string;
  /** the caption: who or where */
  title: string;
  year?: string;
  stock: string;
  camera: string;
  redact?: { x: number; y: number; w: number; h: number; why?: string }[];
}

export interface Roll {
  rebate: string;
  photos: RollPhoto[];
}

export interface RollGenerated {
  widths: number[];
  photos: Record<string, { placeholder: string }>;
}
