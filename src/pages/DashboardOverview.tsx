import { useDashboardData } from '@/hooks/useDashboardData';
import { enrichKpiErfassung, enrichBerichteAnalysen } from '@/lib/enrich';
import type { EnrichedKpiErfassung } from '@/types/enriched';
import type { KennzahlenKatalog, KpiErfassung, BerichteAnalysen } from '@/types/app';
import { APP_IDS, LOOKUP_OPTIONS } from '@/types/app';
import { LivingAppsService, extractRecordId, createRecordUrl } from '@/services/livingAppsService';
import { formatDate } from '@/lib/formatters';
import { useState, useMemo } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { StatCard } from '@/components/StatCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { KpiErfassungDialog } from '@/components/dialogs/KpiErfassungDialog';
import { BerichteAnalysenDialog } from '@/components/dialogs/BerichteAnalysenDialog';
import { KennzahlenKatalogDialog } from '@/components/dialogs/KennzahlenKatalogDialog';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import {
  IconAlertCircle, IconTool, IconRefresh, IconCheck,
  IconPlus, IconPencil, IconTrash, IconChartBar, IconBuilding,
  IconFileText, IconTrendingUp, IconTrendingDown, IconMinus,
  IconTarget, IconDatabase, IconReportAnalytics,
  IconChevronDown, IconChevronUp, IconFilter,
  IconClipboardList, IconChevronRight,
} from '@tabler/icons-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
  LineChart, Line, ReferenceLine,
} from 'recharts';

const APPGROUP_ID = '6a0f452fd8e5693b606ff3d9';
const REPAIR_ENDPOINT = '/claude/build/repair';

