import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import {
  BookOpen, Users, FileText, Plus, ClipboardCheck, Calculator, Loader2, Calendar,
  ClipboardList, NotebookPen, CalendarClock, UserPlus, Settings2, LogOut,
} from 'lucide-react';
import { Logo } from '@/components/shared/Logo';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';
import { ConsolidatedExamCreator } from '@/components/shared/ConsolidatedExamCreator';
import { TeacherExamBuilder } from '@/components/teacher/TeacherExamBuilder';
import { EnhancedExamResults } from '@/components/teacher/EnhancedExamResults';
import { TeacherStudentCreator } from '@/components/teacher/TeacherStudentCreator';
import { TeacherClassAssignment } from '@/components/admin/TeacherClassAssignment';
import { AttendanceSystem } from '@/components/teacher/AttendanceSystem';
import { TeacherStudentsList } from '@/components/teacher/TeacherStudentsList';
import { TeacherTimetable } from '@/components/teacher/TeacherTimetable';
import { TeacherResultsManagement } from '@/components/teacher/TeacherResultsManagement';
import { AssignmentsManager } from '@/components/teacher/AssignmentsManager';
import { LessonNotesManager } from '@/components/teacher/LessonNotesManager';
import { LeaveRequestForm } from '@/components/teacher/LeaveRequestForm';
import { StaffProfileSettings } from '@/components/teacher/StaffProfileSettings';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';

const TEACHER_SECTIONS = [
  { value: 'exams', label: 'My Exams', icon: BookOpen },
  { value: 'students-list', label: 'Students', icon: Users },
  { value: 'results', label: 'Student Results', icon: FileText },
  { value: 'timetable', label: 'Timetable', icon: Calendar },
  { value: 'attendance', label: 'Attendance', icon: ClipboardCheck },
  { value: 'results-mgmt', label: 'Results Management', icon: Calculator },
  { value: 'assignments-mgr', label: 'Assignments', icon: ClipboardList },
  { value: 'lesson-notes', label: 'Lesson Notes', icon: NotebookPen },
  { value: 'leave', label: 'Leave', icon: CalendarClock },
  { value: 'profile', label: 'My Profile', icon: Settings2 },
  { value: 'students', label: 'Create Student', icon: UserPlus },
  { value: 'assignments', label: 'Class Assignments', icon: Users },
];

interface TeacherPortalSidebarProps {
  userName?: string | null;
  userRole?: string | null;
  onLogout: () => void | Promise<void>;
}

const TeacherPortalSidebar = ({ userName, userRole, onLogout }: TeacherPortalSidebarProps) => {
  const { state, isMobile, setOpenMobile } = useSidebar();
  const collapsed = state === 'collapsed';

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-20 justify-center border-b border-sidebar-border px-4">
        <Logo size="sm" showText={!collapsed} className="[&_span:first-of-type]:text-sidebar-accent-foreground [&_span:last-of-type]:text-sidebar-foreground/60" />
      </SidebarHeader>
      <SidebarContent className="gap-0 py-2">
        <SidebarGroup className="px-2 py-1">
          {!collapsed && (
            <SidebarGroupLabel className="text-[10px] font-bold uppercase text-sidebar-foreground/45">
              Workspace
            </SidebarGroupLabel>
          )}
          <SidebarGroupContent>
            <TabsList aria-label="Staff portal navigation" className="flex h-auto w-full flex-col items-stretch gap-1 rounded-none bg-transparent p-0">
              {TEACHER_SECTIONS.map(({ value, label, icon: Icon }) => (
                <TabsTrigger
                  key={value}
                  value={value}
                  title={collapsed ? label : undefined}
                  onClick={() => {
                    if (isMobile) setOpenMobile(false);
                  }}
                  className="h-10 w-full min-w-0 justify-start gap-3 rounded-md px-3 text-left text-sm font-medium text-sidebar-foreground/80 shadow-none data-[state=active]:rounded-l-none data-[state=active]:border-l-2 data-[state=active]:border-sidebar-primary data-[state=active]:bg-sidebar-accent data-[state=active]:font-semibold data-[state=active]:text-sidebar-accent-foreground data-[state=active]:shadow-none"
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">{label}</span>}
                </TabsTrigger>
              ))}
            </TabsList>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-3">
        <div className="flex min-w-0 items-center gap-2 px-1 py-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-sidebar-accent font-heading text-xs font-bold text-sidebar-accent-foreground">
            {(userName || 'S').slice(0, 1).toUpperCase()}
          </span>
          {!collapsed && (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-semibold">{userName || 'Staff Member'}</span>
              <span className="block truncate text-[10px] uppercase text-sidebar-foreground/45">{userRole || 'Staff'}</span>
            </span>
          )}
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton type="button" onClick={() => void onLogout()} title="Log out">
              <LogOut className="h-4 w-4" />
              {!collapsed && <span>Log out</span>}
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
};

interface TeacherStats {
  totalExams: number;
  questionsBank: number;
  studentSubmissions: number;
  isLoading: boolean;
}

