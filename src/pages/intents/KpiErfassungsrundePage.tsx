import { useState, useEffect, useMemo } from 'react';
import type { Organisationseinheiten, KennzahlenKatalog, KpiErfassung } from '@/types/app';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService, createRecordUrl, extractRecordId } from '@/services/livingAppsService';
import { IntentWizardShell } from '@/components/IntentWizardShell';
import { EntitySelectStep } from '@/components/EntitySelectStep';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { IconBuilding, IconCalendar, IconChartBar, IconCheck, IconLoader2, IconAlertCircle } from '@tabler/icons-react';

// ---- Types ----

interface KpiEntry {
  kennzahlId: string;
  istwert: string;
  vorjahreswert: string;
  datenquelle: string;
  kommentar: string;
}

// ---- Deep-link URL param helpers ----

function getUrlParams(): { orgId: string | null; step: number | null } {
  const hash = window.location.hash;
  const qIdx = hash.indexOf('?');
  const search = qIdx !== -1 ? hash.slice(qIdx + 1) : '';
  const params = new URLSearchParams(search);
  const orgId = params.get('orgId');
  const stepRaw = params.get('step');
  const step = stepRaw ? parseInt(stepRaw, 10) : null;
  return { orgId, step: step && !isNaN(step) ? step : null };
}

const DATENQUELLE_OPTIONS = LOOKUP_OPTIONS['kpi_erfassung']?.['datenquelle'] ?? [];

const WIZARD_STEPS = [
  { label: 'Organisationseinheit' },
  { label: 'Periode' },
  { label: 'KPI-Werte' },
  { label: 'Zusammenfassung' },
];

// ---- Helper ----

function formatMonthDisplay(yyyyMm: string): string {
  if (!yyyyMm) return '';
  const [year, month] = yyyyMm.split('-');
  const monthNames = [
    'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
    'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
  ];
  const idx = parseInt(month, 10) - 1;
  return `${monthNames[idx] ?? month} ${year}`;
}

// ---- Main Component ----

