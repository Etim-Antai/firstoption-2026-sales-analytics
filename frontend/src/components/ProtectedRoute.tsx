import React from "react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

interface ProtectedRouteProps {
  roles?: string[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ roles }) => {
  const { user, loading, hasRole } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F6FA]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 animate-spin rounded-full border-4 border-topaz-500 border-t-navy-800" />
          <p className="text-xs font-medium text-slate-500">Loading FirstOption workspace...</p>
        </div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (roles && !hasRole(...roles)) {
    return (
      <div className="fo-card mx-auto max-w-lg p-8 text-center">
        <h2 className="text-lg font-bold text-navy-900">Access Restricted</h2>
        <p className="mt-2 text-sm text-slate-600">
          Your role (<span className="font-semibold capitalize">{user.role}</span>) does not have
          permission to view this page.
        </p>
      </div>
    );
  }
  return <Outlet />;
};
