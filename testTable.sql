INSERT INTO [dbo].[SOCTestAdmissions]                                                                                                       
      ([ADMISSION_STATUS], [TEAM], [MRN], [CLINICIAN], [PATIENT_NAME], [DISCIPLINE],
       [APPOINTMENT_TYPE], [FOCUS_OF_CARE], [IMMEDIATE_CONCERNS], [DISCIPLINE_COMMENTS],                                                      
       [HANDS_ON_SKILLS], [FOLLOW_UPS], [COMMENTS], [CASE_OPEN], [SOC_DATE])                                                                
  VALUES
  ('Active',    'Team A', 'MRN-10042', 'Sarah Mitchell, RN',   'James Thornton',    'RN',  'SOC', 'Wound Care / CHF Management',       'Stage
  3 sacral wound, fluid retention',         'Patient alert, cooperative. Wound with moderate drainage.',              'Wound dressing change,
  compression wrapping, med reconciliation',       'Follow up with cardiologist re: Lasix dosage',                   'Family educated on
  low-sodium diet and daily weights',              1, '2026-04-01'),
  ('Active',    'Team B', 'MRN-10087', 'David Reyes, PT',      'Margaret Liu',      'PT',  'SOC', 'Post-op Hip Replacement Rehab',       'Fall
   risk, limited weight bearing',             'WBAT per surgeon. Gait with walker, mod assist x2. ROM limited.',        'Therapeutic exercise,
   gait training, transfer training',               'Obtain updated PT orders, assess home for fall hazards',         'Daughter present, will
  assist with HEP',                            1, '2026-04-03'),
  ('Pending',   'Team C', 'MRN-10115', 'Linda Okafor, RN',     'Robert Simmons',    'RN',  'SOC', 'Diabetic Wound / Med Management',
  'Non-healing L foot ulcer, A1C 9.8',             'Patient reports no pain at wound site. Neuropathy noted bilateral LE.',   'Wound
  assessment, blood glucose monitoring, insulin instruction',       'Confirm wound care supply order, f/u with PCP',                  'Patient
   lives alone, limited mobility',                             0, '2026-04-07'),
  ('Active',    'Team A', 'MRN-10203', 'Christine Park, OT',   'Dorothy Harmon',    'OT',  'SOC', 'CVA Recovery / ADL Retraining',
  'L-sided weakness, dysphagia, safety risk in kitchen', 'Patient motivated. Moderate assist with UE dressing. Grip strength 2/5 L.','ADL
  training, adaptive equipment instruction, safety assessment',      'Refer to SLP for dysphagia eval, order grab bars',
  'Husband very involved in care',                                     1, '2026-04-08'),
  ('Completed', 'Team B', 'MRN-10056', 'Marcus Webb, RN',      'Thomas Nguyen',     'RN',  'ROC', 'Post-hospitalization Cardiac Care',
  'Recent acute MI, on new anticoagulant therapy',  'Vitals stable. Edema 2+ bilateral. Pt denies chest pain.',               'Cardiac
  assessment, med teaching, INR monitoring',                     'INR recheck in 3 days',                                          'Patient
  discharged to self-care; case closed per goals met',        0, '2026-03-15'),
  ('Active',    'Team D', 'MRN-10319', 'Angela Torres, MSW',   'Helen Castillo',    'MSW', 'SOC', 'Psychosocial Support / Caregiver Strain',
  'Primary caregiver expressing burnout, patient isolated', 'Patient mildly depressed. Caregiver tearful during visit.',
  'Psychosocial assessment, resource identification, counseling',          'Apply for respite care services, SNAP enrollment',
  'Referred to community support group',                               1, '2026-04-10'),
  ('Active',    'Team C', 'MRN-10444', 'Brian Foster, PT',     'William Grant',     'PT',  'SOC', 'COPD / Pulmonary Rehab',
  'Dyspnea on exertion, O2 sats 88% with activity',  'Ambulates 20ft before rest break required. Uses supplemental O2 at 2L.',  'Breathing
  exercises, energy conservation, endurance training',          'Pulmonologist consult recommended',                              'Patient
  agreed to pursue pulmonary rehab program',                  1, '2026-04-12'),
  ('Active',    'Team A', 'MRN-10522', 'Jennifer Bloom, RN',   'Alice Fernandez',   'RN',  'SOC', 'Ostomy Care / Teaching',             'New
  colostomy post-colon resection, patient anxious', 'Stoma pink and viable, output appropriate. Patient refuses to look at stoma.','Ostomy
  assessment, appliance change, patient/caregiver education', 'Continue ostomy teaching next visit, reassess psychosocial',      'Daughter to
  attend next visit for teaching',                        1, '2026-04-14'),
  ('Pending',   'Team B', 'MRN-10601', 'Kevin Sharma, RN',     'George Patterson',  'RN',  'SOC', 'Palliative / Pain Management',
  'Uncontrolled pain 8/10, terminal CA diagnosis',   'Patient grimacing at rest. Family distressed. Goals of care discussed.',  'Pain
  assessment, morphine titration, comfort positioning',              'Contact hospice coordinator, family meeting scheduled 4/20',
  'Patient expressed wish to remain at home',                          1, '2026-04-15'),
  ('Active',    'Team D', 'MRN-10734', 'Rachel Ng, OT',        'Betty Kowalski',    'OT',  'SOC', 'Parkinson''s / Home Safety',
  'Progressive tremors, multiple falls in past month', 'Mod assist with all ADLs. Freezing episodes noted during ambulation.',   'Compensatory
   strategies, home modification recommendations',            'Order bath chair and bedside commode, refer to PT',              'Son installed
   grab bars in bathroom prior to visit',                1, '2026-04-17'),
  ('Active',    'Team C', 'MRN-10812', 'Carlos Mendez, RN',    'Frank Reynolds',    'RN',  'SOC', 'IV Therapy / Infection Management',  'PICC
  line in place, receiving IV vancomycin',     'PICC site without signs of infection. Trough level within therapeutic range.','PICC care, IV
  medication administration, lab draw',             'Check vancomycin trough results, report to MD',                  'Patient tolerating
  infusion well',                                  1, '2026-04-18'),
  ('Completed', 'Team A', 'MRN-10093', 'Diana Walsh, PT',      'Nancy Owens',       'PT',  'ROC', 'Knee Replacement Rehab',
  'Post-op day 14, limited flexion to 75 degrees',   'Patient progressing well. Flexion improved to 90 degrees this visit.',   'Strengthening,
   ROM, stair training',                                   'Discharge planning initiated for next visit',                    'Patient met all
  goals; discharged to independent HEP',              0, '2026-03-22'),
  ('Active',    'Team B', 'MRN-10977', 'Tina Jackson, RN',     'Samuel Brooks',     'RN',  'SOC', 'Catheter Care / UTI Prevention',
  'Indwelling foley catheter, recurrent UTIs',       'Catheter draining clear amber urine. No signs of current infection.',    'Catheter care
  education, hydration teaching, UA collection',           'UA results to PCP, reassess need for catheter continuation',     'Spouse trained
  on catheter care',                                   1, '2026-04-20'),
  ('Active',    'Team D', 'MRN-11045', 'Michael Chen, SLP',    'Ruth Yamamoto',     'SLP', 'SOC', 'Dysphagia / Swallowing Therapy',
  'Aspiration risk, on pureed diet and thickened liquids', 'Wet vocal quality post swallow. Coughing with thin liquids confirmed.',
  'Swallowing exercises, diet texture education, safe swallow strategies', 'Recommend modified barium swallow study',
  'Dietary consult placed',                                            1, '2026-04-21'),
  ('Pending',   'Team C', 'MRN-11102', 'Patricia Dunn, RN',    'Charles Whitman',   'RN',  'SOC', 'CHF Exacerbation Monitoring',
  'Weight gain 5lbs in 3 days, bilateral edema 3+',  'Dyspnea at rest. SpO2 92% on RA. Notified MD, orders received.',        'Cardiac
  monitoring, diuretic teaching, daily weight log',              'Hospitalization may be needed if no improvement in 24h',         'Emergency
  contact is son, notified of status',                      1, '2026-04-28'),
  ('Active',    'Team A', 'MRN-11188', 'Steven Ross, PT',      'Joan Mitchell',     'PT',  'SOC', 'Lumbar Spinal Stenosis / Pain Mgmt',
  'Radiating leg pain, antalgic gait',               'Ambulates with cane, leans forward to relieve symptoms. Pain 6/10.',    'Postural
  training, core stabilization, pain-relief positioning',        'Consider referral to pain management specialist',                'Patient
  motivated, set goal to walk to mailbox independently',      1, '2026-04-29'),
  ('Active',    'Team B', 'MRN-11256', 'Amanda Pierce, RN',    'Harold Young',      'RN',  'SOC', 'Diabetes / Insulin Management',      'New
  insulin-dependent type 2 DM, BS 320 on admit',  'Patient fearful of self-injection. Demonstrated rotation sites.',       'Blood glucose
  monitoring, insulin injection teaching, foot care',       'Follow up on ophthalmology referral, nutritionist consult',      'Provided
  glucometer and log; wife will assist with injections',      1, '2026-04-30');