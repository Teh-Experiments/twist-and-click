/** The small picture of a skin on its card, as CSS values. */
export interface SkinPreview {
  /** Stage, button, page and three pastels in light, then the same in dark. */
  stage: string;
  brand: string;
  page: string;
  pastels: string[];
  dark_stage: string;
  dark_page: string;
  dark_brand: string;
  /** The font of titles, for the sample text. */
  font: string;
  /** Titles in capitals. */
  upper: boolean;
  /** Corner of the button. */
  corner: string;
}

/** An installed skin: the colours, fonts and corners of the whole app (docs/en/skins.md). */
export interface Skin {
  id: string;
  /** A proper name, not translated. */
  name: string;
  description: string | null;
  /** Its styles, made by the API from its skin.json; empty for the default look. */
  css: string;
  /** Added by the school, so it can be taken off again. */
  removable: boolean;
  preview: SkinPreview;
}

export interface SkinList {
  data: Skin[];
  /** Folders copied to the server by hand that cannot be used, and why. */
  problems: { folder: string; problem: string }[];
  /** Whether this hosting can open ZIP files. */
  can_import: boolean;
}
