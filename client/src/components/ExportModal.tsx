import { useState } from 'react';
import { X, FileText, Download } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Visit } from '../types/types';
import { apiFetch } from '../auth/apiFetch';

interface Props { onClose: () => void; }

const DISCIPLINES = ['PT', 'OT', 'RN', 'LPN'];
const TEAMS       = ['East', 'West'];

const inputCls  = 'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white';
const labelCls  = 'block text-xs font-medium text-gray-600 mb-1';

function statusLabel(v: Visit) {
  if (v.Status === 'Open') return v.ClinicianName ? 'Assigned' : 'Unassigned';
  return v.Status;
}

function applyFilters(visits: Visit[], team: string, discipline: string, status: string) {
  return visits.filter(v => {
    if (team       && v.Team       !== team)       return false;
    if (discipline && v.Discipline !== discipline) return false;
    if (status === 'Unassigned') return v.Status === 'Open' && !v.ClinicianName;
    if (status === 'Assigned')   return v.Status === 'Open' && !!v.ClinicianName;
    if (status && v.Status !== status) return false;
    return true;
  });
}

export function ExportModal({ onClose }: Props) {
  const today = format(new Date(), 'yyyy-MM-dd');
  const [startDate, setStartDate]           = useState(today);
  const [endDate, setEndDate]               = useState(today);
  const [filterTeam, setFilterTeam]         = useState('');
  const [filterDiscipline, setFilterDiscipline] = useState('');
  const [filterStatus, setFilterStatus]     = useState('');
  const [loading, setLoading]               = useState(false);

  async function fetchVisits(): Promise<Visit[]> {
    const res  = await apiFetch(`/api/visits?startDate=${startDate}&endDate=${endDate}`);
    const data = await res.json();
    const all  = Array.isArray(data) ? data : [];
    return applyFilters(all, filterTeam, filterDiscipline, filterStatus);
  }

  async function downloadCSV() {
    setLoading(true);
    try {
      const visits = await fetchVisits();
      const headers = ['Date', 'Patient Name', 'MRN', 'Discipline', 'Visit Type', 'Team', 'Location', 'Clinician', 'Status', 'Notes'];
      const rows = visits.map(v => [
        v.Date,
        v.PatientName,
        v.MRN,
        v.Discipline,
        v.VisitType,
        v.Team,
        v.Location   ?? '',
        v.ClinicianName ?? 'Unassigned',
        statusLabel(v),
        v.Comments   ?? '',
      ]);
      const csv = [headers, ...rows]
        .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
        .join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `schedule_${startDate}_to_${endDate}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setLoading(false);
    }
  }

  async function downloadPDF() {
    setLoading(true);
    try {
      const visits = await fetchVisits();
      const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'letter' });

      // Header
      doc.setFontSize(18);
      doc.setTextColor(30, 30, 30);
      doc.text('VNS Suffolk — Visit Schedule', 40, 40);

      doc.setFontSize(10);
      doc.setTextColor(100, 100, 100);
      const range = startDate === endDate
        ? format(parseISO(startDate), 'MMMM d, yyyy')
        : `${format(parseISO(startDate), 'MMMM d, yyyy')} – ${format(parseISO(endDate), 'MMMM d, yyyy')}`;
      doc.text(range, 40, 58);
      doc.text(`Generated ${format(new Date(), 'MMM d, yyyy h:mm a')}`, 40, 70);

      const filters = [filterTeam, filterDiscipline, filterStatus].filter(Boolean).join(' · ');
      if (filters) doc.text(`Filters: ${filters}`, 40, 82);

      autoTable(doc, {
        startY: filters ? 96 : 84,
        head: [['Date', 'Patient Name', 'MRN', 'Discipline', 'Type', 'Team', 'Location', 'Clinician', 'Status', 'Notes']],
        body: visits.map(v => [
          v.Date,
          v.PatientName,
          v.MRN,
          v.Discipline,
          v.VisitType,
          v.Team,
          v.Location      ?? '—',
          v.ClinicianName ?? 'Unassigned',
          statusLabel(v),
          v.Comments      ?? '',
        ]),
        styles:     { fontSize: 8, cellPadding: 4 },
        headStyles: { fillColor: [37, 99, 235], textColor: 255, fontStyle: 'bold' },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: {
          0: { cellWidth: 62 },
          1: { cellWidth: 90 },
          2: { cellWidth: 58 },
          3: { cellWidth: 50 },
          4: { cellWidth: 55 },
          5: { cellWidth: 42 },
          6: { cellWidth: 72 },
          7: { cellWidth: 90 },
          8: { cellWidth: 60 },
          9: { cellWidth: 'auto' },
        },
        didDrawPage: (data) => {
          // Page number footer
          const pageCount = (doc as any).internal.getNumberOfPages();
          doc.setFontSize(8);
          doc.setTextColor(150);
          doc.text(
            `Page ${data.pageNumber} of ${pageCount}`,
            doc.internal.pageSize.getWidth() - 60,
            doc.internal.pageSize.getHeight() - 20,
          );
        },
      });

      doc.save(`schedule_${startDate}_to_${endDate}.pdf`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <div>
            <h2 className="text-lg font-semibold text-gray-800">Export Schedule</h2>
            <p className="text-xs text-gray-400 mt-0.5">Download as PDF or CSV</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {/* Date range */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={labelCls}>Start Date</label>
              <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>End Date</label>
              <input type="date" value={endDate} min={startDate} onChange={e => setEndDate(e.target.value)} className={inputCls} />
            </div>
          </div>

          {/* Filters */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className={labelCls}>Team</label>
              <select value={filterTeam} onChange={e => setFilterTeam(e.target.value)} className={inputCls}>
                <option value="">All Teams</option>
                {TEAMS.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Discipline</label>
              <select value={filterDiscipline} onChange={e => setFilterDiscipline(e.target.value)} className={inputCls}>
                <option value="">All</option>
                {DISCIPLINES.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className={inputCls}>
                <option value="">All</option>
                <option value="Unassigned">Unassigned</option>
                <option value="Assigned">Assigned</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t flex gap-3">
          <button
            onClick={downloadCSV}
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-2 bg-gray-700 text-white py-2.5 rounded-lg hover:bg-gray-800 transition-colors text-sm font-medium disabled:bg-gray-300"
          >
            <FileText className="w-4 h-4" />
            {loading ? 'Exporting…' : 'CSV'}
          </button>
          <button
            onClick={downloadPDF}
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-2 bg-blue-600 text-white py-2.5 rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium disabled:bg-gray-300"
          >
            <Download className="w-4 h-4" />
            {loading ? 'Exporting…' : 'PDF'}
          </button>
        </div>
      </div>
    </div>
  );
}
