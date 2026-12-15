import React, { useEffect, useMemo, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, BookOpen, ChevronRight, Loader2, Users } from 'lucide-react';
import { ManualScoresEntry } from '@/components/admin/ManualScoresEntry';
import { Broadsheet } from '@/components/admin/results/Broadsheet';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { getClassSubjectIds, type ClassSubjectMapping } from '@/lib/class-curriculum';

interface ScopeItem { id: string; name: string }
interface SubjectAssignment { subject_id: string; class_id: string | null }

export const TeacherResultsManagement: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [classes, setClasses] = useState<ScopeItem[]>([]);
  const [subjects, setSubjects] = useState<ScopeItem[]>([]);
  const [subjectAssignments, setSubjectAssignments] = useState<SubjectAssignment[]>([]);
  const [classSubjectMappings, setClassSubjectMappings] = useState<ClassSubjectMapping[]>([]);
  const [selectedClass, setSelectedClass] = useState<ScopeItem | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<ScopeItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const loadAssignments = async () => {
      if (!user?.id) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const [classAssignmentsResponse, subjectAssignmentsResponse, curriculumResponse] = await Promise.all([
          supabase.from('teacher_class_assignments').select('class_id').eq('teacher_id', user.id),
          supabase.from('subject_assignments').select('subject_id, class_id').eq('user_id', user.id),
          supabase.from('class_subjects').select('class_id, subject_id'),
        ]);
        if (classAssignmentsResponse.error) throw classAssignmentsResponse.error;
        if (subjectAssignmentsResponse.error) throw subjectAssignmentsResponse.error;
        if (curriculumResponse.error) throw curriculumResponse.error;

        const classIds = [...new Set((classAssignmentsResponse.data || []).map(row => row.class_id))];
        const subjectAssignments = (subjectAssignmentsResponse.data || []) as SubjectAssignment[];
        const subjectIds = [...new Set(subjectAssignments.map(row => row.subject_id))];
        let classList: ScopeItem[] = [];
        let subjectList: ScopeItem[] = [];

        if (classIds.length) {
          const { data, error } = await supabase.from('classes').select('id, name').in('id', classIds).order('name');
          if (error) throw error;
          classList = (data || []) as ScopeItem[];
        }
        if (subjectIds.length) {
          const { data, error } = await supabase.from('subjects').select('id, name').in('id', subjectIds).order('name');
          if (error) throw error;
          subjectList = (data || []) as ScopeItem[];
        }

        if (!cancelled) {
          setClasses(classList);
          setSubjects(subjectList);
          setSubjectAssignments(subjectAssignments);
          setClassSubjectMappings((curriculumResponse.data || []) as ClassSubjectMapping[]);
        }
      } catch (error: any) {
        if (!cancelled) toast({ title: 'Could not load assignments', description: error.message || 'Please try again.', variant: 'destructive' });
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadAssignments();
    return () => { cancelled = true; };
  }, [user?.id, toast]);

  const subjectsForClass = useMemo(() => {
    if (!selectedClass) return [];
    const subjectIds = new Set(subjectAssignments
      .filter(assignment => assignment.class_id === null || assignment.class_id === selectedClass.id)
      .map(assignment => assignment.subject_id));
    const curriculumIds = getClassSubjectIds(selectedClass.id, classSubjectMappings);
    return subjects.filter(subject => subjectIds.has(subject.id) && curriculumIds.has(subject.id));
  }, [selectedClass, subjectAssignments, subjects, classSubjectMappings]);

  const resetSelection = () => {
    setSelectedSubject(null);
    setSelectedClass(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Results Management</h2>
        <p className="text-muted-foreground">Select a class, then a subject, to enter student scores.</p>
      </div>
      <Tabs defaultValue="enter" className="space-y-4">
        <TabsList className="flex flex-wrap h-auto">
          <TabsTrigger value="enter">Enter Scores</TabsTrigger>
          <TabsTrigger value="broadsheet">Broadsheet</TabsTrigger>
        </TabsList>
        <TabsContent value="enter" className="space-y-4">
          {selectedClass && (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => {
                if (selectedSubject) setSelectedSubject(null);
                else setSelectedClass(null);
              }}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                {selectedSubject ? selectedClass.name : 'All assigned classes'}
              </Button>
              <span className="text-sm text-muted-foreground">/</span>
              <span className="text-sm font-semibold">{selectedSubject?.name || selectedClass.name}</span>
            </div>
          )}

          {loading ? (
            <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
          ) : selectedSubject && selectedClass ? (
            <ManualScoresEntry
              key={`${selectedClass.id}-${selectedSubject.id}`}
              lockedClassId={selectedClass.id}
              lockedSubjectId={selectedSubject.id}
              lockedClassName={selectedClass.name}
              lockedSubjectName={selectedSubject.name}
            />
          ) : selectedClass ? (
            subjectsForClass.length ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {subjectsForClass.map(subject => (
                  <Card key={subject.id}>
                    <CardContent className="p-0">
                      <Button type="button" variant="ghost" className="h-auto w-full justify-between whitespace-normal p-4 text-left" onClick={() => setSelectedSubject(subject)}>
                        <span className="flex min-w-0 items-center gap-3">
                          <BookOpen className="h-5 w-5 shrink-0 text-primary" />
                          <span className="truncate font-medium">{subject.name}</span>
                        </span>
                        <ChevronRight className="ml-3 h-4 w-4 shrink-0 text-muted-foreground" />
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <div className="rounded-md border border-dashed px-4 py-12 text-center text-sm text-muted-foreground">
                No subjects are available for this class yet. An administrator must add the official class curriculum and assign your teaching subjects.
              </div>
            )
          ) : classes.length ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {classes.map(classItem => {
                const assignedSubjectIds = new Set(subjectAssignments
                  .filter(assignment => assignment.class_id === null || assignment.class_id === classItem.id)
                  .map(assignment => assignment.subject_id));
                const curriculumSubjectIds = getClassSubjectIds(classItem.id, classSubjectMappings);
                const subjectCount = [...assignedSubjectIds].filter(subjectId => curriculumSubjectIds.has(subjectId)).length;
                return (
                  <Card key={classItem.id}>
                    <CardContent className="p-0">
                      <Button type="button" variant="ghost" className="h-auto w-full justify-between whitespace-normal p-4 text-left" onClick={() => setSelectedClass(classItem)}>
                        <span className="flex min-w-0 items-center gap-3">
                          <Users className="h-5 w-5 shrink-0 text-primary" />
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{classItem.name}</span>
                            <span className="block text-xs text-muted-foreground">{subjectCount} subject{subjectCount === 1 ? '' : 's'}</span>
                          </span>
                        </span>
                        <ChevronRight className="ml-3 h-4 w-4 shrink-0 text-muted-foreground" />
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <div className="rounded-md border border-dashed px-4 py-12 text-center text-sm text-muted-foreground">
              No classes have been assigned to your account yet.
            </div>
          )}
        </TabsContent>
        <TabsContent value="broadsheet"><Broadsheet /></TabsContent>
      </Tabs>
    </div>
  );
};

export default TeacherResultsManagement;