const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const { initDb, query, run, get } = require('./db');
const { getRecommendations } = require('./schedulingService');
const { sendVisitAssignmentEmail } = require('./graphService');

const app = express();
const PORT = process.env.PORT || 3001;
app.use(express.json());
app.use(express.static(path.join(__dirname, 'client/dist')));

// ── Test ──────────────────────────────────────────────────────────────────────
app.get('/api/test-db', (req, res) => {
    try {
        const row = get(`SELECT COUNT(*) AS unassignedCount FROM Visits WHERE Status = 'Open' AND ClinicianName IS NULL`);
        res.json({ success: true, unassignedCount: row.unassignedCount });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── Dashboard Stats ───────────────────────────────────────────────────────────
app.get('/api/stats', (req, res) => {
    try {
        const today = new Date().toISOString().split('T')[0];
        const visitStats = get(`
            SELECT
                COALESCE(SUM(CASE WHEN Status = 'Open' AND ClinicianName IS NULL     AND Date >= date('now') THEN 1 ELSE 0 END), 0) AS unassigned,
                COALESCE(SUM(CASE WHEN Status = 'Open' AND ClinicianName IS NOT NULL AND Date = @today       THEN 1 ELSE 0 END), 0) AS assignedToday,
                COALESCE(SUM(CASE WHEN Status = 'Completed'                          AND Date = @today       THEN 1 ELSE 0 END), 0) AS completedToday
            FROM Visits
        `, { today });
        const clinicianStats = get(`SELECT COUNT(*) AS availableStaff FROM Clinicians WHERE AvailabilityStatus = 'Active'`);
        res.json({
            unassigned:     visitStats.unassigned,
            assignedToday:  visitStats.assignedToday,
            completedToday: visitStats.completedToday,
            availableStaff: clinicianStats.availableStaff,
        });
    } catch (err) {
        console.error('/api/stats error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── Unassigned Visits ─────────────────────────────────────────────────────────
app.get('/api/unassigned-visits', (req, res) => {
    try {
        res.json(query(`
            SELECT VisitID, MRN, PatientName, Discipline, VisitType,
                   Date, Team, Location, Status, Comments
            FROM Visits
            WHERE ClinicianName IS NULL AND Date >= date('now')
            ORDER BY Date ASC, Team ASC, Discipline ASC
        `));
    } catch (err) {
        console.error('/api/unassigned-visits error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── All Visits ────────────────────────────────────────────────────────────────
app.get('/api/visits', (req, res) => {
    try {
        const { startDate, endDate, status, clinicianName, mrn } = req.query;
        let sql = `
            SELECT VisitID, MRN, PatientName, Discipline, VisitType,
                   Date, Team, Location, ClinicianName, Status, Comments
            FROM Visits WHERE 1=1
        `;
        const params = {};
        if (startDate)     { sql += ' AND Date >= @startDate';             params.startDate     = startDate; }
        if (endDate)       { sql += ' AND Date <= @endDate';               params.endDate       = endDate; }
        if (status)        { sql += ' AND Status = @status';               params.status        = status; }
        if (clinicianName) { sql += ' AND ClinicianName = @clinicianName'; params.clinicianName = clinicianName; }
        if (mrn)           { sql += ' AND MRN = @mrn';                     params.mrn           = mrn; }
        sql += ' ORDER BY Date ASC, Team ASC';
        res.json(query(sql, params));
    } catch (err) {
        console.error('/api/visits error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── Create Visit ──────────────────────────────────────────────────────────────
app.post('/api/visits', (req, res) => {
    const { MRN, PatientName, Discipline, VisitType, Date: visitDate, Team, Location } = req.body;
    if (!MRN || !PatientName || !Discipline || !VisitType || !visitDate || !Team)
        return res.status(400).json({ success: false, error: 'All fields are required' });
    try {
        const info = run(`
            INSERT INTO Visits (MRN, PatientName, Discipline, VisitType, Date, Team, Location, Status)
            VALUES (@mrn, @patientName, @discipline, @visitType, @date, @team, @location, 'Open')
        `, {
            mrn:         String(MRN).trim(),
            patientName: String(PatientName).trim(),
            discipline:  String(Discipline),
            visitType:   String(VisitType),
            date:        String(visitDate),
            team:        String(Team),
            location:    Location ? String(Location).trim() : null,
        });
        res.status(201).json({ success: true, visitId: info.lastInsertRowid });
    } catch (err) {
        console.error('/api/visits POST error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── Clinicians ────────────────────────────────────────────────────────────────
app.get('/api/clinicians', (req, res) => {
    try {
        res.json(query(`
            SELECT ClinicianID, ClinicianName, Discipline, Team, MaxVisitsPerDay, AvailabilityStatus, Location
            FROM Clinicians
            ORDER BY Team ASC, Discipline ASC, ClinicianName ASC
        `));
    } catch (err) {
        console.error('/api/clinicians error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── Create Clinician ──────────────────────────────────────────────────────────
app.post('/api/clinicians', (req, res) => {
    const { ClinicianName, Discipline, Team, MaxVisitsPerDay, AvailabilityStatus, Location, Email } = req.body;
    if (!ClinicianName?.trim() || !Discipline || !Team)
        return res.status(400).json({ success: false, error: 'Name, Discipline, and Team are required' });
    try {
        const info = run(`
            INSERT INTO Clinicians (ClinicianName, Discipline, Team, MaxVisitsPerDay, AvailabilityStatus, Location, Email)
            VALUES (@name, @discipline, @team, @maxVisits, @status, @location, @email)
        `, {
            name:       ClinicianName.trim(),
            discipline: Discipline,
            team:       Team,
            maxVisits:  MaxVisitsPerDay ?? 8,
            status:     AvailabilityStatus ?? 'Active',
            location:   Location?.trim() || null,
            email:      Email?.trim() || null,
        });
        res.status(201).json({ success: true, clinicianId: info.lastInsertRowid });
    } catch (err) {
        console.error('/api/clinicians POST error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── Update Clinician ──────────────────────────────────────────────────────────
app.patch('/api/clinicians/:id', (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ success: false, error: 'id must be an integer' });
    const { Discipline, Team, MaxVisitsPerDay, AvailabilityStatus, Location, Email } = req.body;
    try {
        const info = run(`
            UPDATE Clinicians
            SET Discipline         = @discipline,
                Team               = @team,
                MaxVisitsPerDay    = @maxVisits,
                AvailabilityStatus = @status,
                Location           = @location,
                Email              = @email
            WHERE ClinicianID = @id
        `, {
            id,
            discipline: Discipline,
            team:       Team,
            maxVisits:  MaxVisitsPerDay,
            status:     AvailabilityStatus,
            location:   Location?.trim() || null,
            email:      Email?.trim() || null,
        });
        if (info.changes === 0) return res.status(404).json({ success: false, error: 'Clinician not found' });
        res.json({ success: true });
    } catch (err) {
        console.error('/api/clinicians PATCH error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── Staff Availability ────────────────────────────────────────────────────────
app.get('/api/staff-availability', (req, res) => {
    try {
        const date = req.query.date || new Date().toISOString().split('T')[0];
        res.json(query(`
            SELECT
                c.ClinicianID, c.ClinicianName, c.Discipline, c.Team,
                c.Location, c.Email, c.MaxVisitsPerDay, c.AvailabilityStatus,
                COUNT(v.VisitID)                      AS VisitsAssignedToday,
                c.MaxVisitsPerDay - COUNT(v.VisitID)  AS RemainingCapacity,
                CASE WHEN COUNT(v.VisitID) < c.MaxVisitsPerDay THEN 1 ELSE 0 END AS IsAvailable
            FROM Clinicians c
            LEFT JOIN Visits v
                ON  v.ClinicianName = c.ClinicianName
                AND v.Date          = @date
                AND v.Status        = 'Open'
            WHERE c.AvailabilityStatus = 'Active'
              AND NOT EXISTS (
                  SELECT 1 FROM ClinicianCalendar cc
                  WHERE cc.ClinicianName = c.ClinicianName
                    AND cc.CalendarDate  = @date
                    AND cc.Status        = 'Off'
              )
            GROUP BY
                c.ClinicianID, c.ClinicianName, c.Discipline, c.Team,
                c.Location, c.Email, c.MaxVisitsPerDay, c.AvailabilityStatus
            ORDER BY IsAvailable DESC, VisitsAssignedToday ASC, c.ClinicianName ASC
        `, { date }));
    } catch (err) {
        console.error('/api/staff-availability error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── Patients ──────────────────────────────────────────────────────────────────
app.get('/api/patients', (req, res) => {
    try {
        res.json(query(`
            SELECT MRN, PatientName, MAX(Date) AS LastVisit, COUNT(*) AS TotalVisits
            FROM Visits
            GROUP BY MRN, PatientName
            ORDER BY PatientName ASC
        `));
    } catch (err) {
        console.error('/api/patients error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── Recommendations ───────────────────────────────────────────────────────────
app.get('/api/recommendations/:visitId', (req, res) => {
    const visitId = parseInt(req.params.visitId, 10);
    if (isNaN(visitId)) return res.status(400).json({ success: false, error: 'visitId must be an integer' });
    try {
        res.json(getRecommendations(visitId));
    } catch (err) {
        const status = err.message.includes('not found') ? 404 : 500;
        console.error('/api/recommendations error:', err);
        res.status(status).json({ success: false, error: err.message });
    }
});

// ── Assign ────────────────────────────────────────────────────────────────────
app.patch('/api/visits/:visitId/assign', (req, res) => {
    const visitId = parseInt(req.params.visitId, 10);
    const { clinicianName } = req.body;
    if (isNaN(visitId)) return res.status(400).json({ success: false, error: 'visitId must be an integer' });
    if (!clinicianName?.trim()) return res.status(400).json({ success: false, error: 'clinicianName is required' });
    try {
        const info = run(`
            UPDATE Visits SET ClinicianName = @clinicianName
            WHERE VisitID = @visitId AND Status = 'Open' AND ClinicianName IS NULL
        `, { visitId, clinicianName: clinicianName.trim() });
        if (info.changes === 0)
            return res.status(409).json({ success: false, error: 'Visit not found or already assigned' });
        res.json({ success: true });
        setImmediate(() => {
            const row = get(`
                SELECT v.PatientName, v.Discipline, v.VisitType, v.Date, v.Team, v.Location, c.Email
                FROM Visits v JOIN Clinicians c ON c.ClinicianName = v.ClinicianName
                WHERE v.VisitID = @visitId
            `, { visitId });
            if (row?.Email) {
                sendVisitAssignmentEmail({ toEmail: row.Email, clinicianName: clinicianName.trim(), patientName: row.PatientName, discipline: row.Discipline, visitType: row.VisitType, visitDate: row.Date, team: row.Team, location: row.Location })
                    .catch(err => console.error('Notification error:', err));
            }
        });
    } catch (err) {
        console.error('/api/visits/:visitId/assign error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── Unassign ──────────────────────────────────────────────────────────────────
app.patch('/api/visits/:visitId/unassign', (req, res) => {
    const visitId = parseInt(req.params.visitId, 10);
    if (isNaN(visitId)) return res.status(400).json({ success: false, error: 'visitId must be an integer' });
    try {
        const info = run(`
            UPDATE Visits SET ClinicianName = NULL
            WHERE VisitID = @visitId AND Status = 'Open' AND ClinicianName IS NOT NULL
        `, { visitId });
        if (info.changes === 0) return res.status(409).json({ success: false, error: 'Visit not found or not assigned' });
        res.json({ success: true });
    } catch (err) {
        console.error('/api/visits/:visitId/unassign error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── Complete ──────────────────────────────────────────────────────────────────
app.patch('/api/visits/:visitId/complete', (req, res) => {
    const visitId = parseInt(req.params.visitId, 10);
    if (isNaN(visitId)) return res.status(400).json({ success: false, error: 'visitId must be an integer' });
    try {
        const info = run(`UPDATE Visits SET Status = 'Completed' WHERE VisitID = @visitId AND Status = 'Open'`, { visitId });
        if (info.changes === 0) return res.status(409).json({ success: false, error: 'Visit not found or already closed' });
        res.json({ success: true });
    } catch (err) {
        console.error('/api/visits/:visitId/complete error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── Cancel ────────────────────────────────────────────────────────────────────
app.patch('/api/visits/:visitId/cancel', (req, res) => {
    const visitId = parseInt(req.params.visitId, 10);
    if (isNaN(visitId)) return res.status(400).json({ success: false, error: 'visitId must be an integer' });
    try {
        const info = run(`UPDATE Visits SET Status = 'Cancelled' WHERE VisitID = @visitId AND Status = 'Open'`, { visitId });
        if (info.changes === 0) return res.status(409).json({ success: false, error: 'Visit not found or already closed' });
        res.json({ success: true });
    } catch (err) {
        console.error('/api/visits/:visitId/cancel error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── Call-Out ──────────────────────────────────────────────────────────────────
app.patch('/api/clinicians/:id/callout', (req, res) => {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) return res.status(400).json({ success: false, error: 'id must be an integer' });
    const today = new Date().toISOString().split('T')[0];
    try {
        const c = get(`SELECT ClinicianName FROM Clinicians WHERE ClinicianID = @id`, { id });
        if (!c) return res.status(404).json({ success: false, error: 'Clinician not found' });
        run(`UPDATE Clinicians SET AvailabilityStatus = 'On Leave' WHERE ClinicianID = @id`, { id });
        const info = run(`
            UPDATE Visits SET ClinicianName = NULL
            WHERE ClinicianName = @clinicianName AND Date = @today AND Status = 'Open'
        `, { clinicianName: c.ClinicianName, today });
        res.json({ success: true, unassigned: info.changes });
    } catch (err) {
        console.error('/api/clinicians/:id/callout error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── Notes ─────────────────────────────────────────────────────────────────────
app.patch('/api/visits/:visitId/notes', (req, res) => {
    const visitId = parseInt(req.params.visitId, 10);
    if (isNaN(visitId)) return res.status(400).json({ success: false, error: 'visitId must be an integer' });
    const comments = req.body.comments?.trim() || null;
    try {
        const info = run(`UPDATE Visits SET Comments = @comments WHERE VisitID = @visitId`, { visitId, comments });
        if (info.changes === 0) return res.status(404).json({ success: false, error: 'Visit not found' });
        res.json({ success: true });
    } catch (err) {
        console.error('/api/visits/:visitId/notes error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── Delete Visit ──────────────────────────────────────────────────────────────
app.delete('/api/visits/:visitId', (req, res) => {
    const visitId = parseInt(req.params.visitId, 10);
    if (isNaN(visitId)) return res.status(400).json({ error: 'visitId must be an integer' });
    try {
        const info = run(`DELETE FROM Visits WHERE VisitID = @visitId`, { visitId });
        if (info.changes === 0) return res.status(404).json({ error: 'Visit not found' });
        res.json({ success: true });
    } catch (err) {
        console.error('DELETE /api/visits/:visitId error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ── Edit Visit ────────────────────────────────────────────────────────────────
app.patch('/api/visits/:visitId', (req, res) => {
    const visitId = parseInt(req.params.visitId, 10);
    if (isNaN(visitId)) return res.status(400).json({ error: 'visitId must be an integer' });
    const { Discipline, VisitType, Date: Date_, Team, Location, Comments } = req.body;
    try {
        const info = run(`
            UPDATE Visits
            SET Discipline = @discipline, VisitType = @visitType, Date = @date,
                Team = @team, Location = @location, Comments = @comments
            WHERE VisitID = @visitId
        `, {
            visitId,
            discipline: Discipline,
            visitType:  VisitType,
            date:       Date_,
            team:       Team,
            location:   Location || null,
            comments:   Comments?.trim() || null,
        });
        if (info.changes === 0) return res.status(404).json({ error: 'Visit not found' });
        res.json({ success: true });
    } catch (err) {
        console.error('/api/visits/:visitId error:', err);
        res.status(500).json({ error: err.message });
    }
});

// ── Calendar (not available in local dev) ─────────────────────────────────────
app.post('/api/sync-calendar', (req, res) => {
    res.json({ success: false, message: 'Calendar sync not available in local dev mode' });
});

app.get('/api/sync-calendar/status', (req, res) => {
    res.json({ success: false, message: 'No sync — local dev mode (SQLite, no SharePoint)' });
});

app.get('/api/clinician-calendar', (req, res) => {
    try {
        const { date, startDate, endDate } = req.query;
        let sql = `SELECT ClinicianName, CalendarDate, Status FROM ClinicianCalendar WHERE 1=1`;
        const params = {};
        if (date)      { sql += ' AND CalendarDate = @date';   params.date  = date; }
        if (startDate) { sql += ' AND CalendarDate >= @start'; params.start = startDate; }
        if (endDate)   { sql += ' AND CalendarDate <= @end';   params.end   = endDate; }
        sql += ' ORDER BY CalendarDate ASC, ClinicianName ASC';
        res.json(query(sql, params));
    } catch (err) {
        console.error('/api/clinician-calendar error:', err);
        res.status(500).json({ success: false, error: err.message });
    }
});

// ── React app fallback ────────────────────────────────────────────────────────
app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(__dirname, 'client/dist', 'index.html'));
});

initDb().then(() => {
    app.listen(PORT, () => {
        console.log(`[Local Dev] Server running on http://localhost:${PORT}`);
        console.log('[Local Dev] SQLite DB · no auth · Graph API stubbed');
    });
}).catch(err => {
    console.error('Failed to initialize DB:', err);
    process.exit(1);
});
