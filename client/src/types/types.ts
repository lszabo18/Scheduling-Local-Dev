export interface Visit {
  VisitID: number;
  MRN: string;
  PatientName: string;
  Discipline: string;
  VisitType: string;
  Date: string; // 'YYYY-MM-DD'
  Team: 'East' | 'West';
  Location: string | null;
  ClinicianName: string | null;
  Status: 'Open' | 'Completed' | 'Cancelled';
  Comments: string | null;
}

export interface Clinician {
  ClinicianID: number;
  ClinicianName: string;
  Discipline: string;
  Team: 'East' | 'West';
  MaxVisitsPerDay: number;
  AvailabilityStatus: 'Active' | 'On Leave' | 'Inactive';
  Location: string | null;
  Email: string | null;
}

export interface ClinicianAvailability extends Clinician {
  VisitsAssignedToday: number;
  RemainingCapacity: number;
  IsAvailable: number; // 0 or 1 from SQL CASE expression
}

export interface Recommendation {
  ClinicianID: number;
  ClinicianName: string;
  Discipline: string;
  Team: string;
  Location: string | null;
  MaxVisitsPerDay: number;
  VisitsAssignedToday: number;
  RemainingCapacity: number;
  GroupRank: 1 | 2 | 3;
  LastVisitLocation: string | null;
  LocationMatch: 0 | 1;
}

export interface Patient {
  MRN: string;
  PatientName: string;
  LastVisit: string | null;
  TotalVisits: number;
}

export interface DashboardStats {
  unassigned: number;
  assignedToday: number;
  completedToday: number;
  availableStaff: number;
}
