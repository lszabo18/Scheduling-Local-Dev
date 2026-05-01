CREATE TABLE IF NOT EXISTS Clinicians (
    ClinicianID        INTEGER PRIMARY KEY AUTOINCREMENT,
    ClinicianName      TEXT    NOT NULL UNIQUE,
    Discipline         TEXT    NOT NULL,
    Team               TEXT    NOT NULL,
    MaxVisitsPerDay    INTEGER NOT NULL DEFAULT 8,
    AvailabilityStatus TEXT    NOT NULL DEFAULT 'Active'
                               CHECK (AvailabilityStatus IN ('Active', 'On Leave', 'Inactive')),
    Location           TEXT,
    Email              TEXT
);

CREATE TABLE IF NOT EXISTS ClinicianCalendar (
    CalendarID    INTEGER PRIMARY KEY AUTOINCREMENT,
    ClinicianName TEXT    NOT NULL,
    CalendarDate  TEXT    NOT NULL,
    Status        TEXT    NOT NULL CHECK (Status IN ('Working', 'Off')),
    LastSynced    TEXT    NOT NULL DEFAULT (datetime('now')),
    UNIQUE (ClinicianName, CalendarDate)
);

CREATE INDEX IF NOT EXISTS IX_CalendarDate ON ClinicianCalendar (CalendarDate, ClinicianName);

CREATE TABLE IF NOT EXISTS Visits (
    VisitID       INTEGER PRIMARY KEY AUTOINCREMENT,
    MRN           TEXT    NOT NULL,
    PatientName   TEXT    NOT NULL,
    Discipline    TEXT    NOT NULL,
    VisitType     TEXT    NOT NULL,
    Date          TEXT    NOT NULL,
    Team          TEXT    NOT NULL CHECK (Team IN ('East', 'West')),
    Location      TEXT,
    ClinicianName TEXT,
    Comments      TEXT,
    Status        TEXT    NOT NULL DEFAULT 'Open'
                          CHECK (Status IN ('Open', 'Completed', 'Cancelled')),
    FOREIGN KEY (ClinicianName) REFERENCES Clinicians(ClinicianName)
);

CREATE INDEX IF NOT EXISTS IX_Visits_Date_Status   ON Visits (Date, Status);
CREATE INDEX IF NOT EXISTS IX_Visits_ClinicianDate ON Visits (ClinicianName, Date);