export const TeacherDashboard = () => {
  const { user, logout } = useAuth();
  const [activeSection, setActiveSection] = useState('exams');
  const [examRevision, setExamRevision] = useState(0);
  const [stats, setStats] = useState<TeacherStats>({
    totalExams: 0,
    questionsBank: 0,
    studentSubmissions: 0,
    isLoading: true,
  });

  useEffect(() => {
    if (user?.id) {
      fetchTeacherStats();
    }
  }, [user?.id]);

  const fetchTeacherStats = async () => {
    if (!user?.id) return;

    try {
      // Fetch exams created by this teacher
      const examsQuery = supabase
        .from('exams')
        .select('id', { count: 'exact' })
        .eq('created_by', user.id);
      
      const { count: examCount } = await examsQuery;

      // Fetch questions created by this teacher
      const questionsQuery = supabase
        .from('questions')
        .select('id', { count: 'exact' })
        .eq('created_by', user.id);
      
      const { count: questionCount } = await questionsQuery;

      // Fetch exam sessions (submissions) for this teacher's exams
      const { data: teacherExams } = await 
        supabase
          .from('exams')
          .select('id')
          .eq('created_by', user.id)
      ;

      let submissionCount = 0;
      if (teacherExams && teacherExams.length > 0) {
        const examIds = teacherExams.map(e => e.id);
        const { count } = await supabase
          .from('exam_sessions')
          .select('id', { count: 'exact' })
          .in('exam_id', examIds)
          .eq('status', 'completed');
        
        submissionCount = count || 0;
      }

      setStats({
        totalExams: examCount || 0,
        questionsBank: questionCount || 0,
        studentSubmissions: submissionCount,
        isLoading: false,
      });
    } catch (error) {
      console.error('Error fetching teacher stats:', error);
      setStats(prev => ({ ...prev, isLoading: false }));
    }
  };
  
  const activeSectionTitle = TEACHER_SECTIONS.find(section => section.value === activeSection)?.label ?? 'Staff Portal';

  return (
    <SidebarProvider>
      <Tabs value={activeSection} onValueChange={setActiveSection} orientation="vertical" className="w-full">
        <div className="flex min-h-svh w-full bg-background font-body">
          <TeacherPortalSidebar userName={user?.name} userRole={user?.role} onLogout={logout} />
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <header className="sticky top-0 z-10 border-b border-border bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/90">
              <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
                <div className="flex min-w-0 items-center gap-3">
                  <SidebarTrigger aria-label="Toggle staff navigation" className="h-9 w-9 border border-border" />
                  <div className="min-w-0">
                    <p className="truncate text-[10px] font-bold uppercase text-muted-foreground">Staff Portal</p>
                    <h1 className="truncate font-heading text-base font-semibold leading-tight">{activeSectionTitle}</h1>
                  </div>
                </div>
                <div className="hidden max-w-[220px] text-right sm:block">
                  <p className="truncate text-sm font-semibold">{user?.name || 'Staff Member'}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{user?.role || 'Staff'}</p>
                </div>
              </div>
            </header>
            <main className="flex-1 overflow-auto">
              <div className="mx-auto w-full max-w-[1600px] space-y-6 p-4 sm:p-6 lg:p-8">
        {/* Stats Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-4">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <BookOpen className="h-6 w-6 text-primary" />
                </div>
                <div>
                  {stats.isLoading ? (
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  ) : (
                    <p className="text-2xl font-bold">{stats.totalExams}</p>
                  )}
                  <p className="text-sm text-muted-foreground">Total Exams</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-4">
                <div className="p-2 bg-green-100 dark:bg-green-900/20 rounded-lg">
                  <FileText className="h-6 w-6 text-green-600" />
                </div>
                <div>
                  {stats.isLoading ? (
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  ) : (
                    <p className="text-2xl font-bold">{stats.questionsBank}</p>
                  )}
                  <p className="text-sm text-muted-foreground">Questions Bank</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-4">
                <div className="p-2 bg-yellow-100 dark:bg-yellow-900/20 rounded-lg">
                  <Users className="h-6 w-6 text-yellow-600" />
                </div>
                <div>
                  {stats.isLoading ? (
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  ) : (
                    <p className="text-2xl font-bold">{stats.studentSubmissions}</p>
                  )}
                  <p className="text-sm text-muted-foreground">Student Submissions</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

          <TabsContent value="exams" className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <h2 className="text-2xl font-bold">My Exams</h2>
              <ConsolidatedExamCreator
                trigger={
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Create New Exam
                  </Button>
                }
                isTeacher={true}
                onExamCreated={() => {
                  fetchTeacherStats();
                  setExamRevision(value => value + 1);
                }}
              />
            </div>
            <TeacherExamBuilder key={examRevision} />
          </TabsContent>

          <TabsContent value="results" className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <h2 className="text-2xl font-bold">Student Results</h2>
            </div>
            <EnhancedExamResults />
          </TabsContent>

          <TabsContent value="timetable" className="space-y-4">
            <TeacherTimetable />
          </TabsContent>

          <TabsContent value="attendance" className="space-y-4">
            <AttendanceSystem />
          </TabsContent>

          <TabsContent value="students-list" className="space-y-4">
            <TeacherStudentsList />
          </TabsContent>

          <TabsContent value="results-mgmt" className="space-y-4">
            <TeacherResultsManagement />
          </TabsContent>

          <TabsContent value="assignments-mgr" className="space-y-4">
            <AssignmentsManager />
          </TabsContent>

          <TabsContent value="lesson-notes" className="space-y-4">
            <LessonNotesManager />
          </TabsContent>

          <TabsContent value="leave" className="space-y-4">
            <LeaveRequestForm />
          </TabsContent>

          <TabsContent value="profile" className="space-y-4">
            <StaffProfileSettings />
          </TabsContent>

          <TabsContent value="students" className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <h2 className="text-2xl font-bold">Create Students</h2>
            </div>
            <TeacherStudentCreator />
          </TabsContent>

          <TabsContent value="assignments" className="space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <h2 className="text-2xl font-bold">Teacher Class Assignments</h2>
            </div>
            <TeacherClassAssignment teacherId={user?.id} />
          </TabsContent>
          </div>
            </main>
          </div>
        </div>
      </Tabs>
    </SidebarProvider>
  );
};
