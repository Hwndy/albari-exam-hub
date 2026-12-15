import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { ManualScoresEntry } from '@/components/admin/ManualScoresEntry';

const { mockFetchClassRoster, mockUseTeacherScope } = vi.hoisted(() => ({
  mockFetchClassRoster: vi.fn(),
  mockUseTeacherScope: vi.fn(),
}));

vi.mock('@/hooks/useTeacherScope', () => ({
  useTeacherScope: mockUseTeacherScope,
}));

vi.mock('@/lib/class-roster', () => ({
  fetchClassRoster: mockFetchClassRoster,
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'teacher-1' } }),
}));

vi.mock('@/hooks/use-toast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (table: string) => {
      const data = table === 'class_subjects'
        ? [{ class_id: 'class-1', subject_id: 'subject-1' }]
        : table === 'admission_sessions'
          ? [{ id: 'session-1', session_name: '2026/2027', academic_year: '2026/2027', is_current: true }]
          : [];
      const query: Record<string, any> = {};
      for (const method of ['select', 'eq', 'order', 'in']) query[method] = () => query;
      query.then = (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) =>
        Promise.resolve({ data, error: null }).then(resolve, reject);
      return query;
    },
  },
}));

describe('ManualScoresEntry roster loading', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchClassRoster.mockResolvedValue([{
      student_id: 'student-1',
      user_id: 'student-user-1',
      full_name: 'Test Student',
      admission_number: 'ALB/2026/0001',
      status: 'active',
      photo_url: null,
    }]);
    mockUseTeacherScope.mockReturnValue({
      classes: [{ id: 'class-1', name: 'JSS 1 A' }],
      subjects: [],
      loading: false,
      isAdmin: false,
      unscoped: false,
    });
  });

  it('loads the class roster after the teacher subject list arrives', async () => {
    const props = {
      lockedClassId: 'class-1',
      lockedSubjectId: 'subject-1',
      lockedClassName: 'JSS 1 A',
      lockedSubjectName: 'English',
    };
    const view = render(<ManualScoresEntry {...props} />);

    await waitFor(() => expect(screen.getByText('Choose a subject assigned to this class.')).toBeInTheDocument());
    expect(mockFetchClassRoster).not.toHaveBeenCalled();

    mockUseTeacherScope.mockReturnValue({
      classes: [{ id: 'class-1', name: 'JSS 1 A' }],
      subjects: [{ id: 'subject-1', name: 'English' }],
      loading: false,
      isAdmin: false,
      unscoped: false,
    });
    view.rerender(<ManualScoresEntry {...props} />);

    await waitFor(() => expect(mockFetchClassRoster).toHaveBeenCalledWith('class-1'));
    expect(await screen.findByText('Test Student')).toBeInTheDocument();
  });
});