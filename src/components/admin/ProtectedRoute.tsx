import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { SupabaseConfigNotice } from '../ui/SupabaseConfigNotice';

interface ProtectedRouteProps {
  children: ReactNode;
  requiredAnyPermissions?: string[];
  ownerOnly?: boolean;
}

export function ProtectedRoute({
  children,
  requiredAnyPermissions,
  ownerOnly = false,
}: ProtectedRouteProps) {
  const { loading, isConfigured, session, profile, isOwner, hasAnyPermission } = useAuth();

  if (!isConfigured) {
    return (
      <div className="min-h-screen bg-[#F1F5F9] p-6 flex items-center justify-center">
        <div className="max-w-xl w-full">
          <SupabaseConfigNotice context="The private management portal requires Supabase Authentication and PostgreSQL." />
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F1F5F9] flex items-center justify-center">
        <p className="text-sm font-medium text-[#64748B]">Verifying portal session...</p>
      </div>
    );
  }

  if (!session || !profile || !profile.is_active || profile.suspended_at) {
    return <Navigate to="/admin/login" replace />;
  }

  if (ownerOnly && !isOwner) {
    return (
      <div className="p-8">
        <div className="border border-slate-200 bg-white rounded-lg p-6 max-w-lg">
          <h1 className="text-lg font-bold text-[#1E293B]">Owner Authorization Required</h1>
          <p className="text-sm text-[#64748B] mt-2">
            This section is restricted to the Owner / Super Admin account.
          </p>
        </div>
      </div>
    );
  }

  if (requiredAnyPermissions && requiredAnyPermissions.length > 0 && !hasAnyPermission(requiredAnyPermissions)) {
    return (
      <div className="p-8">
        <div className="border border-slate-200 bg-white rounded-lg p-6 max-w-lg">
          <h1 className="text-lg font-bold text-[#1E293B]">Access Restricted</h1>
          <p className="text-sm text-[#64748B] mt-2">
            You do not have permission to access this module. Contact the Owner if you require authorization.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
