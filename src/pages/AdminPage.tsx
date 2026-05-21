import { useState, useMemo, useCallback } from 'react';
import { useDashboardData } from '@/hooks/useDashboardData';
import type { Organisationseinheiten, Mitarbeiter, KennzahlenKatalog, KpiErfassung, BerichteAnalysen } from '@/types/app';
import { LivingAppsService, extractRecordId, cleanFieldsForApi } from '@/services/livingAppsService';
import { OrganisationseinheitenDialog } from '@/components/dialogs/OrganisationseinheitenDialog';
import { OrganisationseinheitenViewDialog } from '@/components/dialogs/OrganisationseinheitenViewDialog';
import { MitarbeiterDialog } from '@/components/dialogs/MitarbeiterDialog';
import { MitarbeiterViewDialog } from '@/components/dialogs/MitarbeiterViewDialog';
import { KennzahlenKatalogDialog } from '@/components/dialogs/KennzahlenKatalogDialog';
import { KennzahlenKatalogViewDialog } from '@/components/dialogs/KennzahlenKatalogViewDialog';
import { KpiErfassungDialog } from '@/components/dialogs/KpiErfassungDialog';
import { KpiErfassungViewDialog } from '@/components/dialogs/KpiErfassungViewDialog';
import { BerichteAnalysenDialog } from '@/components/dialogs/BerichteAnalysenDialog';
import { BerichteAnalysenViewDialog } from '@/components/dialogs/BerichteAnalysenViewDialog';
import { BulkEditDialog } from '@/components/dialogs/BulkEditDialog';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { PageShell } from '@/components/PageShell';
import { AI_PHOTO_SCAN, AI_PHOTO_LOCATION } from '@/config/ai-features';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow,
} from '@/components/ui/table';
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { IconPencil, IconTrash, IconPlus, IconFilter, IconX, IconArrowsUpDown, IconArrowUp, IconArrowDown, IconSearch, IconCopy, IconFileText } from '@tabler/icons-react';
import { format, parseISO } from 'date-fns';
import { de } from 'date-fns/locale';

function fmtDate(d?: string) {
  if (!d) return '—';
  try { return format(parseISO(d), 'dd.MM.yyyy', { locale: de }); } catch { return d; }
}

