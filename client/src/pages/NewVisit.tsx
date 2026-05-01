import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Calendar, User, UserCheck, FileText, MapPin, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  format, parseISO, startOfMonth, endOfMonth, eachDayOfInterval,
  isSameDay, isSameMonth, addMonths, subMonths, startOfWeek, endOfWeek,
} from 'date-fns';
import { apiFetch } from '../auth/apiFetch';

const DISCIPLINES = ['PT', 'OT', 'RN', 'LPN'];
const VISIT_TYPES = ['SOC', 'Routine', 'Discharge', 'Recert', 'Eval'];
const TEAMS       = ['East', 'West'];

const inputCls = 'w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white';
const labelCls = 'flex items-center gap-2 mb-2 text-sm font-medium text-gray-700';
const errorCls = 'text-red-500 text-xs mt-1';

function MultiDatePicker({
  selected, onChange, error,
}: {
  selected: string[];
  onChange: (dates: string[]) => void;
  error?: string;
}) {
  const [viewDate, setViewDate] = useState(new Date());
  const today = new Date();

  const calDays = eachDayOfInterval({
    start: startOfWeek(startOfMonth(viewDate)),
    end:   endOfWeek(endOfMonth(viewDate)),
  });

  function toggle(day: Date) {
    const dStr = format(day, 'yyyy-MM-dd');
    onChange(
      selected.includes(dStr)
        ? selected.filter(d => d !== dStr)
        : [...selected, dStr].sort()
    );
  }

  return (
    <div>
      <div className="border border-gray-300 rounded-lg p-4 bg-white">
        {/* Month nav */}
        <div className="flex items-center justify-between mb-3">
          <button type="button" onClick={() => setViewDate(subMonths(viewDate, 1))}
            className="p-1 hover:bg-gray-100 rounded transition-colors">
            <ChevronLeft className="w-4 h-4 text-gray-500" />
          </button>
          <span className="text-sm font-medium text-gray-700">{format(viewDate, 'MMMM yyyy')}</span>
          <button type="button" onClick={() => setViewDate(addMonths(viewDate, 1))}
            className="p-1 hover:bg-gray-100 rounded transition-colors">
            <ChevronRight className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        {/* Day headers */}
        <div className="grid grid-cols-7 mb-1">
          {['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => (
            <div key={d} className="text-center text-xs text-gray-400 py-1 font-medium">{d}</div>
          ))}
        </div>

        {/* Days */}
        <div className="grid grid-cols-7 gap-y-1">
          {calDays.map(day => {
            const dStr       = format(day, 'yyyy-MM-dd');
            const isSelected = selected.includes(dStr);
            const isPast     = day < today && !isSameDay(day, today);
            const inMonth    = isSameMonth(day, viewDate);
            const isToday    = isSameDay(day, today);
            return (
              <button
                key={dStr}
                type="button"
                disabled={isPast}
                onClick={() => toggle(day)}
                className={`
                  h-8 w-8 mx-auto rounded-full text-sm flex items-center justify-center transition-colors
                  ${isSelected  ? 'bg-blue-600 text-white font-medium' : ''}
                  ${!isSelected && isToday ? 'border border-blue-400 text-blue-600' : ''}
                  ${!isSelected && !isPast && inMonth  ? 'hover:bg-blue-50 text-gray-700' : ''}
                  ${!isSelected && !inMonth ? 'text-gray-300' : ''}
                  ${isPast ? 'text-gray-200 cursor-not-allowed' : ''}
                `}
              >
                {format(day, 'd')}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected date chips */}
      {selected.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {selected.map(d => (
            <span key={d} className="flex items-center gap-1 bg-blue-100 text-blue-700 text-xs px-2.5 py-1 rounded-full font-medium">
              {format(parseISO(d), 'EEE, MMM d')}
              <button
                type="button"
                onClick={() => onChange(selected.filter(s => s !== d))}
                className="text-blue-400 hover:text-blue-700 ml-0.5"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
          {selected.length > 1 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-xs text-gray-400 hover:text-gray-600 px-2 py-1"
            >
              Clear all
            </button>
          )}
        </div>
      )}

      {error && <p className={errorCls}>{error}</p>}
    </div>
  );
}

export function NewVisit() {
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const [form, setForm] = useState({
    MRN:         params.get('mrn')  ?? '',
    PatientName: params.get('name') ?? '',
    Discipline:  '',
    VisitType:   '',
    Team:        '',
    Location:    '',
  });
  const [selectedDates, setSelectedDates] = useState<string[]>([]);
  const [errors, setErrors]               = useState<Record<string, string>>({});
  const [submitting, setSubmitting]       = useState(false);

  function set(field: string, value: string) {
    setForm(f => ({ ...f, [field]: value }));
    setErrors(e => { const n = { ...e }; delete n[field]; return n; });
  }

  function validate() {
    const e: Record<string, string> = {};
    if (!form.MRN.trim())         e.MRN        = 'MRN is required';
    if (!form.PatientName.trim()) e.PatientName = 'Patient name is required';
    if (!form.Discipline)         e.Discipline  = 'Discipline is required';
    if (!form.VisitType)          e.VisitType   = 'Visit type is required';
    if (!form.Team)               e.Team        = 'Team is required';
    if (selectedDates.length === 0) e.dates     = 'Select at least one date';
    return e;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) { setErrors(errs); return; }

    setSubmitting(true);
    try {
      const results = await Promise.all(
        selectedDates.map(date =>
          apiFetch('/api/visits', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...form, Date: date }),
          })
        )
      );
      const failed = results.filter(r => !r.ok).length;
      if (failed > 0) {
        toast.error(`${failed} of ${selectedDates.length} visit(s) failed to create`);
      } else {
        const n = selectedDates.length;
        toast.success(`${n} visit${n > 1 ? 's' : ''} added to the queue`);
        setTimeout(() => navigate('/'), 800);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-3xl mb-2">Create New Visit</h1>
        <p className="text-gray-600">Add one or more unassigned visits to the scheduling queue</p>
      </div>

      <div className="max-w-3xl">
        <form onSubmit={handleSubmit} className="bg-white rounded-lg border border-gray-200 p-8 space-y-6">

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className={labelCls}><User className="w-4 h-4 text-gray-400" /> Patient Name</label>
              <input type="text" value={form.PatientName} onChange={e => set('PatientName', e.target.value)} placeholder="Full name" className={inputCls} />
              {errors.PatientName && <p className={errorCls}>{errors.PatientName}</p>}
            </div>
            <div>
              <label className={labelCls}><FileText className="w-4 h-4 text-gray-400" /> MRN</label>
              <input type="text" value={form.MRN} onChange={e => set('MRN', e.target.value)} placeholder="Medical record number" className={inputCls} />
              {errors.MRN && <p className={errorCls}>{errors.MRN}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className={labelCls}><UserCheck className="w-4 h-4 text-gray-400" /> Discipline</label>
              <select value={form.Discipline} onChange={e => set('Discipline', e.target.value)} className={inputCls}>
                <option value="">Select discipline…</option>
                {DISCIPLINES.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
              {errors.Discipline && <p className={errorCls}>{errors.Discipline}</p>}
            </div>
            <div>
              <label className={labelCls}><FileText className="w-4 h-4 text-gray-400" /> Visit Type</label>
              <select value={form.VisitType} onChange={e => set('VisitType', e.target.value)} className={inputCls}>
                <option value="">Select visit type…</option>
                {VISIT_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              {errors.VisitType && <p className={errorCls}>{errors.VisitType}</p>}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className={labelCls}><MapPin className="w-4 h-4 text-gray-400" /> Team</label>
              <select value={form.Team} onChange={e => set('Team', e.target.value)} className={inputCls}>
                <option value="">Select team…</option>
                {TEAMS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
              {errors.Team && <p className={errorCls}>{errors.Team}</p>}
            </div>
            <div>
              <label className={labelCls}><MapPin className="w-4 h-4 text-gray-400" /> Patient Location</label>
              <input type="text" value={form.Location} onChange={e => set('Location', e.target.value)} placeholder="e.g. Hauppauge, Smithtown…" className={inputCls} />
            </div>
          </div>

          <div>
            <label className={labelCls}><Calendar className="w-4 h-4 text-gray-400" />
              Visit Date{selectedDates.length !== 1 ? 's' : ''}
              {selectedDates.length > 0 && (
                <span className="ml-1 bg-blue-600 text-white text-xs font-semibold px-2 py-0.5 rounded-full">
                  {selectedDates.length}
                </span>
              )}
            </label>
            <MultiDatePicker
              selected={selectedDates}
              onChange={dates => { setSelectedDates(dates); setErrors(e => { const n = { ...e }; delete n.dates; return n; }); }}
              error={errors.dates}
            />
          </div>

          <div className="flex gap-4 pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
            >
              {submitting
                ? 'Creating…'
                : selectedDates.length > 1
                  ? `Create ${selectedDates.length} Visits`
                  : 'Create Visit'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="px-6 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
          </div>

        </form>
      </div>
    </div>
  );
}
