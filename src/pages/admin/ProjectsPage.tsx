import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Copy, Link2, Plus, Send, UserPlus } from 'lucide-react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Input, Select, Textarea } from '../../components/ui/FormFields';
import { Modal } from '../../components/ui/Modal';
import { StatusLabel } from '../../components/ui/StatusBadge';
import { useAuth } from '../../contexts/AuthContext';
import { useBusiness } from '../../contexts/BusinessContext';
import { useToast } from '../../contexts/ToastContext';
import { formatCurrency } from '../../lib/calculations';
import { invokeEdgeFunction, supabase } from '../../lib/supabase';
import { buildEmployeeAssignmentSms, interpolateSmsTemplate } from '../../lib/workflows';
import type { Customer, EmployeeRecord, Profile } from '../../types/database';

interface ProjectRow {
  id: string;
  project_number: string;
  customer_id: string;
  quotation_id: string | null;
  project_name: string;
  project_description: string;
  project_location: string;
  current_stage: string;
  status: string;
  project_value: number;
  start_date: string | null;
  expected_completion_date: string | null;
  internal_notes: string | null;
  customers?: { full_name: string; phone_primary: string };
}

interface AssignmentRow {
  id: string;
  project_id: string;
  employee_id: string;
  responsibility: string;
  reporting_date: string;
  reporting_time: string;
  reporting_location: string;
  instructions: string | null;
  status: string;
  sms_provider_message_id: string | null;
  sms_last_error: string | null;
  employee_records?: { full_name: string; phone_number: string; position: string };
}

