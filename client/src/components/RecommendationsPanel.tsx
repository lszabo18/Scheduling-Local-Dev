import { MapPin, Navigation } from 'lucide-react';
import { Visit, Recommendation } from '../types/types';

interface Props {
  visit: Visit;
  recommendations: Recommendation[];
  loading: boolean;
  error: string | null;
  onAssign: (clinicianName: string) => void;
  onClose: () => void;
}

const GROUP_CONFIG: Record<number, { label: string; desc: string; headerCls: string; btnCls: string }> = {
  1: {
    label:     'Primary Match',
    desc:      'Same discipline & team · available',
    headerCls: 'bg-green-50 text-green-800 border-green-200',
    btnCls:    'bg-blue-600 hover:bg-blue-700',
  },
  2: {
    label:     'Cross-Team',
    desc:      'Same discipline · different team · available',
    headerCls: 'bg-amber-50 text-amber-800 border-amber-200',
    btnCls:    'bg-amber-500 hover:bg-amber-600',
  },
  3: {
    label:     'At Capacity',
    desc:      'Fully booked today — assign with caution',
    headerCls: 'bg-red-50 text-red-800 border-red-200',
    btnCls:    'bg-red-500 hover:bg-red-600',
  },
};

function barColor(assigned: number, max: number) {
  const pct = max > 0 ? assigned / max : 1;
  if (pct < 0.5)  return 'bg-green-500';
  if (pct < 0.80) return 'bg-yellow-400';
  if (pct < 1.0)  return 'bg-orange-500';
  return 'bg-red-500';
}

function CapacityBar({ assigned, max }: { assigned: number; max: number }) {
  const pct = max > 0 ? Math.min(100, (assigned / max) * 100) : 100;
  return (
    <div className="mt-1.5">
      <div className="flex justify-between text-xs text-gray-400 mb-0.5">
        <span>{assigned} / {max} visits</span>
        <span>{max - assigned > 0 ? `${max - assigned} left` : 'Full'}</span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-1.5">
        <div className={`h-1.5 rounded-full transition-all ${barColor(assigned, max)}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function ClinicianGroup({ groupRank, clinicians, onAssign }: {
  groupRank: number;
  clinicians: Recommendation[];
  onAssign: (name: string) => void;
}) {
  if (clinicians.length === 0) return null;
  const cfg = GROUP_CONFIG[groupRank];
  return (
    <div className="mb-4">
      <div className={`px-3 py-2 rounded-t border text-xs font-semibold ${cfg.headerCls}`}>
        {cfg.label}
        <span className="ml-1 font-normal opacity-75">— {cfg.desc}</span>
      </div>
      <div className="border border-t-0 rounded-b divide-y">
        {clinicians.map(c => (
          <div key={c.ClinicianName} className="px-4 py-3 bg-white flex items-center justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="font-medium text-gray-800 truncate">{c.ClinicianName}</p>
                {c.LocationMatch === 1 && (
                  <span className="shrink-0 flex items-center gap-0.5 text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-medium">
                    <Navigation className="w-2.5 h-2.5" /> Near
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-400">
                Team {c.Team}{c.Location ? ` · ${c.Location}` : ''}
              </p>
              {c.LastVisitLocation && c.LastVisitLocation !== c.Location && (
                <p className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-2.5 h-2.5" /> Last visit: {c.LastVisitLocation}
                </p>
              )}
              <CapacityBar assigned={c.VisitsAssignedToday} max={c.MaxVisitsPerDay} />
            </div>
            <button
              onClick={() => onAssign(c.ClinicianName)}
              className={`shrink-0 text-white text-sm px-3 py-1.5 rounded transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-blue-400 ${cfg.btnCls}`}
            >
              Assign
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function RecommendationsPanel({ visit, recommendations, loading, error, onAssign, onClose }: Props) {
  const groups = {
    1: recommendations.filter(c => c.GroupRank === 1),
    2: recommendations.filter(c => c.GroupRank === 2),
    3: recommendations.filter(c => c.GroupRank === 3),
  };

  return (
    <aside className="fixed right-0 top-0 h-full w-96 bg-white shadow-2xl border-l border-gray-200 flex flex-col z-20">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b bg-gray-50 shrink-0">
        <div>
          <h2 className="font-semibold text-gray-800">Clinician Recommendations</h2>
          {!loading && (
            <p className="text-xs text-gray-400 mt-0.5">
              {recommendations.length} clinician{recommendations.length !== 1 ? 's' : ''} found
            </p>
          )}
        </div>
        <button onClick={onClose} aria-label="Close" className="text-gray-400 hover:text-gray-600 text-2xl leading-none">
          &times;
        </button>
      </div>

      {/* Visit summary */}
      <div className="px-5 py-4 border-b shrink-0 space-y-1 text-sm text-gray-600">
        <p className="text-base font-semibold text-gray-800">{visit.PatientName}</p>
        <p>MRN: <span className="font-medium text-gray-700">{visit.MRN}</span></p>
        <p>
          <span className="inline-block bg-blue-100 text-blue-700 text-xs font-semibold px-2 py-0.5 rounded mr-1">{visit.Discipline}</span>
          <span className="inline-block bg-gray-100 text-gray-600 text-xs font-medium px-2 py-0.5 rounded mr-1">{visit.VisitType}</span>
          <span className="inline-block bg-purple-100 text-purple-700 text-xs font-medium px-2 py-0.5 rounded">Team {visit.Team}</span>
        </p>
        {visit.Location && (
          <p className="flex items-center gap-1 text-xs text-gray-500">
            <MapPin className="w-3 h-3 text-gray-400" /> {visit.Location}
          </p>
        )}
        <p className="text-xs text-gray-400">{visit.Date}</p>
      </div>

      {/* Groups */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {loading && <p className="text-gray-400 text-sm text-center mt-8">Loading recommendations…</p>}
        {!loading && recommendations.length === 0 && (
          <p className="text-gray-400 text-sm text-center mt-8">No clinicians match this visit's discipline.</p>
        )}
        {!loading && (
          <>
            <ClinicianGroup groupRank={1} clinicians={groups[1]} onAssign={onAssign} />
            <ClinicianGroup groupRank={2} clinicians={groups[2]} onAssign={onAssign} />
            <ClinicianGroup groupRank={3} clinicians={groups[3]} onAssign={onAssign} />
          </>
        )}
      </div>

      {error && (
        <div className="px-5 py-3 bg-red-50 border-t border-red-200 text-sm text-red-600 shrink-0">{error}</div>
      )}
    </aside>
  );
}
