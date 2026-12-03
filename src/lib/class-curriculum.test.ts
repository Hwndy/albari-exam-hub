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

  it('does not silently hide existing subjects before a class is configured', () => {
    expect(filterSubjectsForClass('nursery-1', subjects, mappings)).toEqual({
      configured: false,
      subjects,
    });
  });
});