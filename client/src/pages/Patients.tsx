import { useState, useEffect, useMemo } from 'react';
import { Search, Calendar, UserPlus, X, MapPin, User } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Patient, Visit } from '../types/types';
import { apiFetch } from '../auth/apiFetch';

const STATUS_BADGE: Record<string, string> = {
  Open:      'bg-orange-100 text-orange-700',
  Completed: 'bg-green-100 text-green-700',
  Cancelled: 'bg-red-100 text-red-700',
};
const DISCIPLINE_BADGE: Record<string, string> = {
  PT:  'bg-green-100 text-green-700',
  OT:  'bg-teal-100 text-teal-700',
  RN:  'bg-rose-100 text-rose-700',
  LPN: 'bg-orange-100 text-orange-700',
};

export function Patients() {
  const navigate = useNavigate();
  const [patients, setPatients]         = useState<Patient[]>([]);
  const [loading, setLoading]           = useState(true);
  const [search, setSearch]             = useState('');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [history, setHistory]           = useState<Visit[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  useEffect(() => {
    apiFetch('/api/patients')
      .then(r => r.json())
      .then(data => setPatients(Array.isArray(data) ? data : []))
      .finally(() => setLoading(false));
  }, []);

  async function openHistory(p: Patient) {
    setSelectedPatient(p);
    setHistory([]);
    setHistoryLoading(true);
    try {
      const res  = await apiFetch(`/api/visits?mrn=${encodeURIComponent(p.MRN)}`);
      const data = await res.json();
      // Most recent first
      const sorted = (Array.isArray(data) ? data : []).sort(
        (a: Visit, b: Visit) => b.Date.localeCompare(a.Date)
      );
      setHistory(sorted);
    } finally {
      setHistoryLoading(false);
    }
  }

  function closePanel() { setSelectedPatient(null); setHistory([]); }

  const filtered = useMemo(() => {
    if (!search) return patients;
    const term = search.toLowerCase();
    return patients.filter(p =>
      p.PatientName.toLowerCase().includes(term) || p.MRN.toLowerCase().includes(term)
    );
  }, [search, patients]);

  const completedCount = history.filter(v => v.Status === 'Completed').length;
  const openCount      = history.filter(v => v.Status === 'Open').length;
  const cancelledCount = history.filter(v => v.Status === 'Cancelled').length;

  return (
    <div className={`p-8 transition-all duration-200 ${selectedPatient ? 'mr-96' : ''}`}>
      <div className="mb-8">
        <h1 className="text-3xl mb-2">Patients</h1>
        <p className="text-gray-600">Patient records derived from visit history</p>
      </div>

      <div className="mb-6">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name or MRN…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200">
        <div className="grid grid-cols-12 gap-4 px-6 py-3 border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500 uppercase tracking-wider">
          <div className="col-span-5">Patient Name</div>
          <div className="col-span-3">MRN</div>
          <div className="col-span-2">Last Visit</div>
          <div className="col-span-1">Visits</div>
          <div className="col-span-1" />
        </div>

        {loading ? (
          <div className="p-8 text-center text-gray-400 text-sm">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No patients found.</div>
        ) : (
          <div className="divide-y divide-gray-200">
            {filtered.map(p => {
              const isSelected = selectedPatient?.MRN === p.MRN;
              return (
                <div
                  key={`${p.MRN}-${p.PatientName}`}
                  onClick={() => isSelected ? closePanel() : openHistory(p)}
                  className={`grid grid-cols-12 gap-4 px-6 py-4 transition-colors items-center cursor-pointer
                    ${isSelected ? 'bg-blue-50 border-l-4 border-l-blue-600' : 'hover:bg-gray-50 border-l-4 border-l-transparent'}`}
                >
                  <div className="col-span-5 font-medium text-gray-800">{p.PatientName}</div>
                  <div className="col-span-3 font-mono text-xs text-gray-500">{p.MRN}</div>
                  <div className="col-span-2 text-sm text-gray-600">
                    {p.LastVisit ? (
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" /> {p.LastVisit}
                      </div>
                    ) : <span className="text-gray-400">—</span>}
                  </div>
                  <div className="col-span-1 text-sm text-gray-600">{p.TotalVisits}</div>
                  <div className="col-span-1" onClick={e => e.stopPropagation()}>
                    <button
                      onClick={() => navigate(`/new-visit?mrn=${encodeURIComponent(p.MRN)}&name=${encodeURIComponent(p.PatientName)}`)}
                      className="text-blue-600 hover:text-blue-700"
                      title="Add new visit"
                    >
                      <UserPlus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-4 text-sm text-gray-500">
        Showing {filtered.length} of {patients.length} patients
      </div>

      {/* Visit history panel */}
      {selectedPatient && (
        <aside className="fixed right-0 top-0 h-full w-96 bg-white shadow-2xl border-l border-gray-200 flex flex-col z-20">
          {/* Header */}
          <div className="px-5 py-4 border-b bg-gray-50 shrink-0">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-semibold text-gray-800">{selectedPatient.PatientName}</h2>
                <p className="text-xs text-gray-400 mt-0.5 font-mono">MRN {selectedPatient.MRN}</p>
              </div>
              <button onClick={closePanel} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
            </div>

            {/* Summary pills */}
            {!historyLoading && history.length > 0 && (
              <div className="flex gap-2 mt-3 flex-wrap">
                <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{history.length} total</span>
                {completedCount > 0 && <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">{completedCount} completed</span>}
                {openCount      > 0 && <span className="text-xs bg-orange-100 text-orange-700 px-2 py-0.5 rounded-full">{openCount} open</span>}
                {cancelledCount > 0 && <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full">{cancelledCount} cancelled</span>}
              </div>
            )}
          </div>

          {/* New visit button */}
          <div className="px-5 py-3 border-b shrink-0">
            <button
              onClick={() => navigate(`/new-visit?mrn=${encodeURIComponent(selectedPatient.MRN)}&name=${encodeURIComponent(selectedPatient.PatientName)}`)}
              className="w-full flex items-center justify-center gap-2 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition-colors text-sm"
            >
              <UserPlus className="w-4 h-4" /> New Visit
            </button>
          </div>

          {/* Visit list */}
          <div className="flex-1 overflow-y-auto px-5 py-4">
            {historyLoading ? (
              <p className="text-center text-gray-400 text-sm mt-8">Loading…</p>
            ) : history.length === 0 ? (
              <p className="text-center text-gray-400 text-sm mt-8">No visits found.</p>
            ) : (
              <div className="space-y-3">
                {history.map(v => (
                  <div key={v.VisitID} className="border border-gray-200 rounded-lg p-3 bg-white">
                    {/* Date + status */}
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-sm font-medium text-gray-800">{v.Date}</p>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${STATUS_BADGE[v.Status] ?? 'bg-gray-100 text-gray-600'}`}>
                        {v.Status === 'Open' ? (v.ClinicianName ? 'Assigned' : 'Unassigned') : v.Status}
                      </span>
                    </div>

                    {/* Discipline + type */}
                    <div className="flex gap-1.5 mb-2">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded ${DISCIPLINE_BADGE[v.Discipline] ?? 'bg-gray-100 text-gray-600'}`}>
                        {v.Discipline}
                      </span>
                      <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">{v.VisitType}</span>
                      <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded">Team {v.Team}</span>
                    </div>

                    {/* Clinician + location */}
                    <div className="space-y-0.5 text-xs text-gray-500">
                      {v.ClinicianName && (
                        <p className="flex items-center gap-1"><User className="w-3 h-3" /> {v.ClinicianName}</p>
                      )}
                      {v.Location && (
                        <p className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {v.Location}</p>
                      )}
                    </div>

                    {/* Notes */}
                    {v.Comments && (
                      <p className="mt-2 pt-2 border-t border-gray-100 text-xs text-gray-500 italic">
                        {v.Comments}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}