// Field metadata per entity for bulk edit and column filters
const ORGANISATIONSEINHEITEN_FIELDS = [
  { key: 'name', label: 'Bezeichnung der Einheit', type: 'string/text' },
  { key: 'kuerzel', label: 'Kürzel', type: 'string/text' },
  { key: 'einheitstyp', label: 'Typ der Einheit', type: 'lookup/select', options: [{ key: 'abteilung', label: 'Abteilung' }, { key: 'team', label: 'Team' }, { key: 'geschaeftsbereich', label: 'Geschäftsbereich' }, { key: 'standort', label: 'Standort' }, { key: 'sonstige', label: 'Sonstige' }] },
  { key: 'verantwortlicher_vorname', label: 'Vorname Verantwortliche/r', type: 'string/text' },
  { key: 'verantwortlicher_nachname', label: 'Nachname Verantwortliche/r', type: 'string/text' },
  { key: 'beschreibung', label: 'Beschreibung', type: 'string/textarea' },
];
const MITARBEITER_FIELDS = [
  { key: 'nachname', label: 'Nachname', type: 'string/text' },
  { key: 'email', label: 'E-Mail-Adresse', type: 'string/email' },
  { key: 'telefon', label: 'Telefonnummer', type: 'string/tel' },
  { key: 'position', label: 'Position / Funktion', type: 'string/text' },
  { key: 'eintrittsdatum', label: 'Eintrittsdatum', type: 'date/date' },
  { key: 'vorname', label: 'Vorname', type: 'string/text' },
  { key: 'organisationseinheit', label: 'Organisationseinheit', type: 'applookup/select', targetEntity: 'organisationseinheiten', targetAppId: 'ORGANISATIONSEINHEITEN', displayField: 'name' },
];
const KENNZAHLENKATALOG_FIELDS = [
  { key: 'bezeichnung', label: 'Bezeichnung der Kennzahl', type: 'string/text' },
  { key: 'kategorie', label: 'Kategorie', type: 'lookup/select', options: [{ key: 'finanzen', label: 'Finanzen' }, { key: 'vertrieb', label: 'Vertrieb' }, { key: 'personal', label: 'Personal' }, { key: 'produktion', label: 'Produktion' }, { key: 'qualitaet', label: 'Qualität' }, { key: 'kundenzufriedenheit', label: 'Kundenzufriedenheit' }, { key: 'sonstige', label: 'Sonstige' }] },
  { key: 'einheit', label: 'Einheit / Maßeinheit', type: 'string/text' },
  { key: 'zielwert', label: 'Zielwert', type: 'number' },
  { key: 'messfrequenz', label: 'Messfrequenz', type: 'lookup/select', options: [{ key: 'taeglich', label: 'Täglich' }, { key: 'woechentlich', label: 'Wöchentlich' }, { key: 'monatlich', label: 'Monatlich' }, { key: 'quartalsweise', label: 'Quartalsweise' }, { key: 'jaehrlich', label: 'Jährlich' }] },
  { key: 'kpi_beschreibung', label: 'Beschreibung', type: 'string/textarea' },
];
const KPIERFASSUNG_FIELDS = [
  { key: 'kennzahl', label: 'Kennzahl', type: 'applookup/select', targetEntity: 'kennzahlen_katalog', targetAppId: 'KENNZAHLEN_KATALOG', displayField: 'bezeichnung' },
  { key: 'organisationseinheit', label: 'Organisationseinheit', type: 'applookup/select', targetEntity: 'organisationseinheiten', targetAppId: 'ORGANISATIONSEINHEITEN', displayField: 'name' },
  { key: 'periode', label: 'Erfassungszeitraum / Periode', type: 'date/date' },
  { key: 'istwert', label: 'Ist-Wert', type: 'number' },
  { key: 'vorjahreswert', label: 'Vorjahreswert (optional)', type: 'number' },
  { key: 'datenquelle', label: 'Datenquelle', type: 'lookup/select', options: [{ key: 'excel', label: 'Excel' }, { key: 'word', label: 'Word' }, { key: 'pdf', label: 'PDF' }, { key: 'manuell', label: 'Manuelle Eingabe' }, { key: 'sonstige', label: 'Sonstige' }] },
  { key: 'kommentar', label: 'Kommentar', type: 'string/textarea' },
  { key: 'beleg', label: 'Quelldokument (Anhang)', type: 'file' },
];
const BERICHTEANALYSEN_FIELDS = [
  { key: 'titel', label: 'Berichtstitel', type: 'string/text' },
  { key: 'berichtszeitraum_von', label: 'Berichtszeitraum von', type: 'date/date' },
  { key: 'berichtszeitraum_bis', label: 'Berichtszeitraum bis', type: 'date/date' },
  { key: 'organisationseinheit', label: 'Organisationseinheit', type: 'applookup/select', targetEntity: 'organisationseinheiten', targetAppId: 'ORGANISATIONSEINHEITEN', displayField: 'name' },
  { key: 'kennzahlen', label: 'Enthaltene Kennzahlen', type: 'multipleapplookup/select', targetEntity: 'kennzahlen_katalog', targetAppId: 'KENNZAHLEN_KATALOG', displayField: 'bezeichnung' },
  { key: 'zusammenfassung', label: 'Zusammenfassung / Erkenntnisse', type: 'string/textarea' },
  { key: 'erstellt_von_vorname', label: 'Erstellt von – Vorname', type: 'string/text' },
  { key: 'erstellt_von_nachname', label: 'Erstellt von – Nachname', type: 'string/text' },
  { key: 'berichtsdokument', label: 'Berichtsdokument (Anhang)', type: 'file' },
];

const ENTITY_TABS = [
  { key: 'organisationseinheiten', label: 'Organisationseinheiten', pascal: 'Organisationseinheiten' },
  { key: 'mitarbeiter', label: 'Mitarbeiter', pascal: 'Mitarbeiter' },
  { key: 'kennzahlen_katalog', label: 'Kennzahlen-Katalog', pascal: 'KennzahlenKatalog' },
  { key: 'kpi_erfassung', label: 'KPI-Erfassung', pascal: 'KpiErfassung' },
  { key: 'berichte_&_analysen', label: 'Berichte & Analysen', pascal: 'BerichteAnalysen' },
] as const;

type EntityKey = typeof ENTITY_TABS[number]['key'];

