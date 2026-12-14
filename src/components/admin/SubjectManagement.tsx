import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Plus, Edit, Trash2, BookOpen, Users } from 'lucide-react';
import { Subject, SubjectAssignment, Profile } from '@/types/auth';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { ClassCurriculumManagement } from '@/components/admin/ClassCurriculumManagement';
export const SubjectManagement = () => {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [assignments, setAssignments] = useState<SubjectAssignment[]>([]);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [isAddingSubject, setIsAddingSubject] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [loading, setLoading] = useState(true);
  const [assignAllOpen, setAssignAllOpen] = useState(false);
  const [assignAllLoading, setAssignAllLoading] = useState(false);
  const [bulkPreview, setBulkPreview] = useState<{ teachers: number; subjects: number; existing: number; additions: number } | null>(null);
  const { toast } = useToast();
  const [subjectForm, setSubjectForm] = useState({
    name: '',
    description: '',
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      // Fetch subjects - filtered by school
      const subjectsQuery = supabase
        .from('subjects')
        .select('*')
        .order('name');
      const { data: subjectsData } = await subjectsQuery;

      // Fetch subject assignments - filtered by school
      const assignmentsQuery = supabase
        .from('subject_assignments')
        .select('*');
      const { data: assignmentsData } = await assignmentsQuery;

      // Fetch profiles and roles - filtered by school
      const profilesQuery = supabase
        .from('profiles')
        .select('*');
      const { data: profilesData } = await profilesQuery;

      const { data: rolesData } = await supabase
        .from('user_roles')
        .select('user_id, role');

      const profilesWithRoles = profilesData?.map(profile => {
        const roleEntry = rolesData?.find(r => r.user_id === profile.user_id);
        return {
          ...profile,
          role: roleEntry?.role || 'student'
        };
      }) || [];

      if (subjectsData) setSubjects(subjectsData);
      if (assignmentsData) setAssignments(assignmentsData);
      setProfiles(profilesWithRoles);
    } catch (error: any) {
      toast({
        title: 'Error',
        description: 'Failed to fetch data',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const buildBulkAssignmentPlan = async () => {
    const pageSize = 1000;
    const teacherIds: string[] = [];
    const subjectIds: string[] = [];

    for (let from = 0; ; from += pageSize) {
      const { data, error } = await supabase
        .from('user_roles')
        .select('user_id')
        .eq('role', 'teacher')
        .order('user_id')
        .range(from, from + pageSize - 1);
      if (error) throw error;
      teacherIds.push(...(data || []).map(row => row.user_id));
      if (!data || data.length < pageSize) break;
    }

    for (let from = 0; ; from += pageSize) {
      const { data, error } = await supabase
        .from('subjects')
        .select('id')
        .order('id')
        .range(from, from + pageSize - 1);
      if (error) throw error;
      subjectIds.push(...(data || []).map(row => row.id));
      if (!data || data.length < pageSize) break;
    }

    const existing = new Set<string>();
    for (let offset = 0; offset < teacherIds.length; offset += 100) {
      const teacherBatch = teacherIds.slice(offset, offset + 100);
      for (let from = 0; ; from += pageSize) {
        const { data, error } = await supabase
          .from('subject_assignments')
          .select('user_id, subject_id')
          .in('user_id', teacherBatch)
          .is('class_id', null)
          .order('user_id')
          .range(from, from + pageSize - 1);
        if (error) throw error;
        (data || []).forEach(row => existing.add(`${row.user_id}:${row.subject_id}`));
        if (!data || data.length < pageSize) break;
      }
    }

    const additions = teacherIds.flatMap(userId => subjectIds
      .filter(subjectId => !existing.has(`${userId}:${subjectId}`))
      .map(subjectId => ({ user_id: userId, subject_id: subjectId, class_id: null })));

    return { teacherIds, subjectIds, existingCount: existing.size, additions };
  };

  const previewAssignAllSubjects = async () => {
    setAssignAllLoading(true);
    try {
      const plan = await buildBulkAssignmentPlan();
      if (!plan.teacherIds.length || !plan.subjectIds.length) {
        toast({
          title: 'Nothing to assign',
          description: !plan.teacherIds.length ? 'No teacher accounts were found.' : 'No subjects have been added yet.',
        });
        return;
      }
      setBulkPreview({
        teachers: plan.teacherIds.length,
        subjects: plan.subjectIds.length,
        existing: plan.existingCount,
        additions: plan.additions.length,
      });
      setAssignAllOpen(true);
    } catch (error: any) {
      toast({ title: 'Could not prepare assignments', description: error.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setAssignAllLoading(false);
    }
  };

  const confirmAssignAllSubjects = async () => {
    setAssignAllLoading(true);
    let inserted = 0;
    try {
      const plan = await buildBulkAssignmentPlan();
      for (let offset = 0; offset < plan.additions.length; offset += 500) {
        const { error } = await supabase
          .from('subject_assignments')
          .insert(plan.additions.slice(offset, offset + 500));
        if (error) throw error;
        inserted += Math.min(500, plan.additions.length - offset);
      }
      setAssignAllOpen(false);
      setBulkPreview(null);
      toast({
        title: plan.additions.length ? 'Subjects assigned' : 'Already up to date',
        description: plan.additions.length
          ? `Added ${plan.additions.length} subject assignment${plan.additions.length === 1 ? '' : 's'} for ${plan.teacherIds.length} teachers.`
          : 'Every teacher already has all available subjects.',
      });
      await fetchData();
    } catch (error: any) {
      await fetchData();
      toast({
        title: inserted ? 'Some assignments were added' : 'Could not assign subjects',
        description: inserted
          ? `${inserted} assignments were saved before the error. You can safely run this action again to complete the rest.`
          : error.message || 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setAssignAllLoading(false);
    }
  };

  const handleAddSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      const subjectData = {
        name: subjectForm.name,
        description: subjectForm.description,
      };
      
      const { error } = await supabase
        .from('subjects')
        .insert([subjectData]);

      if (error) throw error;

      await fetchData();
      setIsAddingSubject(false);
      resetSubjectForm();
      
      toast({
        title: 'Subject Created',
        description: `${subjectForm.name} has been created successfully.`,
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to create subject',
        variant: 'destructive',
      });
    }
  };

  const handleUpdateSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSubject) return;

    try {
      const { error } = await supabase
        .from('subjects')
        .update({
          name: subjectForm.name,
          description: subjectForm.description,
        })
        .eq('id', editingSubject.id);

      if (error) throw error;

      await fetchData();
      setEditingSubject(null);
      resetSubjectForm();
      
      toast({
        title: 'Subject Updated',
        description: 'Subject information has been updated successfully.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to update subject',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteSubject = async (subjectId: string, subjectName: string) => {
    if (!confirm(`Are you sure you want to delete ${subjectName}?`)) return;

    try {
      const { error } = await supabase
        .from('subjects')
        .delete()
        .eq('id', subjectId);

      if (error) throw error;

      await fetchData();
      
      toast({
        title: 'Subject Deleted',
        description: `${subjectName} has been deleted successfully.`,
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete subject',
        variant: 'destructive',
      });
    }
  };

  const resetSubjectForm = () => {
    setSubjectForm({
      name: '',
      description: '',
    });
  };

  const startEditing = (subject: Subject) => {
    setEditingSubject(subject);
    setSubjectForm({
      name: subject.name,
      description: subject.description || '',
    });
  };

  const getTeacherCount = (subjectId: string) => {
    const teacherIds = assignments
      .filter(assignment => assignment.subject_id === subjectId)
      .map(assignment => assignment.user_id);
    
    const teachers = profiles.filter(profile => 
      profile.role === 'teacher' && teacherIds.includes(profile.user_id)
    );
    
    return teachers.length;
  };

  const getStudentCount = (subjectId: string) => {
    const studentIds = assignments
      .filter(assignment => assignment.subject_id === subjectId)
      .map(assignment => assignment.user_id);
    
    const students = profiles.filter(profile => 
      profile.role === 'student' && studentIds.includes(profile.user_id)
    );
    
    return students.length;
  };

  if (loading) {
    return <div className="flex justify-center p-8">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">Subject Management</h2>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={previewAssignAllSubjects} disabled={assignAllLoading}>
            {assignAllLoading ? <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" /> : <Users className="mr-2 h-4 w-4" />}
            Assign all subjects to teachers
          </Button>
          <Dialog open={isAddingSubject} onOpenChange={setIsAddingSubject}>
            <DialogTrigger asChild>
              <Button>
                <Plus className="h-4 w-4 mr-2" />
                Add Subject
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Subject</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleAddSubject} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Subject Name</Label>
                  <Input
                    id="name"
                    value={subjectForm.name}
                    onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                    placeholder="e.g., Mathematics"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={subjectForm.description}
                    onChange={(e) => setSubjectForm({ ...subjectForm, description: e.target.value })}
                    placeholder="Subject description (optional)"
                  />
                </div>
                <div className="flex space-x-2">
                  <Button type="submit">Add Subject</Button>
                  <Button type="button" variant="outline" onClick={() => setIsAddingSubject(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <ClassCurriculumManagement />

      <Dialog open={assignAllOpen} onOpenChange={(open) => {
        setAssignAllOpen(open);
        if (!open) setBulkPreview(null);
      }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign every subject to every teacher?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            This adds global subject assignments, so each teacher can use these subjects for classes already assigned to them. Existing assignments are kept.
          </p>
          {bulkPreview && (
            <dl className="grid grid-cols-2 gap-3 rounded-md border p-4 text-sm">
              <dt className="text-muted-foreground">Teachers</dt><dd className="text-right font-medium">{bulkPreview.teachers}</dd>
              <dt className="text-muted-foreground">Available subjects</dt><dd className="text-right font-medium">{bulkPreview.subjects}</dd>
              <dt className="text-muted-foreground">Already assigned</dt><dd className="text-right font-medium">{bulkPreview.existing}</dd>
              <dt className="text-muted-foreground">New assignments</dt><dd className="text-right font-medium">{bulkPreview.additions}</dd>
            </dl>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setAssignAllOpen(false)} disabled={assignAllLoading}>Cancel</Button>
            <Button type="button" onClick={confirmAssignAllSubjects} disabled={assignAllLoading || !bulkPreview?.additions}>
              {assignAllLoading ? 'Assigning…' : 'Confirm assignments'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {subjects.map((subject) => (
          <Card key={subject.id}>
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <BookOpen className="h-5 w-5 text-primary" />
                  <span>{subject.name}</span>
                </div>
                <div className="flex space-x-1">
                  <Button variant="outline" size="sm" onClick={() => startEditing(subject)}>
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDeleteSubject(subject.id, subject.name)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {subject.description && (
                  <p className="text-sm text-muted-foreground">{subject.description}</p>
                )}
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">
                      {getTeacherCount(subject.id)} teachers
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">
                      {getStudentCount(subject.id)} students
                    </span>
                  </div>
                </div>
                <div className="text-xs text-muted-foreground">
                  Created: {new Date(subject.created_at).toLocaleDateString()}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Edit Subject Dialog */}
      <Dialog open={!!editingSubject} onOpenChange={(open) => !open && setEditingSubject(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Subject</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateSubject} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="editName">Subject Name</Label>
              <Input
                id="editName"
                value={subjectForm.name}
                onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="editDescription">Description</Label>
              <Textarea
                id="editDescription"
                value={subjectForm.description}
                onChange={(e) => setSubjectForm({ ...subjectForm, description: e.target.value })}
              />
            </div>
            <div className="flex space-x-2">
              <Button type="submit">Update Subject</Button>
              <Button type="button" variant="outline" onClick={() => setEditingSubject(null)}>
                Cancel
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};