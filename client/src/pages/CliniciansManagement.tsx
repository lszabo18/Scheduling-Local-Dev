import { useState, useEffect, useCallback } from 'react';
import { UserPlus, Pencil, X, PhoneOff } from 'lucide-react';
import { toast } from 'sonner';
import { Clinician } from '../types/types';
import { apiFetch } from '../auth/apiFetch';

const DISCIPLINES  = ['PT', 'OT', 'RN', 'LPN'];
const TEAMS        = ['East', 'West'];
const STATUSES     = ['Active', 'On Leave', 'Inactive'] as const;

const STATUS_COLORS: Record<string, string> = {
  Active:     'bg-green-100 text-green-700',
  'On Leave': 'bg-yellow-100 text-yellow-700',
  Inactive:   'bg-gray-100 text-gray-500',
};
const DISCIPLINE_COLORS: Record<string, string> = {
  PT: 'bg-green-100 text-green-700', OT: 'bg-teal-100 text-teal-700',
  RN: 'bg-rose-100 text-rose-700',  LPN: 'bg-orange-100 text-orange-700',
};
const TEAM_COLORS: Record<string, string> = {
  East: 'bg-blue-100 text-blue-700', West: 'bg-purple-100 text-purple-700',
};

type FormState = {
  ClinicianName: string;
  Discipline: string;
  Team: string;
  MaxVisitsPerDay: string;
  AvailabilityStatus: string;
  Location: string;
  Email: string;
};

const EMPTY_FORM: FormState = {
  ClinicianName: '', Discipline: '', Team: '', MaxVisitsPerDay: '8',
  AvailabilityStatus: 'Active', Location: '', Email: '',
};

const inputCls = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white disabled:bg-gray-50 disabled:text-gray-500';
const labelCls = 'block text-xs font-medium text-gray-600 mb-1';

