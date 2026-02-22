import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import LoadingSpinner from "@/components/ui/loading-spinner";
import { toast } from "sonner";
import { Plus, Trash2, Calendar } from "lucide-react";

interface Course {
  id: string;
  name: string;
}

interface Profile {
  id: string;
  user_id: string;
  full_name: string | null;
  email: string | null;
  unicode_id: string;
}

interface RunningRoutine {
  id: string;
  user_id: string;
  course_id: string;
  routine_data: any[];
  profiles?: { full_name: string | null; unicode_id: string };
  courses?: { name: string };
}

const AdminRunningRoutines = () => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [users, setUsers] = useState<Profile[]>([]);
  const [routines, setRoutines] = useState<RunningRoutine[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form state
  const [selectedCourse, setSelectedCourse] = useState("");
  const [selectedUser, setSelectedUser] = useState("");
  const [routineItems, setRoutineItems] = useState<string[]>([""]);

  const fetchData = async () => {
    const [coursesRes, usersRes, routinesRes] = await Promise.all([
      supabase.from("courses").select("id, name").order("name"),
      supabase.from("profiles").select("id, user_id, full_name, email, unicode_id").order("full_name"),
      supabase.from("running_routines").select("*, profiles(full_name, unicode_id), courses(name)").order("created_at", { ascending: false }),
    ]);

    if (coursesRes.data) setCourses(coursesRes.data);
    if (usersRes.data) setUsers(usersRes.data);
    if (routinesRes.data) setRoutines(routinesRes.data as unknown as RunningRoutine[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  const resetForm = () => {
    setSelectedCourse("");
    setSelectedUser("");
    setRoutineItems([""]);
  };

  const addRoutineItem = () => {
    setRoutineItems([...routineItems, ""]);
  };

  const updateRoutineItem = (index: number, value: string) => {
    const newItems = [...routineItems];
    newItems[index] = value;
    setRoutineItems(newItems);
  };

  const removeRoutineItem = (index: number) => {
    if (routineItems.length > 1) {
      setRoutineItems(routineItems.filter((_, i) => i !== index));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse || !selectedUser) {
      toast.error("কোর্স এবং ব্যবহারকারী নির্বাচন করুন");
      return;
    }

    setSaving(true);

    const filteredItems = routineItems.filter((item) => item.trim());

    const { error } = await supabase.from("running_routines").upsert({
      user_id: selectedUser,
      course_id: selectedCourse,
      routine_data: filteredItems,
    }, { onConflict: "user_id,course_id" });

    if (error) {
      toast.error("রুটিন যোগ করতে সমস্যা হয়েছে");
      console.error(error);
    } else {
      toast.success("রুটিন যোগ হয়েছে");
      setDialogOpen(false);
      resetForm();
      fetchData();
    }

    setSaving(false);
  };

  const deleteRoutine = async (id: string) => {
    if (!confirm("এই রুটিন মুছতে চান?")) return;
    const { error } = await supabase.from("running_routines").delete().eq("id", id);
    if (error) toast.error("মুছতে সমস্যা হয়েছে");
    else {
      toast.success("রুটিন মুছে ফেলা হয়েছে");
      fetchData();
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <p className="text-muted-foreground">মোট {routines.length} টি রুটিন</p>
        <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
          <DialogTrigger asChild>
            <Button className="bg-gradient-primary hover:opacity-90">
              <Plus className="w-4 h-4 mr-2" />
              রুটিন যোগ করুন
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>নতুন রানিং রুটিন</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>ব্যবহারকারী</Label>
                <Select value={selectedUser} onValueChange={setSelectedUser}>
                  <SelectTrigger>
                    <SelectValue placeholder="ব্যবহারকারী নির্বাচন করুন" />
                  </SelectTrigger>
                  <SelectContent>
                    {users.map((u) => (
                      <SelectItem key={u.user_id} value={u.user_id}>
                        {u.full_name || u.email} ({u.unicode_id})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>কোর্স</Label>
                <Select value={selectedCourse} onValueChange={setSelectedCourse}>
                  <SelectTrigger>
                    <SelectValue placeholder="কোর্স নির্বাচন করুন" />
                  </SelectTrigger>
                  <SelectContent>
                    {courses.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>রুটিন আইটেম</Label>
                {routineItems.map((item, index) => (
                  <div key={index} className="flex gap-2">
                    <Input
                      value={item}
                      onChange={(e) => updateRoutineItem(index, e.target.value)}
                      placeholder={`আইটেম ${index + 1}`}
                    />
                    {routineItems.length > 1 && (
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        onClick={() => removeRoutineItem(index)}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={addRoutineItem}>
                  <Plus className="w-4 h-4 mr-1" />
                  আইটেম যোগ
                </Button>
              </div>

              <div className="flex gap-2 justify-end">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  বাতিল
                </Button>
                <Button type="submit" disabled={saving} className="bg-gradient-primary">
                  {saving ? <LoadingSpinner size="sm" /> : "সংরক্ষণ"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {routines.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Calendar className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">কোনো রুটিন নেই</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ব্যবহারকারী</TableHead>
                  <TableHead>কোর্স</TableHead>
                  <TableHead>রুটিন আইটেম</TableHead>
                  <TableHead className="text-right">অ্যাকশন</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {routines.map((routine) => (
                  <TableRow key={routine.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{routine.profiles?.full_name || "অজানা"}</p>
                        <p className="text-xs text-muted-foreground">{routine.profiles?.unicode_id}</p>
                      </div>
                    </TableCell>
                    <TableCell>{routine.courses?.name}</TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {(routine.routine_data || []).map((item, i) => (
                          <p key={i} className="text-sm">• {String(item)}</p>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="destructive" onClick={() => deleteRoutine(routine.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default AdminRunningRoutines;
