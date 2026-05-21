import { useState, useEffect, useMemo } from 'react';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { LivingAppsService, createRecordUrl, extractRecordId } from '@/services/livingAppsService';
import { APP_IDS } from '@/types/app';
import type { Organisationseinheiten, KennzahlenKatalog, KpiErfassung } from '@/types/app';
import {
  IconFileAnalytics,
  IconBuilding,
  IconCalendar,
  IconCheck,
  IconChartLine,
  IconTrendingUp,
  IconTrendingDown,
  IconMinus,
  IconLoader2,
} from '@tabler/icons-react';

// --- Deep-link URL param parsing (HashRouter) ---
function getUrlParams(): URLSearchParams {
  const hash = window.location.hash || '';
  const qIndex = hash.indexOf('?');
  return new URLSearchParams(qIndex >= 0 ? hash.slice(qIndex + 1) : '');
}

export default function BerichtsErstellungPage() {
  // --- URL deep-link params ---
  const urlParams = useMemo(() => getUrlParams(), []);
  const urlOrgId = urlParams.get('orgId') ?? '';
  const urlStep = parseInt(urlParams.get('step') ?? '', 10);

  // --- Wizard state ---
  const [step, setStep] = useState<number>(() => {
    if (urlStep >= 1 && urlStep <= 4) return urlStep;
    return 1;
  });

  // --- Data state ---
  const [orgList, setOrgList] = useState<Organisationseinheiten[]>([]);
  const [kennzahlenList, setKennzahlenList] = useState<KennzahlenKatalog[]>([]);
  const [kpiList, setKpiList] = useState<KpiErfassung[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<Error | null>(null);

  // --- Step 1: selected org ---
  const [selectedOrgId, setSelectedOrgId] = useState<string>(urlOrgId);

  // --- Step 2: report period & title ---
  const [reportTitle, setReportTitle] = useState('');
  const [periodVon, setPeriodVon] = useState('');
  const [periodBis, setPeriodBis] = useState('');
  const [vornameValue, setVornameValue] = useState('');
  const [nachnameValue, setNachnameValue] = useState('');
  const [step2Error, setStep2Error] = useState('');

  // --- Step 3: selected Kennzahlen ---
  const [selectedKennzahlIds, setSelectedKennzahlIds] = useState<Set<string>>(new Set());
  const [kpiSearch, setKpiSearch] = useState('');

  // --- Step 4: summary + save ---
  const [zusammenfassung, setZusammenfassung] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saved, setSaved] = useState(false);

  // --- Fetch all data ---
  const fetchAll = async () => {
    try {
      setLoadError(null);
      setLoading(true);
      const [orgs, kz, kpi] = await Promise.all([
        LivingAppsService.getOrganisationseinheiten(),
        LivingAppsService.getKennzahlenKatalog(),
        LivingAppsService.getKpiErfassung(),
      ]);
      setOrgList(orgs);
      setKennzahlenList(kz);
      setKpiList(kpi);

      // Auto-select from URL param and skip to step 2
      if (urlOrgId && step === 1) {
        const found = orgs.find(o => o.record_id === urlOrgId);
        if (found) {
          setSelectedOrgId(urlOrgId);
          setStep(2);
        }
      }
    } catch (e) {
      setLoadError(e instanceof Error ? e : new Error(String(e)));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Derived: selected org record ---
  const selectedOrg = useMemo(
    () => orgList.find(o => o.record_id === selectedOrgId) ?? null,
    [orgList, selectedOrgId]
  );

  // --- Derived: filtered Kennzahlen for step 3 search ---
  const filteredKennzahlen = useMemo(() => {
    if (!kpiSearch) return kennzahlenList;
    const q = kpiSearch.toLowerCase();
    return kennzahlenList.filter(
      k =>
        (k.fields.bezeichnung ?? '').toLowerCase().includes(q) ||
        (k.fields.kategorie?.label ?? '').toLowerCase().includes(q) ||
        (k.fields.einheit ?? '').toLowerCase().includes(q)
    );
  }, [kennzahlenList, kpiSearch]);

  // --- Helper: get latest KPI value for a Kennzahl + OE ---
  const getLatestKpi = (kennzahlId: string): KpiErfassung | undefined => {
    return kpiList
      .filter(
        k =>
          extractRecordId(k.fields.kennzahl) === kennzahlId &&
          extractRecordId(k.fields.organisationseinheit) === selectedOrgId
      )
      .sort((a, b) => (b.fields.periode ?? '').localeCompare(a.fields.periode ?? ''))
      [0];
  };

  // --- Step 1 handler ---
  const handleOrgSelect = (id: string) => {
    setSelectedOrgId(id);
    setStep(2);
  };

  // --- Step 2 validation & proceed ---
  const handleStep2Next = () => {
    if (!reportTitle.trim()) {
      setStep2Error('Bitte gib einen Titel ein.');
      return;
    }
    if (!periodVon || !periodBis) {
      setStep2Error('Bitte wähle Berichtszeitraum von und bis aus.');
      return;
    }
    if (periodVon > periodBis) {
      setStep2Error('"Von" darf nicht nach "Bis" liegen.');
      return;
    }
    setStep2Error('');
    setStep(3);
  };

  // --- Step 3: toggle Kennzahl selection ---
  const toggleKennzahl = (id: string) => {
    setSelectedKennzahlIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // --- Step 4: save report ---
  const handleSave = async () => {
    setSaving(true);
    setSaveError('');
    try {
      const kennzahlenUrls = Array.from(selectedKennzahlIds).map(id =>
        createRecordUrl(APP_IDS.KENNZAHLEN_KATALOG, id)
      );
      await LivingAppsService.createBerichteAnalysenEntry({
        titel: reportTitle,
        berichtszeitraum_von: periodVon,
        berichtszeitraum_bis: periodBis,
        organisationseinheit: createRecordUrl(APP_IDS.ORGANISATIONSEINHEITEN, selectedOrgId),
        kennzahlen: kennzahlenUrls.length > 0 ? (kennzahlenUrls as unknown as string) : undefined,
        zusammenfassung: zusammenfassung || undefined,
        erstellt_von_vorname: vornameValue || undefined,
        erstellt_von_nachname: nachnameValue || undefined,
      });
      setSaved(true);
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Unbekannter Fehler beim Speichern.');
    } finally {
      setSaving(false);
    }
  };

  // --- Reset wizard ---
  const handleReset = () => {
    setStep(1);
    setSelectedOrgId('');
    setReportTitle('');
    setPeriodVon('');
    setPeriodBis('');
    setVornameValue('');
    setNachnameValue('');
    setSelectedKennzahlIds(new Set());
    setKpiSearch('');
    setZusammenfassung('');
    setSaveError('');
    setSaved(false);
    setStep2Error('');
  };

  // --- Trend indicator ---
  const getTrend = (istwert: number | undefined, zielwert: number | undefined) => {
    if (istwert === undefined || zielwert === undefined) return 'neutral';
    if (istwert >= zielwert) return 'up';
    if (istwert >= zielwert * 0.85) return 'neutral';
    return 'down';
  };

  const selectedKennzahlenList = useMemo(
    () => kennzahlenList.filter(k => selectedKennzahlIds.has(k.record_id)),
    [kennzahlenList, selectedKennzahlIds]
  );

  // --- Success state ---
  if (saved) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <div>
          <a
            href="#/"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-2"
          >
            &larr; Zurück zum Dashboard
          </a>
          <h1 className="text-2xl font-bold tracking-tight">Bericht erstellen</h1>
        </div>
        <div className="flex flex-col items-center justify-center py-16 gap-6">
          <div className="w-16 h-16 rounded-2xl bg-green-100 flex items-center justify-center">
            <IconCheck size={32} className="text-green-600" stroke={2.5} />
          </div>
          <div className="text-center">
            <h2 className="text-xl font-semibold text-foreground mb-2">
              Bericht wurde erfolgreich erstellt
            </h2>
            <p className="text-sm text-muted-foreground max-w-md">
              Der Bericht <span className="font-medium text-foreground">"{reportTitle}"</span> wurde gespeichert
              und ist jetzt verfügbar.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <Button onClick={handleReset} variant="outline">
              Neuen Bericht erstellen
            </Button>
            <a href="#/">
              <Button>Zurück zum Dashboard</Button>
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <IntentWizardShell
      title="Bericht erstellen"
      subtitle="Erstelle einen strukturierten KPI-Bericht für deine Organisationseinheit"
      steps={[
        { label: 'Organisationseinheit' },
        { label: 'Zeitraum & Titel' },
        { label: 'Kennzahlen' },
        { label: 'Speichern' },
      ]}
      currentStep={step}
      onStepChange={setStep}
      loading={loading}
      error={loadError}
      onRetry={fetchAll}
    >
      {/* ─── STEP 1: Organisationseinheit wählen ─── */}
      {step === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-lg font-semibold">Organisationseinheit wählen</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Wähle die Organisationseinheit aus, für die du den Bericht erstellen möchtest.
            </p>
          </div>
          <EntitySelectStep
            items={orgList.map(o => ({
              id: o.record_id,
              title: o.fields.name ?? '(Kein Name)',
              subtitle: [
                o.fields.kuerzel ? `Kürzel: ${o.fields.kuerzel}` : null,
                o.fields.verantwortlicher_vorname || o.fields.verantwortlicher_nachname
                  ? `Verantwortlich: ${[o.fields.verantwortlicher_vorname, o.fields.verantwortlicher_nachname].filter(Boolean).join(' ')}`
                  : null,
              ]
                .filter(Boolean)
                .join(' · '),
              status: o.fields.einheitstyp
                ? { key: o.fields.einheitstyp.key, label: o.fields.einheitstyp.label }
                : undefined,
              icon: <IconBuilding size={20} className="text-primary" />,
            }))}
            onSelect={handleOrgSelect}
            searchPlaceholder="Organisationseinheit suchen..."
            emptyIcon={<IconBuilding size={32} />}
            emptyText="Keine Organisationseinheiten gefunden."
          />
        </div>
      )}

      {/* ─── STEP 2: Berichtszeitraum & Titel ─── */}
      {step === 2 && (
        <div className="space-y-5">
          <div>
            <h2 className="text-lg font-semibold">Berichtszeitraum & Titel</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Definiere den Berichtszeitraum und den Titel des Berichts.
            </p>
          </div>

          {/* OE Context Banner */}
          {selectedOrg && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-primary/5 border border-primary/20">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <IconBuilding size={16} className="text-primary" />
              </div>
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span className="text-sm font-medium text-foreground truncate">
                  {selectedOrg.fields.name}
                </span>
                {selectedOrg.fields.kuerzel && (
                  <span className="text-xs font-mono px-1.5 py-0.5 bg-primary/10 text-primary rounded shrink-0">
                    {selectedOrg.fields.kuerzel}
                  </span>
                )}
                {selectedOrg.fields.einheitstyp && (
                  <StatusBadge
                    statusKey={selectedOrg.fields.einheitstyp.key}
                    label={selectedOrg.fields.einheitstyp.label}
                  />
                )}
              </div>
            </div>
          )}

          <div className="space-y-4">
            {/* Titel */}
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-foreground">
                Titel <span className="text-destructive">*</span>
              </label>
              <Input
                placeholder="z. B. Q1 2026 – Quartalsbericht Vertrieb"
                value={reportTitle}
                onChange={e => setReportTitle(e.target.value)}
              />
            </div>

            {/* Zeitraum */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">
                  Zeitraum von <span className="text-destructive">*</span>
                </label>
                <div className="relative">
                  <IconCalendar
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                  />
                  <Input
                    type="date"
                    className="pl-9"
                    value={periodVon}
                    onChange={e => setPeriodVon(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">
                  Zeitraum bis <span className="text-destructive">*</span>
                </label>
                <div className="relative">
                  <IconCalendar
                    size={15}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                  />
                  <Input
                    type="date"
                    className="pl-9"
                    value={periodBis}
                    onChange={e => setPeriodBis(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* Erstellt von */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">Vorname (Ersteller)</label>
                <Input
                  placeholder="z. B. Anna"
                  value={vornameValue}
                  onChange={e => setVornameValue(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-foreground">Nachname (Ersteller)</label>
                <Input
                  placeholder="z. B. Müller"
                  value={nachnameValue}
                  onChange={e => setNachnameValue(e.target.value)}
                />
              </div>
            </div>
          </div>

          {step2Error && (
            <p className="text-sm text-destructive">{step2Error}</p>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button variant="outline" onClick={() => setStep(1)}>
              Zurück
            </Button>
            <Button onClick={handleStep2Next} className="sm:flex-1">
              Weiter zu Kennzahlen
            </Button>
          </div>
        </div>
      )}

      {/* ─── STEP 3: Kennzahlen auswählen & Vorschau ─── */}
      {step === 3 && (
        <div className="space-y-5">
          <div>
            <h2 className="text-lg font-semibold">Kennzahlen auswählen</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Wähle die KPIs aus, die in deinem Bericht erscheinen sollen.
            </p>
          </div>

          {/* OE Context Banner */}
          {selectedOrg && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-primary/5 border border-primary/20">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <IconBuilding size={16} className="text-primary" />
              </div>
              <span className="text-sm font-medium text-foreground truncate min-w-0">
                {selectedOrg.fields.name}
              </span>
              {selectedOrg.fields.kuerzel && (
                <span className="text-xs font-mono px-1.5 py-0.5 bg-primary/10 text-primary rounded shrink-0">
                  {selectedOrg.fields.kuerzel}
                </span>
              )}
              <span className="ml-auto text-xs font-medium text-primary shrink-0">
                {selectedKennzahlIds.size} ausgewählt
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* LEFT: Kennzahlen Auswahl */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">Verfügbare Kennzahlen</h3>
                <span className="text-xs text-muted-foreground">
                  {selectedKennzahlIds.size} / {kennzahlenList.length}
                </span>
              </div>

              {/* Suche */}
              <div className="relative">
                <IconChartLine
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
                />
                <Input
                  placeholder="Kennzahl suchen..."
                  value={kpiSearch}
                  onChange={e => setKpiSearch(e.target.value)}
                  className="pl-9"
                />
              </div>

              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {filteredKennzahlen.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    Keine Kennzahlen gefunden.
                  </p>
                ) : (
                  filteredKennzahlen.map(k => {
                    const selected = selectedKennzahlIds.has(k.record_id);
                    return (
                      <button
                        key={k.record_id}
                        onClick={() => toggleKennzahl(k.record_id)}
                        className={`w-full text-left flex items-start gap-3 p-3 rounded-xl border transition-colors ${
                          selected
                            ? 'bg-primary/5 border-primary/40'
                            : 'bg-card border-border hover:bg-accent'
                        }`}
                      >
                        <div
                          className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                            selected
                              ? 'bg-primary border-primary'
                              : 'border-muted-foreground/40'
                          }`}
                        >
                          {selected && <IconCheck size={12} className="text-primary-foreground" stroke={3} />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-foreground truncate">
                            {k.fields.bezeichnung ?? '(Kein Name)'}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            {k.fields.kategorie && (
                              <span className="text-xs text-muted-foreground">
                                {k.fields.kategorie.label}
                              </span>
                            )}
                            {k.fields.einheit && (
                              <span className="text-xs font-mono px-1.5 py-0.5 bg-secondary text-muted-foreground rounded">
                                {k.fields.einheit}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* RIGHT: Live-Vorschau */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Live-Vorschau</h3>
              {selectedKennzahlIds.size === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center border-2 border-dashed border-border rounded-xl">
                  <IconChartLine size={32} className="text-muted-foreground/40 mb-2" />
                  <p className="text-sm text-muted-foreground">
                    Wähle mindestens eine Kennzahl aus, um die Vorschau zu sehen.
                  </p>
                </div>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {selectedKennzahlenList.map(k => {
                    const latestKpi = getLatestKpi(k.record_id);
                    const trend = getTrend(latestKpi?.fields.istwert, k.fields.zielwert);
                    return (
                      <div
                        key={k.record_id}
                        className="p-3 rounded-xl border bg-card space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">
                              {k.fields.bezeichnung ?? '(Kein Name)'}
                            </p>
                            {k.fields.kategorie && (
                              <p className="text-xs text-muted-foreground">
                                {k.fields.kategorie.label}
                              </p>
                            )}
                          </div>
                          <div className="shrink-0">
                            {trend === 'up' && (
                              <div className="w-7 h-7 rounded-lg bg-green-100 flex items-center justify-center">
                                <IconTrendingUp size={15} className="text-green-600" />
                              </div>
                            )}
                            {trend === 'down' && (
                              <div className="w-7 h-7 rounded-lg bg-red-100 flex items-center justify-center">
                                <IconTrendingDown size={15} className="text-red-600" />
                              </div>
                            )}
                            {trend === 'neutral' && (
                              <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center">
                                <IconMinus size={15} className="text-amber-600" />
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs">
                          <div className="bg-secondary rounded-lg p-2">
                            <p className="text-muted-foreground mb-0.5">Istwert</p>
                            <p className="font-semibold text-foreground">
                              {latestKpi?.fields.istwert !== undefined
                                ? `${latestKpi.fields.istwert}${k.fields.einheit ? ` ${k.fields.einheit}` : ''}`
                                : '—'}
                            </p>
                          </div>
                          <div className="bg-secondary rounded-lg p-2">
                            <p className="text-muted-foreground mb-0.5">Zielwert</p>
                            <p className="font-semibold text-foreground">
                              {k.fields.zielwert !== undefined
                                ? `${k.fields.zielwert}${k.fields.einheit ? ` ${k.fields.einheit}` : ''}`
                                : '—'}
                            </p>
                          </div>
                        </div>
                        {latestKpi?.fields.periode && (
                          <p className="text-xs text-muted-foreground">
                            Letzte Erfassung: {latestKpi.fields.periode.slice(0, 10)}
                          </p>
                        )}
                        {!latestKpi && (
                          <p className="text-xs text-muted-foreground italic">
                            Noch keine Erfassung für diese OE vorhanden.
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {selectedKennzahlIds.size === 0 && (
            <p className="text-sm text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Bitte wähle mindestens eine Kennzahl aus.
            </p>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button variant="outline" onClick={() => setStep(2)}>
              Zurück
            </Button>
            <Button
              onClick={() => setStep(4)}
              disabled={selectedKennzahlIds.size === 0}
              className="sm:flex-1"
            >
              Weiter zur Zusammenfassung
            </Button>
          </div>
        </div>
      )}

      {/* ─── STEP 4: Zusammenfassung & Speichern ─── */}
      {step === 4 && (
        <div className="space-y-5">
          <div>
            <h2 className="text-lg font-semibold">Zusammenfassung & Speichern</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Überprüfe deinen Bericht und füge optional eine Zusammenfassung hinzu.
            </p>
          </div>

          {/* Zusammenfassung */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-foreground">
              Zusammenfassung <span className="text-muted-foreground font-normal">(optional)</span>
            </label>
            <Textarea
              placeholder="Kurze Beschreibung oder Analyse der Berichtsergebnisse..."
              value={zusammenfassung}
              onChange={e => setZusammenfassung(e.target.value)}
              rows={4}
            />
          </div>

          {/* Report Summary Card */}
          <div className="rounded-2xl border bg-card overflow-hidden">
            <div className="flex items-center gap-3 px-4 py-3 border-b bg-secondary/50">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <IconFileAnalytics size={16} className="text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground truncate">{reportTitle}</p>
                <p className="text-xs text-muted-foreground">Berichtsvorschau</p>
              </div>
            </div>

            <div className="p-4 space-y-3">
              {/* OE + Zeitraum */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-0.5">
                  <p className="text-xs text-muted-foreground">Organisationseinheit</p>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-sm font-medium text-foreground">
                      {selectedOrg?.fields.name ?? '—'}
                    </p>
                    {selectedOrg?.fields.kuerzel && (
                      <span className="text-xs font-mono px-1.5 py-0.5 bg-secondary text-muted-foreground rounded">
                        {selectedOrg.fields.kuerzel}
                      </span>
                    )}
                  </div>
                </div>
                <div className="space-y-0.5">
                  <p className="text-xs text-muted-foreground">Berichtszeitraum</p>
                  <p className="text-sm font-medium text-foreground">
                    {periodVon || '—'} – {periodBis || '—'}
                  </p>
                </div>
              </div>

              {/* Erstellt von */}
              {(vornameValue || nachnameValue) && (
                <div className="space-y-0.5">
                  <p className="text-xs text-muted-foreground">Erstellt von</p>
                  <p className="text-sm font-medium text-foreground">
                    {[vornameValue, nachnameValue].filter(Boolean).join(' ')}
                  </p>
                </div>
              )}

              {/* Kennzahlen */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <p className="text-xs text-muted-foreground">Kennzahlen</p>
                  <span className="text-xs font-medium px-1.5 py-0.5 bg-primary/10 text-primary rounded">
                    {selectedKennzahlIds.size}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left font-medium text-muted-foreground pb-1.5 pr-3">
                          Bezeichnung
                        </th>
                        <th className="text-left font-medium text-muted-foreground pb-1.5 pr-3">
                          Kategorie
                        </th>
                        <th className="text-right font-medium text-muted-foreground pb-1.5">
                          Istwert
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedKennzahlenList.map(k => {
                        const latestKpi = getLatestKpi(k.record_id);
                        const trend = getTrend(latestKpi?.fields.istwert, k.fields.zielwert);
                        return (
                          <tr key={k.record_id} className="border-b last:border-0">
                            <td className="py-1.5 pr-3 font-medium text-foreground">
                              {k.fields.bezeichnung ?? '—'}
                            </td>
                            <td className="py-1.5 pr-3 text-muted-foreground">
                              {k.fields.kategorie?.label ?? '—'}
                            </td>
                            <td className="py-1.5 text-right">
                              <div className="flex items-center justify-end gap-1">
                                {trend === 'up' && (
                                  <IconTrendingUp size={12} className="text-green-600 shrink-0" />
                                )}
                                {trend === 'down' && (
                                  <IconTrendingDown size={12} className="text-red-600 shrink-0" />
                                )}
                                {trend === 'neutral' && (
                                  <IconMinus size={12} className="text-amber-600 shrink-0" />
                                )}
                                <span className="font-medium text-foreground">
                                  {latestKpi?.fields.istwert !== undefined
                                    ? `${latestKpi.fields.istwert}${k.fields.einheit ? ` ${k.fields.einheit}` : ''}`
                                    : '—'}
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          {saveError && (
            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20">
              <p className="text-sm text-destructive">{saveError}</p>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <Button variant="outline" onClick={() => setStep(3)} disabled={saving}>
              Zurück
            </Button>
            <Button onClick={handleSave} disabled={saving} className="sm:flex-1">
              {saving ? (
                <>
                  <IconLoader2 size={16} className="mr-2 animate-spin" />
                  Bericht wird erstellt…
                </>
              ) : (
                'Bericht erstellen'
              )}
            </Button>
          </div>
        </div>
      )}
    </IntentWizardShell>
  );
}
