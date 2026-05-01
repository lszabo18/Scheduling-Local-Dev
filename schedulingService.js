const { query, get } = require('./db');

function getRecommendations(visitId) {
    const visit = get(`
        SELECT VisitID, Discipline, Team, Date, Location
        FROM Visits WHERE VisitID = @visitId
    `, { visitId });

    if (!visit) throw new Error(`Visit ${visitId} not found`);

    const { Discipline, Team, Date: visitDate, Location: visitLocation } = visit;

    // Ranking tiers:
    //   1 = same discipline + same team  + has capacity
    //   2 = same discipline + other team + has capacity
    //   3 = same discipline + at/over capacity
    //
    // Within each tier: location match first, then least busy, then alphabetical.
    const recommendations = query(`
        WITH ClinicianStats AS (
            SELECT
                c.ClinicianID,
                c.ClinicianName,
                c.Discipline,
                c.Team,
                c.Location,
                c.MaxVisitsPerDay,
                COUNT(v.VisitID)                      AS VisitsAssignedToday,
                c.MaxVisitsPerDay - COUNT(v.VisitID)  AS RemainingCapacity,
                CASE
                    WHEN c.Team = @team  AND COUNT(v.VisitID) < c.MaxVisitsPerDay THEN 1
                    WHEN c.Team != @team AND COUNT(v.VisitID) < c.MaxVisitsPerDay THEN 2
                    ELSE 3
                END AS GroupRank
            FROM Clinicians c
            LEFT JOIN Visits v
                ON  v.ClinicianName = c.ClinicianName
                AND v.Date          = @date
                AND v.Status       != 'Completed'
            WHERE c.Discipline         = @discipline
              AND c.AvailabilityStatus = 'Active'
            GROUP BY
                c.ClinicianID, c.ClinicianName, c.Discipline, c.Team,
                c.Location, c.MaxVisitsPerDay
        ),
        LastVisitLocations AS (
            SELECT ClinicianName, Location AS LastVisitLocation
            FROM (
                SELECT
                    ClinicianName,
                    Location,
                    ROW_NUMBER() OVER (PARTITION BY ClinicianName ORDER BY VisitID DESC) AS rn
                FROM Visits
                WHERE Date     = @date
                  AND Status  != 'Completed'
                  AND Location IS NOT NULL
            ) ranked
            WHERE rn = 1
        )
        SELECT
            cs.*,
            COALESCE(ll.LastVisitLocation, cs.Location) AS LastVisitLocation,
            CASE
                WHEN @visitLocation IS NOT NULL
                 AND COALESCE(ll.LastVisitLocation, cs.Location) = @visitLocation THEN 1
                ELSE 0
            END AS LocationMatch
        FROM ClinicianStats cs
        LEFT JOIN LastVisitLocations ll ON ll.ClinicianName = cs.ClinicianName
        ORDER BY
            cs.GroupRank           ASC,
            LocationMatch          DESC,
            cs.VisitsAssignedToday ASC,
            cs.ClinicianName       ASC
    `, {
        discipline:    Discipline,
        team:          Team,
        date:          visitDate,
        visitLocation: visitLocation ?? null,
    });

    return { visitId, discipline: Discipline, team: Team, date: visitDate, recommendations };
}

module.exports = { getRecommendations };