export function ProjectsPage() {
  const { hasPermission, profile } = useAuth();
  const { settings } = useBusiness();
  const { showToast } = useToast();

  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [stages, setStages] = useState<Array<{ id: string; name: string }>>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [acceptedQuotes, setAcceptedQuotes] = useState<
    Array<{ id: string; quotation_number: string; customer_id: string; project_title: string; project_description: string; quotation_versions: Array<{ id: string; total_amount: number; status: string }> }>
  >([]);
  const [staffDir, setStaffDir] = useState<EmployeeRecord[]>([]);
  const [portalStaff, setPortalStaff] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);

  // Create project modal
  const [createOpen, setCreateOpen] = useState(false);
  const [quoteId, setQuoteId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [projName, setProjName] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projLocation, setProjLocation] = useState('');
  const [projValue, setProjValue] = useState('0');
  const [managerId, setManagerId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [expectedDate, setExpectedDate] = useState('');
  const [saving, setSaving] = useState(false);

  // Project workspace modal (progress + assignments + tracking link)
  const [workspaceProject, setWorkspaceProject] = useState<ProjectRow | null>(null);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [updates, setUpdates] = useState<
    Array<{ id: string; title: string; body: string; is_customer_visible: boolean; update_type: string; created_at: string }>
  >([]);
  const [trackingUrl, setTrackingUrl] = useState<string | null>(null);

  // New progress update
  const [updTitle, setUpdTitle] = useState('');
  const [updBody, setUpdBody] = useState('');
  const [updVisible, setUpdVisible] = useState(true);

  // Ordinary employee SMS assignment form
  const [empId, setEmpId] = useState('');
  const [responsibility, setResponsibility] = useState('');
  const [repDate, setRepDate] = useState('');
  const [repTime, setRepTime] = useState('8:00 AM');
  const [repLocation, setRepLocation] = useState('');
  const [repInstructions, setRepInstructions] = useState('');
  const [editingAssignment, setEditingAssignment] = useState<AssignmentRow | null>(null);

  const currency = settings?.currency_code || 'GHS';
  const companyName = settings?.company_name?.trim() || 'Our Company';

  const load = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [pRes, stRes, cRes, qRes, eRes, profRes] = await Promise.all([
      supabase.from('projects').select('*, customers(full_name, phone_primary)').order('created_at', { ascending: false }),
      supabase.from('project_stages_config').select('id, name').eq('is_active', true).order('sort_order'),
      supabase.from('customers').select('id, full_name, phone_primary').order('full_name'),
      supabase
        .from('quotations')
        .select('id, quotation_number, customer_id, project_title, project_description, quotation_versions(id, total_amount, status)')
        .eq('status', 'accepted'),
      supabase.from('employee_records').select('*').eq('employment_status', 'active').order('full_name'),
      supabase.from('profiles').select('id, full_name, role').eq('is_active', true),
    ]);
    setProjects((pRes.data as ProjectRow[]) || []);
    setStages(stRes.data || []);
    setCustomers((cRes.data as Customer[]) || []);
    setAcceptedQuotes((qRes.data as unknown as typeof acceptedQuotes) || []);
    setStaffDir((eRes.data as EmployeeRecord[]) || []);
    setPortalStaff((profRes.data as Profile[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
    if (!supabase) return;
    const ch = supabase
      .channel('projects-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'projects' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'project_employee_assignments' }, load)
      .subscribe();
    return () => {
      supabase?.removeChannel(ch);
    };
  }, [load]);

  const loadWorkspaceDetails = async (proj: ProjectRow) => {
    setWorkspaceProject(proj);
    setTrackingUrl(null);
    setRepLocation(proj.project_location);
    setEditingAssignment(null);
    if (!supabase) return;
    const [aRes, uRes] = await Promise.all([
      supabase
        .from('project_employee_assignments')
        .select('*, employee_records(full_name, phone_number, position)')
        .eq('project_id', proj.id)
        .order('created_at', { ascending: false }),
      supabase
        .from('project_updates')
        .select('*')
        .eq('project_id', proj.id)
        .order('created_at', { ascending: false }),
    ]);
    setAssignments((aRes.data as AssignmentRow[]) || []);
    setUpdates(uRes.data || []);
  };

  const handleCreateProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !customerId || !projName.trim() || !projLocation.trim()) return;
    setSaving(true);
    try {
      const { data: qSet } = await supabase.from('quotation_settings').select('*').eq('id', 1).maybeSingle();
      const seq = qSet?.next_project_seq ?? 1;
      const prefix = qSet?.project_prefix || 'PRJ-';
      const projectNumber = `${prefix}${String(seq).padStart(3, '0')}`;
      const matchedQuote = acceptedQuotes.find((q) => q.id === quoteId);
      const acceptedVer = matchedQuote?.quotation_versions.find((v) => v.status === 'accepted');

      const { error } = await supabase.from('projects').insert({
        project_number: projectNumber,
        customer_id: customerId,
        quotation_id: quoteId || null,
        quotation_version_id: acceptedVer?.id || null,
        project_name: projName.trim(),
        project_description: projDesc.trim() || projName.trim(),
        project_location: projLocation.trim(),
        project_manager_id: managerId || profile?.id || null,
        current_stage: stages[0]?.name || 'Project Approved',
        status: 'active',
        project_value: Number(projValue || 0),
        start_date: startDate || null,
        expected_completion_date: expectedDate || null,
        created_by: profile?.id || null,
      });
      if (error) throw error;

      await supabase.from('quotation_settings').update({ next_project_seq: seq + 1 }).eq('id', 1);
      showToast(`Project ${projectNumber} created.`, 'success');
      setCreateOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to create project.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStageOrStatusChange = async (stage: string, status: string) => {
    if (!supabase || !workspaceProject) return;
    const { error } = await supabase
      .from('projects')
      .update({
        current_stage: stage,
        status,
        actual_completion_date:
          status === 'completed' ? new Date().toISOString().split('T')[0] : null,
      })
      .eq('id', workspaceProject.id);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    setWorkspaceProject({ ...workspaceProject, current_stage: stage, status });
    showToast('Project stage/status updated.', 'success');
    load();
  };

  const handlePostProgressUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !workspaceProject || !updTitle.trim() || !updBody.trim()) return;
    const { error } = await supabase.from('project_updates').insert({
      project_id: workspaceProject.id,
      author_id: profile?.id || null,
      update_type: 'progress',
      title: updTitle.trim(),
      body: updBody.trim(),
      is_customer_visible: updVisible,
    });
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    setUpdTitle('');
    setUpdBody('');
    showToast('Progress update recorded.', 'success');
    loadWorkspaceDetails(workspaceProject);
  };

  const handleGenerateTrackingLink = async () => {
    if (!workspaceProject) return;
    try {
      const res = await invokeEdgeFunction<{ secureUrl: string }>('admin-users', {
        action: 'issue_customer_link',
        payload: {
          tokenType: 'project',
          customerId: workspaceProject.customer_id,
          projectId: workspaceProject.id,
          appBaseUrl: window.location.origin,
        },
      });
      setTrackingUrl(res.secureUrl);
      showToast('Customer project tracking link generated.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not issue link.', 'error');
    }
  };

  const handleAssignOrdinaryEmployee = async (e: FormEvent) => {
    e.preventDefault();
    if (!supabase || !workspaceProject || !profile || !empId || !responsibility.trim() || !repDate || !repTime.trim() || !repLocation.trim()) {
      showToast('Select an ordinary employee and fill all reporting details.', 'error');
      return;
    }

    const emp = staffDir.find((s) => s.id === empId);
    if (!emp) return;

    setSaving(true);
    try {
      let assignmentId = editingAssignment?.id;
      const isEdit = Boolean(editingAssignment);

      if (editingAssignment) {
        const { error } = await supabase
          .from('project_employee_assignments')
          .update({
            employee_id: empId,
            responsibility: responsibility.trim(),
            reporting_date: repDate,
            reporting_time: repTime.trim(),
            reporting_location: repLocation.trim(),
            instructions: repInstructions.trim() || null,
            status: 'sms_queued',
          })
          .eq('id', editingAssignment.id);
        if (error) throw error;
      } else {
        const { data: created, error } = await supabase
          .from('project_employee_assignments')
          .insert({
            project_id: workspaceProject.id,
            employee_id: empId,
            responsibility: responsibility.trim(),
            reporting_date: repDate,
            reporting_time: repTime.trim(),
            reporting_location: repLocation.trim(),
            instructions: repInstructions.trim() || null,
            status: 'sms_queued',
            assigned_by: profile.id,
          })
          .select('id')
          .single();
        if (error) throw error;
        assignmentId = created.id;
      }

      // Fetch approved template and queue official SasuSync SMS
      const tplKey = isEdit ? 'employee_assignment_updated' : 'employee_work_assignment';
      const { data: tpl } = await supabase
        .from('notification_templates')
        .select('body_template')
        .eq('template_key', tplKey)
        .maybeSingle();

      const smsBody = buildEmployeeAssignmentSms({
        template: tpl?.body_template,
        employeeName: emp.full_name,
        companyName,
        projectName: workspaceProject.project_name,
        location: repLocation.trim(),
        reportingDate: repDate,
        reportingTime: repTime.trim(),
        responsibility: responsibility.trim(),
      });

      const { data: outboxRow } = await supabase
        .from('notification_outbox')
        .insert({
          idempotency_key: `emp_assign:${assignmentId}:${Date.now()}`,
          event_type: tplKey,
          audience: 'employee',
          recipient_phone: emp.phone_number,
          recipient_name: emp.full_name,
          message_body: smsBody,
          related_entity_type: 'project_employee_assignments',
          related_entity_id: assignmentId,
          created_by: profile.id,
        })
        .select('id')
        .single();

      if (outboxRow?.id) {
        invokeEdgeFunction('sms-dispatcher', { outboxId: outboxRow.id }).catch(() => {
          // Remains queued in outbox until SasuSync credentials are set
        });
      }

      showToast(
        isEdit
          ? `Assignment updated and notification queued for ${emp.full_name}.`
          : `Official work assignment SMS queued for ${emp.full_name} (no login account created).`,
        'success',
      );
      setEditingAssignment(null);
      setEmpId('');
      setResponsibility('');
      setRepInstructions('');
      await loadWorkspaceDetails(workspaceProject);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Assignment failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelAssignment = async (a: AssignmentRow) => {
    if (!supabase || !workspaceProject || !profile) return;
    const reason = 'Schedule updated by supervisor';
    const { error } = await supabase
      .from('project_employee_assignments')
      .update({
        status: 'cancelled',
        cancelled_by: profile.id,
        cancellation_reason: reason,
        cancelled_at: new Date().toISOString(),
      })
      .eq('id', a.id);
    if (error) {
      showToast(error.message, 'error');
      return;
    }

    if (a.employee_records?.phone_number) {
      const { data: tpl } = await supabase
        .from('notification_templates')
        .select('body_template')
        .eq('template_key', 'employee_assignment_cancelled')
        .maybeSingle();

      const body = interpolateSmsTemplate(
        tpl?.body_template ||
          'Dear {{employee_name}}, your assignment to {{project_name}} on {{reporting_date}} has been cancelled.',
        {
          employee_name: a.employee_records.full_name,
          project_name: workspaceProject.project_name,
          reporting_date: a.reporting_date,
          company_name: companyName,
          reason,
        },
      );
      await supabase.from('notification_outbox').insert({
        idempotency_key: `emp_cancel:${a.id}:${Date.now()}`,
        event_type: 'employee_assignment_cancelled',
        audience: 'employee',
        recipient_phone: a.employee_records.phone_number,
        recipient_name: a.employee_records.full_name,
        message_body: body,
        related_entity_type: 'project_employee_assignments',
        related_entity_id: a.id,
        created_by: profile.id,
      });
    }

    showToast('Assignment cancelled and cancellation SMS queued.', 'success');
    loadWorkspaceDetails(workspaceProject);
  };

  return (
    <AdminLayout
      title="Projects & Workforce Assignments"
      actions={
        hasPermission('project.create') && (
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" />
            <span>Create Project</span>
          </Button>
        )
      }
    >
      <DataTable
        rows={projects}
        loading={loading}
        rowKey={(p) => p.id}
        searchPlaceholder="Search projects by number, title, customer, or location..."
        searchFilter={(p, q) =>
          p.project_number.toLowerCase().includes(q) ||
          p.project_name.toLowerCase().includes(q) ||
          (p.customers?.full_name || '').toLowerCase().includes(q)
        }
        emptyTitle="No projects yet"
        emptyDescription="Create your first project from an accepted quotation or via authorized manual project setup."
        columns={[
          {
            key: 'number',
            header: 'Project',
            render: (p) => (
              <div>
                <p className="font-mono text-xs font-bold text-[#315B7D]">{p.project_number}</p>
                <p className="font-semibold text-[#1E293B]">{p.project_name}</p>
              </div>
            ),
          },
          {
            key: 'customer',
            header: 'Customer & Location',
            render: (p) => (
              <div>
                <p className="text-sm">{p.customers?.full_name || '—'}</p>
                <p className="text-xs text-[#64748B]">{p.project_location}</p>
              </div>
            ),
          },
          {
            key: 'stage',
            header: 'Current Stage',
            render: (p) => <span className="text-xs font-medium text-[#315B7D]">{p.current_stage}</span>,
          },
          {
            key: 'value',
            header: 'Value',
            align: 'right',
            render: (p) => <span className="font-semibold tabular-nums">{formatCurrency(p.project_value, currency)}</span>,
          },
          {
            key: 'status',
            header: 'Status',
            render: (p) => <StatusLabel status={p.status} />,
          },
          {
            key: 'actions',
            header: 'Workspace',
            align: 'right',
            render: (p) => (
              <Button variant="outline" size="sm" onClick={() => loadWorkspaceDetails(p)}>
                Open Project
              </Button>
            ),
          },
        ]}
      />

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Project">
        <form onSubmit={handleCreateProject} className="space-y-4">
          <Select
            label="Accepted Quotation (Optional)"
            value={quoteId}
            onChange={(e) => {
              setQuoteId(e.target.value);
              const q = acceptedQuotes.find((x) => x.id === e.target.value);
              if (q) {
                setCustomerId(q.customer_id);
                setProjName(q.project_title);
                setProjDesc(q.project_description);
                const av = q.quotation_versions.find((v) => v.status === 'accepted');
                if (av) setProjValue(String(av.total_amount));
              }
            }}
          >
            <option value="">Manual Project Creation</option>
            {acceptedQuotes.map((q) => (
              <option key={q.id} value={q.id}>
                {q.quotation_number} — {q.project_title}
              </option>
            ))}
          </Select>

          <Select label="Customer" required value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
            <option value="">Select customer...</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.full_name}
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Project Name" required value={projName} onChange={(e) => setProjName(e.target.value)} />
            <Input label="Site Location" required value={projLocation} onChange={(e) => setProjLocation(e.target.value)} />
          </div>

          <Textarea label="Project Description" required value={projDesc} onChange={(e) => setProjDesc(e.target.value)} />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Input label={`Contract Value (${currency})`} type="number" step="0.01" value={projValue} onChange={(e) => setProjValue(e.target.value)} />
            <Input label="Start Date" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            <Input label="Expected Completion" type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} />
          </div>

          <Select label="Project Manager (Portal User)" value={managerId} onChange={(e) => setManagerId(e.target.value)}>
            <option value="">Assign manager...</option>
            {portalStaff.map((u) => (
              <option key={u.id} value={u.id}>
                {u.full_name}
              </option>
            ))}
          </Select>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={saving}>
              Create Project
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(workspaceProject)}
        onClose={() => setWorkspaceProject(null)}
        title={workspaceProject ? `${workspaceProject.project_number}: ${workspaceProject.project_name}` : ''}
        subtitle={workspaceProject ? `${workspaceProject.customers?.full_name} · ${workspaceProject.project_location}` : ''}
        maxWidthClass="max-w-5xl"
      >
        {workspaceProject && (
          <div className="space-y-8">
            {/* Stage, Status & Customer Tracking Link */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end border border-slate-200 rounded-lg p-4 bg-[#F1F5F9]/40">
              <Select
                label="Project Stage"
                disabled={!hasPermission('project.edit') && !hasPermission('project.update_progress')}
                value={workspaceProject.current_stage}
                onChange={(e) => handleStageOrStatusChange(e.target.value, workspaceProject.status)}
              >
                {stages.map((s) => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </Select>
              <Select
                label="Project Status"
                disabled={!hasPermission('project.edit') && !hasPermission('project.close_cancel')}
                value={workspaceProject.status}
                onChange={(e) => handleStageOrStatusChange(workspaceProject.current_stage, e.target.value)}
              >
                <option value="active">Active</option>
                <option value="on_hold">On Hold</option>
                <option value="delayed">Delayed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </Select>
              <div>
                {hasPermission('project.edit') && (
                  <Button variant="outline" className="w-full" onClick={handleGenerateTrackingLink}>
                    <Link2 className="w-4 h-4" />
                    <span>Issue Customer Tracking Link</span>
                  </Button>
                )}
              </div>
            </div>

            {trackingUrl && (
              <div className="flex items-center gap-2 bg-[#F1F5F9] p-3 rounded-md border border-slate-200">
                <input readOnly value={trackingUrl} className="flex-1 text-xs font-mono bg-white px-2 py-1.5 rounded border border-slate-200" />
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(trackingUrl);
                    showToast('Customer tracking link copied.', 'success');
                  }}
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </Button>
              </div>
            )}

            {/* Ordinary Employee Work Assignment SMS Section */}
            <div className="border-t border-slate-200 pt-6 space-y-4">
              <div>
                <h3 className="text-base font-bold text-[#1E293B] flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-[#315B7D]" />
                  <span>Official Ordinary Employee Work Assignments (SasuSync SMS)</span>
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Ordinary employees do not have system accounts or portals. Submitting an assignment records the duty and queues an official SMS instruction.
                </p>
              </div>

              {hasPermission('project.assign_employees') && (
                <form onSubmit={handleAssignOrdinaryEmployee} className="border border-slate-200 rounded-lg p-4 space-y-4 bg-white">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Select label="Ordinary Employee" required value={empId} onChange={(e) => setEmpId(e.target.value)}>
                      <option value="">Select from staff directory...</option>
                      {staffDir.map((emp) => (
                        <option key={emp.id} value={emp.id}>
                          {emp.full_name} — {emp.position} ({emp.phone_number})
                        </option>
                      ))}
                    </Select>
                    <Input
                      label="Responsibility"
                      required
                      value={responsibility}
                      onChange={(e) => setResponsibility(e.target.value)}
                      placeholder="e.g. Window installation"
                    />
                    <Input
                      label="Reporting Location"
                      required
                      value={repLocation}
                      onChange={(e) => setRepLocation(e.target.value)}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Input label="Reporting Date" type="date" required value={repDate} onChange={(e) => setRepDate(e.target.value)} />
                    <Input label="Reporting Time" required value={repTime} onChange={(e) => setRepTime(e.target.value)} placeholder="8:00 AM" />
                    <Input label="Additional Instructions" value={repInstructions} onChange={(e) => setRepInstructions(e.target.value)} />
                  </div>
                  <div className="flex justify-end gap-2">
                    {editingAssignment && (
                      <Button variant="outline" size="sm" onClick={() => setEditingAssignment(null)}>
                        Cancel Edit
                      </Button>
                    )}
                    <Button type="submit" size="sm" loading={saving}>
                      <Send className="w-3.5 h-3.5" />
                      <span>{editingAssignment ? 'Update & Send SMS' : 'Assign & Send Official SMS'}</span>
                    </Button>
                  </div>
                </form>
              )}

              {assignments.length === 0 ? (
                <p className="text-xs text-[#64748B]">No ordinary employees assigned to this project yet.</p>
              ) : (
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F1F5F9] border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2.5">Employee</th>
                        <th className="px-3 py-2.5">Responsibility</th>
                        <th className="px-3 py-2.5">Schedule &amp; Location</th>
                        <th className="px-3 py-2.5">SMS Status</th>
                        <th className="px-3 py-2.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {assignments.map((a) => (
                        <tr key={a.id}>
                          <td className="px-3 py-2.5">
                            <p className="font-semibold">{a.employee_records?.full_name}</p>
                            <p className="text-[#64748B] tabular-nums">{a.employee_records?.phone_number}</p>
                          </td>
                          <td className="px-3 py-2.5">{a.responsibility}</td>
                          <td className="px-3 py-2.5 tabular-nums">
                            {a.reporting_date} · {a.reporting_time}
                            <br />
                            <span className="text-[#64748B]">{a.reporting_location}</span>
                          </td>
                          <td className="px-3 py-2.5">
                            <StatusLabel status={a.status} />
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {hasPermission('project.assign_employees') && a.status !== 'cancelled' && (
                              <div className="inline-flex gap-1.5">
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => {
                                    setEditingAssignment(a);
                                    setEmpId(a.employee_id);
                                    setResponsibility(a.responsibility);
                                    setRepDate(a.reporting_date);
                                    setRepTime(a.reporting_time);
                                    setRepLocation(a.reporting_location);
                                    setRepInstructions(a.instructions || '');
                                  }}
                                >
                                  Edit
                                </Button>
                                <Button variant="danger" size="sm" onClick={() => handleCancelAssignment(a)}>
                                  Cancel
                                </Button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Project Updates */}
            <div className="border-t border-slate-200 pt-6 space-y-4">
              <h3 className="text-base font-bold text-[#1E293B]">Progress Updates</h3>
              {hasPermission('project.update_progress') && (
                <form onSubmit={handlePostProgressUpdate} className="space-y-3 border border-slate-200 rounded-lg p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Input label="Update Title" required value={updTitle} onChange={(e) => setUpdTitle(e.target.value)} />
                    <label className="flex items-center gap-2 text-xs pt-6">
                      <input type="checkbox" checked={updVisible} onChange={(e) => setUpdVisible(e.target.checked)} />
                      <span>Visible on Customer Tracking Link (never expose internal notes)</span>
                    </label>
                  </div>
                  <Textarea label="Update Details" rows={2} required value={updBody} onChange={(e) => setUpdBody(e.target.value)} />
                  <Button type="submit" size="sm">
                    Post Update
                  </Button>
                </form>
              )}

              {updates.length === 0 ? (
                <p className="text-xs text-[#64748B]">No updates recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {updates.map((u) => (
                    <div key={u.id} className="border border-slate-200 rounded-md p-3 text-xs">
                      <div className="flex items-center justify-between">
                        <strong className="text-[#1E293B]">{u.title}</strong>
                        <span className="text-[#64748B]">
                          {u.is_customer_visible ? 'Customer Visible' : 'Internal Only'}
                        </span>
                      </div>
                      <p className="text-[#64748B] mt-1">{u.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </AdminLayout>
  );
}
