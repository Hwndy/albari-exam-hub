import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Layers, Loader2, Pencil, Save, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { CURRICULUM_GROUPS, getCurriculumGroup, type CurriculumGroupId, type ClassSubjectMapping } from '@/lib/class-curriculum';

interface CurriculumClass {
  id: string;
  name: string;
  level_name: string | null;
}

interface CurriculumSubject {
  id: string;
  name: string;
}

type PageResponse<T> = { data: T[] | null; error: { message: string } | null };

async function fetchAllPages<T>(fetchPage: (from: number, to: number) => PromiseLike<PageResponse<T>>): Promise<T[]> {
  const rows: T[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await fetchPage(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data || []));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}

export const ClassCurriculumManagement: React.FC = () => {
  const { toast } = useToast();
  const [classes, setClasses] = useState<CurriculumClass[]>([]);
  const [subjects, setSubjects] = useState<CurriculumSubject[]>([]);
  const [mappings, setMappings] = useState<ClassSubjectMapping[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [subjectSearch, setSubjectSearch] = useState('');
  const [editingClass, setEditingClass] = useState<CurriculumClass | null>(null);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkGroup, setBulkGroup] = useState('all');
  const [bulkSearch, setBulkSearch] = useState('');
  const [bulkSubjectSearch, setBulkSubjectSearch] = useState('');
  const [selectedClassIds, setSelectedClassIds] = useState<Set<string>>(new Set());
  const [bulkSubjectIds, setBulkSubjectIds] = useState<Set<string>>(new Set());

  const loadData = async () => {
    setLoading(true);
    try {
      const [classRows, subjectRows, mapRows, levelRows] = await Promise.all([
        fetchAllPages<{ id: string; name: string }>((from, to) =>
          supabase.from('classes').select('id, name').order('name').range(from, to)),
        fetchAllPages<CurriculumSubject>((from, to) =>
          supabase.from('subjects').select('id, name').order('name').range(from, to)),
        fetchAllPages<ClassSubjectMapping>((from, to) =>
          supabase.from('class_subjects').select('class_id, subject_id').order('class_id').range(from, to)),
        fetchAllPages<{ legacy_class_id: string; level_name: string }>((from, to) =>
          supabase.from('class_structure_map').select('legacy_class_id, level_name').order('legacy_class_id').range(from, to)),
      ]);
      const levelByClass = new Map(levelRows.map(row => [row.legacy_class_id, row.level_name]));
      setClasses(classRows.map(row => ({ ...row, level_name: levelByClass.get(row.id) || null })));
      setSubjects(subjectRows);
      setMappings(mapRows);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Please try again.';
      toast({ title: 'Could not load class curricula', description: message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const filteredClasses = useMemo(() => {
    const query = search.trim().toLowerCase();
    return classes.filter(classItem => {
      const group = getCurriculumGroup(classItem.level_name, classItem.name);
      return (groupFilter === 'all' || group === groupFilter) && classItem.name.toLowerCase().includes(query);
    });
  }, [classes, groupFilter, search]);

  const filteredBulkClasses = useMemo(() => {
    const query = bulkSearch.trim().toLowerCase();
    return classes.filter(classItem => {
      const group = getCurriculumGroup(classItem.level_name, classItem.name);
      return (bulkGroup === 'all' || group === bulkGroup) && classItem.name.toLowerCase().includes(query);
    });
  }, [bulkGroup, bulkSearch, classes]);

  const visibleSubjects = useMemo(() => {
    const query = subjectSearch.trim().toLowerCase();
    return subjects.filter(subject => subject.name.toLowerCase().includes(query));
  }, [subjectSearch, subjects]);

  const visibleBulkSubjects = useMemo(() => {
    const query = bulkSubjectSearch.trim().toLowerCase();
    return subjects.filter(subject => subject.name.toLowerCase().includes(query));
  }, [bulkSubjectSearch, subjects]);

  const subjectCount = (classId: string) => new Set(
    mappings.filter(mapping => mapping.class_id === classId).map(mapping => mapping.subject_id),
  ).size;

  const openClassEditor = (classItem: CurriculumClass) => {
    setEditingClass(classItem);
    setSubjectSearch('');
    setSelectedSubjectIds(new Set(mappings.filter(mapping => mapping.class_id === classItem.id).map(mapping => mapping.subject_id)));
  };

  const toggleSetValue = (setValue: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) => {
    setValue(previous => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const saveCurricula = async (classIds: string[], subjectIds: string[], successDescription: string) => {
    if (classIds.length === 0 || subjectIds.length === 0) {
      toast({ title: 'Choose classes and subjects', description: 'Every class needs at least one subject.' });
      return false;
    }
    setSaving(true);
    try {
      const { error } = await supabase.rpc('set_class_curricula', {
        p_class_ids: classIds,
        p_subject_ids: subjectIds,
      });
      if (error) throw error;
      await loadData();
      toast({ title: 'Curriculum saved', description: successDescription });
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Please try again.';
      toast({ title: 'Could not save curriculum', description: message, variant: 'destructive' });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveClass = async () => {
    if (!editingClass) return;
    const saved = await saveCurricula(
      [editingClass.id],
      [...selectedSubjectIds],
      `${editingClass.name} now has ${selectedSubjectIds.size} assigned subject${selectedSubjectIds.size === 1 ? '' : 's'}.`,
    );
    if (saved) setEditingClass(null);
  };

  const handleSaveBulk = async () => {
    const saved = await saveCurricula(
      [...selectedClassIds],
      [...bulkSubjectIds],
      `Updated ${selectedClassIds.size} class${selectedClassIds.size === 1 ? '' : 'es'} with ${bulkSubjectIds.size} subject${bulkSubjectIds.size === 1 ? '' : 's'}.`,
    );
    if (saved) {
      setBulkOpen(false);
      setSelectedClassIds(new Set());
      setBulkSubjectIds(new Set());
    }
  };

  const selectVisibleClasses = () => {
    setSelectedClassIds(previous => new Set([...previous, ...filteredBulkClasses.map(classItem => classItem.id)]));
  };

  const selectVisibleBulkSubjects = () => {
    setBulkSubjectIds(previous => new Set([...previous, ...visibleBulkSubjects.map(subject => subject.id)]));
  };

  const renderSubjectChoices = (list: CurriculumSubject[], selected: Set<string>, setSelected: React.Dispatch<React.SetStateAction<Set<string>>>, idPrefix: string) => (
    <div className="max-h-64 space-y-1 overflow-y-auto rounded-md border p-2">
      {list.map(subject => (
        <Label key={subject.id} htmlFor={`${idPrefix}-${subject.id}`} className="flex cursor-pointer items-center gap-3 rounded-sm px-2 py-2 font-normal hover:bg-muted">
          <Checkbox
            id={`${idPrefix}-${subject.id}`}
            checked={selected.has(subject.id)}
            onCheckedChange={() => toggleSetValue(setSelected, subject.id)}
          />
          <span>{subject.name}</span>
        </Label>
      ))}
      {list.length === 0 && <p className="px-2 py-6 text-center text-sm text-muted-foreground">No subjects match this search.</p>}
    </div>
  );

  if (loading) {
    return <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <section className="space-y-4 rounded-md border p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-lg font-semibold"><Layers className="h-5 w-5 text-primary" />Class Curriculum</h3>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">Set the official subjects for each class. New class lists start empty; existing scores are kept while you configure them.</p>
        </div>
        <Button type="button" variant="outline" onClick={() => {
          setSelectedClassIds(new Set());
          setBulkSubjectIds(new Set());
          setBulkGroup('all');
          setBulkSearch('');
          setBulkSubjectSearch('');
          setBulkOpen(true);
        }} disabled={!classes.length || !subjects.length}>
          <Users className="mr-2 h-4 w-4" />Bulk assign subjects
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Input aria-label="Search classes" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search classes" className="sm:max-w-xs" />
        <Select value={groupFilter} onValueChange={setGroupFilter}>
          <SelectTrigger className="sm:max-w-xs"><SelectValue placeholder="All sections" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sections</SelectItem>
            {CURRICULUM_GROUPS.map(group => <SelectItem key={group.id} value={group.id}>{group.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader><TableRow><TableHead>Class</TableHead><TableHead>Section</TableHead><TableHead>Assigned subjects</TableHead><TableHead className="w-28 text-right">Action</TableHead></TableRow></TableHeader>
          <TableBody>
            {filteredClasses.map(classItem => {
              const count = subjectCount(classItem.id);
              const group = CURRICULUM_GROUPS.find(item => item.id === getCurriculumGroup(classItem.level_name, classItem.name));
              return (
                <TableRow key={classItem.id}>
                  <TableCell className="font-medium">{classItem.name}</TableCell>
                  <TableCell><Badge variant="outline">{group?.label || 'Other classes'}</Badge></TableCell>
                  <TableCell>{count ? `${count} subject${count === 1 ? '' : 's'}` : <span className="text-muted-foreground">Not configured</span>}</TableCell>
                  <TableCell className="text-right"><Button type="button" size="sm" variant="outline" onClick={() => openClassEditor(classItem)}><Pencil className="mr-2 h-4 w-4" />Edit</Button></TableCell>
                </TableRow>
              );
            })}
            {filteredClasses.length === 0 && <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">No classes match this search.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </div>

      <Dialog open={Boolean(editingClass)} onOpenChange={open => { if (!open) setEditingClass(null); }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Subjects for {editingClass?.name}</DialogTitle>
            <DialogDescription>Choose this class’s official subjects. Existing marks remain saved; removed subjects are excluded from this class’s results.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Input aria-label="Search subjects" value={subjectSearch} onChange={event => setSubjectSearch(event.target.value)} placeholder="Search subjects" />
            <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
              <span>{selectedSubjectIds.size} selected</span>
              <Button type="button" size="sm" variant="ghost" onClick={() => setSelectedSubjectIds(new Set(visibleSubjects.map(subject => subject.id)))}>Select shown</Button>
            </div>
            {renderSubjectChoices(visibleSubjects, selectedSubjectIds, setSelectedSubjectIds, 'class-subject')}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditingClass(null)} disabled={saving}>Cancel</Button>
            <Button type="button" onClick={handleSaveClass} disabled={saving || selectedSubjectIds.size === 0}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save curriculum
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkOpen} onOpenChange={open => setBulkOpen(open)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Bulk assign class subjects</DialogTitle>
            <DialogDescription>Choose classes and subjects. This replaces the subject list for every selected class; existing marks are not deleted.</DialogDescription>
          </DialogHeader>
          <div className="space-y-5">
            <div className="space-y-2">
              <Label>Classes</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Select value={bulkGroup} onValueChange={setBulkGroup}>
                  <SelectTrigger><SelectValue placeholder="All sections" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All sections</SelectItem>
                    {CURRICULUM_GROUPS.map(group => <SelectItem key={group.id} value={group.id}>{group.label}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Input aria-label="Search bulk classes" value={bulkSearch} onChange={event => setBulkSearch(event.target.value)} placeholder="Search classes" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-muted-foreground">{selectedClassIds.size} selected</span>
                <Button type="button" size="sm" variant="ghost" onClick={selectVisibleClasses}>Select shown</Button>
              </div>
              <div className="max-h-48 space-y-1 overflow-y-auto rounded-md border p-2">
                {filteredBulkClasses.map(classItem => (
                  <Label key={classItem.id} htmlFor={`bulk-class-${classItem.id}`} className="flex cursor-pointer items-center gap-3 rounded-sm px-2 py-2 font-normal hover:bg-muted">
                    <Checkbox id={`bulk-class-${classItem.id}`} checked={selectedClassIds.has(classItem.id)} onCheckedChange={() => toggleSetValue(setSelectedClassIds, classItem.id)} />
                    <span>{classItem.name}</span>
                  </Label>
                ))}
                {filteredBulkClasses.length === 0 && <p className="px-2 py-6 text-center text-sm text-muted-foreground">No classes match this search.</p>}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Subjects</Label>
              <Input aria-label="Search bulk subjects" value={bulkSubjectSearch} onChange={event => setBulkSubjectSearch(event.target.value)} placeholder="Search subjects" />
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-muted-foreground">{bulkSubjectIds.size} selected</span>
                <Button type="button" size="sm" variant="ghost" onClick={selectVisibleBulkSubjects}>Select shown</Button>
              </div>
              {renderSubjectChoices(visibleBulkSubjects, bulkSubjectIds, setBulkSubjectIds, 'bulk-subject')}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setBulkOpen(false)} disabled={saving}>Cancel</Button>
            <Button type="button" onClick={handleSaveBulk} disabled={saving || selectedClassIds.size === 0 || bulkSubjectIds.size === 0}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <BookOpen className="mr-2 h-4 w-4" />}Apply to {selectedClassIds.size} class{selectedClassIds.size === 1 ? '' : 'es'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
};

export default ClassCurriculumManagement;