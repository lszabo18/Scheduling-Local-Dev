async function sendVisitAssignmentEmail({ toEmail, clinicianName, patientName, visitDate }) {
    console.log(`[Email stub] ${clinicianName} → ${patientName} on ${visitDate} (would send to ${toEmail})`);
}

async function fetchAllCalendarsFromSharePoint() {
    return [];
}

async function fetchFolderContents() {
    return [];
}

module.exports = { sendVisitAssignmentEmail, fetchAllCalendarsFromSharePoint, fetchFolderContents };
