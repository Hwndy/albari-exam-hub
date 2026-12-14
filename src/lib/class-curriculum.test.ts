import { describe, expect, it } from 'bun:test';
import { filterRowsForClass, filterSubjectsForClass, type ClassSubjectMapping } from './class-curriculum';

describe('class curriculum filtering', () => {
  const subjects = [
    { id: 'english', name: 'English' },
    { id: 'physics', name: 'Physics' },
  ];
  const mappings: ClassSubjectMapping[] = [
    { class_id: 'primary-1', subject_id: 'english' },
    { class_id: 'sss-1', subject_id: 'physics' },
  ];

  it('shows only subjects assigned to the selected class', () => {
    expect(filterSubjectsForClass('primary-1', subjects, mappings).subjects).toEqual([subjects[0]]);
  });

  it('keeps report rows from other classes out of a configured class', () => {
    const rows = [
      { subject_id: 'english', score: 75 },
      { subject_id: 'physics', score: 80 },
    ];
    expect(filterRowsForClass('primary-1', rows, mappings)).toEqual([rows[0]]);
  });

  it('keeps an unconfigured class empty so it cannot inherit school-wide subjects', () => {
    expect(filterSubjectsForClass('nursery-1', subjects, mappings)).toEqual({
      configured: false,
      subjects: [],
    });
  });

  it('hides saved legacy marks until their subject is explicitly included in the class curriculum', () => {
    const savedLegacyRows = [
      { subject_id: 'english', score: 75 },
      { subject_id: 'physics', score: 80 },
    ];
    expect(filterRowsForClass('nursery-1', savedLegacyRows, mappings)).toEqual([]);
    expect(savedLegacyRows).toHaveLength(2);
  });
});