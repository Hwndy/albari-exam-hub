# Campus-separated classes and admissions

## User experience
- Public applicants choose a campus first, then one grade offered there; parents never choose an arm.
- Show a single shared naming convention: Basic 1–6 appears as Primary 1–6. Keep Main Campus SSS; keep Annex through JSS 3 for now.
- Preserve current student/class IDs and results while correcting campus mappings and offerings.
- Show campus and grade in application review and student lists; let staff allocate applicants to an available arm at admission.
- Let administrators add arms at either campus later, with matching class records so the new arm works in rosters and results.

## Technical approach
- Extend admission applications with campus and grade-level references; update the existing public submission RPC to validate the selected campus/grade offering.
- Reuse the current campuses, class levels, campus offerings, arms, class mapping, and legacy class records; do not introduce school multi-tenancy or delete student data.
- Normalize the existing class structure to Annex: Preparatory, KG 1–2, Nursery 1–2, Primary 1–6, JSS 1–3; Main: same plus SSS 1–3. Preserve current Main A/B arms.
- Add focused checks for shared grade naming and campus-specific offerings, then verify the public selection and administrator views.