export default function KpiErfassungsrundePage() {
  // URL-param driven initial state
  const urlParams = useMemo(() => getUrlParams(), []);

  // Data state
  const [organisationseinheiten, setOrganisationseinheiten] = useState<Organisationseinheiten[]>([]);
  const [kennzahlenKatalog, setKennzahlenKatalog] = useState<KennzahlenKatalog[]>([]);
  const [kpiErfassung, setKpiErfassung] = useState<KpiErfassung[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  // Wizard state
  const [step, setStep] = useState<number>(1);
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>(''); // YYYY-MM
  const [kpiEntries, setKpiEntries] = useState<Record<string, KpiEntry>>({});
  const [saving, setSaving] = useState(false);
  const [savedCount, setSavedCount] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Load data on mount
  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setError(null);
      try {
        const [oeData, kkData, kpiData] = await Promise.all([
          LivingAppsService.getOrganisationseinheiten(),
          LivingAppsService.getKennzahlenKatalog(),
          LivingAppsService.getKpiErfassung(),
        ]);
        setOrganisationseinheiten(oeData);
        setKennzahlenKatalog(kkData);
        setKpiErfassung(kpiData);

        // Deep-link: if orgId provided, auto-select and skip to step 2
        if (urlParams.orgId) {
          const exists = oeData.find(oe => oe.record_id === urlParams.orgId);
          if (exists) {
            setSelectedOrgId(urlParams.orgId);
            const targetStep = urlParams.step && urlParams.step > 1 ? urlParams.step : 2;
            setStep(targetStep);
          }
        } else if (urlParams.step && urlParams.step > 1) {
          setStep(urlParams.step);
        }
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Fehler beim Laden der Daten'));
      } finally {
        setLoading(false);
      }
    }
    void loadData();
  }, [urlParams.orgId, urlParams.step]);

  // Initialize KPI entries when Kennzahlen are available or step changes to 3
  useEffect(() => {
    if (step === 3 && kennzahlenKatalog.length > 0) {
      setKpiEntries(prev => {
        const next: Record<string, KpiEntry> = { ...prev };
        kennzahlenKatalog.forEach(kk => {
          if (!next[kk.record_id]) {
            next[kk.record_id] = {
              kennzahlId: kk.record_id,
              istwert: '',
              vorjahreswert: '',
              datenquelle: '',
              kommentar: '',
            };
          }
        });
        return next;
      });
    }
  }, [step, kennzahlenKatalog]);

  // Derived
  const selectedOrg = useMemo(
    () => organisationseinheiten.find(oe => oe.record_id === selectedOrgId) ?? null,
    [organisationseinheiten, selectedOrgId]
  );

  const periodeString = useMemo(() => {
    if (!selectedMonth) return '';
    return `${selectedMonth}-01`;
  }, [selectedMonth]);

  const existingForPeriod = useMemo(() => {
    if (!selectedOrgId || !periodeString) return [];
    return kpiErfassung.filter(k => {
      const orgId = extractRecordId(k.fields.organisationseinheit);
      const periode = k.fields.periode?.slice(0, 7);
      return orgId === selectedOrgId && periode === selectedMonth;
    });
  }, [kpiErfassung, selectedOrgId, periodeString, selectedMonth]);

  const filledCount = useMemo(() => {
    return Object.values(kpiEntries).filter(e => e.istwert.trim() !== '').length;
  }, [kpiEntries]);

  const entriesToSave = useMemo(() => {
    return Object.values(kpiEntries).filter(e => e.istwert.trim() !== '');
  }, [kpiEntries]);

  // ---- Handlers ----

  function handleOrgSelect(id: string) {
    setSelectedOrgId(id);
    setStep(2);
  }

  function handleKpiFieldChange(kennzahlId: string, field: keyof Omit<KpiEntry, 'kennzahlId'>, value: string) {
    setKpiEntries(prev => ({
      ...prev,
      [kennzahlId]: { ...prev[kennzahlId], [field]: value },
    }));
  }

  async function handleSave() {
    if (entriesToSave.length === 0 || !selectedOrgId || !periodeString) return;
    setSaving(true);
    setSaveError(null);
    try {
      await Promise.all(
        entriesToSave.map(entry => {
          const istwertNum = parseFloat(entry.istwert);
          const vorjahreswertNum = entry.vorjahreswert.trim() !== '' ? parseFloat(entry.vorjahreswert) : undefined;
          return LivingAppsService.createKpiErfassungEntry({
            kennzahl: createRecordUrl(APP_IDS.KENNZAHLEN_KATALOG, entry.kennzahlId),
            organisationseinheit: createRecordUrl(APP_IDS.ORGANISATIONSEINHEITEN, selectedOrgId),
            periode: periodeString,
            istwert: istwertNum,
            vorjahreswert: vorjahreswertNum,
            datenquelle: entry.datenquelle !== '' ? entry.datenquelle : undefined,
            kommentar: entry.kommentar.trim() !== '' ? entry.kommentar.trim() : undefined,
          });
        })
      );
      setSavedCount(entriesToSave.length);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unbekannter Fehler beim Speichern');
    } finally {
      setSaving(false);
    }
  }

  function handleReset() {
    setSelectedOrgId(null);
    setSelectedMonth('');
    setKpiEntries({});
    setSavedCount(null);
    setSaveError(null);
    setStep(1);
  }

  // ---- Render ----

  return (
    <IntentWizardShell
      title="KPI-Erfassungsrunde"
      subtitle="Istwerte für alle Kennzahlen einer Organisationseinheit erfassen"
      steps={WIZARD_STEPS}
      currentStep={step}
      onStepChange={setStep}
      loading={loading}
      error={error}
      onRetry={() => window.location.reload()}
    >
      {/* ---- Step 1: Organisationseinheit wählen ---- */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-secondary/50 border">
            <p className="text-sm text-muted-foreground">
              Wähle die Organisationseinheit, für die du KPI-Werte erfassen möchtest.
            </p>
          </div>
          <EntitySelectStep
            items={organisationseinheiten.map(oe => ({
              id: oe.record_id,
              title: oe.fields.name ?? '(Kein Name)',
              subtitle: oe.fields.kuerzel
                ? `${oe.fields.kuerzel}${oe.fields.verantwortlicher_vorname ? ` · ${oe.fields.verantwortlicher_vorname} ${oe.fields.verantwortlicher_nachname ?? ''}` : ''}`
                : undefined,
              status: oe.fields.einheitstyp
                ? { key: oe.fields.einheitstyp.key, label: oe.fields.einheitstyp.label }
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

      {/* ---- Step 2: Periode wählen ---- */}
      {step === 2 && selectedOrg && (
        <div className="space-y-5">
          {/* Selected OE banner */}
          <div className="flex items-center gap-3 p-4 rounded-xl border bg-card">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
              <IconBuilding size={20} className="text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-muted-foreground mb-0.5">Organisationseinheit</p>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-sm truncate">{selectedOrg.fields.name}</span>
                {selectedOrg.fields.kuerzel && (
                  <span className="text-xs font-mono bg-muted px-2 py-0.5 rounded">{selectedOrg.fields.kuerzel}</span>
                )}
                {selectedOrg.fields.einheitstyp && (
                  <StatusBadge
                    statusKey={selectedOrg.fields.einheitstyp.key}
                    label={selectedOrg.fields.einheitstyp.label}
                  />
                )}
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setStep(1)} className="shrink-0 text-muted-foreground">
              Ändern
            </Button>
          </div>

          {/* Month picker */}
          <div className="rounded-xl border bg-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <IconCalendar size={18} className="text-primary" />
              <h2 className="font-semibold text-sm">Erfassungsperiode wählen</h2>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Monat / Jahr</label>
              <Input
                type="month"
                value={selectedMonth}
                onChange={e => setSelectedMonth(e.target.value)}
                className="max-w-xs"
              />
              {selectedMonth && (
                <p className="text-xs text-muted-foreground">
                  Periode: <span className="font-medium text-foreground">{formatMonthDisplay(selectedMonth)}</span> &mdash; Daten werden als {periodeString} gespeichert
                </p>
              )}
            </div>

            {/* Warning: already recorded */}
            {existingForPeriod.length > 0 && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-amber-50 border border-amber-200">
                <IconAlertCircle size={16} className="text-amber-600 mt-0.5 shrink-0" />
                <p className="text-xs text-amber-700">
                  Für diese Periode wurden bereits <strong>{existingForPeriod.length} KPI-Werte</strong> für diese Organisationseinheit erfasst. Du kannst trotzdem fortfahren und weitere Werte hinzufügen.
                </p>
              </div>
            )}
          </div>

          {/* Navigation */}
          <div className="flex gap-3">
            <Button variant="outline" onClick={() => setStep(1)}>Zurück</Button>
            <Button
              onClick={() => setStep(3)}
              disabled={!selectedMonth}
              className="flex-1 sm:flex-none"
            >
              Weiter zu den KPI-Werten
            </Button>
          </div>
        </div>
      )}

      {/* ---- Step 3: KPI-Werte erfassen ---- */}
      {step === 3 && (
        <div className="space-y-5">
          {/* Context bar */}
          <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl border bg-secondary/40 text-sm">
            <span className="font-medium">{selectedOrg?.fields.name}</span>
            {selectedOrg?.fields.kuerzel && (
              <span className="font-mono bg-muted text-xs px-2 py-0.5 rounded">{selectedOrg.fields.kuerzel}</span>
            )}
            <span className="text-muted-foreground">·</span>
            <span className="text-muted-foreground">{formatMonthDisplay(selectedMonth)}</span>
          </div>

          {/* Progress bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <IconChartBar size={16} className="text-primary" />
                <span className="text-sm font-medium">
                  {filledCount} von {kennzahlenKatalog.length} Kennzahlen erfasst
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setKpiEntries(prev => {
                    const next = { ...prev };
                    kennzahlenKatalog.forEach(kk => {
                      if (!next[kk.record_id] || next[kk.record_id].istwert.trim() === '') {
                        next[kk.record_id] = {
                          ...(next[kk.record_id] ?? { kennzahlId: kk.record_id, vorjahreswert: '', datenquelle: '', kommentar: '' }),
                          istwert: '0',
                        };
                      }
                    });
                    return next;
                  });
                }}
              >
                Alle mit 0 vorbelegen
              </Button>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: kennzahlenKatalog.length > 0 ? `${(filledCount / kennzahlenKatalog.length) * 100}%` : '0%' }}
              />
            </div>
          </div>

          {/* KPI cards */}
          {kennzahlenKatalog.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <IconChartBar size={32} className="mx-auto mb-3 opacity-30" />
              <p className="text-sm">Keine Kennzahlen im Katalog gefunden.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {kennzahlenKatalog.map(kk => {
                const entry = kpiEntries[kk.record_id];
                const isFilled = entry && entry.istwert.trim() !== '';
                return (
                  <div
                    key={kk.record_id}
                    className={`rounded-xl border bg-card p-4 space-y-3 transition-colors ${isFilled ? 'border-primary/40 bg-primary/5' : ''}`}
                  >
                    {/* KPI header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-medium text-sm truncate">{kk.fields.bezeichnung ?? '(Keine Bezeichnung)'}</span>
                          {isFilled && (
                            <span className="w-4 h-4 rounded-full bg-primary flex items-center justify-center shrink-0">
                              <IconCheck size={10} className="text-primary-foreground" stroke={3} />
                            </span>
                          )}
                        </div>
                        <div className="flex gap-2 flex-wrap mt-1">
                          {kk.fields.kategorie && (
                            <span className="text-xs bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
                              {kk.fields.kategorie.label}
                            </span>
                          )}
                          {kk.fields.messfrequenz && (
                            <span className="text-xs bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
                              {kk.fields.messfrequenz.label}
                            </span>
                          )}
                          {kk.fields.einheit && (
                            <span className="text-xs text-muted-foreground font-mono">
                              Einheit: {kk.fields.einheit}
                            </span>
                          )}
                        </div>
                        {kk.fields.zielwert !== undefined && kk.fields.zielwert !== null && (
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Zielwert: <span className="font-medium text-foreground">{kk.fields.zielwert}{kk.fields.einheit ? ` ${kk.fields.einheit}` : ''}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Istwert */}
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-foreground">
                        Istwert {kk.fields.einheit ? `(${kk.fields.einheit})` : ''} *
                      </label>
                      <Input
                        type="number"
                        placeholder="Istwert eingeben"
                        value={entry?.istwert ?? ''}
                        onChange={e => handleKpiFieldChange(kk.record_id, 'istwert', e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>

                    {/* Vorjahreswert */}
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground">
                        Vorjahreswert {kk.fields.einheit ? `(${kk.fields.einheit})` : ''} (optional)
                      </label>
                      <Input
                        type="number"
                        placeholder="Vorjahreswert (optional)"
                        value={entry?.vorjahreswert ?? ''}
                        onChange={e => handleKpiFieldChange(kk.record_id, 'vorjahreswert', e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>

                    {/* Datenquelle */}
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground">Datenquelle</label>
                      <select
                        value={entry?.datenquelle ?? ''}
                        onChange={e => handleKpiFieldChange(kk.record_id, 'datenquelle', e.target.value)}
                        className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                      >
                        <option value="">-- Bitte wählen --</option>
                        {DATENQUELLE_OPTIONS.map(opt => (
                          <option key={opt.key} value={opt.key}>{opt.label}</option>
                        ))}
                      </select>
                    </div>

                    {/* Kommentar */}
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-muted-foreground">Kommentar (optional)</label>
                      <Input
                        type="text"
                        placeholder="Kurzer Kommentar..."
                        value={entry?.kommentar ?? ''}
                        onChange={e => handleKpiFieldChange(kk.record_id, 'kommentar', e.target.value)}
                        className="h-9 text-sm"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Navigation */}
          <div className="flex gap-3 pt-2">
            <Button variant="outline" onClick={() => setStep(2)}>Zurück</Button>
            <Button
              onClick={() => setStep(4)}
              disabled={filledCount === 0}
              className="flex-1 sm:flex-none"
            >
              Weiter zur Zusammenfassung ({filledCount} Werte)
            </Button>
          </div>
        </div>
      )}

      {/* ---- Step 4: Zusammenfassung & Speichern ---- */}
      {step === 4 && (
        <div className="space-y-5">
          {/* Success state */}
          {savedCount !== null ? (
            <div className="space-y-5">
              <div className="flex flex-col items-center justify-center py-10 gap-4 rounded-2xl border bg-card">
                <div className="w-14 h-14 rounded-2xl bg-green-100 flex items-center justify-center">
                  <IconCheck size={28} className="text-green-600" stroke={2.5} />
                </div>
                <div className="text-center">
                  <h2 className="text-lg font-bold text-foreground mb-1">Erfolgreich gespeichert!</h2>
                  <p className="text-sm text-muted-foreground">
                    <span className="font-semibold text-foreground">{savedCount} KPI-Werte</span> wurden erfolgreich für{' '}
                    <span className="font-semibold text-foreground">{selectedOrg?.fields.name}</span> ({formatMonthDisplay(selectedMonth)}) gespeichert.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <Button onClick={handleReset}>
                    Neue Runde starten
                  </Button>
                  <a href="#/">
                    <Button variant="outline" className="w-full sm:w-auto">Zurück zum Dashboard</Button>
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Summary header */}
              <div className="rounded-xl border bg-card p-5 space-y-3">
                <h2 className="font-semibold">Zusammenfassung</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-lg bg-secondary/50 p-3">
                    <p className="text-xs text-muted-foreground mb-0.5">Organisationseinheit</p>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-semibold text-sm">{selectedOrg?.fields.name}</span>
                      {selectedOrg?.fields.kuerzel && (
                        <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">{selectedOrg.fields.kuerzel}</span>
                      )}
                    </div>
                  </div>
                  <div className="rounded-lg bg-secondary/50 p-3">
                    <p className="text-xs text-muted-foreground mb-0.5">Periode</p>
                    <span className="font-semibold text-sm">{formatMonthDisplay(selectedMonth)}</span>
                  </div>
                  <div className="rounded-lg bg-secondary/50 p-3">
                    <p className="text-xs text-muted-foreground mb-0.5">Zu speichern</p>
                    <span className="font-semibold text-sm">{entriesToSave.length} KPI-Werte</span>
                  </div>
                </div>
              </div>

              {/* KPI list */}
              <div className="rounded-xl border bg-card overflow-hidden">
                <div className="px-5 py-3 border-b bg-secondary/30">
                  <h3 className="text-sm font-semibold">Erfasste KPI-Werte</h3>
                </div>
                <div className="divide-y max-h-80 overflow-y-auto">
                  {entriesToSave.map(entry => {
                    const kk = kennzahlenKatalog.find(k => k.record_id === entry.kennzahlId);
                    if (!kk) return null;
                    const dq = DATENQUELLE_OPTIONS.find(o => o.key === entry.datenquelle);
                    return (
                      <div key={entry.kennzahlId} className="flex items-center gap-3 px-5 py-3">
                        <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <IconCheck size={12} className="text-primary" stroke={2.5} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{kk.fields.bezeichnung}</p>
                          {kk.fields.kategorie && (
                            <p className="text-xs text-muted-foreground">{kk.fields.kategorie.label}</p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-semibold">
                            {entry.istwert}{kk.fields.einheit ? ` ${kk.fields.einheit}` : ''}
                          </p>
                          {dq && (
                            <p className="text-xs text-muted-foreground">{dq.label}</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Save error */}
              {saveError && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20">
                  <IconAlertCircle size={16} className="text-destructive mt-0.5 shrink-0" />
                  <p className="text-xs text-destructive">{saveError}</p>
                </div>
              )}

              {/* Navigation */}
              <div className="flex gap-3">
                <Button variant="outline" onClick={() => setStep(3)} disabled={saving}>
                  Zurück
                </Button>
                <Button
                  onClick={handleSave}
                  disabled={saving || entriesToSave.length === 0}
                  className="flex-1 sm:flex-none gap-2"
                >
                  {saving ? (
                    <>
                      <IconLoader2 size={16} className="animate-spin" />
                      Speichern...
                    </>
                  ) : (
                    <>
                      <IconCheck size={16} />
                      Jetzt speichern ({entriesToSave.length} Werte)
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </div>
      )}
    </IntentWizardShell>
  );
}
