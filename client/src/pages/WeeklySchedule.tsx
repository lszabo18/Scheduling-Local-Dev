import { useState, useMemo, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, CheckCircle, XCircle, RotateCcw, Filter, Download, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import {
  format, startOfWeek, endOfWeek, addWeeks, subWeeks,
  isSameDay, eachDayOfInterval,
} from 'date-fns';
import { Visit, Recommendation } from '../types/types';
import { RecommendationsPanel } from '../components/RecommendationsPanel';
import { ExportModal } from '../components/ExportModal';
import { EditVisitModal } from '../components/EditVisitModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { apiFetch } from '../auth/apiFetch';

const STATUS_DOT: Record<string, string> = {
  Assigned:   'bg-orange-400',
  Unassigned: 'bg-red-400',
  Completed:  'bg-green-400',
  Cancelled:  'bg-red-300',
};
const DISCIPLINE_BADGE: Record<string, string> = {
  PT:  'bg-green-100 text-green-700',
  OT:  'bg-teal-100 text-teal-700',
  RN:  'bg-rose-100 text-rose-700',
  LPN: 'bg-orange-100 text-orange-700',
};

const DISCIPLINES = ['PT', 'OT', 'RN', 'LPN'];
const TEAMS       = ['Team 1', 'Team 2'];
type AssignFilter = 'All' | 'Unassigned' | 'Assigned' | 'Completed' | 'Cancelled';

const CLINICIAN_COLORS = [
  { bg: 'bg-[#1b2e6d]',  border: 'border-[#111d44]',  dot: 'bg-[#1b2e6d]',  text: 'text-white',       subtext: 'text-white/80'   },
  { bg: 'bg-[#e2f1ff]',  border: 'border-[#4477bf]',  dot: 'bg-[#4477bf]',  text: 'text-[#1b2e6d]',   subtext: 'text-slate-500'  },
  { bg: 'bg-[#bb2057]',  border: 'border-[#8f1840]',  dot: 'bg-[#bb2057]',  text: 'text-white',       subtext: 'text-white/80'   },
  { bg: 'bg-[#4477bf]',  border: 'border-[#2d5a9e]',  dot: 'bg-[#4477bf]',  text: 'text-white',       subtext: 'text-white/80'   },
  { bg: 'bg-[#8AE886]',   border: 'border-lime-400',    dot: 'bg-lime-600',   text: 'text-[#366134]',    subtext: 'text-[#366134]'   },
  { bg: 'bg-violet-200',   border: 'border-violet-300',   dot: 'bg-[#bb2057]',  text: 'text-violet-900',   subtext: 'text-violet-600'  },
  { bg: 'bg-[#111E31]', border: 'border-purple-800',  dot: 'bg-purple-500', text: 'text-white',       subtext: 'text-white/80'   },
  { bg: 'bg-blue-600',  border: 'border-blue-950',   dot: 'bg-blue-600',  text: 'text-white',   subtext: 'text-white/80'  },
  { bg: 'bg-[#4339AC]',   border: 'border-teal-800',    dot: 'bg-teal-500',   text: 'text-white',       subtext: 'text-white/80'   },
  { bg: 'bg-pink-300', border: 'border-pink-900',  dot: 'bg-pink-300', text: 'text-pink-950',  subtext: 'text-pink-950' },
  { bg: 'bg-emerald-200',border: 'border-emerald-400', dot: 'bg-emerald-600',text: 'text-emerald-900', subtext: 'text-emerald-700'},
];


function visitKey(v: Visit) {
  if (v.Status === 'Open') return v.ClinicianName ? 'Assigned' : 'Unassigned';
  return v.Status;
}

function matchesFilter(
  v: Visit, assignFilter: AssignFilter,
  discipline: string, team: string, clinician: string, patient: string,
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

export function WeeklySchedule() {
  const [currentDate, setCurrentDate]     = useState(new Date());
  const [visits, setVisits]               = useState<Visit[]>([]);
  const [selectedVisit, setSelectedVisit] = useState<Visit | null>(null);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [panelLoading, setPanelLoading]   = useState(false);
  const [assignError, setAssignError]     = useState<string | null>(null);
  const [showExport, setShowExport]       = useState(false);
  const [editVisit, setEditVisit]         = useState<Visit | null>(null);
  const [confirm, setConfirm]             = useState<{ message: string; onConfirm: () => void } | null>(null);

  const [assignFilter, setAssignFilter]         = useState<AssignFilter>('All');
  const [filterDiscipline, setFilterDiscipline] = useState('');
  const [filterTeam, setFilterTeam]             = useState('');
  const [filterClinician, setFilterClinician]   = useState('');
  const [filterPatient, setFilterPatient]       = useState('');
  const [clinicianNames, setClinicianNames]     = useState<string[]>([]);

  useEffect(() => {
    apiFetch('/api/clinicians').then(r => r.json()).then(data => {
      if (Array.isArray(data)) setClinicianNames(data.map((c: { ClinicianName: string }) => c.ClinicianName).sort());
    });
  }, []);

  const weekStart = startOfWeek(currentDate);
  const weekEnd   = endOfWeek(currentDate);
  const weekDays  = eachDayOfInterval({ start: weekStart, end: weekEnd });
  const startStr  = format(weekStart, 'yyyy-MM-dd');
  const endStr    = format(weekEnd,   'yyyy-MM-dd');

  const fetchVisits = useCallback(() => {
    apiFetch(`/api/visits?startDate=${startStr}&endDate=${endStr}`)
      .then(r => r.json())
      .then(data => setVisits(Array.isArray(data) ? data : []));
  }, [startStr, endStr]);

  useEffect(() => { fetchVisits(); }, [fetchVisits]);

  const filteredVisitsByDate = useMemo(() => {
    const map = new Map<string, Visit[]>();
    visits.forEach(v => {
      if (!matchesFilter(v, assignFilter, filterDiscipline, filterTeam, filterClinician, filterPatient)) return;
      if (!map.has(v.Date)) map.set(v.Date, []);
      map.get(v.Date)!.push(v);
    });
    return map;
  }, [visits, assignFilter, filterDiscipline, filterTeam, filterClinician, filterPatient]);

  const clinicianColorMap = useMemo(() => {
    const names = [...new Set(
      visits.map(v => v.ClinicianName).filter((n): n is string => !!n)
    )].sort((a, b) => a.localeCompare(b));
    const map = new Map<string, typeof CLINICIAN_COLORS[0]>();
    names.forEach((name, i) => map.set(name, CLINICIAN_COLORS[i % CLINICIAN_COLORS.length]));
    return map;
  }, [visits]);

  const hasActiveFilter = assignFilter !== 'All' || filterDiscipline || filterTeam || filterClinician || filterPatient;
  function clearFilters() {
    setAssignFilter('All'); setFilterDiscipline(''); setFilterTeam(''); setFilterClinician(''); setFilterPatient('');
  }

  async function handleVisitClick(visit: Visit) {
    if (visit.Status !== 'Open' || visit.ClinicianName) return;
    setSelectedVisit(visit);
    setRecommendations([]);
    setAssignError(null);
    setPanelLoading(true);
    try {
      const res  = await apiFetch(`/api/recommendations/${visit.VisitID}`);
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
      const msg  = body.error ?? 'Assignment failed.';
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

  async function handleCancel(visit: Visit) {
    const res = await apiFetch(`/api/visits/${visit.VisitID}`, { method: 'DELETE' });
    if (!res.ok) { toast.error('Failed to remove visit'); return; }
    toast.success('Visit removed');
    fetchVisits();
  }

  return (
    <div className={`p-8 transition-all duration-200 ${selectedVisit ? 'mr-96' : ''}`}>
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl mb-1">Weekly Schedule</h1>
          <p className="text-gray-500 text-sm">
            {format(weekStart, 'MMM d')} – {format(weekEnd, 'MMM d, yyyy')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowExport(true)}
            className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors text-sm text-gray-600"
          >
            <Download className="w-4 h-4" /> Export
          </button>
        <div className="flex gap-2">
          <button onClick={() => setCurrentDate(subWeeks(currentDate, 1))} className="p-2 bg-white border border-gray-200 hover:bg-gray-50 rounded-lg transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button onClick={() => setCurrentDate(new Date())} className="px-4 py-2 bg-white border border-gray-200 hover:bg-gray-50 rounded-lg transition-colors text-sm">
            This Week
          </button>
          <button onClick={() => setCurrentDate(addWeeks(currentDate, 1))} className="p-2 bg-white border border-gray-200 hover:bg-gray-50 rounded-lg transition-colors">
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
        </div>
      </div>

      {/* Filter bar */}
      <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 text-sm text-gray-500 font-medium mr-1">
          <Filter className="w-3.5 h-3.5" /> Filter
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {(['All', 'Unassigned', 'Assigned', 'Completed', 'Cancelled'] as AssignFilter[]).map(s => (
            <button key={s} onClick={() => setAssignFilter(s)}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${assignFilter === s ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
              {s}
            </button>
          ))}
        </div>
        <div className="h-5 w-px bg-gray-200 mx-1" />
        <select value={filterDiscipline} onChange={e => setFilterDiscipline(e.target.value)}
          className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-400">
          <option value="">All Disciplines</option>
          {DISCIPLINES.map(d => <option key={d} value={d}>{d}</option>)}
        </select>
        <select value={filterTeam} onChange={e => setFilterTeam(e.target.value)}
          className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-400">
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
          <button onClick={clearFilters} className="text-xs text-blue-600 hover:underline ml-1">Clear filters</button>
        )}
      </div>

      {/* Clinician legend */}
      {clinicianColorMap.size > 0 && (
        <div className="bg-white rounded-lg border border-gray-200 px-4 py-2.5 mb-4 flex flex-wrap gap-3">
          {[...clinicianColorMap.entries()].map(([name, color]) => (
            <button key={name} onClick={() => setFilterClinician(filterClinician === name ? '' : name)}
              className={`flex items-center gap-1.5 text-xs transition-opacity ${filterClinician && filterClinician !== name ? 'opacity-40' : 'opacity-100'}`}>
              <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${color.dot}`} />
              <span className="text-gray-700">{name}</span>
            </button>
          ))}
        </div>
      )}

      {/* Week grid */}
      <div className="overflow-x-auto pb-4">
        <div className="grid grid-cols-7 gap-3 min-w-[840px]">
          {weekDays.map(day => {
            const dStr      = format(day, 'yyyy-MM-dd');
            const dayVisits = filteredVisitsByDate.get(dStr) ?? [];
            const isToday   = isSameDay(day, new Date());

            return (
              <div key={dStr} className="flex flex-col min-w-0">
                {/* Day header */}
                <div className={`rounded-lg p-3 mb-2 text-center border ${isToday ? 'bg-blue-600 text-white border-blue-600' : 'bg-white border-gray-200 text-gray-700'}`}>
                  <p className={`text-xs font-semibold uppercase tracking-widest ${isToday ? 'text-blue-200' : 'text-gray-400'}`}>
                    {format(day, 'EEE')}
                  </p>
                  <p className="text-2xl font-light mt-0.5">{format(day, 'd')}</p>
                  <p className={`text-xs mt-0.5 ${isToday ? 'text-blue-200' : 'text-gray-400'}`}>
                    {dayVisits.length} visit{dayVisits.length !== 1 ? 's' : ''}
                  </p>
                </div>

                {/* Cards */}
                <div className="space-y-2">
                  {dayVisits.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-gray-200 p-4 text-center">
                      <p className="text-xs text-gray-300">No visits</p>
                    </div>
                  ) : (
                    dayVisits.map(v => {
                      const key         = visitKey(v);
                      const needsAssign = v.Status === 'Open' && !v.ClinicianName;
                      const hasActions  = v.Status === 'Open' && !!v.ClinicianName;
                      const isSelected  = v.VisitID === selectedVisit?.VisitID;
                      const clrColor    = v.ClinicianName ? clinicianColorMap.get(v.ClinicianName) ?? null : null;
                      return (
                        <div
                          key={v.VisitID}
                          onClick={() => handleVisitClick(v)}
                          className={`rounded-lg border p-2.5 transition-colors
                            ${isSelected  ? 'border-blue-500 bg-blue-50' : clrColor ? `${clrColor.bg} ${clrColor.border}` : 'bg-white border-gray-200'}
                            ${needsAssign ? 'cursor-pointer hover:shadow-sm' : ''}`}
                        >
                          <div className="flex items-start gap-1.5 mb-1.5">
                            <div className={`w-2 h-2 rounded-full mt-0.5 shrink-0 ${STATUS_DOT[key] ?? 'bg-gray-300'}`} />
                            <p className={`text-xs font-medium leading-tight line-clamp-2 ${clrColor?.text ?? 'text-gray-800'}`}>{v.PatientName}</p>
                          </div>

                          <span className={`text-xs font-semibold px-1.5 py-0.5 rounded ${DISCIPLINE_BADGE[v.Discipline] ?? 'bg-gray-100 text-gray-600'}`}>
                            {v.Discipline}
                          </span>

                          <p className={`text-xs mt-1.5 truncate ${v.ClinicianName ? (clrColor?.subtext ?? 'text-gray-500') : 'text-red-400 font-medium'}`}>
                            {v.ClinicianName ?? 'Unassigned'}
                          </p>

                          {needsAssign && (
                            <p className="text-xs text-blue-400 mt-1">Click to assign</p>
                          )}

                          {v.Status === 'Open' && (
                            <div className="flex gap-1 mt-2 pt-1.5 border-t border-gray-100" onClick={e => e.stopPropagation()}>
                              {hasActions && <>
                                <button onClick={() => handleComplete(v)} title="Mark complete"
                                  className="flex-1 flex items-center justify-center p-1 rounded bg-green-50 text-green-700 hover:bg-green-100 transition-colors">
                                  <CheckCircle className="w-3 h-3" />
                                </button>
                                <button onClick={() => handleUnassign(v)} title="Unassign"
                                  className="flex-1 flex items-center justify-center p-1 rounded bg-gray-50 text-gray-500 hover:bg-gray-100 transition-colors">
                                  <RotateCcw className="w-3 h-3" />
                                </button>
                              </>}
                              <button onClick={() => setEditVisit(v)} title="Edit visit"
                                className="flex-1 flex items-center justify-center p-1 rounded bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors">
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button onClick={() => setConfirm({ message: `Permanently remove this visit for ${v.PatientName}? This cannot be undone.`, onConfirm: () => handleCancel(v) })} title="Cancel visit"
                                className="flex-1 flex items-center justify-center p-1 rounded bg-red-50 text-red-600 hover:bg-red-100 transition-colors">
                                <XCircle className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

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
