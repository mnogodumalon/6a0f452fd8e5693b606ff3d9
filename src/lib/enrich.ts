import type { EnrichedBerichteAnalysen, EnrichedKpiErfassung, EnrichedMitarbeiter } from '@/types/enriched';
import type { BerichteAnalysen, KennzahlenKatalog, KpiErfassung, Mitarbeiter, Organisationseinheiten } from '@/types/app';
import { extractRecordId } from '@/services/livingAppsService';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function resolveDisplay(url: unknown, map: Map<string, any>, ...fields: string[]): string {
  if (!url) return '';
  const id = extractRecordId(url);
  if (!id) return '';
  const r = map.get(id);
  if (!r) return '';
  return fields.map(f => String(r.fields[f] ?? '')).join(' ').trim();
}

interface MitarbeiterMaps {
  organisationseinheitenMap: Map<string, Organisationseinheiten>;
}

export function enrichMitarbeiter(
  mitarbeiter: Mitarbeiter[],
  maps: MitarbeiterMaps
): EnrichedMitarbeiter[] {
  return mitarbeiter.map(r => ({
    ...r,
    organisationseinheitName: resolveDisplay(r.fields.organisationseinheit, maps.organisationseinheitenMap, 'name'),
  }));
}

interface KpiErfassungMaps {
  kennzahlenKatalogMap: Map<string, KennzahlenKatalog>;
  organisationseinheitenMap: Map<string, Organisationseinheiten>;
}

export function enrichKpiErfassung(
  kpiErfassung: KpiErfassung[],
  maps: KpiErfassungMaps
): EnrichedKpiErfassung[] {
  return kpiErfassung.map(r => ({
    ...r,
    kennzahlName: resolveDisplay(r.fields.kennzahl, maps.kennzahlenKatalogMap, 'bezeichnung'),
    organisationseinheitName: resolveDisplay(r.fields.organisationseinheit, maps.organisationseinheitenMap, 'name'),
  }));
}

interface BerichteAnalysenMaps {
  organisationseinheitenMap: Map<string, Organisationseinheiten>;
  kennzahlenKatalogMap: Map<string, KennzahlenKatalog>;
}

export function enrichBerichteAnalysen(
  berichteAnalysen: BerichteAnalysen[],
  maps: BerichteAnalysenMaps
): EnrichedBerichteAnalysen[] {
  return berichteAnalysen.map(r => ({
    ...r,
    organisationseinheitName: resolveDisplay(r.fields.organisationseinheit, maps.organisationseinheitenMap, 'name'),
    kennzahlenName: resolveDisplay(r.fields.kennzahlen, maps.kennzahlenKatalogMap, 'bezeichnung'),
  }));
}
