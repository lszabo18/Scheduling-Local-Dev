import { useState, useMemo, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Clock, MapPin, RotateCcw, CheckCircle, XCircle, Filter, Download, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch } from '../auth/apiFetch';
import {
  format, startOfMonth, endOfMonth, eachDayOfInterval,
  isSameMonth, isSameDay, addMonths, subMonths, startOfWeek, endOfWeek,
} from 'date-fns';
import { Visit, Recommendation } from '../types/types';
import { RecommendationsPanel } from '../components/RecommendationsPanel';
import { ExportModal } from '../components/ExportModal';
import { EditVisitModal } from '../components/EditVisitModal';
import { ConfirmDialog } from '../components/ConfirmDialog';

const STATUS_DOT: Record<string, string> = {
  Assigned:   'bg-orange-400',
  Unassigned: 'bg-red-400',
  Completed:  'bg-green-400',
  Cancelled:  'bg-red-300',
};
const STATUS_BADGE: Record<string, string> = {
  Assigned:   'bg-orange-100 text-orange-700',
  Unassigned: 'bg-red-100 text-red-700',
  Completed:  'bg-green-100 text-green-700',
  Cancelled:  'bg-red-100 text-red-700',
};

function visitKey(v: Visit) {
  if (v.Status === 'Open') return v.ClinicianName ? 'Assigned' : 'Unassigned';
  return v.Status;
}
const DISCIPLINE_BADGE: Record<string, string> = {
  PT:  'bg-green-100 text-green-700',
  OT:  'bg-teal-100 text-teal-700',
  RN:  'bg-rose-100 text-rose-700',
  LPN: 'bg-orange-100 text-orange-700',
};
const TEAM_BADGE: Record<string, string> = {
  East: 'bg-blue-100 text-blue-700',
  West: 'bg-purple-100 text-purple-700',
};

const DISCIPLINES = ['PT', 'OT', 'RN', 'LPN'];
const TEAMS       = ['East', 'West'];

type AssignFilter = 'All' | 'Unassigned' | 'Assigned' | 'Completed' | 'Cancelled';

function matchesFilter(
  v: Visit,
  assignFilter: AssignFilter,
  discipline: string,
  team: string,
  clinician: string,
  patient: string,
) {
  if (discipline && v.Discipline !== discipline) return false;
  if (team && v.Team !== team) return false;
  if (clinician && !(v.ClinicianName?.toLowerCase().includes(clinician.toLowerCase()))) return false;
  if (patient && !v.PatientName.toLowerCase().includes(patient.toLowerCase())) return false;
  if (assignFilter === 'Unassigned') return v.Status === 'Open' && !v.ClinicianName;
  if (assignFilter === 'Assigned')   return v.Status === 'Open' && !!v.ClinicianName;
  if (assignFilter === 'Completed')  return v.Status === 'Completed';
  if (assignFilter === 'Cancelled')  return v.Status === 'Cancelled';
  return true;
}

