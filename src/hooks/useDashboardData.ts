import { useState, useEffect, useMemo, useCallback } from 'react';
import type { Organisationseinheiten, Mitarbeiter, KennzahlenKatalog, KpiErfassung, BerichteAnalysen } from '@/types/app';
import { LivingAppsService } from '@/services/livingAppsService';

export function useDashboardData() {
  const [organisationseinheiten, setOrganisationseinheiten] = useState<Organisationseinheiten[]>([]);
  const [mitarbeiter, setMitarbeiter] = useState<Mitarbeiter[]>([]);
  const [kennzahlenKatalog, setKennzahlenKatalog] = useState<KennzahlenKatalog[]>([]);
  const [kpiErfassung, setKpiErfassung] = useState<KpiErfassung[]>([]);
  const [berichteAnalysen, setBerichteAnalysen] = useState<BerichteAnalysen[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [organisationseinheitenData, mitarbeiterData, kennzahlenKatalogData, kpiErfassungData, berichteAnalysenData] = await Promise.all([
        LivingAppsService.getOrganisationseinheiten(),
        LivingAppsService.getMitarbeiter(),
        LivingAppsService.getKennzahlenKatalog(),
        LivingAppsService.getKpiErfassung(),
        LivingAppsService.getBerichteAnalysen(),
      ]);
      setOrganisationseinheiten(organisationseinheitenData);
      setMitarbeiter(mitarbeiterData);
      setKennzahlenKatalog(kennzahlenKatalogData);
      setKpiErfassung(kpiErfassungData);
      setBerichteAnalysen(berichteAnalysenData);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Silent background refresh (no loading state change → no flicker)
  useEffect(() => {
    async function silentRefresh() {
      try {
        const [organisationseinheitenData, mitarbeiterData, kennzahlenKatalogData, kpiErfassungData, berichteAnalysenData] = await Promise.all([
          LivingAppsService.getOrganisationseinheiten(),
          LivingAppsService.getMitarbeiter(),
          LivingAppsService.getKennzahlenKatalog(),
          LivingAppsService.getKpiErfassung(),
          LivingAppsService.getBerichteAnalysen(),
        ]);
        setOrganisationseinheiten(organisationseinheitenData);
        setMitarbeiter(mitarbeiterData);
        setKennzahlenKatalog(kennzahlenKatalogData);
        setKpiErfassung(kpiErfassungData);
        setBerichteAnalysen(berichteAnalysenData);
      } catch {
        // silently ignore — stale data is better than no data
      }
    }
    function handleRefresh() { void silentRefresh(); }
    window.addEventListener('dashboard-refresh', handleRefresh);
    return () => window.removeEventListener('dashboard-refresh', handleRefresh);
  }, []);

  const organisationseinheitenMap = useMemo(() => {
    const m = new Map<string, Organisationseinheiten>();
    organisationseinheiten.forEach(r => m.set(r.record_id, r));
    return m;
  }, [organisationseinheiten]);

  const kennzahlenKatalogMap = useMemo(() => {
    const m = new Map<string, KennzahlenKatalog>();
    kennzahlenKatalog.forEach(r => m.set(r.record_id, r));
    return m;
  }, [kennzahlenKatalog]);

  return { organisationseinheiten, setOrganisationseinheiten, mitarbeiter, setMitarbeiter, kennzahlenKatalog, setKennzahlenKatalog, kpiErfassung, setKpiErfassung, berichteAnalysen, setBerichteAnalysen, loading, error, fetchAll, organisationseinheitenMap, kennzahlenKatalogMap };
}