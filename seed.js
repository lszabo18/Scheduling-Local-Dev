const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

function addDays(base, n) {
    const d = new Date(base + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().split('T')[0];
}

const today = new Date().toISOString().split('T')[0];

const clinicians = [
    { name: 'Sarah Johnson',   discipline: 'PT',  team: 'East', maxVisits: 8, status: 'Active',   location: 'Smithtown',      email: 'sjohnson@vnshs.org' },
    { name: 'Mike Torres',     discipline: 'PT',  team: 'East', maxVisits: 8, status: 'Active',   location: 'Hauppauge',      email: 'mtorres@vnshs.org' },
    { name: 'Linda Chen',      discipline: 'PT',  team: 'West', maxVisits: 8, status: 'Active',   location: 'Babylon',        email: 'lchen@vnshs.org' },
    { name: 'Thomas Burke',    discipline: 'PT',  team: 'West', maxVisits: 8, status: 'Inactive', location: 'Amityville',     email: 'tburke@vnshs.org' },
    { name: 'James Rivera',    discipline: 'OT',  team: 'East', maxVisits: 7, status: 'Active',   location: 'Stony Brook',    email: 'jrivera@vnshs.org' },
    { name: 'Amy Patel',       discipline: 'OT',  team: 'East', maxVisits: 7, status: 'Active',   location: 'Port Jefferson', email: 'apatel@vnshs.org' },
    { name: 'Carol Walsh',     discipline: 'OT',  team: 'West', maxVisits: 7, status: 'On Leave', location: 'Bay Shore',      email: 'cwalsh@vnshs.org' },
    { name: 'Diane Ruiz',      discipline: 'OT',  team: 'West', maxVisits: 7, status: 'Active',   location: 'Lindenhurst',    email: 'druiz@vnshs.org' },
    { name: 'Robert Kim',      discipline: 'RN',  team: 'East', maxVisits: 6, status: 'Active',   location: 'Setauket',       email: 'rkim@vnshs.org' },
    { name: 'Maria Gonzalez',  discipline: 'RN',  team: 'East', maxVisits: 6, status: 'Active',   location: 'Commack',        email: 'mgonzalez@vnshs.org' },
    { name: 'David Lee',       discipline: 'RN',  team: 'West', maxVisits: 6, status: 'Active',   location: 'West Islip',     email: 'dlee@vnshs.org' },
    { name: 'Patrice Adams',   discipline: 'MSW', team: 'East', maxVisits: 8, status: 'Active',   location: 'Smithtown',      email: 'padams@vnshs.org' },
    { name: 'Vanessa Scott',   discipline: 'MSW', team: 'West', maxVisits: 8, status: 'Active',   location: 'Lindenhurst',    email: 'vscott@vnshs.org' },
];

const visits = [
    // Today — completed
    { mrn: 'MRN001', patientName: 'Dorothy Williams',  discipline: 'PT',  visitType: 'Evaluation',      date: today,            team: 'East', location: 'Smithtown',      clinicianName: 'Sarah Johnson',  status: 'Completed', comments: 'Good initial progress' },
    { mrn: 'MRN003', patientName: 'Margaret Sullivan', discipline: 'OT',  visitType: 'Follow-up',       date: today,            team: 'East', location: 'Stony Brook',    clinicianName: 'James Rivera',   status: 'Completed', comments: null },
    { mrn: 'MRN007', patientName: 'Helen Cooper',      discipline: 'RN',  visitType: 'Skilled Nursing', date: today,            team: 'East', location: 'Commack',        clinicianName: 'Maria Gonzalez', status: 'Completed', comments: null },
    // Today — assigned / open
    { mrn: 'MRN002', patientName: 'Harold Thompson',   discipline: 'PT',  visitType: 'Follow-up',       date: today,            team: 'East', location: 'Hauppauge',      clinicianName: 'Mike Torres',    status: 'Open',      comments: null },
    { mrn: 'MRN010', patientName: 'Eugene Yamamoto',   discipline: 'RN',  visitType: 'Assessment',      date: today,            team: 'East', location: 'Setauket',       clinicianName: 'Robert Kim',     status: 'Open',      comments: null },
    { mrn: 'MRN006', patientName: 'Walter Brown',      discipline: 'PT',  visitType: 'Evaluation',      date: today,            team: 'West', location: 'Babylon',        clinicianName: 'Linda Chen',     status: 'Open',      comments: null },
    { mrn: 'MRN008', patientName: 'George Fischer',    discipline: 'RN',  visitType: 'Skilled Nursing', date: today,            team: 'West', location: 'West Islip',     clinicianName: 'David Lee',      status: 'Open',      comments: null },
    // Today — unassigned
    { mrn: 'MRN004', patientName: 'Frank Delaney',     discipline: 'OT',  visitType: 'Follow-up',       date: today,            team: 'East', location: 'Port Jefferson', clinicianName: null,             status: 'Open',      comments: null },
    { mrn: 'MRN009', patientName: 'Agnes Morales',     discipline: 'MSW', visitType: 'Social Work',     date: today,            team: 'West', location: 'Lindenhurst',    clinicianName: null,             status: 'Open',      comments: 'Family meeting needed' },
    { mrn: 'MRN005', patientName: 'Ruth Martinez',     discipline: 'OT',  visitType: 'Evaluation',      date: today,            team: 'West', location: 'Bay Shore',      clinicianName: null,             status: 'Open',      comments: null },
    // Tomorrow
    { mrn: 'MRN001', patientName: 'Dorothy Williams',  discipline: 'PT',  visitType: 'Follow-up',       date: addDays(today,1), team: 'East', location: 'Smithtown',      clinicianName: null, status: 'Open', comments: null },
    { mrn: 'MRN005', patientName: 'Ruth Martinez',     discipline: 'OT',  visitType: 'Follow-up',       date: addDays(today,1), team: 'West', location: 'Bay Shore',      clinicianName: null, status: 'Open', comments: null },
    { mrn: 'MRN008', patientName: 'George Fischer',    discipline: 'RN',  visitType: 'Skilled Nursing', date: addDays(today,1), team: 'West', location: 'West Islip',     clinicianName: null, status: 'Open', comments: null },
    { mrn: 'MRN002', patientName: 'Harold Thompson',   discipline: 'PT',  visitType: 'Follow-up',       date: addDays(today,1), team: 'East', location: 'Hauppauge',      clinicianName: null, status: 'Open', comments: null },
    { mrn: 'MRN007', patientName: 'Helen Cooper',      discipline: 'RN',  visitType: 'Skilled Nursing', date: addDays(today,1), team: 'East', location: 'Commack',        clinicianName: null, status: 'Open', comments: null },
    // Day +2
    { mrn: 'MRN003', patientName: 'Margaret Sullivan', discipline: 'OT',  visitType: 'Follow-up',       date: addDays(today,2), team: 'East', location: 'Stony Brook',    clinicianName: null, status: 'Open', comments: null },
    { mrn: 'MRN010', patientName: 'Eugene Yamamoto',   discipline: 'PT',  visitType: 'Follow-up',       date: addDays(today,2), team: 'East', location: 'Setauket',       clinicianName: null, status: 'Open', comments: null },
    { mrn: 'MRN006', patientName: 'Walter Brown',      discipline: 'PT',  visitType: 'Follow-up',       date: addDays(today,2), team: 'West', location: 'Babylon',        clinicianName: null, status: 'Open', comments: null },
    { mrn: 'MRN009', patientName: 'Agnes Morales',     discipline: 'MSW', visitType: 'Follow-up',       date: addDays(today,2), team: 'West', location: 'Lindenhurst',    clinicianName: null, status: 'Open', comments: null },
    // Day +3
    { mrn: 'MRN001', patientName: 'Dorothy Williams',  discipline: 'PT',  visitType: 'Discharge',       date: addDays(today,3), team: 'East', location: 'Smithtown',      clinicianName: null, status: 'Open', comments: 'Discharge eval pending' },
    { mrn: 'MRN004', patientName: 'Frank Delaney',     discipline: 'OT',  visitType: 'Follow-up',       date: addDays(today,3), team: 'East', location: 'Port Jefferson', clinicianName: null, status: 'Open', comments: null },
    { mrn: 'MRN008', patientName: 'George Fischer',    discipline: 'RN',  visitType: 'Skilled Nursing', date: addDays(today,3), team: 'West', location: 'West Islip',     clinicianName: null, status: 'Open', comments: null },
    // Day +4
    { mrn: 'MRN002', patientName: 'Harold Thompson',   discipline: 'PT',  visitType: 'Follow-up',       date: addDays(today,4), team: 'East', location: 'Hauppauge',      clinicianName: null, status: 'Open', comments: null },
    { mrn: 'MRN005', patientName: 'Ruth Martinez',     discipline: 'OT',  visitType: 'Follow-up',       date: addDays(today,4), team: 'West', location: 'Bay Shore',      clinicianName: null, status: 'Open', comments: null },
    { mrn: 'MRN007', patientName: 'Helen Cooper',      discipline: 'RN',  visitType: 'Assessment',      date: addDays(today,4), team: 'East', location: 'Commack',        clinicianName: null, status: 'Open', comments: null },
    // Day +5
    { mrn: 'MRN010', patientName: 'Eugene Yamamoto',   discipline: 'PT',  visitType: 'Follow-up',       date: addDays(today,5), team: 'East', location: 'Setauket',       clinicianName: null, status: 'Open', comments: null },
    { mrn: 'MRN003', patientName: 'Margaret Sullivan', discipline: 'OT',  visitType: 'Discharge',       date: addDays(today,5), team: 'East', location: 'Stony Brook',    clinicianName: null, status: 'Open', comments: null },
    { mrn: 'MRN006', patientName: 'Walter Brown',      discipline: 'PT',  visitType: 'Follow-up',       date: addDays(today,5), team: 'West', location: 'Babylon',        clinicianName: null, status: 'Open', comments: null },
];

async function main() {
    const dbPath = path.join(__dirname, 'scheduling.db');
    if (fs.existsSync(dbPath)) {
        fs.unlinkSync(dbPath);
        console.log('Removed existing scheduling.db');
    }

    const SQL = await initSqlJs();
    const db = new SQL.Database();
    db.run('PRAGMA foreign_keys = ON');

    const schema = fs.readFileSync(path.join(__dirname, 'schema-sqlite.sql'), 'utf8');
    db.run(schema);
    console.log('Schema created');

    for (const c of clinicians) {
        db.run(
            `INSERT INTO Clinicians (ClinicianName, Discipline, Team, MaxVisitsPerDay, AvailabilityStatus, Location, Email)
             VALUES (@name, @discipline, @team, @maxVisits, @status, @location, @email)`,
            { '@name': c.name, '@discipline': c.discipline, '@team': c.team,
              '@maxVisits': c.maxVisits, '@status': c.status,
              '@location': c.location, '@email': c.email }
        );
    }

    for (const v of visits) {
        db.run(
            `INSERT INTO Visits (MRN, PatientName, Discipline, VisitType, Date, Team, Location, ClinicianName, Status, Comments)
             VALUES (@mrn, @patientName, @discipline, @visitType, @date, @team, @location, @clinicianName, @status, @comments)`,
            { '@mrn': v.mrn, '@patientName': v.patientName, '@discipline': v.discipline,
              '@visitType': v.visitType, '@date': v.date, '@team': v.team,
              '@location': v.location, '@clinicianName': v.clinicianName,
              '@status': v.status, '@comments': v.comments }
        );
    }

    const data = db.export();
    fs.writeFileSync(dbPath, Buffer.from(data));
    db.close();

    console.log(`\nDone! scheduling.db seeded with:`);
    console.log(`  ${clinicians.length} clinicians (${clinicians.filter(c => c.status === 'Active').length} active, 1 on leave, 1 inactive)`);
    console.log(`  ${visits.length} visits from ${today} → ${addDays(today, 5)}`);
    const todayVisits = visits.filter(v => v.date === today);
    console.log(`  Today: ${todayVisits.filter(v => v.status === 'Completed').length} completed, ${todayVisits.filter(v => v.status === 'Open' && v.clinicianName).length} assigned, ${todayVisits.filter(v => v.status === 'Open' && !v.clinicianName).length} unassigned`);
    console.log(`\nNext: npm start`);
}

main().catch(err => { console.error(err); process.exit(1); });
