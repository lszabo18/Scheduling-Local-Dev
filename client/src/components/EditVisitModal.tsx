import { useState } from 'react';
import { X } from 'lucide-react';
import { Visit } from '../types/types';
import { apiFetch } from '../auth/apiFetch';
import { toast } from 'sonner';

interface Props {
  visit: Visit;
  onClose: () => void;
  onSaved: () => void;
}

const DISCIPLINES = ['PT', 'OT', 'RN', 'LPN'];
const TEAMS       = ['East', 'West'];
const inputCls    = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white';
const labelCls    = 'block text-xs font-medium text-gray-600 mb-1';

export function EditVisitModal({ visit, onClose, onSaved }: Props) {
  const [discipline, setDiscipline] = useState(visit.Discipline);
  const [visitType, setVisitType]   = useState(visit.VisitType);
  const [date, setDate]             = useState(visit.Date);
  const [team, setTeam]             = useState(visit.Team);
  const [location, setLocation]     = useState(visit.Location ?? '');
  const [comments, setComments]     = useState(visit.Comments ?? '');
  const [saving, setSaving]         = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      const res = await apiFetch(`/api/visits/${visit.VisitID}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ Discipline: discipline, VisitType: visitType, Date: date, Team: team, Location: location, Comments: comments }),
      });
      if (!res.ok) {
        const body = await res.json();
        toast.error(body.error ?? 'Failed to save visit');
        return;
      }
      toast.success('Visit updated');
      onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <div>
            <h2 className="text-lg font-semibold text-gray-800">Edit Visit</h2>
            <p className="text-xs text-gray-400 mt-0.5">{visit.PatientName} · MRN {visit.MRN}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Discipline</label>
              <select value={discipline} onChange={e => setDiscipline(e.target.value)} className={inputCls}>
                {DISCIPLINES.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Visit Type</label>
              <input type="text" value={visitType} onChange={e => setVisitType(e.target.value)} className={inputCls} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Date</label>
              <input type="date" value={date} onChange={e => setDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Team</label>
              <select value={team} onChange={e => setTeam(e.target.value)} className={inputCls}>
                {TEAMS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className={labelCls}>Location</label>
            <input type="text" value={location} onChange={e => setLocation(e.target.value)} placeholder="e.g. Smithtown" className={inputCls} />
          </div>

          <div>
            <label className={labelCls}>Comments</label>
            <textarea value={comments} onChange={e => setComments(e.target.value)} rows={3} className={inputCls} placeholder="Add a note…" />
          </div>
        </div>

        <div className="px-6 py-4 border-t flex gap-3 justify-end">
          <button onClick={onClose} className="px-4 py-2 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
            Cancel
          </button>
          <button onClick={handleSave} disabled={saving} className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-300">
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