export default function AdminPage() {
  const data = useDashboardData();
  const { loading, error, fetchAll } = data;

  const [activeTab, setActiveTab] = useState<EntityKey>('organisationseinheiten');
  const [selectedIds, setSelectedIds] = useState<Record<EntityKey, Set<string>>>(() => ({
    'organisationseinheiten': new Set(),
    'mitarbeiter': new Set(),
    'kennzahlen_katalog': new Set(),
    'kpi_erfassung': new Set(),
    'berichte_&_analysen': new Set(),
  }));
  const [filters, setFilters] = useState<Record<EntityKey, Record<string, string>>>(() => ({
    'organisationseinheiten': {},
    'mitarbeiter': {},
    'kennzahlen_katalog': {},
    'kpi_erfassung': {},
    'berichte_&_analysen': {},
  }));
  const [showFilters, setShowFilters] = useState(false);
  const [dialogState, setDialogState] = useState<{ entity: EntityKey; record: any } | null>(null);
  const [createEntity, setCreateEntity] = useState<EntityKey | null>(null);
  const [deleteTargets, setDeleteTargets] = useState<{ entity: EntityKey; ids: string[] } | null>(null);
  const [bulkEditOpen, setBulkEditOpen] = useState<EntityKey | null>(null);
  const [viewState, setViewState] = useState<{ entity: EntityKey; record: any } | null>(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [sortKey, setSortKey] = useState('');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [search, setSearch] = useState('');

  const getRecords = useCallback((entity: EntityKey) => {
    switch (entity) {
      case 'organisationseinheiten': return (data as any).organisationseinheiten as Organisationseinheiten[] ?? [];
      case 'mitarbeiter': return (data as any).mitarbeiter as Mitarbeiter[] ?? [];
      case 'kennzahlen_katalog': return (data as any).kennzahlenKatalog as KennzahlenKatalog[] ?? [];
      case 'kpi_erfassung': return (data as any).kpiErfassung as KpiErfassung[] ?? [];
      case 'berichte_&_analysen': return (data as any).berichteAnalysen as BerichteAnalysen[] ?? [];
      default: return [];
    }
  }, [data]);

  const getLookupLists = useCallback((entity: EntityKey) => {
    const lists: Record<string, any[]> = {};
    switch (entity) {
      case 'mitarbeiter':
        lists.organisationseinheitenList = (data as any).organisationseinheiten ?? [];
        break;
      case 'kpi_erfassung':
        lists.kennzahlenKatalogList = (data as any).kennzahlenKatalog ?? [];
        lists.organisationseinheitenList = (data as any).organisationseinheiten ?? [];
        break;
      case 'berichte_&_analysen':
        lists.organisationseinheitenList = (data as any).organisationseinheiten ?? [];
        lists.kennzahlenKatalogList = (data as any).kennzahlenKatalog ?? [];
        break;
    }
    return lists;
  }, [data]);

  const getApplookupDisplay = useCallback((entity: EntityKey, fieldKey: string, url?: unknown) => {
    if (!url) return '—';
    const id = extractRecordId(url);
    if (!id) return '—';
    const lists = getLookupLists(entity);
    void fieldKey; // ensure used for noUnusedParameters
    if (entity === 'mitarbeiter' && fieldKey === 'organisationseinheit') {
      const match = (lists.organisationseinheitenList ?? []).find((r: any) => r.record_id === id);
      return match?.fields.name ?? '—';
    }
    if (entity === 'kpi_erfassung' && fieldKey === 'kennzahl') {
      const match = (lists.kennzahlenKatalogList ?? []).find((r: any) => r.record_id === id);
      return match?.fields.bezeichnung ?? '—';
    }
    if (entity === 'kpi_erfassung' && fieldKey === 'organisationseinheit') {
      const match = (lists.organisationseinheitenList ?? []).find((r: any) => r.record_id === id);
      return match?.fields.name ?? '—';
    }
    if (entity === 'berichte_&_analysen' && fieldKey === 'organisationseinheit') {
      const match = (lists.organisationseinheitenList ?? []).find((r: any) => r.record_id === id);
      return match?.fields.name ?? '—';
    }
    if (entity === 'berichte_&_analysen' && fieldKey === 'kennzahlen') {
      const match = (lists.kennzahlenKatalogList ?? []).find((r: any) => r.record_id === id);
      return match?.fields.bezeichnung ?? '—';
    }
    return String(url);
  }, [getLookupLists]);

  const getFieldMeta = useCallback((entity: EntityKey) => {
    switch (entity) {
      case 'organisationseinheiten': return ORGANISATIONSEINHEITEN_FIELDS;
      case 'mitarbeiter': return MITARBEITER_FIELDS;
      case 'kennzahlen_katalog': return KENNZAHLENKATALOG_FIELDS;
      case 'kpi_erfassung': return KPIERFASSUNG_FIELDS;
      case 'berichte_&_analysen': return BERICHTEANALYSEN_FIELDS;
      default: return [];
    }
  }, []);

  const getFilteredRecords = useCallback((entity: EntityKey) => {
    const records = getRecords(entity);
    const s = search.toLowerCase();
    const searched = !s ? records : records.filter((r: any) => {
      return Object.values(r.fields).some((v: any) => {
        if (v == null) return false;
        if (Array.isArray(v)) return v.some((item: any) => typeof item === 'object' && item !== null && 'label' in item ? String((item as any).label).toLowerCase().includes(s) : String(item).toLowerCase().includes(s));
        if (typeof v === 'object' && 'label' in (v as any)) return String((v as any).label).toLowerCase().includes(s);
        return String(v).toLowerCase().includes(s);
      });
    });
    const entityFilters = filters[entity] ?? {};
    const fieldMeta = getFieldMeta(entity);
    return searched.filter((r: any) => {
      return fieldMeta.every((fm: any) => {
        const fv = entityFilters[fm.key];
        if (!fv || fv === '') return true;
        const val = r.fields?.[fm.key];
        if (fm.type === 'bool') {
          if (fv === 'true') return val === true;
          if (fv === 'false') return val !== true;
          return true;
        }
        if (fm.type === 'lookup/select' || fm.type === 'lookup/radio') {
          const label = val && typeof val === 'object' && 'label' in val ? val.label : '';
          return String(label).toLowerCase().includes(fv.toLowerCase());
        }
        if (fm.type.includes('multiplelookup')) {
          if (!Array.isArray(val)) return false;
          return val.some((item: any) => String(item?.label ?? '').toLowerCase().includes(fv.toLowerCase()));
        }
        if (fm.type.includes('applookup')) {
          const display = getApplookupDisplay(entity, fm.key, val);
          return String(display).toLowerCase().includes(fv.toLowerCase());
        }
        return String(val ?? '').toLowerCase().includes(fv.toLowerCase());
      });
    });
  }, [getRecords, filters, getFieldMeta, getApplookupDisplay, search]);

  function toggleSort(key: string) {
    if (sortKey === key) {
      if (sortDir === 'asc') setSortDir('desc');
      else { setSortKey(''); setSortDir('asc'); }
    } else { setSortKey(key); setSortDir('asc'); }
  }

  function sortRecords<T extends { fields: Record<string, any> }>(recs: T[]): T[] {
    if (!sortKey) return recs;
    return [...recs].sort((a, b) => {
      let va: any = a.fields[sortKey], vb: any = b.fields[sortKey];
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === 'object' && 'label' in va) va = va.label;
      if (typeof vb === 'object' && 'label' in vb) vb = vb.label;
      if (typeof va === 'number' && typeof vb === 'number') return sortDir === 'asc' ? va - vb : vb - va;
      return sortDir === 'asc' ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
    });
  }

  const toggleSelect = useCallback((entity: EntityKey, id: string) => {
    setSelectedIds(prev => {
      const next = { ...prev, [entity]: new Set(prev[entity]) };
      if (next[entity].has(id)) next[entity].delete(id);
      else next[entity].add(id);
      return next;
    });
  }, []);

  const toggleSelectAll = useCallback((entity: EntityKey) => {
    const filtered = getFilteredRecords(entity);
    setSelectedIds(prev => {
      const allSelected = filtered.every((r: any) => prev[entity].has(r.record_id));
      const next = { ...prev, [entity]: new Set(prev[entity]) };
      if (allSelected) {
        filtered.forEach((r: any) => next[entity].delete(r.record_id));
      } else {
        filtered.forEach((r: any) => next[entity].add(r.record_id));
      }
      return next;
    });
  }, [getFilteredRecords]);

  const clearSelection = useCallback((entity: EntityKey) => {
    setSelectedIds(prev => ({ ...prev, [entity]: new Set() }));
  }, []);

  const getServiceMethods = useCallback((entity: EntityKey) => {
    switch (entity) {
      case 'organisationseinheiten': return {
        create: (fields: any) => LivingAppsService.createOrganisationseinheitenEntry(fields),
        update: (id: string, fields: any) => LivingAppsService.updateOrganisationseinheitenEntry(id, fields),
        remove: (id: string) => LivingAppsService.deleteOrganisationseinheitenEntry(id),
      };
      case 'mitarbeiter': return {
        create: (fields: any) => LivingAppsService.createMitarbeiterEntry(fields),
        update: (id: string, fields: any) => LivingAppsService.updateMitarbeiterEntry(id, fields),
        remove: (id: string) => LivingAppsService.deleteMitarbeiterEntry(id),
      };
      case 'kennzahlen_katalog': return {
        create: (fields: any) => LivingAppsService.createKennzahlenKatalogEntry(fields),
        update: (id: string, fields: any) => LivingAppsService.updateKennzahlenKatalogEntry(id, fields),
        remove: (id: string) => LivingAppsService.deleteKennzahlenKatalogEntry(id),
      };
      case 'kpi_erfassung': return {
        create: (fields: any) => LivingAppsService.createKpiErfassungEntry(fields),
        update: (id: string, fields: any) => LivingAppsService.updateKpiErfassungEntry(id, fields),
        remove: (id: string) => LivingAppsService.deleteKpiErfassungEntry(id),
      };
      case 'berichte_&_analysen': return {
        create: (fields: any) => LivingAppsService.createBerichteAnalysenEntry(fields),
        update: (id: string, fields: any) => LivingAppsService.updateBerichteAnalysenEntry(id, fields),
        remove: (id: string) => LivingAppsService.deleteBerichteAnalysenEntry(id),
      };
      default: return null;
    }
  }, []);

  async function handleCreate(entity: EntityKey, fields: any) {
    const svc = getServiceMethods(entity);
    if (!svc) return;
    await svc.create(fields);
    fetchAll();
    setCreateEntity(null);
  }

  async function handleUpdate(fields: any) {
    if (!dialogState) return;
    const svc = getServiceMethods(dialogState.entity);
    if (!svc) return;
    await svc.update(dialogState.record.record_id, fields);
    fetchAll();
    setDialogState(null);
  }

  async function handleBulkDelete() {
    if (!deleteTargets) return;
    const svc = getServiceMethods(deleteTargets.entity);
    if (!svc) return;
    setBulkLoading(true);
    try {
      for (const id of deleteTargets.ids) {
        await svc.remove(id);
      }
      clearSelection(deleteTargets.entity);
      fetchAll();
    } finally {
      setBulkLoading(false);
      setDeleteTargets(null);
    }
  }

  async function handleBulkClone() {
    const svc = getServiceMethods(activeTab);
    if (!svc) return;
    setBulkLoading(true);
    try {
      const records = getRecords(activeTab);
      const ids = Array.from(selectedIds[activeTab]);
      for (const id of ids) {
        const rec = records.find((r: any) => r.record_id === id);
        if (!rec) continue;
        const clean = cleanFieldsForApi(rec.fields, activeTab);
        await svc.create(clean as any);
      }
      clearSelection(activeTab);
      fetchAll();
    } finally {
      setBulkLoading(false);
    }
  }

  async function handleBulkEdit(fieldKey: string, value: any) {
    if (!bulkEditOpen) return;
    const svc = getServiceMethods(bulkEditOpen);
    if (!svc) return;
    setBulkLoading(true);
    try {
      const ids = Array.from(selectedIds[bulkEditOpen]);
      for (const id of ids) {
        await svc.update(id, { [fieldKey]: value });
      }
      clearSelection(bulkEditOpen);
      fetchAll();
    } finally {
      setBulkLoading(false);
      setBulkEditOpen(null);
    }
  }

  function updateFilter(entity: EntityKey, fieldKey: string, value: string) {
    setFilters(prev => ({
      ...prev,
      [entity]: { ...prev[entity], [fieldKey]: value },
    }));
  }

  function clearEntityFilters(entity: EntityKey) {
    setFilters(prev => ({ ...prev, [entity]: {} }));
  }

  const activeFilterCount = useMemo(() => {
    const f = filters[activeTab] ?? {};
    return Object.values(f).filter(v => v && v !== '').length;
  }, [filters, activeTab]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-32 gap-4">
        <p className="text-destructive">{error.message}</p>
        <Button onClick={fetchAll}>Erneut versuchen</Button>
      </div>
    );
  }

  const filtered = getFilteredRecords(activeTab);
  const sel = selectedIds[activeTab];
  const allFiltered = filtered.every((r: any) => sel.has(r.record_id)) && filtered.length > 0;
  const fieldMeta = getFieldMeta(activeTab);

  return (
    <PageShell
      title="Verwaltung"
      subtitle="Alle Daten verwalten"
      action={
        <Button onClick={() => setCreateEntity(activeTab)} className="shrink-0">
          <IconPlus className="h-4 w-4 mr-2" /> Hinzufügen
        </Button>
      }
    >
      <div className="flex gap-2 flex-wrap">
        {ENTITY_TABS.map(tab => {
          const count = getRecords(tab.key).length;
          return (
            <button
              key={tab.key}
              onClick={() => { setActiveTab(tab.key); setSearch(''); setSortKey(''); setSortDir('asc'); fetchAll(); }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                activeTab === tab.key
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted text-muted-foreground hover:bg-muted/80'
              }`}
            >
              {tab.label}
              <Badge variant="secondary" className="ml-1 text-xs">{count}</Badge>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="relative w-full max-w-sm">
            <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Suchen..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="pl-9 h-9"
            />
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowFilters(f => !f)} className="gap-2">
            <IconFilter className="h-4 w-4" />
            Filtern
            {activeFilterCount > 0 && (
              <Badge variant="secondary" className="ml-1">{activeFilterCount}</Badge>
            )}
          </Button>
          {activeFilterCount > 0 && (
            <Button variant="ghost" size="sm" onClick={() => clearEntityFilters(activeTab)}>
              Filter zurücksetzen
            </Button>
          )}
        </div>
        {sel.size > 0 && (
          <div className="flex items-center gap-2 flex-wrap bg-muted/60 rounded-lg px-3 py-1.5">
            <span className="text-sm font-medium">{sel.size} ausgewählt</span>
            <Button variant="outline" size="sm" onClick={() => setBulkEditOpen(activeTab)}>
              <IconPencil className="h-3.5 w-3.5 sm:mr-1" /> <span className="hidden sm:inline">Feld bearbeiten</span>
            </Button>
            <Button variant="outline" size="sm" onClick={() => handleBulkClone()}>
              <IconCopy className="h-3.5 w-3.5 sm:mr-1" /> <span className="hidden sm:inline">Kopieren</span>
            </Button>
            <Button variant="destructive" size="sm" onClick={() => setDeleteTargets({ entity: activeTab, ids: Array.from(sel) })}>
              <IconTrash className="h-3.5 w-3.5 sm:mr-1" /> <span className="hidden sm:inline">Ausgewählte löschen</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={() => clearSelection(activeTab)}>
              <IconX className="h-3.5 w-3.5 sm:mr-1" /> <span className="hidden sm:inline">Auswahl aufheben</span>
            </Button>
          </div>
        )}
      </div>

      {showFilters && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 p-4 rounded-lg border bg-muted/30">
          {fieldMeta.map((fm: any) => (
            <div key={fm.key} className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">{fm.label}</label>
              {fm.type === 'bool' ? (
                <Select value={filters[activeTab]?.[fm.key] ?? ''} onValueChange={v => updateFilter(activeTab, fm.key, v === 'all' ? '' : v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Alle" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Alle</SelectItem>
                    <SelectItem value="true">Ja</SelectItem>
                    <SelectItem value="false">Nein</SelectItem>
                  </SelectContent>
                </Select>
              ) : fm.type === 'lookup/select' || fm.type === 'lookup/radio' ? (
                <Select value={filters[activeTab]?.[fm.key] ?? ''} onValueChange={v => updateFilter(activeTab, fm.key, v === 'all' ? '' : v)}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Alle" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Alle</SelectItem>
                    {fm.options?.map((o: any) => (
                      <SelectItem key={o.key} value={o.label}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  className="h-8 text-xs"
                  placeholder="Filtern..."
                  value={filters[activeTab]?.[fm.key] ?? ''}
                  onChange={e => updateFilter(activeTab, fm.key, e.target.value)}
                />
              )}
            </div>
          ))}
        </div>
      )}

      <div className="rounded-[27px] bg-card shadow-lg overflow-x-auto">
        <Table className="[&_tbody_td]:px-6 [&_tbody_td]:py-2 [&_tbody_td]:text-base [&_tbody_td]:font-medium [&_tbody_tr:first-child_td]:pt-6 [&_tbody_tr:last-child_td]:pb-10">
          <TableHeader className="bg-secondary">
            <TableRow className="border-b border-input">
              <TableHead className="w-10 px-6">
                <Checkbox
                  checked={allFiltered}
                  onCheckedChange={() => toggleSelectAll(activeTab)}
                />
              </TableHead>
              {fieldMeta.map((fm: any) => (
                <TableHead key={fm.key} className="uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6 cursor-pointer select-none hover:text-foreground transition-colors" onClick={() => toggleSort(fm.key)}>
                  <span className="inline-flex items-center gap-1">
                    {fm.label}
                    {sortKey === fm.key ? (sortDir === 'asc' ? <IconArrowUp size={14} /> : <IconArrowDown size={14} />) : <IconArrowsUpDown size={14} className="opacity-30" />}
                  </span>
                </TableHead>
              ))}
              <TableHead className="w-24 uppercase text-xs font-semibold text-secondary-foreground tracking-wider px-6">Aktionen</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortRecords(filtered).map((record: any) => (
              <TableRow key={record.record_id} className={`transition-colors cursor-pointer ${sel.has(record.record_id) ? "bg-primary/5" : "hover:bg-muted/50"}`} onClick={(e) => { if ((e.target as HTMLElement).closest('button, [role="checkbox"]')) return; setViewState({ entity: activeTab, record }); }}>
                <TableCell>
                  <Checkbox
                    checked={sel.has(record.record_id)}
                    onCheckedChange={() => toggleSelect(activeTab, record.record_id)}
                  />
                </TableCell>
                {fieldMeta.map((fm: any) => {
                  const val = record.fields?.[fm.key];
                  if (fm.type === 'bool') {
                    return (
                      <TableCell key={fm.key}>
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${
                          val ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                        }`}>
                          {val ? 'Ja' : 'Nein'}
                        </span>
                      </TableCell>
                    );
                  }
                  if (fm.type === 'lookup/select' || fm.type === 'lookup/radio') {
                    return <TableCell key={fm.key}><span className="inline-flex items-center bg-secondary border border-[#bfdbfe] text-[#2563eb] rounded-[10px] px-2 py-1 text-sm font-medium">{val?.label ?? '—'}</span></TableCell>;
                  }
                  if (fm.type.startsWith('multiplelookup')) {
                    return <TableCell key={fm.key}>{Array.isArray(val) ? val.map((v: any) => v?.label ?? v).join(', ') : '—'}</TableCell>;
                  }
                  if (fm.type.startsWith('multipleapplookup')) {
                    return (
                      <TableCell key={fm.key}>
                        {Array.isArray(val) && val.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {val.map((url: any, i: number) => (
                              <span key={i} className="inline-flex items-center bg-secondary border border-[#bfdbfe] text-[#2563eb] rounded-[10px] px-2 py-1 text-sm font-medium">{getApplookupDisplay(activeTab, fm.key, url)}</span>
                            ))}
                          </div>
                        ) : '—'}
                      </TableCell>
                    );
                  }
                  if (fm.type.startsWith('applookup')) {
                    return <TableCell key={fm.key}><span className="inline-flex items-center bg-secondary border border-[#bfdbfe] text-[#2563eb] rounded-[10px] px-2 py-1 text-sm font-medium">{getApplookupDisplay(activeTab, fm.key, val)}</span></TableCell>;
                  }
                  if (fm.type.includes('date')) {
                    return <TableCell key={fm.key} className="text-muted-foreground">{fmtDate(val)}</TableCell>;
                  }
                  if (fm.type.startsWith('file')) {
                    return (
                      <TableCell key={fm.key}>
                        {val ? (
                          <div className="relative h-8 w-8 rounded bg-muted overflow-hidden">
                            <img src={val} alt="" className="h-full w-full object-cover" onError={e => { (e.target as HTMLImageElement).style.display = "none"; }} />
                          </div>
                        ) : '—'}
                      </TableCell>
                    );
                  }
                  if (fm.type === 'string/textarea') {
                    return <TableCell key={fm.key} className="max-w-xs"><span className="truncate block">{val ?? '—'}</span></TableCell>;
                  }
                  if (fm.type === 'geo') {
                    return (
                      <TableCell key={fm.key} className="max-w-[200px]">
                        <span className="truncate block" title={val ? `${val.lat}, ${val.long}` : undefined}>
                          {val?.info ?? (val ? `${val.lat?.toFixed(4)}, ${val.long?.toFixed(4)}` : '—')}
                        </span>
                      </TableCell>
                    );
                  }
                  return <TableCell key={fm.key}>{val ?? '—'}</TableCell>;
                })}
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => setDialogState({ entity: activeTab, record })}>
                      <IconPencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleteTargets({ entity: activeTab, ids: [record.record_id] })}>
                      <IconTrash className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {filtered.length === 0 && (
              <TableRow>
                <TableCell colSpan={fieldMeta.length + 2} className="text-center py-16 text-muted-foreground">
                  Keine Ergebnisse gefunden.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {(createEntity === 'organisationseinheiten' || dialogState?.entity === 'organisationseinheiten') && (
        <OrganisationseinheitenDialog
          open={createEntity === 'organisationseinheiten' || dialogState?.entity === 'organisationseinheiten'}
          onClose={() => { setCreateEntity(null); setDialogState(null); }}
          onSubmit={dialogState?.entity === 'organisationseinheiten' ? handleUpdate : (fields: any) => handleCreate('organisationseinheiten', fields)}
          defaultValues={dialogState?.entity === 'organisationseinheiten' ? dialogState.record?.fields : undefined}
          enablePhotoScan={AI_PHOTO_SCAN['Organisationseinheiten']}
          enablePhotoLocation={AI_PHOTO_LOCATION['Organisationseinheiten']}
        />
      )}
      {(createEntity === 'mitarbeiter' || dialogState?.entity === 'mitarbeiter') && (
        <MitarbeiterDialog
          open={createEntity === 'mitarbeiter' || dialogState?.entity === 'mitarbeiter'}
          onClose={() => { setCreateEntity(null); setDialogState(null); }}
          onSubmit={dialogState?.entity === 'mitarbeiter' ? handleUpdate : (fields: any) => handleCreate('mitarbeiter', fields)}
          defaultValues={dialogState?.entity === 'mitarbeiter' ? dialogState.record?.fields : undefined}
          organisationseinheitenList={(data as any).organisationseinheiten ?? []}
          enablePhotoScan={AI_PHOTO_SCAN['Mitarbeiter']}
          enablePhotoLocation={AI_PHOTO_LOCATION['Mitarbeiter']}
        />
      )}
      {(createEntity === 'kennzahlen_katalog' || dialogState?.entity === 'kennzahlen_katalog') && (
        <KennzahlenKatalogDialog
          open={createEntity === 'kennzahlen_katalog' || dialogState?.entity === 'kennzahlen_katalog'}
          onClose={() => { setCreateEntity(null); setDialogState(null); }}
          onSubmit={dialogState?.entity === 'kennzahlen_katalog' ? handleUpdate : (fields: any) => handleCreate('kennzahlen_katalog', fields)}
          defaultValues={dialogState?.entity === 'kennzahlen_katalog' ? dialogState.record?.fields : undefined}
          enablePhotoScan={AI_PHOTO_SCAN['KennzahlenKatalog']}
          enablePhotoLocation={AI_PHOTO_LOCATION['KennzahlenKatalog']}
        />
      )}
      {(createEntity === 'kpi_erfassung' || dialogState?.entity === 'kpi_erfassung') && (
        <KpiErfassungDialog
          open={createEntity === 'kpi_erfassung' || dialogState?.entity === 'kpi_erfassung'}
          onClose={() => { setCreateEntity(null); setDialogState(null); }}
          onSubmit={dialogState?.entity === 'kpi_erfassung' ? handleUpdate : (fields: any) => handleCreate('kpi_erfassung', fields)}
          defaultValues={dialogState?.entity === 'kpi_erfassung' ? dialogState.record?.fields : undefined}
          kennzahlenKatalogList={(data as any).kennzahlenKatalog ?? []}
          organisationseinheitenList={(data as any).organisationseinheiten ?? []}
          enablePhotoScan={AI_PHOTO_SCAN['KpiErfassung']}
          enablePhotoLocation={AI_PHOTO_LOCATION['KpiErfassung']}
        />
      )}
      {(createEntity === 'berichte_&_analysen' || dialogState?.entity === 'berichte_&_analysen') && (
        <BerichteAnalysenDialog
          open={createEntity === 'berichte_&_analysen' || dialogState?.entity === 'berichte_&_analysen'}
          onClose={() => { setCreateEntity(null); setDialogState(null); }}
          onSubmit={dialogState?.entity === 'berichte_&_analysen' ? handleUpdate : (fields: any) => handleCreate('berichte_&_analysen', fields)}
          defaultValues={dialogState?.entity === 'berichte_&_analysen' ? dialogState.record?.fields : undefined}
          organisationseinheitenList={(data as any).organisationseinheiten ?? []}
          kennzahlenKatalogList={(data as any).kennzahlenKatalog ?? []}
          enablePhotoScan={AI_PHOTO_SCAN['BerichteAnalysen']}
          enablePhotoLocation={AI_PHOTO_LOCATION['BerichteAnalysen']}
        />
      )}
      {viewState?.entity === 'organisationseinheiten' && (
        <OrganisationseinheitenViewDialog
          open={viewState?.entity === 'organisationseinheiten'}
          onClose={() => setViewState(null)}
          record={viewState?.record}
          onEdit={(r: any) => { setViewState(null); setDialogState({ entity: 'organisationseinheiten', record: r }); }}
        />
      )}
      {viewState?.entity === 'mitarbeiter' && (
        <MitarbeiterViewDialog
          open={viewState?.entity === 'mitarbeiter'}
          onClose={() => setViewState(null)}
          record={viewState?.record}
          onEdit={(r: any) => { setViewState(null); setDialogState({ entity: 'mitarbeiter', record: r }); }}
          organisationseinheitenList={(data as any).organisationseinheiten ?? []}
        />
      )}
      {viewState?.entity === 'kennzahlen_katalog' && (
        <KennzahlenKatalogViewDialog
          open={viewState?.entity === 'kennzahlen_katalog'}
          onClose={() => setViewState(null)}
          record={viewState?.record}
          onEdit={(r: any) => { setViewState(null); setDialogState({ entity: 'kennzahlen_katalog', record: r }); }}
        />
      )}
      {viewState?.entity === 'kpi_erfassung' && (
        <KpiErfassungViewDialog
          open={viewState?.entity === 'kpi_erfassung'}
          onClose={() => setViewState(null)}
          record={viewState?.record}
          onEdit={(r: any) => { setViewState(null); setDialogState({ entity: 'kpi_erfassung', record: r }); }}
          kennzahlenKatalogList={(data as any).kennzahlenKatalog ?? []}
          organisationseinheitenList={(data as any).organisationseinheiten ?? []}
        />
      )}
      {viewState?.entity === 'berichte_&_analysen' && (
        <BerichteAnalysenViewDialog
          open={viewState?.entity === 'berichte_&_analysen'}
          onClose={() => setViewState(null)}
          record={viewState?.record}
          onEdit={(r: any) => { setViewState(null); setDialogState({ entity: 'berichte_&_analysen', record: r }); }}
          organisationseinheitenList={(data as any).organisationseinheiten ?? []}
          kennzahlenKatalogList={(data as any).kennzahlenKatalog ?? []}
        />
      )}

      <BulkEditDialog
        open={!!bulkEditOpen}
        onClose={() => setBulkEditOpen(null)}
        onApply={handleBulkEdit}
        fields={bulkEditOpen ? getFieldMeta(bulkEditOpen) : []}
        selectedCount={bulkEditOpen ? selectedIds[bulkEditOpen].size : 0}
        loading={bulkLoading}
        lookupLists={bulkEditOpen ? getLookupLists(bulkEditOpen) : {}}
      />

      <ConfirmDialog
        open={!!deleteTargets}
        onClose={() => setDeleteTargets(null)}
        onConfirm={handleBulkDelete}
        title="Ausgewählte löschen"
        description={`Sollen ${deleteTargets?.ids.length ?? 0} Einträge wirklich gelöscht werden? Diese Aktion kann nicht rückgängig gemacht werden.`}
      />
    </PageShell>
  );
}