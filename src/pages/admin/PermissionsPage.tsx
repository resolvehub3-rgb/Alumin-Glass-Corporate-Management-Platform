import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminLayout } from '../../components/admin/AdminLayout';
import { Select } from '../../components/ui/FormFields';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { canDelegatePermission } from '../../lib/permissions';
import { supabase } from '../../lib/supabase';
import type { PermissionDefinition, Profile } from '../../types/database';

export function PermissionsPage() {
  const { profile, permissions: actorPerms, isOwner } = useAuth();
  const { showToast } = useToast();

  const [seniors, setSeniors] = useState<Profile[]>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [definitions, setDefinitions] = useState<PermissionDefinition[]>([]);
  const [targetPerms, setTargetPerms] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const loadUsersAndDefs = useCallback(async () => {
    if (!supabase) return;
    setLoading(true);
    const [uRes, dRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('role', 'senior_employee').order('full_name'),
      supabase.from('permission_definitions').select('*').order('sort_order'),
    ]);
    const list = (uRes.data as Profile[]) || [];
    setSeniors(list);
    setDefinitions((dRes.data as PermissionDefinition[]) || []);
    if (list.length > 0 && !selectedUserId) {
      setSelectedUserId(list[0].id);
    }
    setLoading(false);
  }, [selectedUserId]);

  useEffect(() => {
    loadUsersAndDefs();
  }, [loadUsersAndDefs]);

  useEffect(() => {
    if (!supabase || !selectedUserId) {
      setTargetPerms(new Set());
      return;
    }
    supabase
      .from('user_permissions')
      .select('permission_key')
      .eq('user_id', selectedUserId)
      .then(({ data }) => {
        setTargetPerms(new Set((data || []).map((r) => r.permission_key)));
      });
  }, [selectedUserId]);

  const grouped = useMemo(() => {
    const map = new Map<string, PermissionDefinition[]>();
    definitions.forEach((d) => {
      if (!map.has(d.domain)) map.set(d.domain, []);
      map.get(d.domain)!.push(d);
    });
    return Array.from(map.entries());
  }, [definitions]);

  const togglePermission = async (def: PermissionDefinition) => {
    if (!supabase || !selectedUserId || !profile) return;
    if (!canDelegatePermission(profile, actorPerms, def.key)) {
      showToast('You cannot grant or revoke permissions outside your delegated authority.', 'error');
      return;
    }

    const has = targetPerms.has(def.key);
    if (has) {
      const { error } = await supabase
        .from('user_permissions')
        .delete()
        .eq('user_id', selectedUserId)
        .eq('permission_key', def.key);
      if (error) {
        showToast(error.message, 'error');
        return;
      }
      const next = new Set(targetPerms);
      next.delete(def.key);
      setTargetPerms(next);
    } else {
      const { error } = await supabase.from('user_permissions').insert({
        user_id: selectedUserId,
        permission_key: def.key,
        granted_by: profile.id,
      });
      if (error) {
        showToast(error.message, 'error');
        return;
      }
      const next = new Set(targetPerms);
      next.add(def.key);
      setTargetPerms(next);
    }
    showToast(`Permission ${has ? 'revoked' : 'granted'}.`, 'success');
  };

  return (
    <AdminLayout title="Individual Permission Governance">
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="max-w-md w-full">
            <Select
              label="Select Senior Employee Account"
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
            >
              {seniors.length === 0 ? (
                <option value="">No senior employee accounts created yet</option>
              ) : (
                seniors.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.full_name} ({s.email})
                  </option>
                ))
              )}
            </Select>
          </div>
          <p className="text-xs text-[#64748B]">
            Job titles do not grant permissions. Owner-only privileges cannot be delegated to senior employees.
          </p>
        </div>

        {!loading && selectedUserId && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {grouped.map(([domain, defs]) => (
              <div key={domain} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                <h2 className="text-sm font-bold text-[#315B7D] border-b border-slate-100 pb-2">
                  {domain}
                </h2>
                <div className="space-y-2.5">
                  {defs.map((d) => {
                    const checked = targetPerms.has(d.key);
                    const disabled =
                      d.is_owner_only ||
                      (!isOwner && !canDelegatePermission(profile, actorPerms, d.key));
                    return (
                      <label
                        key={d.key}
                        className={`flex items-start gap-3 text-sm ${
                          disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="mt-1"
                          checked={checked}
                          disabled={disabled}
                          onChange={() => togglePermission(d)}
                        />
                        <div>
                          <p className="font-medium text-[#1E293B]">
                            {d.label}{' '}
                            {d.is_owner_only && (
                              <span className="text-[11px] font-semibold text-[#DC2626]">
                                (Owner Only)
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-[#64748B]">{d.description}</p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AdminLayout>
  );
}
