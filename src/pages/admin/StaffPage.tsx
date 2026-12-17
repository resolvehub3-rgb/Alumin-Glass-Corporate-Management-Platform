import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Plus, ShieldOff, UserPlus } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Input, Select, Textarea } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { StatusLabel } from '../../components/ui/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { invokeEdgeFunction, supabase } from '../../lib/supabase';
import type { EmployeeRecord, Profile } from '../../types/database';

export function StaffPage() {
  const { hasPermission, isOwner, profile } = useAuth();
  const { showToast } = useToast();

  const [ordinaryStaff, setOrdinaryStaff] = useState<EmployeeRecord[]>([]);
  const [portalUsers, setPortalUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  // Ordinary staff modal
  const [ordOpen, setOrdOpen] = useState(false);
  const [editingOrd, setEditingOrd] = useState<EmployeeRecord | null>(null);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [position, setPosition] = useState('');
  const [department, setDepartment] = useState('');
  const [empStatus, setEmpStatus] = useState<'active' | 'inactive' | 'terminated'>('active');
  const [notes, setNotes] = useState('');

  // Senior portal user modal
  const [senOpen, setSenOpen] = useState(false);
  const [senName, setSenName] = useState('');
  const [senEmail, setSenEmail] = useState('');
  const [senPhone, setSenPhone] = useState('');
  const [senTitle, setSenTitle] = useState('');
  const [senPassword, setSenPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [oRes, pRes] = await Promise.all([
      supabase.from('employee_records').select('*').order('full_name'),
      supabase.from('profiles').select('*').order('created_at'),
    ]);
    setOrdinaryStaff((oRes.data as EmployeeRecord[]) || []);
    setPortalUsers((pRes.data as Profile[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveOrdinary = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !fullName.trim() || !phone.trim() || !position.trim()) return;
    setSaving(true);
    try {
      const payload = {
        full_name: fullName.trim(),
        phone_number: phone.trim(),
        position: position.trim(),
        department: department.trim() || null,
        employment_status: empStatus,
        internal_notes: notes.trim() || null,
        updated_by: profile?.id || null,
      };
      if (editingOrd) {
        const { error } = await supabase.from('employee_records').update(payload).eq('id', editingOrd.id);
        if (error) throw error;
        showToast('Staff record updated.', 'success');
      } else {
        const { error } = await supabase.from('employee_records').insert({
          ...payload,
          created_by: profile?.id || null,
        });
        if (error) throw error;
        showToast('Ordinary employee registered (no login account created).', 'success');
      }
      setOrdOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save staff record.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateSeniorAccount = async (e: FormEvent) => {
    e.preventDefault();
    if (!senName.trim() || !senEmail.trim() || !senPassword) return;
    setSaving(true);
    try {
      await invokeEdgeFunction('admin-users', {
        action: 'create_senior_employee',
        payload: {
          fullName: senName,
          email: senEmail,
          phone: senPhone,
          jobTitle: senTitle,
          password: senPassword,
        },
      });
      showToast('Senior employee account created with zero default permissions. Grant permissions next.', 'success');
      setSenOpen(false);
      setSenName('');
      setSenEmail('');
      setSenPhone('');
      setSenTitle('');
      setSenPassword('');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not create senior account.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const togglePortalSuspension = async (u: Profile) => {
    if (!supabase || u.role === 'owner') return;
    const nextActive = !u.is_active;
    const { error } = await supabase
      .from('profiles')
      .update({
        is_active: nextActive,
        suspended_at: nextActive ? null : new Date().toISOString(),
      })
      .eq('id', u.id);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast(nextActive ? 'Account reactivated.' : 'Account suspended.', 'info');
    load();
  };

  return (
    <AdminLayout
      title="Staff Directory & Portal Accounts"
      actions={
        <div className="flex items-center gap-2">
          {hasPermission('staff.create') && (
            <Button
              size="sm"
              onClick={() => {
                setEditingOrd(null);
                setFullName('');
                setPhone('');
                setPosition('');
                setDepartment('');
                setEmpStatus('active');
                setNotes('');
                setOrdOpen(true);
              }}
            >
              <Plus className="w-4 h-4" />
              <span>Add Ordinary Employee</span>
            </Button>
          )}
          {(isOwner || hasPermission('staff.manage_senior_accounts')) && (
            <Button variant="outline" size="sm" onClick={() => setSenOpen(true)}>
              <UserPlus className="w-4 h-4" />
              <span>Create Senior Account</span>
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-8">
        <section className="space-y-3">
          <div>
            <h2 className="text-base font-bold text-[#1E293B]">Ordinary Employees Directory (Staff Records Only)</h2>
            <p className="text-xs text-[#64748B]">
              Ordinary employees have no system login accounts, passwords, or portals. They receive official project assignment SMS alerts via SasuSync.
            </p>
          </div>
          <DataTable
            rows={ordinaryStaff}
            loading={loading}
            rowKey={(e) => e.id}
            searchPlaceholder="Search ordinary staff by name, phone, or position..."
            searchFilter={(e, q) =>
              e.full_name.toLowerCase().includes(q) ||
              e.phone_number.toLowerCase().includes(q) ||
              e.position.toLowerCase().includes(q)
            }
            emptyTitle="No ordinary staff records yet"
            emptyDescription="Register fabricators, installers, and technicians here so they can be assigned to projects via SMS."
            columns={[
              {
                key: 'name',
                header: 'Full Name',
                render: (e) => <span className="font-semibold">{e.full_name}</span>,
              },
              {
                key: 'phone',
                header: 'SMS Phone Number',
                render: (e) => <span className="tabular-nums">{e.phone_number}</span>,
              },
              {
                key: 'position',
                header: 'Position / Dept',
                render: (e) => (
                  <span>
                    {e.position}
                    {e.department ? ` · ${e.department}` : ''}
                  </span>
                ),
              },
              {
                key: 'status',
                header: 'Status',
                render: (e) => <StatusLabel status={e.employment_status} />,
              },
              {
                key: 'actions',
                header: 'Actions',
                align: 'right',
                render: (e) =>
                  hasPermission('staff.edit') ? (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingOrd(e);
                        setFullName(e.full_name);
                        setPhone(e.phone_number);
                        setPosition(e.position);
                        setDepartment(e.department || '');
                        setEmpStatus(e.employment_status);
                        setNotes(e.internal_notes || '');
                        setOrdOpen(true);
                      }}
                    >
                      Edit
                    </Button>
                  ) : null,
              },
            ]}
          />
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="text-base font-bold text-[#1E293B]">Authorized Portal Accounts (Owner &amp; Senior Employees)</h2>
            <p className="text-xs text-[#64748B]">
              Portal accounts start with zero permissions until individually granted in the Permissions module.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F1F5F9] border-b border-slate-200 text-xs">
                <tr>
                  <th className="px-4 py-3">Name &amp; Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {portalUsers.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{u.full_name}</p>
                      <p className="text-xs text-[#64748B]">{u.email}</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">
                      {u.role === 'owner' ? 'Owner / Super Admin' : `Senior Employee (${u.job_title || 'Staff'})`}
                    </td>
                    <td className="px-4 py-3">
                      <StatusLabel status={u.is_active && !u.suspended_at ? 'active' : 'cancelled'} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {u.role !== 'owner' && (isOwner || hasPermission('staff.manage_senior_accounts')) && (
                        <Button variant="outline" size="sm" onClick={() => togglePortalSuspension(u)}>
                          <ShieldOff className="w-3.5 h-3.5" />
                          <span>{u.is_active ? 'Suspend' : 'Reactivate'}</span>
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <Modal open={ordOpen} onClose={() => setOrdOpen(false)} title={editingOrd ? 'Edit Ordinary Employee' : 'Register Ordinary Employee'}>
        <form onSubmit={handleSaveOrdinary} className="space-y-4">
          <Input label="Full Name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          <Input label="Mobile Phone (for Work Assignment SMS)" required value={phone} onChange={(e) => setPhone(e.target.value)} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Position / Trade" required value={position} onChange={(e) => setPosition(e.target.value)} placeholder="e.g. Installer, Fabricator" />
            <Input label="Department" value={department} onChange={(e) => setDepartment(e.target.value)} />
          </div>
          <Select label="Employment Status" value={empStatus} onChange={(e) => setEmpStatus(e.target.value as typeof empStatus)}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="terminated">Terminated</option>
          </Select>
          <Textarea label="Internal Notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setOrdOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Save Staff Record
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={senOpen} onClose={() => setSenOpen(false)} title="Create Senior Employee Portal Account">
        <form onSubmit={handleCreateSeniorAccount} className="space-y-4">
          <Input label="Full Name" required value={senName} onChange={(e) => setSenName(e.target.value)} />
          <Input label="Email Address" type="email" required value={senEmail} onChange={(e) => setSenEmail(e.target.value)} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Phone" value={senPhone} onChange={(e) => setSenPhone(e.target.value)} />
            <Input label="Job Title (does not grant permissions)" value={senTitle} onChange={(e) => setSenTitle(e.target.value)} />
          </div>
          <Input label="Initial Password" type="password" required minLength={8} value={senPassword} onChange={(e) => setSenPassword(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setSenOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create Portal Account
            </Button>
          </div>
        </form>
      </Modal>
    </AdminLayout>
  );
}
