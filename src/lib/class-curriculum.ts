export interface ClassSubjectMapping {
  class_id: string;
  subject_id: string;
}

export type CurriculumGroupId = 'early-years' | 'primary' | 'jss' | 'sss' | 'other';

export const CURRICULUM_GROUPS: { id: CurriculumGroupId; label: string }[] = [
  { id: 'early-years', label: 'Early Years & Nursery' },
  { id: 'primary', label: 'Primary' },
  { id: 'jss', label: 'Junior Secondary (JSS)' },
  { id: 'sss', label: 'Senior Secondary (SSS)' },
  { id: 'other', label: 'Other classes' },
];

export function getCurriculumGroup(levelName: string | null | undefined, className: string): CurriculumGroupId {
  const normalized = `${levelName || ''} ${className}`.toUpperCase();
  if (/\b(PREPARATORY|PREP|KG|KINDERGARTEN|NURSERY)\b/.test(normalized)) return 'early-years';
  if (/\b(PRIMARY|BASIC)\b/.test(normalized)) return 'primary';
  if (/\bJSS\b/.test(normalized)) return 'jss';
  if (/\bSSS\b/.test(normalized)) return 'sss';
  return 'other';
}

export function getClassSubjectIds(classId: string, mappings: ClassSubjectMapping[]): Set<string> {
  return new Set(mappings.filter(mapping => mapping.class_id === classId).map(mapping => mapping.subject_id));
}

export function filterSubjectsForClass<T extends { id: string }>(
  classId: string,
  subjects: T[],
  mappings: ClassSubjectMapping[],
): { configured: boolean; subjects: T[] } {
  const assignedIds = getClassSubjectIds(classId, mappings);
  if (assignedIds.size === 0) return { configured: false, subjects: [] };
  return { configured: true, subjects: subjects.filter(subject => assignedIds.has(subject.id)) };
}

export function filterRowsForClass<T extends { subject_id?: string | null }>(
  classId: string,
  rows: T[],
  mappings: ClassSubjectMapping[],
): T[] {
  const assignedIds = getClassSubjectIds(classId, mappings);
  if (assignedIds.size === 0) return [];
  return rows.filter(row => row.subject_id != null && assignedIds.has(row.subject_id));
}