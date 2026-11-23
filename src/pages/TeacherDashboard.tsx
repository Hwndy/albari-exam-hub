import React, { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { BookOpen, Users, FileText, Plus, ClipboardCheck, Calculator, Loader2, Calendar, ClipboardList, NotebookPen, CalendarClock, UserPlus, Settings2 } from 'lucide-react';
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

interface TeacherStats {
  totalExams: number;
  questionsBank: number;
  studentSubmissions: number;
  isLoading: boolean;
}

export const TeacherDashboard = () => {
  const { user } = useAuth();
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
  
  return (
    <DashboardLayout title="Teacher Dashboard">
      <div className="space-y-8">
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

        {/* Main Content Tabs */}
        <Tabs value={activeSection} onValueChange={setActiveSection} orientation="vertical" className="w-full">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-start">
            <aside className="min-w-0 lg:sticky lg:top-5 lg:col-start-2 lg:row-start-1">
              <div className="lg:hidden">
                <Select value={activeSection} onValueChange={setActiveSection}>
                  <SelectTrigger aria-label="Staff portal section">
                    <SelectValue placeholder="Choose a section" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="exams">My Exams</SelectItem>
                    <SelectItem value="students-list">Students</SelectItem>
                    <SelectItem value="results">Student Results</SelectItem>
                    <SelectItem value="timetable">Timetable</SelectItem>
                    <SelectItem value="attendance">Attendance</SelectItem>
                    <SelectItem value="results-mgmt">Results Management</SelectItem>
                    <SelectItem value="assignments-mgr">Assignments</SelectItem>
                    <SelectItem value="lesson-notes">Lesson Notes</SelectItem>
                    <SelectItem value="leave">Leave</SelectItem>
                    <SelectItem value="profile">My Profile</SelectItem>
                    <SelectItem value="students">Create Student</SelectItem>
                    <SelectItem value="assignments">Class Assignments</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <nav aria-label="Staff portal navigation" className="hidden rounded-lg border border-border bg-card p-3 lg:block">
                <p className="mb-2 px-3 py-2 text-xs font-semibold uppercase text-muted-foreground">Workspace</p>
                <TabsList className="flex h-auto w-full flex-col items-stretch gap-1 rounded-none bg-transparent p-0">
                  <TabsTrigger value="exams" className="justify-start gap-3 px-3 py-2.5 text-left data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none"><BookOpen className="h-4 w-4 shrink-0" />My Exams</TabsTrigger>
                  <TabsTrigger value="students-list" className="justify-start gap-3 px-3 py-2.5 text-left data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none"><Users className="h-4 w-4 shrink-0" />Students</TabsTrigger>
                  <TabsTrigger value="results" className="justify-start gap-3 px-3 py-2.5 text-left data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none"><FileText className="h-4 w-4 shrink-0" />Student Results</TabsTrigger>
                  <TabsTrigger value="timetable" className="justify-start gap-3 px-3 py-2.5 text-left data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none"><Calendar className="h-4 w-4 shrink-0" />Timetable</TabsTrigger>
                  <TabsTrigger value="attendance" className="justify-start gap-3 px-3 py-2.5 text-left data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none"><ClipboardCheck className="h-4 w-4 shrink-0" />Attendance</TabsTrigger>
                  <TabsTrigger value="results-mgmt" className="justify-start gap-3 px-3 py-2.5 text-left data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none"><Calculator className="h-4 w-4 shrink-0" />Results Management</TabsTrigger>
                  <TabsTrigger value="assignments-mgr" className="justify-start gap-3 px-3 py-2.5 text-left data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none"><ClipboardList className="h-4 w-4 shrink-0" />Assignments</TabsTrigger>
                  <TabsTrigger value="lesson-notes" className="justify-start gap-3 px-3 py-2.5 text-left data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none"><NotebookPen className="h-4 w-4 shrink-0" />Lesson Notes</TabsTrigger>
                  <TabsTrigger value="leave" className="justify-start gap-3 px-3 py-2.5 text-left data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none"><CalendarClock className="h-4 w-4 shrink-0" />Leave</TabsTrigger>
                  <TabsTrigger value="profile" className="justify-start gap-3 px-3 py-2.5 text-left data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none"><Settings2 className="h-4 w-4 shrink-0" />My Profile</TabsTrigger>
                  <TabsTrigger value="students" className="justify-start gap-3 px-3 py-2.5 text-left data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none"><UserPlus className="h-4 w-4 shrink-0" />Create Student</TabsTrigger>
                  <TabsTrigger value="assignments" className="justify-start gap-3 px-3 py-2.5 text-left data-[state=active]:bg-primary/10 data-[state=active]:text-primary data-[state=active]:shadow-none"><Users className="h-4 w-4 shrink-0" />Class Assignments</TabsTrigger>
                </TabsList>
              </nav>
            </aside>
            <div className="min-w-0 lg:col-start-1 lg:row-start-1">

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
          </div>
        </Tabs>
      </div>
    </DashboardLayout>
  );
};