export function Schedule() {
  const [currentDate, setCurrentDate]     = useState(new Date());
  const [selectedDate, setSelectedDate]   = useState<Date | null>(null);
  const [visits, setVisits]               = useState<Visit[]>([]);
  const [selectedVisit, setSelectedVisit] = useState<Visit | null>(null);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [panelLoading, setPanelLoading]   = useState(false);
  const [assignError, setAssignError]     = useState<string | null>(null);

  const [localNotes, setLocalNotes]   = useState<Record<number, string>>({});
  const [showExport, setShowExport]   = useState(false);
  const [editVisit, setEditVisit]     = useState<Visit | null>(null);
  const [confirm, setConfirm]         = useState<{ message: string; onConfirm: () => void } | null>(null);

  // Filters
  const [assignFilter, setAssignFilter]   = useState<AssignFilter>('All');
  const [filterDiscipline, setFilterDiscipline] = useState('');
  const [filterTeam, setFilterTeam]       = useState('');
  const [filterClinician, setFilterClinician]   = useState('');
  const [filterPatient, setFilterPatient]       = useState('');
  const [clinicianNames, setClinicianNames]     = useState<string[]>([]);

  useEffect(() => {
    apiFetch('/api/clinicians').then(r => r.json()).then(data => {
      if (Array.isArray(data)) setClinicianNames(data.map((c: { ClinicianName: string }) => c.ClinicianName).sort());
    });
  }, []);

  const monthStart    = startOfMonth(currentDate);
  const monthEnd      = endOfMonth(currentDate);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd   = endOfWeek(monthEnd);
  const calendarDays  = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const startStr = format(calendarStart, 'yyyy-MM-dd');
  const endStr   = format(calendarEnd,   'yyyy-MM-dd');

  const fetchVisits = useCallback(() => {
    apiFetch(`/api/visits?startDate=${startStr}&endDate=${endStr}`)
      .then(r => r.json())
      .then(data => setVisits(Array.isArray(data) ? data : []));
  }, [startStr, endStr]);

  useEffect(() => { fetchVisits(); }, [fetchVisits]);

  const visitsByDate = useMemo(() => {
    const map = new Map<string, Visit[]>();
    visits.forEach(v => {
      if (!map.has(v.Date)) map.set(v.Date, []);
      map.get(v.Date)!.push(v);
    });
    return map;
  }, [visits]);

  const filteredVisitsByDate = useMemo(() => {
    const map = new Map<string, Visit[]>();
    visits.forEach(v => {
      if (!matchesFilter(v, assignFilter, filterDiscipline, filterTeam, filterClinician, filterPatient)) return;
      if (!map.has(v.Date)) map.set(v.Date, []);
      map.get(v.Date)!.push(v);
    });
    return map;
  }, [visits, assignFilter, filterDiscipline, filterTeam, filterClinician, filterPatient]);

  const STATUS_ORDER: Record<string, number> = { Open: 0, Completed: 1, Cancelled: 2 };

  const selectedVisits = useMemo(() => {
    if (!selectedDate) return [];
    const key = format(selectedDate, 'yyyy-MM-dd');
    const all = filteredVisitsByDate.get(key) ?? [];
    return [...all].sort((a, b) => {
      const aKey = a.Status === 'Open' && !a.ClinicianName ? 0 : STATUS_ORDER[a.Status] ?? 9;
      const bKey = b.Status === 'Open' && !b.ClinicianName ? 0 : STATUS_ORDER[b.Status] ?? 9;
      return aKey - bKey;
    });
  }, [selectedDate, filteredVisitsByDate]);

  const hasActiveFilter = assignFilter !== 'All' || filterDiscipline || filterTeam || filterClinician || filterPatient;

  function clearFilters() {
    setAssignFilter('All');
    setFilterDiscipline('');
    setFilterTeam('');
    setFilterClinician('');
    setFilterPatient('');
  }

  async function handleVisitClick(visit: Visit) {
    if (visit.Status !== 'Open' || visit.ClinicianName) return;
    setSelectedVisit(visit);
    setRecommendations([]);
    setAssignError(null);
    setPanelLoading(true);
    try {
      const res = await apiFetch(`/api/recommendations/${visit.VisitID}`);
      const data = await res.json();
      setRecommendations(data.recommendations ?? []);
    } finally {
      setPanelLoading(false);
    }
  }

  async function handleAssign(clinicianName: string) {
    if (!selectedVisit) return;
    setAssignError(null);
    const res = await apiFetch(`/api/visits/${selectedVisit.VisitID}/assign`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ clinicianName }),
    });
    if (!res.ok) {
      const body = await res.json();
      const msg = body.error ?? 'Assignment failed.';
      setAssignError(msg);
      toast.error(msg);
      return;
    }
    toast.success(`Visit assigned to ${clinicianName}`);
    setSelectedVisit(null);
    fetchVisits();
  }

  async function handleUnassign(visit: Visit) {
    const res = await apiFetch(`/api/visits/${visit.VisitID}/unassign`, { method: 'PATCH' });
    if (!res.ok) { toast.error('Failed to unassign visit'); return; }
    toast.success(`${visit.PatientName} unassigned`);
    fetchVisits();
  }

  async function handleComplete(visit: Visit) {
    const res = await apiFetch(`/api/visits/${visit.VisitID}/complete`, { method: 'PATCH' });
    if (!res.ok) { toast.error('Failed to mark complete'); return; }
    toast.success(`${visit.PatientName} marked complete`);
    fetchVisits();
  }

  function noteValue(v: Visit) {
    return v.VisitID in localNotes ? localNotes[v.VisitID] : (v.Comments ?? '');
  }

  async function handleSaveNote(v: Visit, value: string) {
    const trimmed = value.trim();
    if (trimmed === (v.Comments ?? '')) return;
    const res = await apiFetch(`/api/visits/${v.VisitID}/notes`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ comments: trimmed }),
    });
    if (!res.ok) { toast.error('Failed to save note'); return; }
    setVisits(prev => prev.map(vis =>
      vis.VisitID === v.VisitID ? { ...vis, Comments: trimmed || null } : vis
    ));
  }

  async function handleCancel(visit: Visit) {
    const res = await apiFetch(`/api/visits/${visit.VisitID}`, { method: 'DELETE' });
    if (!res.ok) { toast.error('Failed to remove visit'); return; }
    toast.success('Visit removed');
    fetchVisits();
  }

  return (
    <div className={`p-8 transition-all duration-200 ${selectedVisit ? 'mr-96' : ''}`}>
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="text-3xl mb-2">Assignment Schedule</h1>
          <p className="text-gray-600">View and manage visits by date</p>
        </div>
        <button
          onClick={() => setShowExport(true)}
          className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-sm text-gray-600"
        >
          <Download className="w-4 h-4" /> Export
        </button>
      </div>

      {/* Calendar */}
      <div className="bg-white rounded-lg border border-gray-200 p-6 mb-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl">{format(currentDate, 'MMMM yyyy')}</h2>
          <div className="flex gap-2">
            <button onClick={() => setCurrentDate(subMonths(currentDate, 1))} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button onClick={() => setCurrentDate(new Date())} className="px-4 py-2 hover:bg-gray-100 rounded-lg transition-colors text-sm">
              Today
            </button>
            <button onClick={() => setCurrentDate(addMonths(currentDate, 1))} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => (
            <div key={d} className="text-center text-xs text-gray-500 py-2 font-medium">{d}</div>
          ))}
          {calendarDays.map(day => {
            const dStr           = format(day, 'yyyy-MM-dd');
            const dayVisits      = visitsByDate.get(dStr) ?? [];
            const filteredVisits = filteredVisitsByDate.get(dStr) ?? [];
            const inMonth        = isSameMonth(day, currentDate);
            const isSelected     = selectedDate && isSameDay(day, selectedDate);
            const isToday        = isSameDay(day, new Date());
            const displayVisits  = hasActiveFilter ? filteredVisits : dayVisits;
            return (
              <button
                key={day.toISOString()}
                onClick={() => { setSelectedDate(day); setSelectedVisit(null); }}
                className={`min-h-20 p-1.5 rounded-lg border text-left transition-all
                  ${isSelected ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-blue-300 bg-white'}
                  ${!inMonth ? 'opacity-40' : ''}
                  ${isToday && !isSelected ? 'bg-blue-50' : ''}`}
              >
                <div className={`text-xs mb-1 font-medium ${isToday ? 'text-blue-600' : 'text-gray-700'}`}>
                  {format(day, 'd')}
                </div>
                <div className="space-y-0.5">
                  {displayVisits.slice(0, 3).map((v, i) => (
                    <div key={i} className={`h-1.5 rounded-full ${STATUS_DOT[visitKey(v)] ?? 'bg-gray-300'}`} />
                  ))}
                  {displayVisits.length > 3 && (
                    <p className="text-xs text-gray-400">+{displayVisits.length - 3}</p>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 flex items-center gap-4 text-xs">
          {([['Unassigned', 'bg-red-400'], ['Assigned', 'bg-orange-400'], ['Completed', 'bg-green-400'], ['Cancelled', 'bg-red-300']] as const).map(([label, color]) => (
            <div key={label} className="flex items-center gap-1.5">
              <div className={`w-2.5 h-2.5 rounded-full ${color}`} />
              <span className="text-gray-600">{label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Filter bar */}
      <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 text-sm text-gray-500 font-medium mr-1">
          <Filter className="w-3.5 h-3.5" /> Filter
        </div>

        {/* Assignment status */}
        <div className="flex gap-1.5 flex-wrap">
          {(['All', 'Unassigned', 'Assigned', 'Completed', 'Cancelled'] as AssignFilter[]).map(s => (
            <button
              key={s}
              onClick={() => setAssignFilter(s)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                assignFilter === s ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="h-5 w-px bg-gray-200 mx-1" />

        {/* Discipline */}
        <select
          value={filterDiscipline}
          onChange={e => setFilterDiscipline(e.target.value)}
          className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-400"
        >
          <option value="">All Disciplines</option>
          {DISCIPLINES.map(d => <option key={d} value={d}>{d}</option>)}
        </select>

        {/* Team */}
        <select
          value={filterTeam}
          onChange={e => setFilterTeam(e.target.value)}
          className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-400"
        >
          <option value="">All Teams</option>
          {TEAMS.map(t => <option key={t} value={t}>{t}</option>)}
        </select>

        <select value={filterClinician} onChange={e => setFilterClinician(e.target.value)}
          className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-400">
          <option value="">All Clinicians</option>
          {clinicianNames.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
        <input type="text" value={filterPatient} onChange={e => setFilterPatient(e.target.value)}
          placeholder="Search patient…"
          className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-400 w-36" />

        {hasActiveFilter && (
          <button
            onClick={clearFilters}
            className="text-xs text-blue-600 hover:underline ml-1"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Visit grid */}
      {selectedDate ? (
        <div>
          <div className="flex items-baseline gap-3 mb-4">
            <h3 className="text-lg font-medium text-gray-800">
              {format(selectedDate, 'EEEE, MMMM d')}
            </h3>
            <span className="text-sm text-gray-400">
              {selectedVisits.length} visit{selectedVisits.length !== 1 ? 's' : ''}
              {hasActiveFilter ? ' matching filters' : ''}
            </span>
          </div>

          {selectedVisits.length === 0 ? (
            <div className="bg-white rounded-lg border border-gray-200 p-10 text-center text-gray-500 text-sm">
              {hasActiveFilter ? 'No visits match the current filters for this day.' : 'No visits scheduled.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {selectedVisits.map(v => {
                const isActive    = v.VisitID === selectedVisit?.VisitID;
                const needsAssign = v.Status === 'Open' && !v.ClinicianName;
                const hasActions  = v.Status === 'Open' && !!v.ClinicianName;
                const badgeLabel  = v.Status === 'Open'
                  ? (v.ClinicianName ? 'Assigned' : 'Unassigned')
                  : v.Status;
                return (
                  <div
                    key={v.VisitID}
                    onClick={() => handleVisitClick(v)}
                    className={`bg-white rounded-lg border p-4 flex flex-col gap-3 transition-colors
                      ${isActive ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}
                      ${needsAssign ? 'cursor-pointer hover:border-blue-300 hover:shadow-sm' : ''}`}
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-sm text-gray-900 leading-snug">{v.PatientName}</p>
                      <span className={`shrink-0 px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_BADGE[visitKey(v)] ?? 'bg-gray-100 text-gray-700'}`}>
                        {badgeLabel}
                      </span>
                    </div>

                    {/* Tags */}
                    <div className="flex flex-wrap gap-1.5">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded ${DISCIPLINE_BADGE[v.Discipline] ?? 'bg-gray-100 text-gray-600'}`}>
                        {v.Discipline}
                      </span>
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded ${TEAM_BADGE[v.Team] ?? 'bg-gray-100 text-gray-600'}`}>
                        {v.Team}
                      </span>
                    </div>

                    {/* Details */}
                    <div className="text-xs text-gray-500 space-y-1">
                      <p>MRN {v.MRN} · {v.VisitType}</p>
                      {v.Location && (
                        <p className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 shrink-0" /> {v.Location}
                        </p>
                      )}
                      {v.ClinicianName && (
                        <p className="flex items-center gap-1">
                          <Clock className="w-3 h-3 shrink-0" /> {v.ClinicianName}
                        </p>
                      )}
                      {needsAssign && (
                        <p className="text-blue-500 font-medium">Click to assign</p>
                      )}
                    </div>

                    {/* Action buttons */}
                    {v.Status === 'Open' && (
                      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-gray-100" onClick={e => e.stopPropagation()}>
                        {hasActions && <>
                          <button onClick={() => handleComplete(v)} className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-green-50 text-green-700 hover:bg-green-100 transition-colors">
                            <CheckCircle className="w-3 h-3" /> Complete
                          </button>
                          <button onClick={() => handleUnassign(v)} className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-gray-50 text-gray-600 hover:bg-gray-100 transition-colors">
                            <RotateCcw className="w-3 h-3" /> Unassign
                          </button>
                        </>}
                        <button onClick={() => setEditVisit(v)} className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors">
                          <Pencil className="w-3 h-3" /> Edit
                        </button>
                        <button onClick={() => setConfirm({ message: `Permanently remove this visit for ${v.PatientName}? This cannot be undone.`, onConfirm: () => handleCancel(v) })} className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-red-50 text-red-600 hover:bg-red-100 transition-colors">
                          <XCircle className="w-3 h-3" /> Cancel
                        </button>
                      </div>
                    )}

                    {/* Notes */}
                    <div className="pt-2 border-t border-gray-100" onClick={e => e.stopPropagation()}>
                      <textarea
                        value={noteValue(v)}
                        onChange={e => setLocalNotes(prev => ({ ...prev, [v.VisitID]: e.target.value }))}
                        onBlur={e => handleSaveNote(v, e.target.value)}
                        placeholder="Add a note…"
                        rows={2}
                        className="w-full text-xs text-gray-600 placeholder-gray-300 resize-none bg-transparent border-0 focus:outline-none focus:ring-0 p-0 leading-relaxed"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-lg border border-gray-200 p-10 text-center text-gray-400 text-sm">
          Select a date on the calendar to view visits
        </div>
        )}

      {selectedVisit && (
        <RecommendationsPanel
          visit={selectedVisit}
          recommendations={recommendations}
          loading={panelLoading}
          error={assignError}
          onAssign={handleAssign}
          onClose={() => { setSelectedVisit(null); setAssignError(null); }}
        />
      )}
      {showExport && <ExportModal onClose={() => setShowExport(false)} />}
      {editVisit && (
        <EditVisitModal
          visit={editVisit}
          onClose={() => setEditVisit(null)}
          onSaved={fetchVisits}
        />
      )}
      {confirm && (
        <ConfirmDialog
          message={confirm.message}
          confirmLabel="Yes, Remove Visit"
          onConfirm={() => { confirm.onConfirm(); setConfirm(null); }}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
