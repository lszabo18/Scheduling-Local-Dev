import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock, CheckCircle, UserCheck, XCircle, Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { Visit, DashboardStats, Recommendation } from '../types/types';
import { RecommendationsPanel } from '../components/RecommendationsPanel';
import { EditVisitModal } from '../components/EditVisitModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { apiFetch } from '../auth/apiFetch';

const DISCIPLINE_COLORS: Record<string, string> = {
  PT: 'bg-green-100 text-green-700', OT: 'bg-teal-100 text-teal-700',
  RN: 'bg-rose-100 text-rose-700',  LPN: 'bg-orange-100 text-orange-700',
};
const TEAM_COLORS: Record<string, string> = {
  East: 'bg-blue-100 text-blue-700', West: 'bg-purple-100 text-purple-700',
};

function Badge({ value, colorMap }: { value: string; colorMap: Record<string, string> }) {
  return (
    <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded ${colorMap[value] ?? 'bg-gray-100 text-gray-600'}`}>
      {value}
    </span>
  );
}

function StatCard({ icon: Icon, iconBg, iconColor, label, value }: {
  icon: React.ElementType; iconBg: string; iconColor: string; label: string; value: number;
}) {
  return (
    <div className="bg-white p-6 rounded-lg border border-gray-200">
      <div className="mb-4">
        <div className={`${iconBg} p-3 rounded-lg inline-block`}>
          <Icon className={`w-6 h-6 ${iconColor}`} />
        </div>
      </div>
      <p className="text-gray-600 text-sm mb-1">{label}</p>
      <p className="text-3xl">{value}</p>
    </div>
  );
}

export function Dashboard() {
  const [visits, setVisits]                     = useState<Visit[]>([]);
  const [stats, setStats]                       = useState<DashboardStats>({ unassigned: 0, assignedToday: 0, completedToday: 0, availableStaff: 0 });
  const [loading, setLoading]                   = useState(true);
  const [selectedVisit, setSelectedVisit]       = useState<Visit | null>(null);
  const [recommendations, setRecommendations]   = useState<Recommendation[]>([]);
  const [panelLoading, setPanelLoading]         = useState(false);
  const [assignError, setAssignError]           = useState<string | null>(null);
  const [localNotes, setLocalNotes]             = useState<Record<number, string>>({});
  const [editVisit, setEditVisit]               = useState<Visit | null>(null);
  const [confirm, setConfirm]                   = useState<{ message: string; onConfirm: () => void } | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [vRes, sRes] = await Promise.all([apiFetch('/api/unassigned-visits'), apiFetch('/api/stats')]);
      const [vData, sData] = await Promise.all([vRes.json(), sRes.json()]);
      setVisits(vData);
      setStats(sData);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function handleRowClick(visit: Visit) {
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

  function noteValue(visit: Visit) {
    return visit.VisitID in localNotes ? localNotes[visit.VisitID] : (visit.Comments ?? '');
  }

  async function handleSaveNote(visit: Visit, value: string) {
    const trimmed = value.trim();
    if (trimmed === (visit.Comments ?? '')) return;
    const res = await apiFetch(`/api/visits/${visit.VisitID}/notes`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ comments: trimmed }),
    });
    if (!res.ok) { toast.error('Failed to save note'); return; }
    setVisits(prev => prev.map(v =>
      v.VisitID === visit.VisitID ? { ...v, Comments: trimmed || null } : v
    ));
  }

  async function handleCancel(visit: Visit) {
    const res = await apiFetch(`/api/visits/${visit.VisitID}`, { method: 'DELETE' });
    if (!res.ok) { toast.error('Failed to remove visit'); return; }
    toast.success('Visit removed');
    fetchData();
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
    fetchData();
  }

  return (
    <div className={`p-8 transition-all duration-200 ${selectedVisit ? 'mr-96' : ''}`}>
      <div className="mb-8">
        <h1 className="text-3xl mb-2">Dashboard</h1>
        <p className="text-gray-600">Staff scheduling and visit assignment overview</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard icon={Calendar}    iconBg="bg-red-100"    iconColor="text-red-600"    label="Unassigned Visits" value={stats.unassigned} />
        <StatCard icon={Clock}       iconBg="bg-blue-100"   iconColor="text-blue-600"   label="Assigned Today"    value={stats.assignedToday} />
        <StatCard icon={CheckCircle} iconBg="bg-purple-100" iconColor="text-purple-600" label="Completed Today"   value={stats.completedToday} />
        <StatCard icon={UserCheck}   iconBg="bg-green-100"  iconColor="text-green-600"  label="Active Clinicians" value={stats.availableStaff} />
      </div>

      <div className="bg-white rounded-lg border border-gray-200">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-xl">Unassigned Visits</h2>
          <Link to="/new-visit" className="text-blue-600 hover:text-blue-700 text-sm">+ New Visit</Link>
        </div>

        {loading ? (
          <div className="p-8 text-center text-gray-400 text-sm">Loading…</div>
        ) : visits.length === 0 ? (
          <div className="p-8 text-center text-gray-500">All visits are assigned. Nothing in the queue.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                <tr>
                  {['MRN', 'Patient Name', 'Discipline', 'Visit Type', 'Date', 'Location', 'Team', 'Notes', ''].map(col => (
                    <th key={col} className="px-6 py-3 text-left font-semibold tracking-wider">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {visits.map(visit => {
                  const isSelected = visit.VisitID === selectedVisit?.VisitID;
                  return (
                    <tr
                      key={visit.VisitID}
                      onClick={() => handleRowClick(visit)}
                      className={`cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-blue-50 border-l-4 border-l-blue-600'
                          : 'hover:bg-gray-50 border-l-4 border-l-transparent'
                      }`}
                    >
                      <td className="px-6 py-4 font-mono text-xs text-gray-500">{visit.MRN}</td>
                      <td className="px-6 py-4 font-medium text-gray-800">{visit.PatientName}</td>
                      <td className="px-6 py-4"><Badge value={visit.Discipline} colorMap={DISCIPLINE_COLORS} /></td>
                      <td className="px-6 py-4 text-gray-600">{visit.VisitType}</td>
                      <td className="px-6 py-4 text-gray-600">{visit.Date}</td>
                      <td className="px-6 py-4 text-gray-600">{visit.Location ?? <span className="text-gray-300">—</span>}</td>
                      <td className="px-6 py-4"><Badge value={visit.Team} colorMap={TEAM_COLORS} /></td>
                      <td className="px-6 py-4 w-48" onClick={e => e.stopPropagation()}>
                        <textarea
                          value={noteValue(visit)}
                          onChange={e => setLocalNotes(prev => ({ ...prev, [visit.VisitID]: e.target.value }))}
                          onBlur={e => handleSaveNote(visit, e.target.value)}
                          placeholder="Add a note…"
                          rows={2}
                          className="w-full text-xs text-gray-600 placeholder-gray-300 resize-none bg-transparent border-0 focus:outline-none focus:ring-0 p-0 leading-relaxed"
                        />
                      </td>
                      <td className="px-6 py-4" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center gap-2">
                          <button onClick={() => setEditVisit(visit)} title="Edit visit" className="text-gray-400 hover:text-blue-600 transition-colors">
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button onClick={() => setConfirm({ message: `Permanently remove this visit for ${visit.PatientName}? This cannot be undone.`, onConfirm: () => handleCancel(visit) })} title="Cancel visit" className="text-gray-400 hover:text-red-600 transition-colors">
                            <XCircle className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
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
      {editVisit && (
        <EditVisitModal
          visit={editVisit}
          onClose={() => setEditVisit(null)}
          onSaved={fetchData}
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