export function CliniciansManagement() {
  const [clinicians, setClinicians] = useState<Clinician[]>([]);
  const [loading, setLoading]       = useState(true);
  const [panelOpen, setPanelOpen]   = useState(false);
  const [isNew, setIsNew]           = useState(false);
  const [editing, setEditing]       = useState<Clinician | null>(null);
  const [form, setForm]             = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving]         = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [localCapacity, setLocalCapacity] = useState<Record<number, string>>({});

  const fetchClinicians = useCallback(async () => {
    setLoading(true);
    const res  = await apiFetch('/api/clinicians');
    const data = await res.json();
    setClinicians(Array.isArray(data) ? data : []);
    setLoading(false);
  }, []);

  useEffect(() => { fetchClinicians(); }, [fetchClinicians]);

  function openAdd() {
    setIsNew(true);
    setEditing(null);
    setForm(EMPTY_FORM);
    setPanelOpen(true);
  }

  function openEdit(c: Clinician) {
    setIsNew(false);
    setEditing(c);
    setForm({
      ClinicianName:      c.ClinicianName,
      Discipline:         c.Discipline,
      Team:               c.Team,
      MaxVisitsPerDay:    String(c.MaxVisitsPerDay),
      AvailabilityStatus: c.AvailabilityStatus,
      Location:           c.Location ?? '',
      Email:              c.Email ?? '',
    });
    setPanelOpen(true);
  }

  function closePanel() { setPanelOpen(false); setEditing(null); }

  function set(field: keyof FormState, value: string) {
    setForm(f => ({ ...f, [field]: value }));
  }

  async function handleSave() {
    if (!form.Discipline || !form.Team) {
      toast.error('Discipline and Team are required');
      return;
    }
    if (isNew && !form.ClinicianName.trim()) {
      toast.error('Name is required');
      return;
    }
    setSaving(true);
    const payload = {
      ...form,
      MaxVisitsPerDay: parseInt(form.MaxVisitsPerDay, 10) || 8,
      Location: form.Location.trim() || null,
      Email:    form.Email.trim() || null,
    };
    try {
      const res = isNew
        ? await apiFetch('/api/clinicians', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
        : await apiFetch(`/api/clinicians/${editing!.ClinicianID}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });

      if (!res.ok) {
        const body = await res.json();
        toast.error(body.error ?? 'Save failed');
        return;
      }
      toast.success(isNew ? `${form.ClinicianName} added` : 'Clinician updated');
      closePanel();
      fetchClinicians();
    } finally {
      setSaving(false);
    }
  }

  function capacityValue(c: Clinician) {
    return c.ClinicianID in localCapacity ? localCapacity[c.ClinicianID] : String(c.MaxVisitsPerDay);
  }

  async function handleQuickCapacity(c: Clinician, raw: string) {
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
    fetchClinicians();
  }

  async function handleCallOut(c: Clinician) {
    const res = await apiFetch(`/api/clinicians/${c.ClinicianID}/callout`, { method: 'PATCH' });
    if (!res.ok) { toast.error('Call-out failed'); return; }
    const body = await res.json();
    toast.success(
      body.unassigned > 0
        ? `${c.ClinicianName} set to On Leave — ${body.unassigned} visit${body.unassigned > 1 ? 's' : ''} returned to queue`
        : `${c.ClinicianName} set to On Leave`
    );
    fetchClinicians();
  }

  async function handleQuickStatus(c: Clinician, status: string) {
    const res = await apiFetch(`/api/clinicians/${c.ClinicianID}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        Discipline: c.Discipline, Team: c.Team,
        MaxVisitsPerDay: c.MaxVisitsPerDay, AvailabilityStatus: status,
        Location: c.Location, Email: c.Email,
      }),
    });
    if (!res.ok) { toast.error('Status update failed'); return; }
    toast.success(`${c.ClinicianName} set to ${status}`);
    fetchClinicians();
  }

  const filtered = clinicians.filter(c => filterStatus === 'All' || c.AvailabilityStatus === filterStatus);
  const counts = {
    Active:     clinicians.filter(c => c.AvailabilityStatus === 'Active').length,
    'On Leave': clinicians.filter(c => c.AvailabilityStatus === 'On Leave').length,
    Inactive:   clinicians.filter(c => c.AvailabilityStatus === 'Inactive').length,
  };

  return (
    <div className={`p-8 transition-all duration-200 ${panelOpen ? 'mr-96' : ''}`}>
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h1 className="text-3xl mb-2">Clinicians</h1>
          <p className="text-gray-600">Manage clinician records, availability, and capacity</p>
        </div>
        <button
          onClick={openAdd}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors text-sm"
        >
          <UserPlus className="w-4 h-4" /> Add Clinician
        </button>
      </div>

      {/* Summary + filter */}
      <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6 flex flex-wrap items-center gap-3">
        {(['All', 'Active', 'On Leave', 'Inactive'] as const).map(s => (
          <button
            key={s}
            onClick={() => setFilterStatus(s)}
            className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
              filterStatus === s ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            {s === 'All' ? `All (${clinicians.length})` : `${s} (${counts[s as keyof typeof counts]})`}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg border border-gray-200">
        {loading ? (
          <div className="p-8 text-center text-gray-400 text-sm">Loading…</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No clinicians found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                <tr>
                  {['Name', 'Discipline', 'Team', 'Max Visits/Day', 'Location', 'Email', 'Status', ''].map(col => (
                    <th key={col} className="px-5 py-3 text-left font-semibold tracking-wider">{col}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {filtered.map(c => (
                  <tr key={c.ClinicianID} className="hover:bg-gray-50">
                    <td className="px-5 py-3 font-medium text-gray-800">{c.ClinicianName}</td>
                    <td className="px-5 py-3">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded ${DISCIPLINE_COLORS[c.Discipline] ?? 'bg-gray-100 text-gray-600'}`}>
                        {c.Discipline}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded ${TEAM_COLORS[c.Team] ?? 'bg-gray-100 text-gray-600'}`}>
                        {c.Team}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={capacityValue(c)}
                        onChange={e => setLocalCapacity(prev => ({ ...prev, [c.ClinicianID]: e.target.value }))}
                        onBlur={e => handleQuickCapacity(c, e.target.value)}
                        className="w-14 text-sm text-gray-700 text-center border border-transparent rounded px-1 py-0.5 hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent bg-transparent"
                      />
                    </td>
                    <td className="px-5 py-3 text-gray-600">{c.Location ?? <span className="text-gray-300">—</span>}</td>
                    <td className="px-5 py-3 text-gray-600 text-xs">{c.Email ?? <span className="text-gray-300">—</span>}</td>
                    <td className="px-5 py-3">
                      <select
                        value={c.AvailabilityStatus}
                        onChange={e => handleQuickStatus(c, e.target.value)}
                        className={`text-xs font-semibold px-2 py-1 rounded border-0 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-400 ${STATUS_COLORS[c.AvailabilityStatus]}`}
                      >
                        {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => openEdit(c)}
                          className="flex items-center gap-1 text-xs text-gray-500 hover:text-blue-600 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>
                        {c.AvailabilityStatus === 'Active' && (
                          <button
                            onClick={() => handleCallOut(c)}
                            className="flex items-center gap-1 text-xs text-gray-400 hover:text-red-600 transition-colors"
                            title="Set On Leave and unassign today's visits"
                          >
                            <PhoneOff className="w-3.5 h-3.5" /> Call Out
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Slide-out panel */}
      {panelOpen && (
        <aside className="fixed right-0 top-0 h-full w-96 bg-white shadow-2xl border-l border-gray-200 flex flex-col z-20">
          <div className="flex items-center justify-between px-5 py-4 border-b bg-gray-50 shrink-0">
            <h2 className="font-semibold text-gray-800">{isNew ? 'Add Clinician' : 'Edit Clinician'}</h2>
            <button onClick={closePanel} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
            <div>
              <label className={labelCls}>Full Name</label>
              <input
                type="text"
                value={form.ClinicianName}
                onChange={e => set('ClinicianName', e.target.value)}
                disabled={!isNew}
                placeholder="e.g. Sarah Mitchell"
                className={inputCls}
              />
              {!isNew && <p className="text-xs text-gray-400 mt-1">Name cannot be changed after creation.</p>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Discipline</label>
                <select value={form.Discipline} onChange={e => set('Discipline', e.target.value)} className={inputCls}>
                  <option value="">Select…</option>
                  {DISCIPLINES.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div>
                <label className={labelCls}>Team</label>
                <select value={form.Team} onChange={e => set('Team', e.target.value)} className={inputCls}>
                  <option value="">Select…</option>
                  {TEAMS.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Max Visits / Day</label>
                <input
                  type="number" min={1} max={20}
                  value={form.MaxVisitsPerDay}
                  onChange={e => set('MaxVisitsPerDay', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Status</label>
                <select value={form.AvailabilityStatus} onChange={e => set('AvailabilityStatus', e.target.value)} className={inputCls}>
                  {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className={labelCls}>Location</label>
              <input
                type="text"
                value={form.Location}
                onChange={e => set('Location', e.target.value)}
                placeholder="e.g. Hauppauge"
                className={inputCls}
              />
            </div>

            <div>
              <label className={labelCls}>Email</label>
              <input
                type="email"
                value={form.Email}
                onChange={e => set('Email', e.target.value)}
                placeholder="e.g. clinician@vnshs.org"
                className={inputCls}
              />
            </div>
          </div>

          <div className="px-5 py-4 border-t shrink-0 flex gap-3">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-300 text-sm"
            >
              {saving ? 'Saving…' : isNew ? 'Add Clinician' : 'Save Changes'}
            </button>
            <button
              onClick={closePanel}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
