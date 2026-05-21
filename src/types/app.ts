// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export type AttachmentType = 'file' | 'note' | 'url' | 'json';
export interface Attachment {
  id: string;
  type: AttachmentType;
  label: string | null;
  value: string | null;
  active: boolean;
  createdat?: string | null;
  updatedat?: string | null;
}

export interface AttachmentInput {
  type: AttachmentType;
  label?: string;
  value: string;
  active?: boolean;
}

export interface Organisationseinheiten {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    name?: string;
    kuerzel?: string;
    einheitstyp?: LookupValue;
    verantwortlicher_vorname?: string;
    verantwortlicher_nachname?: string;
    beschreibung?: string;
  };
}

export interface Mitarbeiter {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    nachname?: string;
    email?: string;
    telefon?: string;
    position?: string;
    eintrittsdatum?: string; // Format: YYYY-MM-DD oder ISO String
    vorname?: string;
    organisationseinheit?: string; // applookup -> URL zu 'Organisationseinheiten' Record
  };
}

export interface KennzahlenKatalog {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    bezeichnung?: string;
    kategorie?: LookupValue;
    einheit?: string;
    zielwert?: number;
    messfrequenz?: LookupValue;
    kpi_beschreibung?: string;
  };
}

export interface KpiErfassung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    kennzahl?: string; // applookup -> URL zu 'KennzahlenKatalog' Record
    organisationseinheit?: string; // applookup -> URL zu 'Organisationseinheiten' Record
    periode?: string; // Format: YYYY-MM-DD oder ISO String
    istwert?: number;
    vorjahreswert?: number;
    datenquelle?: LookupValue;
    kommentar?: string;
    beleg?: string;
  };
}

export interface BerichteAnalysen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    titel?: string;
    berichtszeitraum_von?: string; // Format: YYYY-MM-DD oder ISO String
    berichtszeitraum_bis?: string; // Format: YYYY-MM-DD oder ISO String
    organisationseinheit?: string; // applookup -> URL zu 'Organisationseinheiten' Record
    kennzahlen?: string;
    zusammenfassung?: string;
    erstellt_von_vorname?: string;
    erstellt_von_nachname?: string;
    berichtsdokument?: string;
  };
}

export const APP_IDS = {
  ORGANISATIONSEINHEITEN: '6a0f4507f59ba0dfb49298d1',
  MITARBEITER: '6a0f450c3c05259890c908c5',
  KENNZAHLEN_KATALOG: '6a0f450d52ee46a9b2fa58c1',
  KPI_ERFASSUNG: '6a0f450dcbf9622a5ec5a7be',
  BERICHTE_ANALYSEN: '6a0f450ebfd6f496a83ec898',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'organisationseinheiten': {
    einheitstyp: [{ key: "abteilung", label: "Abteilung" }, { key: "team", label: "Team" }, { key: "geschaeftsbereich", label: "Geschäftsbereich" }, { key: "standort", label: "Standort" }, { key: "sonstige", label: "Sonstige" }],
  },
  'kennzahlen_katalog': {
    kategorie: [{ key: "finanzen", label: "Finanzen" }, { key: "vertrieb", label: "Vertrieb" }, { key: "personal", label: "Personal" }, { key: "produktion", label: "Produktion" }, { key: "qualitaet", label: "Qualität" }, { key: "kundenzufriedenheit", label: "Kundenzufriedenheit" }, { key: "sonstige", label: "Sonstige" }],
    messfrequenz: [{ key: "taeglich", label: "Täglich" }, { key: "woechentlich", label: "Wöchentlich" }, { key: "monatlich", label: "Monatlich" }, { key: "quartalsweise", label: "Quartalsweise" }, { key: "jaehrlich", label: "Jährlich" }],
  },
  'kpi_erfassung': {
    datenquelle: [{ key: "excel", label: "Excel" }, { key: "word", label: "Word" }, { key: "pdf", label: "PDF" }, { key: "manuell", label: "Manuelle Eingabe" }, { key: "sonstige", label: "Sonstige" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'organisationseinheiten': {
    'name': 'string/text',
    'kuerzel': 'string/text',
    'einheitstyp': 'lookup/select',
    'verantwortlicher_vorname': 'string/text',
    'verantwortlicher_nachname': 'string/text',
    'beschreibung': 'string/textarea',
  },
  'mitarbeiter': {
    'nachname': 'string/text',
    'email': 'string/email',
    'telefon': 'string/tel',
    'position': 'string/text',
    'eintrittsdatum': 'date/date',
    'vorname': 'string/text',
    'organisationseinheit': 'applookup/select',
  },
  'kennzahlen_katalog': {
    'bezeichnung': 'string/text',
    'kategorie': 'lookup/select',
    'einheit': 'string/text',
    'zielwert': 'number',
    'messfrequenz': 'lookup/select',
    'kpi_beschreibung': 'string/textarea',
  },
  'kpi_erfassung': {
    'kennzahl': 'applookup/select',
    'organisationseinheit': 'applookup/select',
    'periode': 'date/date',
    'istwert': 'number',
    'vorjahreswert': 'number',
    'datenquelle': 'lookup/select',
    'kommentar': 'string/textarea',
    'beleg': 'file',
  },
  'berichte_&_analysen': {
    'titel': 'string/text',
    'berichtszeitraum_von': 'date/date',
    'berichtszeitraum_bis': 'date/date',
    'organisationseinheit': 'applookup/select',
    'kennzahlen': 'multipleapplookup/select',
    'zusammenfassung': 'string/textarea',
    'erstellt_von_vorname': 'string/text',
    'erstellt_von_nachname': 'string/text',
    'berichtsdokument': 'file',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreateOrganisationseinheiten = StripLookup<Organisationseinheiten['fields']>;
export type CreateMitarbeiter = StripLookup<Mitarbeiter['fields']>;
export type CreateKennzahlenKatalog = StripLookup<KennzahlenKatalog['fields']>;
export type CreateKpiErfassung = StripLookup<KpiErfassung['fields']>;
export type CreateBerichteAnalysen = StripLookup<BerichteAnalysen['fields']>;