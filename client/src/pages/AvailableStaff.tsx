import { useState, useEffect, useMemo, useCallback } from 'react';
import { ChevronLeft, ChevronRight, UserCheck, ChevronDown, ChevronUp, PhoneOff } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  format, addDays, subDays,
  startOfWeek, endOfWeek, addWeeks, subWeeks,
  eachDayOfInterval, isSameDay,
} from 'date-fns';
import { toast } from 'sonner';
import { ClinicianAvailability, Visit } from '../types/types';
import { apiFetch } from '../auth/apiFetch';

const DISCIPLINE_FILTERS = ['All', 'PT', 'OT', 'RN', 'LPN'];

const ROLE_COLORS: Record<string, string> = {
  PT: 'bg-pink-100 text-pink-700', OT: 'bg-teal-100 text-teal-700',
  RN: 'bg-purple-100 text-purple-700', LPN: 'bg-blue-100 text-blue-700',
};

function CapacityBar({ assigned, max }: { assigned: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (assigned / max) * 100) : 100;
  const color = pct < 50 ? 'bg-green-500' : pct < 80 ? 'bg-yellow-400' : pct < 100 ? 'bg-orange-500' : 'bg-red-500';
  return (
    <div className="mt-2">
      <div className="flex justify-between text-xs text-gray-400 mb-1">
        <span>{assigned} / {max} visits</span>
        <span>{max - assigned > 0 ? `${max - assigned} left` : 'Full'}</span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-1.5">
        <div className={`h-1.5 rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

const STATUS_BADGE: Record<string, string> = {
  Open:      'bg-blue-100 text-blue-700',
  Completed: 'bg-gray-100 text-gray-600',
  Cancelled: 'bg-red-100 text-red-700',
};

// ─── Types for the weekly view ────────────────────────────────────────────────

interface WeekClinician {
  ClinicianID: number;
  ClinicianName: string;
  Discipline: string;
  Team: string;
  AvailabilityStatus: string;
}

interface CalendarEntry {
  ClinicianName: string;
  CalendarDate: string; // 'YYYY-MM-DD'
  Status: 'Working' | 'Off';
}

// ─── Component ────────────────────────────────────────────────────────────────

export function AvailableStaff() {
  // ── Shared state ──────────────────────────────────────────────────────────
  const [viewMode, setViewMode]                     = useState<'day' | 'week'>('day');
  const [selectedDate, setSelectedDate]             = useState(new Date());

  // ── Day-view state ────────────────────────────────────────────────────────
  const [selectedDiscipline, setSelectedDiscipline] = useState('All');
  const [clinicians, setClinicians]                 = useState<ClinicianAvailability[]>([]);
  const [loading, setLoading]                       = useState(true);
  const [expandedId, setExpandedId]                 = useState<number | null>(null);
  const [assignmentCache, setAssignmentCache]       = useState<Map<number, Visit[]>>(new Map());
  const [loadingAssignId, setLoadingAssignId]       = useState<number | null>(null);
  const [localCapacity, setLocalCapacity]           = useState<Record<number, string>>({});
  const [confirm, setConfirm]                       = useState<{ message: string; onConfirm: () => void } | null>(null);

  // ── Week-view state ───────────────────────────────────────────────────────
  const [weekDate, setWeekDate]                     = useState(new Date());
  const [weekClinicians, setWeekClinicians]         = useState<WeekClinician[]>([]);
  const [calendarEntries, setCalendarEntries]       = useState<CalendarEntry[]>([]);
  const [weekVisits, setWeekVisits]                 = useState<Visit[]>([]);
  const [weekLoading, setWeekLoading]               = useState(false);
  const [weekDiscipline, setWeekDiscipline]         = useState('All');
  const [weekTeam, setWeekTeam]                     = useState('');
  const [weekClinician, setWeekClinician]           = useState('');

  // ── Derived week values ───────────────────────────────────────────────────
  const weekStart  = startOfWeek(weekDate);
  const weekEnd    = endOfWeek(weekDate);
  const weekDays   = eachDayOfInterval({ start: weekStart, end: weekEnd });
  const weekStartStr = format(weekStart, 'yyyy-MM-dd');
  const weekEndStr   = format(weekEnd,   'yyyy-MM-dd');

  // ── Sync week date when switching to week view ────────────────────────────
  function switchToWeek() {
    setWeekDate(selectedDate);
    setViewMode('week');
  }
  function switchToDay() {
    setViewMode('day');
  }

  // ── Day-view data fetch ───────────────────────────────────────────────────
  const dateStr = format(selectedDate, 'yyyy-MM-dd');

  useEffect(() => {
    if (viewMode !== 'day') return;
    setLoading(true);
    setExpandedId(null);
    setAssignmentCache(new Map());
    apiFetch(`/api/staff-availability?date=${dateStr}`)
      .then(r => r.json())
      .then(data => setClinicians(Array.isArray(data) ? data : []))
      .finally(() => setLoading(false));
  }, [dateStr, viewMode]);

  // ── Week-view data fetch ──────────────────────────────────────────────────
  const fetchWeekData = useCallback(() => {
    setWeekLoading(true);
    Promise.all([
      apiFetch('/api/clinicians').then(r => r.json()),
      apiFetch(`/api/clinician-calendar?startDate=${weekStartStr}&endDate=${weekEndStr}`).then(r => r.json()),
      apiFetch(`/api/visits?startDate=${weekStartStr}&endDate=${weekEndStr}`).then(r => r.json()),
    ])
      .then(([clinData, calData, visitsData]) => {
        setWeekClinicians(Array.isArray(clinData) ? clinData : []);
        setCalendarEntries(Array.isArray(calData) ? calData : []);
        setWeekVisits(Array.isArray(visitsData) ? visitsData : []);
      })
      .finally(() => setWeekLoading(false));
  }, [weekStartStr, weekEndStr]);

  useEffect(() => {
    if (viewMode !== 'week') return;
    fetchWeekData();
  }, [viewMode, fetchWeekData]);

  // ── Week-view derived data ────────────────────────────────────────────────
  const distinctTeams = useMemo(() => {
    const teams = [...new Set(weekClinicians.map(c => c.Team).filter(Boolean))].sort();
    return teams;
  }, [weekClinicians]);

  // Sorted list of active clinician names for the clinician dropdown
  const activeClinicianNames = useMemo(() => {
    return weekClinicians
      .filter(c => c.AvailabilityStatus === 'Active')
      .map(c => c.ClinicianName)
      .sort();
  }, [weekClinicians]);

  // Active clinicians only, with discipline + team + clinician filters applied
  const filteredWeekClinicians = useMemo(() => {
    return weekClinicians.filter(c => {
      if (c.AvailabilityStatus !== 'Active') return false;
      if (weekDiscipline !== 'All' && c.Discipline !== weekDiscipline) return false;
      if (weekTeam && c.Team !== weekTeam) return false;
      if (weekClinician && c.ClinicianName !== weekClinician) return false;
      return true;
    });
  }, [weekClinicians, weekDiscipline, weekTeam, weekClinician]);

  // Map: "ClinicianName|YYYY-MM-DD" -> CalendarEntry
  const calendarMap = useMemo(() => {
    const m = new Map<string, CalendarEntry>();
    calendarEntries.forEach(e => {
      const d = e.CalendarDate.slice(0, 10);
      m.set(`${e.ClinicianName}|${d}`, e);
    });
    return m;
  }, [calendarEntries]);

  // Map: "ClinicianName|YYYY-MM-DD" -> visit count (Open visits with a clinician)
  const visitCountMap = useMemo(() => {
    const m = new Map<string, number>();
    weekVisits.forEach(v => {
      if (v.Status !== 'Open' || !v.ClinicianName) return;
      const key = `${v.ClinicianName}|${v.Date.slice(0, 10)}`;
      m.set(key, (m.get(key) ?? 0) + 1);
    });
    return m;
  }, [weekVisits]);

  // Working count per day (for summary row)
  const workingPerDay = useMemo(() => {
    return weekDays.map(day => {
      const d = format(day, 'yyyy-MM-dd');
      let count = 0;
      filteredWeekClinicians.forEach(c => {
        const entry = calendarMap.get(`${c.ClinicianName}|${d}`);
        if (entry?.Status === 'Working') count++;
      });
      return count;
    });
  }, [weekDays, filteredWeekClinicians, calendarMap]);

  // Unassigned open visit count per day (for summary row)
  const unassignedPerDay = useMemo(() => {
    return weekDays.map(day => {
      const d = format(day, 'yyyy-MM-dd');
      return weekVisits.filter(v => v.Status === 'Open' && !v.ClinicianName && v.Date.slice(0, 10) === d).length;
    });
  }, [weekDays, weekVisits]);

  const weekFiltersActive = weekDiscipline !== 'All' || weekTeam !== '' || weekClinician !== '';
  function clearWeekFilters() {
    setWeekDiscipline('All');
    setWeekTeam('');
    setWeekClinician('');
  }

  // ── Day-view helpers ──────────────────────────────────────────────────────
  function capacityValue(c: ClinicianAvailability) {
    return c.ClinicianID in localCapacity ? localCapacity[c.ClinicianID] : String(c.MaxVisitsPerDay);
  }

  async function handleCallOut(c: ClinicianAvailability) {
    const res = await apiFetch(`/api/clinicians/${c.ClinicianID}/callout`, { method: 'PATCH' });
    if (!res.ok) { toast.error('Call-out failed'); return; }
    const body = await res.json();
    toast.success(
      body.unassigned > 0
        ? `${c.ClinicianName} set to On Leave — ${body.unassigned} visit${body.unassigned > 1 ? 's' : ''} returned to queue`
        : `${c.ClinicianName} set to On Leave`
    );
    setClinicians(prev => prev.filter(cl => cl.ClinicianID !== c.ClinicianID));
  }

  async function handleQuickCapacity(c: ClinicianAvailability, raw: string) {
    const val = parseInt(raw, 10);
    if (isNaN(val) || val < 1 || val > 20 || val === c.MaxVisitsPerDay) return;
    const res = await apiFetch(`/api/clinicians/${c.ClinicianID}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        Discipline: c.Discipline, Team: c.Team,
        MaxVisitsPerDay: val, AvailabilityStatus: c.AvailabilityStatus,
        Location: c.Location, Email: c.Email,
      }),
    });
    if (!res.ok) { toast.error('Failed to update capacity'); return; }
    toast.success(`${c.ClinicianName} — max visits set to ${val}`);
    setClinicians(prev => prev.map(cl =>
      cl.ClinicianID === c.ClinicianID
        ? { ...cl, MaxVisitsPerDay: val, RemainingCapacity: val - cl.VisitsAssignedToday, IsAvailable: cl.VisitsAssignedToday < val ? 1 : 0 }
        : cl
    ));
  }

  async function handleCardClick(c: ClinicianAvailability) {
    if (expandedId === c.ClinicianID) { setExpandedId(null); return; }
    setExpandedId(c.ClinicianID);
    if (!assignmentCache.has(c.ClinicianID)) {
      setLoadingAssignId(c.ClinicianID);
      const data = await apiFetch(
        `/api/visits?startDate=${dateStr}&endDate=${dateStr}&clinicianName=${encodeURIComponent(c.ClinicianName)}`
      ).then(r => r.json());
      setAssignmentCache(prev => new Map(prev).set(c.ClinicianID, Array.isArray(data) ? data : []));
      setLoadingAssignId(null);
    }
  }

  const filtered = clinicians.filter(c =>
    selectedDiscipline === 'All' || c.Discipline === selectedDiscipline
  );
  const availableCount = filtered.filter(c => c.IsAvailable === 1).length;
  const bookedCount    = filtered.length - availableCount;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl mb-2">Available Staff</h1>
        <p className="text-gray-600">View clinician availability and capacity for the day</p>
      </div>

      {/* ── Controls card ── */}
      <div className="mb-6 bg-white rounded-lg border border-gray-200 p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">

          {/* Left: date/week navigation */}
          <div className="flex items-center gap-4">
            {viewMode === 'day' ? (
              <>
                <button onClick={() => setSelectedDate(subDays(selectedDate, 1))} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <div className="text-center min-w-48">
                  <p className="text-xs text-gray-500">Selected Date</p>
                  <p className="text-lg font-medium">{format(selectedDate, 'EEEE, MMM dd, yyyy')}</p>
                </div>
                <button onClick={() => setSelectedDate(addDays(selectedDate, 1))} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                  <ChevronRight className="w-5 h-5" />
                </button>
                <button onClick={() => setSelectedDate(new Date())} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm">
                  Today
                </button>
              </>
            ) : (
              <>
                <button onClick={() => setWeekDate(subWeeks(weekDate, 1))} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <div className="text-center min-w-48">
                  <p className="text-xs text-gray-500">Week of</p>
                  <p className="text-lg font-medium">
                    {format(weekStart, 'MMM d')} – {format(weekEnd, 'MMM d, yyyy')}
                  </p>
                </div>
                <button onClick={() => setWeekDate(addWeeks(weekDate, 1))} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                  <ChevronRight className="w-5 h-5" />
                </button>
                <button onClick={() => setWeekDate(new Date())} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm">
                  This Week
                </button>
              </>
            )}
          </div>

          {/* Right: filters + view toggle */}
          <div className="flex flex-wrap items-center gap-3">

            {/* Discipline filter */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm text-gray-600">Discipline:</span>
              {DISCIPLINE_FILTERS.map(d => (
                <button
                  key={d}
                  onClick={() => viewMode === 'day' ? setSelectedDiscipline(d) : setWeekDiscipline(d)}
                  className={`px-3 py-1 rounded-lg text-sm transition-colors ${
                    (viewMode === 'day' ? selectedDiscipline : weekDiscipline) === d
                      ? 'bg-blue-600 text-white'
                      : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>

            {/* Team filter (week view only) */}
            {viewMode === 'week' && distinctTeams.length > 0 && (
              <select
                value={weekTeam}
                onChange={e => setWeekTeam(e.target.value)}
                className="text-sm border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option value="">All Teams</option>
                {distinctTeams.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            )}

            {/* Clinician filter (week view only) */}
            {viewMode === 'week' && activeClinicianNames.length > 0 && (
              <select
                value={weekClinician}
                onChange={e => setWeekClinician(e.target.value)}
                className="text-sm border border-gray-200 rounded-lg px-2 py-1.5 bg-white text-gray-600 focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option value="">All Clinicians</option>
                {activeClinicianNames.map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            )}

            {/* Clear filters (week view only) */}
            {viewMode === 'week' && weekFiltersActive && (
              <button
                onClick={clearWeekFilters}
                className="px-3 py-1.5 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
              >
                Clear Filters
              </button>
            )}

            {/* Day / Week toggle */}
            <div className="flex items-center rounded-lg overflow-hidden border border-gray-200">
              <button
                onClick={switchToDay}
                className={`px-3 py-1.5 text-sm font-medium transition-colors ${
                  viewMode === 'day' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                Day
              </button>
              <button
                onClick={switchToWeek}
                className={`px-3 py-1.5 text-sm font-medium transition-colors border-l border-gray-200 ${
                  viewMode === 'week' ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 hover:bg-gray-50'
                }`}
              >
                Week
              </button>
            </div>
          </div>
        </div>

        {/* Day-view summary badges */}
        {viewMode === 'day' && (
          <div className="mt-4 flex gap-6 text-sm">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-green-500" />
              <span className="text-gray-600">Available: <span className="font-medium">{availableCount}</span></span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-500" />
              <span className="text-gray-600">Fully Booked: <span className="font-medium">{bookedCount}</span></span>
            </div>
          </div>
        )}
      </div>

      {/* ══════════════════════════════════════════════════════════════════════
          DAY VIEW
      ══════════════════════════════════════════════════════════════════════ */}
      {viewMode === 'day' && (
        <>
          {loading ? (
            <div className="text-center text-gray-400 text-sm py-12">Loading…</div>
          ) : filtered.length === 0 ? (
            <div className="text-center text-gray-500 py-12">No clinicians found for the selected filters.</div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map(c => {
                const isAvail       = c.IsAvailable === 1;
                const isExpanded    = expandedId === c.ClinicianID;
                const assignments   = assignmentCache.get(c.ClinicianID) ?? [];
                const isLoadingThis = loadingAssignId === c.ClinicianID;
                return (
                  <div key={c.ClinicianID} className={`bg-white rounded-lg border-2 transition-all ${isAvail ? 'border-green-200 hover:border-green-300' : 'border-red-200 opacity-75'} ${isExpanded ? 'ring-2 ring-blue-300' : ''}`}>
                    <button
                      className="w-full text-left p-4 focus:outline-none"
                      onClick={() => handleCardClick(c)}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <h3 className="font-medium text-lg mb-1">{c.ClinicianName}</h3>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`px-2 py-0.5 rounded-full text-xs ${ROLE_COLORS[c.Discipline] ?? 'bg-gray-100 text-gray-700'}`}>{c.Discipline}</span>
                            <span className={`px-2 py-0.5 rounded-full text-xs ${isAvail ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                              {isAvail ? 'Available' : 'Fully Booked'}
                            </span>
                          </div>
                          {c.Location && (
                            <p className="text-xs text-gray-500 mt-1">{c.Location} · Team {c.Team}</p>
                          )}
                          {c.Email && (
                            <a
                              href={`mailto:${c.Email}`}
                              onClick={e => e.stopPropagation()}
                              className="text-xs text-blue-500 hover:underline mt-0.5 block"
                            >
                              {c.Email}
                            </a>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <UserCheck className={`w-6 h-6 ${isAvail ? 'text-green-600' : 'text-gray-300'}`} />
                          {isExpanded
                            ? <ChevronUp className="w-4 h-4 text-gray-400" />
                            : <ChevronDown className="w-4 h-4 text-gray-400" />}
                        </div>
                      </div>
                      <CapacityBar assigned={c.VisitsAssignedToday} max={c.MaxVisitsPerDay} />
                    </button>

                    <div className="px-4 py-2 border-t border-gray-100 flex items-center gap-2">
                      <span className="text-xs text-gray-400">Daily cap:</span>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={capacityValue(c)}
                        onChange={e => setLocalCapacity(prev => ({ ...prev, [c.ClinicianID]: e.target.value }))}
                        onBlur={e => handleQuickCapacity(c, e.target.value)}
                        className="w-14 text-sm text-gray-700 text-center border border-transparent rounded px-1 py-0.5 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent bg-transparent"
                      />
                      <span className="text-xs text-gray-400">visits</span>
                      <button
                        onClick={() => setConfirm({ message: `Set ${c.ClinicianName} to On Leave and unassign all of today's visits?`, onConfirm: () => handleCallOut(c) })}
                        title="Set On Leave and unassign today's visits"
                        className="ml-auto flex items-center gap-1 text-xs text-gray-400 hover:text-red-600 transition-colors"
                      >
                        <PhoneOff className="w-3.5 h-3.5" /> Call Out
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="px-4 pb-4 border-t border-gray-100 pt-3">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                          Assignments for {format(selectedDate, 'MMM d')}
                        </p>
                        {isLoadingThis ? (
                          <p className="text-xs text-gray-400">Loading…</p>
                        ) : assignments.length === 0 ? (
                          <p className="text-xs text-gray-400">No visits assigned for this date.</p>
                        ) : (
                          <div className="space-y-2">
                            {assignments.map(v => (
                              <div key={v.VisitID} className="flex items-start justify-between bg-gray-50 rounded-lg px-3 py-2">
                                <div>
                                  <p className="text-sm font-medium text-gray-800">{v.PatientName}</p>
                                  <p className="text-xs text-gray-500">MRN {v.MRN} · {v.Discipline} · {v.VisitType}</p>
                                </div>
                                <span className={`px-2 py-0.5 rounded-full text-xs whitespace-nowrap ml-2 ${STATUS_BADGE[v.Status] ?? 'bg-gray-100 text-gray-700'}`}>
                                  {v.Status}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ══════════════════════════════════════════════════════════════════════
          WEEK VIEW
      ══════════════════════════════════════════════════════════════════════ */}
      {viewMode === 'week' && (
        <>
          {weekLoading ? (
            <div className="text-center text-gray-400 text-sm py-12">Loading…</div>
          ) : filteredWeekClinicians.length === 0 ? (
            <div className="text-center text-gray-500 py-12">No active clinicians found for the selected filters.</div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
              <table className="min-w-[900px] w-full text-sm border-collapse">
                <thead>
                  <tr>
                    {/* Clinician column header */}
                    <th className="sticky left-0 z-10 bg-gray-50 border-b border-r border-gray-200 px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider min-w-[200px]">
                      Clinician
                    </th>
                    {weekDays.map((day, idx) => {
                      const isToday = isSameDay(day, new Date());
                      return (
                        <th
                          key={format(day, 'yyyy-MM-dd')}
                          className={`border-b border-gray-200 px-3 py-3 text-center text-xs font-semibold uppercase tracking-wider min-w-[110px] ${
                            isToday ? 'bg-blue-600 text-white' : 'bg-gray-50 text-gray-500'
                          } ${idx < 6 ? 'border-r' : ''}`}
                        >
                          <div>{format(day, 'EEE')}</div>
                          <div className={`text-base font-light mt-0.5 ${isToday ? 'text-white' : 'text-gray-700'}`}>
                            {format(day, 'MMM d')}
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {filteredWeekClinicians.map((c, rowIdx) => (
                    <tr key={c.ClinicianID} className={rowIdx % 2 === 0 ? 'bg-white' : 'bg-gray-50/50'}>
                      {/* Clinician name cell */}
                      <td className="sticky left-0 z-10 border-b border-r border-gray-200 px-4 py-2.5 bg-inherit min-w-[200px]">
                        <p className="font-medium text-gray-800 leading-tight">{c.ClinicianName}</p>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${ROLE_COLORS[c.Discipline] ?? 'bg-gray-100 text-gray-700'}`}>
                            {c.Discipline}
                          </span>
                          {c.Team && (
                            <span className="px-1.5 py-0.5 rounded text-xs bg-slate-100 text-slate-600">
                              {c.Team}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Day cells */}
                      {weekDays.map((day, idx) => {
                        const d     = format(day, 'yyyy-MM-dd');
                        const entry = calendarMap.get(`${c.ClinicianName}|${d}`);
                        const visitCount = visitCountMap.get(`${c.ClinicianName}|${d}`) ?? 0;
                        const isToday = isSameDay(day, new Date());

                        let cellContent: JSX.Element | null;
                        let cellClass: string;

                        if (!entry) {
                          cellContent = <span className="text-gray-300 text-lg leading-none">—</span>;
                          cellClass   = isToday ? 'bg-blue-50' : '';
                        } else if (entry.Status === 'Working') {
                          cellContent = (
                            <div className="flex flex-col items-center gap-0.5">
                              <span className="text-xs font-semibold text-green-700">Working</span>
                              {visitCount > 0 && (
                                <span className="text-xs text-green-600 font-medium">
                                  {visitCount} visit{visitCount !== 1 ? 's' : ''}
                                </span>
                              )}
                            </div>
                          );
                          cellClass = isToday ? 'bg-green-100' : 'bg-green-50';
                        } else {
                          // Off
                          cellContent = <span className="text-xs font-medium text-red-400">Off</span>;
                          cellClass   = isToday ? 'bg-red-100' : 'bg-red-50/60';
                        }

                        return (
                          <td
                            key={d}
                            className={`border-b border-gray-200 px-2 py-2.5 text-center ${cellClass} ${idx < 6 ? 'border-r' : ''}`}
                          >
                            {cellContent}
                          </td>
                        );
                      })}
                    </tr>
                  ))}

                  {/* Working summary row */}
                  <tr className="bg-gray-100 font-semibold border-t-2 border-gray-300">
                    <td className="sticky left-0 z-10 bg-gray-100 border-b border-r border-gray-200 px-4 py-2.5 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                      Working
                    </td>
                    {weekDays.map((day, idx) => {
                      const isToday = isSameDay(day, new Date());
                      const count   = workingPerDay[idx];
                      return (
                        <td
                          key={format(day, 'yyyy-MM-dd')}
                          className={`border-b border-gray-200 px-2 py-2.5 text-center text-sm font-bold ${
                            isToday ? 'bg-blue-100 text-blue-700' : 'text-gray-700'
                          } ${idx < 6 ? 'border-r' : ''}`}
                        >
                          {count}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Unassigned visits summary row */}
                  <tr className="bg-amber-50 font-semibold">
                    <td className="sticky left-0 z-10 bg-amber-50 border-r border-gray-200 px-4 py-2.5 text-xs font-semibold text-amber-700 uppercase tracking-wider">
                      Unassigned
                    </td>
                    {weekDays.map((day, idx) => {
                      const isToday = isSameDay(day, new Date());
                      const count   = unassignedPerDay[idx];
                      return (
                        <td
                          key={format(day, 'yyyy-MM-dd')}
                          className={`px-2 py-2.5 text-center text-sm font-bold ${
                            count > 0
                              ? isToday ? 'bg-amber-200 text-amber-800' : 'text-amber-700'
                              : isToday ? 'bg-amber-100 text-gray-400' : 'text-gray-400'
                          } ${idx < 6 ? 'border-r border-gray-200' : ''}`}
                        >
                          {count > 0 ? count : '—'}
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {confirm && (
        <ConfirmDialog
          message={confirm.message}
          confirmLabel="Yes, Call Out"
          onConfirm={() => { confirm.onConfirm(); setConfirm(null); }}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