export default function DashboardOverview() {
  const {
    organisationseinheiten, kennzahlenKatalog, kpiErfassung, berichteAnalysen,
    organisationseinheitenMap, kennzahlenKatalogMap,
    loading, error, fetchAll,
  } = useDashboardData();

  const enrichedKpiErfassung = enrichKpiErfassung(kpiErfassung, { kennzahlenKatalogMap, organisationseinheitenMap });
  const enrichedBerichteAnalysen = enrichBerichteAnalysen(berichteAnalysen, { organisationseinheitenMap, kennzahlenKatalogMap });

  // State — ALL hooks before early returns
  const [selectedOrgId, setSelectedOrgId] = useState<string | null>(null);
  const [selectedKategorie, setSelectedKategorie] = useState<string | null>(null);
  const [kpiDialogOpen, setKpiDialogOpen] = useState(false);
  const [editKpi, setEditKpi] = useState<KpiErfassung | null>(null);
  const [deleteKpiTarget, setDeleteKpiTarget] = useState<string | null>(null);
  const [berichtDialogOpen, setBerichtDialogOpen] = useState(false);
  const [editBericht, setEditBericht] = useState<BerichteAnalysen | null>(null);
  const [deleteBerichtTarget, setDeleteBerichtTarget] = useState<string | null>(null);
  const [kennzahlDialogOpen, setKennzahlDialogOpen] = useState(false);
  const [editKennzahl, setEditKennzahl] = useState<KennzahlenKatalog | null>(null);
  const [expandedKennzahl, setExpandedKennzahl] = useState<string | null>(null);

  const filteredKpi = useMemo(() => {
    return enrichedKpiErfassung.filter(k => {
      if (selectedOrgId) {
        const id = extractRecordId(k.fields.organisationseinheit);
        if (id !== selectedOrgId) return false;
      }
      if (selectedKategorie) {
        const kzId = extractRecordId(k.fields.kennzahl);
        if (!kzId) return false;
        const kz = kennzahlenKatalogMap.get(kzId);
        if (!kz || kz.fields.kategorie?.key !== selectedKategorie) return false;
      }
      return true;
    });
  }, [enrichedKpiErfassung, selectedOrgId, selectedKategorie, kennzahlenKatalogMap]);

  const kpiByKennzahl = useMemo(() => {
    const map = new Map<string, EnrichedKpiErfassung[]>();
    filteredKpi.forEach(k => {
      const kzId = extractRecordId(k.fields.kennzahl) ?? 'unknown';
      if (!map.has(kzId)) map.set(kzId, []);
      map.get(kzId)!.push(k);
    });
    return map;
  }, [filteredKpi]);

  const stats = useMemo(() => {
    const kpiMitZiel = enrichedKpiErfassung.filter(k => {
      const kzId = extractRecordId(k.fields.kennzahl);
      if (!kzId) return false;
      const kz = kennzahlenKatalogMap.get(kzId);
      return kz?.fields.zielwert != null;
    });
    const zielErreicht = kpiMitZiel.filter(k => {
      const kzId = extractRecordId(k.fields.kennzahl)!;
      const kz = kennzahlenKatalogMap.get(kzId)!;
      return (k.fields.istwert ?? 0) >= (kz.fields.zielwert ?? 0);
    });
    return {
      totalKennzahlen: kennzahlenKatalog.length,
      totalKpiEintraege: kpiErfassung.length,
      totalBerichte: berichteAnalysen.length,
      totalOrgs: organisationseinheiten.length,
      zielErreichungsquote: kpiMitZiel.length > 0 ? Math.round((zielErreicht.length / kpiMitZiel.length) * 100) : null,
    };
  }, [kennzahlenKatalog, kpiErfassung, berichteAnalysen, organisationseinheiten, enrichedKpiErfassung, kennzahlenKatalogMap]);

  if (loading) return <DashboardSkeleton />;
  if (error) return <DashboardError error={error} onRetry={fetchAll} />;

  const kategorien = LOOKUP_OPTIONS['kennzahlen_katalog']?.kategorie ?? [];

  return (
    <div className="space-y-6">
      {/* Workflow Navigation */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <a href="#/intents/kpi-erfassungsrunde" className="bg-card border border-border rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-3 border-l-4 border-l-primary">
          <IconChartBar size={20} className="text-primary shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-sm">KPI-Erfassungsrunde</div>
            <div className="text-xs text-muted-foreground truncate">Alle Kennzahlen einer Einheit für eine Periode erfassen</div>
          </div>
          <IconChevronRight size={16} className="text-muted-foreground shrink-0" />
        </a>
        <a href="#/intents/berichts-erstellung" className="bg-card border border-border rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow flex items-center gap-3 border-l-4 border-l-primary">
          <IconClipboardList size={20} className="text-primary shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-sm">Bericht erstellen</div>
            <div className="text-xs text-muted-foreground truncate">KPIs auswählen und Analyse-Bericht generieren</div>
          </div>
          <IconChevronRight size={16} className="text-muted-foreground shrink-0" />
        </a>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          title="Kennzahlen"
          value={String(stats.totalKennzahlen)}
          description="im Katalog"
          icon={<IconChartBar size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="KPI-Einträge"
          value={String(stats.totalKpiEintraege)}
          description="erfasste Werte"
          icon={<IconDatabase size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Berichte"
          value={String(stats.totalBerichte)}
          description="& Analysen"
          icon={<IconReportAnalytics size={18} className="text-muted-foreground" />}
        />
        <StatCard
          title="Zielerreichung"
          value={stats.zielErreichungsquote != null ? `${stats.zielErreichungsquote}%` : '—'}
          description="Kennzahlen im Ziel"
          icon={<IconTarget size={18} className="text-muted-foreground" />}
        />
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2">
        <IconFilter size={16} className="text-muted-foreground shrink-0" />
        <span className="text-sm text-muted-foreground shrink-0">Filter:</span>
        <button
          onClick={() => setSelectedOrgId(null)}
          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${selectedOrgId === null ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
        >
          Alle Einheiten
        </button>
        {organisationseinheiten.map(org => (
          <button
            key={org.record_id}
            onClick={() => setSelectedOrgId(org.record_id === selectedOrgId ? null : org.record_id)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${selectedOrgId === org.record_id ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
          >
            {org.fields.kuerzel || org.fields.name || '—'}
          </button>
        ))}
        <span className="text-muted-foreground/40 mx-1">|</span>
        <button
          onClick={() => setSelectedKategorie(null)}
          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${selectedKategorie === null ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
        >
          Alle Kategorien
        </button>
        {kategorien.map(kat => (
          <button
            key={kat.key}
            onClick={() => setSelectedKategorie(kat.key === selectedKategorie ? null : kat.key)}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${selectedKategorie === kat.key ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}
          >
            {kat.label}
          </button>
        ))}
      </div>

      {/* Kennzahlen Cards mit KPI-Einträgen */}
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-base font-semibold">KPI-Übersicht</h2>
          <div className="flex gap-2 flex-wrap">
            <Button size="sm" variant="outline" onClick={() => { setEditKennzahl(null); setKennzahlDialogOpen(true); }}>
              <IconPlus size={14} className="mr-1 shrink-0" />
              <span className="hidden sm:inline">Kennzahl</span>
            </Button>
            <Button size="sm" onClick={() => { setEditKpi(null); setKpiDialogOpen(true); }}>
              <IconPlus size={14} className="mr-1 shrink-0" />
              <span className="hidden sm:inline">KPI erfassen</span>
            </Button>
          </div>
        </div>

        {kennzahlenKatalog.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 gap-3 bg-muted/30 rounded-2xl">
            <IconChartBar size={48} className="text-muted-foreground" stroke={1.5} />
            <p className="text-sm text-muted-foreground">Noch keine Kennzahlen angelegt</p>
            <Button size="sm" onClick={() => { setEditKennzahl(null); setKennzahlDialogOpen(true); }}>
              <IconPlus size={14} className="mr-1" />Erste Kennzahl anlegen
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {kennzahlenKatalog.map(kz => {
              const kpiEntries = (kpiByKennzahl.get(kz.record_id) ?? []).sort((a, b) =>
                (a.fields.periode ?? '').localeCompare(b.fields.periode ?? '')
              );
              const latestKpi = kpiEntries[kpiEntries.length - 1];
              const istwert = latestKpi?.fields.istwert;
              const zielwert = kz.fields.zielwert;
              const hasZiel = zielwert != null;
              const isExpanded = expandedKennzahl === kz.record_id;
              const trend = kpiEntries.length >= 2
                ? (kpiEntries[kpiEntries.length - 1].fields.istwert ?? 0) - (kpiEntries[kpiEntries.length - 2].fields.istwert ?? 0)
                : null;
              const zielProzent = hasZiel && istwert != null && zielwert! > 0
                ? Math.min(100, Math.round((istwert / zielwert!) * 100))
                : null;

              const chartData = kpiEntries.slice(-6).map(k => ({
                periode: k.fields.periode ? formatDate(k.fields.periode).slice(0, 7) : '—',
                istwert: k.fields.istwert ?? 0,
                vorjahr: k.fields.vorjahreswert,
              }));

              return (
                <div key={kz.record_id} className="bg-card border border-border rounded-2xl overflow-hidden">
                  {/* Header */}
                  <div className="p-4 flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm truncate">{kz.fields.bezeichnung || '—'}</span>
                        {kz.fields.kategorie && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground shrink-0">
                            {kz.fields.kategorie.label}
                          </span>
                        )}
                        {kz.fields.messfrequenz && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-muted/60 text-muted-foreground shrink-0">
                            {kz.fields.messfrequenz.label}
                          </span>
                        )}
                      </div>
                      {kz.fields.kpi_beschreibung && (
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{kz.fields.kpi_beschreibung}</p>
                      )}
                    </div>

                    {/* Ist-Wert + Ziel */}
                    <div className="flex items-center gap-4 shrink-0">
                      {istwert != null && (
                        <div className="text-right">
                          <div className="flex items-center gap-1 justify-end">
                            <span className="text-lg font-bold tabular-nums">
                              {istwert.toLocaleString('de-DE')}{kz.fields.einheit ? ` ${kz.fields.einheit}` : ''}
                            </span>
                            {trend !== null && (
                              trend > 0
                                ? <IconTrendingUp size={14} className="text-green-500 shrink-0" />
                                : trend < 0
                                  ? <IconTrendingDown size={14} className="text-red-500 shrink-0" />
                                  : <IconMinus size={14} className="text-muted-foreground shrink-0" />
                            )}
                          </div>
                          {hasZiel && zielProzent != null && (
                            <div className="text-xs text-muted-foreground">
                              {zielProzent}% von Ziel ({zielwert!.toLocaleString('de-DE')}{kz.fields.einheit ? ` ${kz.fields.einheit}` : ''})
                            </div>
                          )}
                          {latestKpi?.fields.periode && (
                            <div className="text-xs text-muted-foreground">{formatDate(latestKpi.fields.periode)}</div>
                          )}
                        </div>
                      )}
                      {istwert == null && kpiEntries.length === 0 && (
                        <span className="text-sm text-muted-foreground italic">Kein Wert</span>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        className="p-1.5 rounded-lg hover:bg-muted transition-colors"
                        title="KPI erfassen"
                        onClick={() => {
                          setEditKpi(null);
                          setKpiDialogOpen(true);
                        }}
                      >
                        <IconPlus size={14} />
                      </button>
                      <button
                        className="p-1.5 rounded-lg hover:bg-muted transition-colors"
                        title="Kennzahl bearbeiten"
                        onClick={() => { setEditKennzahl(kz); setKennzahlDialogOpen(true); }}
                      >
                        <IconPencil size={14} />
                      </button>
                      <button
                        className="p-1.5 rounded-lg hover:bg-muted transition-colors"
                        title={isExpanded ? 'Einklappen' : 'Verlauf anzeigen'}
                        onClick={() => setExpandedKennzahl(isExpanded ? null : kz.record_id)}
                      >
                        {isExpanded ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
                      </button>
                    </div>
                  </div>

                  {/* Ziel-Fortschrittsbalken */}
                  {hasZiel && zielProzent != null && (
                    <div className="px-4 pb-3">
                      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${zielProzent >= 100 ? 'bg-green-500' : zielProzent >= 70 ? 'bg-yellow-500' : 'bg-red-500'}`}
                          style={{ width: `${Math.min(zielProzent, 100)}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Expanded: Chart + KPI-Einträge */}
                  {isExpanded && (
                    <div className="border-t border-border">
                      {chartData.length >= 2 && (
                        <div className="p-4">
                          <p className="text-xs text-muted-foreground mb-2">Verlauf (letzte 6 Perioden)</p>
                          <div className="overflow-x-auto">
                            <div className="min-w-[280px]">
                              <ResponsiveContainer width="100%" height={140}>
                                <BarChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                                  <XAxis dataKey="periode" tick={{ fontSize: 10 }} />
                                  <YAxis tick={{ fontSize: 10 }} width={40} />
                                  <Tooltip
                                    contentStyle={{ fontSize: 11, borderRadius: 8 }}
                                    formatter={(val: number) => [`${val.toLocaleString('de-DE')}${kz.fields.einheit ? ` ${kz.fields.einheit}` : ''}`, 'Ist-Wert']}
                                  />
                                  {hasZiel && zielwert != null && (
                                    <ReferenceLine y={zielwert} stroke="var(--primary)" strokeDasharray="4 2" label={{ value: 'Ziel', position: 'right', fontSize: 10 }} />
                                  )}
                                  <Bar dataKey="istwert" radius={[4, 4, 0, 0]}>
                                    {chartData.map((entry, idx) => (
                                      <Cell
                                        key={idx}
                                        fill={hasZiel && zielwert != null && entry.istwert >= zielwert ? 'var(--chart-2)' : 'var(--chart-1)'}
                                      />
                                    ))}
                                  </Bar>
                                </BarChart>
                              </ResponsiveContainer>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* KPI Einträge Tabelle */}
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-t border-border bg-muted/40">
                              <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Periode</th>
                              <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Einheit</th>
                              <th className="text-right px-4 py-2 text-xs font-medium text-muted-foreground">Ist-Wert</th>
                              <th className="text-right px-4 py-2 text-xs font-medium text-muted-foreground">Vorjahr</th>
                              <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Quelle</th>
                              <th className="px-4 py-2"></th>
                            </tr>
                          </thead>
                          <tbody>
                            {kpiEntries.length === 0 ? (
                              <tr>
                                <td colSpan={6} className="px-4 py-6 text-center text-muted-foreground text-xs">
                                  Noch keine Werte erfasst.
                                  <button
                                    className="ml-2 text-primary underline underline-offset-2"
                                    onClick={() => { setEditKpi(null); setKpiDialogOpen(true); }}
                                  >Jetzt erfassen</button>
                                </td>
                              </tr>
                            ) : (
                              [...kpiEntries].reverse().map(k => (
                                <tr key={k.record_id} className="border-t border-border hover:bg-muted/20 transition-colors">
                                  <td className="px-4 py-2 whitespace-nowrap">{formatDate(k.fields.periode)}</td>
                                  <td className="px-4 py-2 text-muted-foreground">{k.organisationseinheitName || '—'}</td>
                                  <td className="px-4 py-2 text-right font-medium tabular-nums">
                                    {k.fields.istwert != null ? k.fields.istwert.toLocaleString('de-DE') : '—'}
                                    {kz.fields.einheit ? ` ${kz.fields.einheit}` : ''}
                                  </td>
                                  <td className="px-4 py-2 text-right text-muted-foreground tabular-nums">
                                    {k.fields.vorjahreswert != null ? k.fields.vorjahreswert.toLocaleString('de-DE') : '—'}
                                  </td>
                                  <td className="px-4 py-2 text-muted-foreground text-xs">{k.fields.datenquelle?.label ?? '—'}</td>
                                  <td className="px-4 py-2">
                                    <div className="flex items-center justify-end gap-1">
                                      <button
                                        className="p-1 rounded hover:bg-muted transition-colors"
                                        onClick={() => { setEditKpi(k); setKpiDialogOpen(true); }}
                                      >
                                        <IconPencil size={13} className="text-muted-foreground" />
                                      </button>
                                      <button
                                        className="p-1 rounded hover:bg-muted transition-colors"
                                        onClick={() => setDeleteKpiTarget(k.record_id)}
                                      >
                                        <IconTrash size={13} className="text-muted-foreground" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Organisationseinheiten Übersicht */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <div className="flex items-center gap-2">
            <IconBuilding size={16} className="text-muted-foreground shrink-0" />
            <h2 className="text-base font-semibold">Organisationseinheiten</h2>
          </div>
        </div>
        {organisationseinheiten.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Keine Einheiten vorhanden</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/40">
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Einheit</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Kürzel</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Typ</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Verantwortlich</th>
                  <th className="text-right px-4 py-2 text-xs font-medium text-muted-foreground">KPIs</th>
                </tr>
              </thead>
              <tbody>
                {organisationseinheiten.map(org => {
                  const orgKpiCount = enrichedKpiErfassung.filter(k => extractRecordId(k.fields.organisationseinheit) === org.record_id).length;
                  return (
                    <tr
                      key={org.record_id}
                      className={`border-t border-border hover:bg-muted/20 transition-colors cursor-pointer ${selectedOrgId === org.record_id ? 'bg-primary/5' : ''}`}
                      onClick={() => setSelectedOrgId(org.record_id === selectedOrgId ? null : org.record_id)}
                    >
                      <td className="px-4 py-2.5 font-medium">{org.fields.name || '—'}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{org.fields.kuerzel || '—'}</td>
                      <td className="px-4 py-2.5">
                        {org.fields.einheitstyp ? (
                          <span className="px-2 py-0.5 rounded-full bg-muted text-xs">{org.fields.einheitstyp.label}</span>
                        ) : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">
                        {[org.fields.verantwortlicher_vorname, org.fields.verantwortlicher_nachname].filter(Boolean).join(' ') || '—'}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <span className="inline-flex items-center justify-center min-w-[1.5rem] px-2 py-0.5 rounded-full bg-muted text-xs font-medium">
                          {orgKpiCount}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Berichte & Analysen */}
      <div className="bg-card border border-border rounded-2xl overflow-hidden">
        <div className="p-4 border-b border-border flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <IconFileText size={16} className="text-muted-foreground shrink-0" />
            <h2 className="text-base font-semibold">Berichte & Analysen</h2>
          </div>
          <Button size="sm" onClick={() => { setEditBericht(null); setBerichtDialogOpen(true); }}>
            <IconPlus size={14} className="mr-1 shrink-0" />
            <span className="hidden sm:inline">Neuer Bericht</span>
          </Button>
        </div>
        {enrichedBerichteAnalysen.length === 0 ? (
          <div className="flex flex-col items-center justify-center p-10 gap-3">
            <IconReportAnalytics size={40} className="text-muted-foreground" stroke={1.5} />
            <p className="text-sm text-muted-foreground">Noch keine Berichte erstellt</p>
            <Button size="sm" variant="outline" onClick={() => { setEditBericht(null); setBerichtDialogOpen(true); }}>
              <IconPlus size={14} className="mr-1" />Ersten Bericht erstellen
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/40">
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Titel</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Zeitraum</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Einheit</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Erstellt von</th>
                  <th className="px-4 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {enrichedBerichteAnalysen.map(b => (
                  <tr key={b.record_id} className="border-t border-border hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-2.5 font-medium max-w-[200px] truncate">{b.fields.titel || '—'}</td>
                    <td className="px-4 py-2.5 text-muted-foreground whitespace-nowrap">
                      {formatDate(b.fields.berichtszeitraum_von)} – {formatDate(b.fields.berichtszeitraum_bis)}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground truncate max-w-[120px]">{b.organisationseinheitName || '—'}</td>
                    <td className="px-4 py-2.5 text-muted-foreground">
                      {[b.fields.erstellt_von_vorname, b.fields.erstellt_von_nachname].filter(Boolean).join(' ') || '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          className="p-1 rounded hover:bg-muted transition-colors"
                          onClick={() => { setEditBericht(b); setBerichtDialogOpen(true); }}
                        >
                          <IconPencil size={13} className="text-muted-foreground" />
                        </button>
                        <button
                          className="p-1 rounded hover:bg-muted transition-colors"
                          onClick={() => setDeleteBerichtTarget(b.record_id)}
                        >
                          <IconTrash size={13} className="text-muted-foreground" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Dialoge */}
      <KpiErfassungDialog
        open={kpiDialogOpen}
        onClose={() => { setKpiDialogOpen(false); setEditKpi(null); }}
        onSubmit={async (fields) => {
          if (editKpi) {
            await LivingAppsService.updateKpiErfassungEntry(editKpi.record_id, fields);
          } else {
            await LivingAppsService.createKpiErfassungEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editKpi?.fields}
        recordId={editKpi?.record_id}
        kennzahlenKatalogList={kennzahlenKatalog}
        organisationseinheitenList={organisationseinheiten}
        enablePhotoScan={AI_PHOTO_SCAN['KpiErfassung']}
        enablePhotoLocation={AI_PHOTO_LOCATION['KpiErfassung']}
      />

      <BerichteAnalysenDialog
        open={berichtDialogOpen}
        onClose={() => { setBerichtDialogOpen(false); setEditBericht(null); }}
        onSubmit={async (fields) => {
          if (editBericht) {
            await LivingAppsService.updateBerichteAnalysenEntry(editBericht.record_id, fields);
          } else {
            await LivingAppsService.createBerichteAnalysenEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editBericht?.fields}
        recordId={editBericht?.record_id}
        organisationseinheitenList={organisationseinheiten}
        kennzahlenKatalogList={kennzahlenKatalog}
        enablePhotoScan={AI_PHOTO_SCAN['BerichteAnalysen']}
        enablePhotoLocation={AI_PHOTO_LOCATION['BerichteAnalysen']}
      />

      <KennzahlenKatalogDialog
        open={kennzahlDialogOpen}
        onClose={() => { setKennzahlDialogOpen(false); setEditKennzahl(null); }}
        onSubmit={async (fields) => {
          if (editKennzahl) {
            await LivingAppsService.updateKennzahlenKatalogEntry(editKennzahl.record_id, fields);
          } else {
            await LivingAppsService.createKennzahlenKatalogEntry(fields);
          }
          fetchAll();
        }}
        defaultValues={editKennzahl?.fields}
        recordId={editKennzahl?.record_id}
        enablePhotoScan={AI_PHOTO_SCAN['KennzahlenKatalog']}
        enablePhotoLocation={AI_PHOTO_LOCATION['KennzahlenKatalog']}
      />

      <ConfirmDialog
        open={!!deleteKpiTarget}
        title="KPI-Eintrag löschen"
        description="Möchtest du diesen KPI-Eintrag wirklich löschen?"
        onConfirm={async () => {
          if (deleteKpiTarget) {
            await LivingAppsService.deleteKpiErfassungEntry(deleteKpiTarget);
            setDeleteKpiTarget(null);
            fetchAll();
          }
        }}
        onClose={() => setDeleteKpiTarget(null)}
      />

      <ConfirmDialog
        open={!!deleteBerichtTarget}
        title="Bericht löschen"
        description="Möchtest du diesen Bericht wirklich löschen?"
        onConfirm={async () => {
          if (deleteBerichtTarget) {
            await LivingAppsService.deleteBerichteAnalysenEntry(deleteBerichtTarget);
            setDeleteBerichtTarget(null);
            fetchAll();
          }
        }}
        onClose={() => setDeleteBerichtTarget(null)}
      />
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}
      </div>
      <Skeleton className="h-10 rounded-full w-3/4" />
      <div className="space-y-3">
        {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
      </div>
      <Skeleton className="h-48 rounded-2xl" />
    </div>
  );
}

function DashboardError({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const [repairing, setRepairing] = useState(false);
  const [repairStatus, setRepairStatus] = useState('');
  const [repairDone, setRepairDone] = useState(false);
  const [repairFailed, setRepairFailed] = useState(false);

  const handleRepair = async () => {
    setRepairing(true);
    setRepairStatus('Reparatur wird gestartet...');
    setRepairFailed(false);

    const errorContext = JSON.stringify({
      type: 'data_loading',
      message: error.message,
      stack: (error.stack ?? '').split('\n').slice(0, 10).join('\n'),
      url: window.location.href,
    });

    try {
      const resp = await fetch(REPAIR_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ appgroup_id: APPGROUP_ID, error_context: errorContext }),
      });

      if (!resp.ok || !resp.body) {
        setRepairing(false);
        setRepairFailed(true);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const raw of lines) {
          const line = raw.trim();
          if (!line.startsWith('data: ')) continue;
          const content = line.slice(6);
          if (content.startsWith('[STATUS]')) setRepairStatus(content.replace(/^\[STATUS]\s*/, ''));
          if (content.startsWith('[DONE]')) { setRepairDone(true); setRepairing(false); }
          if (content.startsWith('[ERROR]') && !content.includes('Dashboard-Links')) setRepairFailed(true);
        }
      }
    } catch {
      setRepairing(false);
      setRepairFailed(true);
    }
  };

  if (repairDone) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-12 h-12 rounded-2xl bg-green-500/10 flex items-center justify-center">
          <IconCheck size={22} className="text-green-500" />
        </div>
        <div className="text-center">
          <h3 className="font-semibold text-foreground mb-1">Dashboard repariert</h3>
          <p className="text-sm text-muted-foreground max-w-xs">Das Problem wurde behoben. Bitte laden Sie die Seite neu.</p>
        </div>
        <Button size="sm" onClick={() => window.location.reload()}>
          <IconRefresh size={14} className="mr-1" />Neu laden
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-24 gap-4">
      <div className="w-12 h-12 rounded-2xl bg-destructive/10 flex items-center justify-center">
        <IconAlertCircle size={22} className="text-destructive" />
      </div>
      <div className="text-center">
        <h3 className="font-semibold text-foreground mb-1">Fehler beim Laden</h3>
        <p className="text-sm text-muted-foreground max-w-xs">
          {repairing ? repairStatus : error.message}
        </p>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={onRetry} disabled={repairing}>Erneut versuchen</Button>
        <Button size="sm" onClick={handleRepair} disabled={repairing}>
          {repairing
            ? <span className="inline-block w-3.5 h-3.5 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin mr-1" />
            : <IconTool size={14} className="mr-1" />}
          {repairing ? 'Reparatur läuft...' : 'Dashboard reparieren'}
        </Button>
      </div>
      {repairFailed && <p className="text-sm text-destructive">Automatische Reparatur fehlgeschlagen.</p>}
    </div>
  );
}
