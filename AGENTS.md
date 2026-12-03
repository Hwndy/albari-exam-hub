# Project implementation rules

- Keep the default password consistent between the student-creation screens and the `create-student` Edge Function; the server enforces it because client values are not trusted.
- Generate student login emails consistently from normalized full names on screen and in `create-student`; the server owns the final email and adds a numeric suffix for duplicates.
- Staff portal navigation uses the shared sidebar shell on the left, with collapsible desktop and drawer-based mobile behavior, to match the admin experience while preserving the existing staff sections.
- Class subject access is governed by `class_subjects`; once a class has a curriculum, score entry, broadsheets, and report cards must use only its mapped subjects to prevent cross-class subject bleed.