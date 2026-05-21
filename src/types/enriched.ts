import type { BerichteAnalysen, KpiErfassung, Mitarbeiter } from './app';

export type EnrichedMitarbeiter = Mitarbeiter & {
  organisationseinheitName: string;
};

export type EnrichedKpiErfassung = KpiErfassung & {
  kennzahlName: string;
  organisationseinheitName: string;
};

export type EnrichedBerichteAnalysen = BerichteAnalysen & {
  organisationseinheitName: string;
  kennzahlenName: string;
};
