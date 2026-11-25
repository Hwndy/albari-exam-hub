# Teacher subjects and score entry

## What will change
- Add an administrator action in Subject Management to assign every current subject to every teacher account at once. It will keep existing assignments and show the number of teachers, subjects, and new assignments before and after the action.
- Rework the staff Results Management entry path into three steps: assigned classes, available subjects for that class, then the class roster with score entry. Keep the existing broadsheet view available.
- Make score boxes wide enough to display complete entries while preserving the existing Test 1 (20), Test 2 (20), and Exam (60) limits and save behavior.

## Technical details
- Reuse the existing `subject_assignments`, `teacher_class_assignments`, `class_assignments`, and `gradebook_entries` data; no database migration is planned.
- Global subject assignments (`class_id` is empty) apply across the teacher's assigned classes; class-specific subject assignments remain limited to their matching class.
- Keep administrator score entry unchanged and limit the new drill-down flow to the staff portal.
