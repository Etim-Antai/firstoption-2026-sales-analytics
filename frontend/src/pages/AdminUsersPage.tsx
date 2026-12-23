import React, { useEffect, useState } from "react";
import { UserPlus, ShieldCheck } from "lucide-react";
import { apiFetch } from "../lib/api";
import { formatDate } from "../lib/format";
import { ChartCard } from "../components/ChartCard";
import type { User, UserRole } from "../types";

export const AdminUsersPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("viewer");
  const [branchScope, setBranchScope] = useState("");
  const [creating, setCreating] = useState(false);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const list = await apiFetch<User[]>("/api/auth/users");
      setUsers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setCreating(true);
    try {
      await apiFetch("/api/auth/users", {
        method: "POST",
        body: JSON.stringify({
          full_name: fullName,
          email,
          password,
          role,
          branch_scope: branchScope || null,
        }),
      });
      setFullName("");
      setEmail("");
      setPassword("");
      setBranchScope("");
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create user.");
    } finally {
      setCreating(false);
    }
  };

  const toggleActive = async (u: User) => {
    setError("");
    try {
      await apiFetch(`/api/auth/users/${u.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !u.is_active }),
      });
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update user.");
    }
  };

  return (
    <div className="space-y-6">
      <div className="fo-card p-5">
        <div className="mb-3 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-topaz-500" />
          <h3 className="text-sm font-bold text-navy-900">Create New User Account</h3>
        </div>
        {error && <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input required placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="fo-input text-xs" />
          <input required type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="fo-input text-xs" />
          <input required minLength={8} type="password" placeholder="Password (min 8)" value={password} onChange={(e) => setPassword(e.target.value)} className="fo-input text-xs" />
          <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="fo-input text-xs">
            <option value="viewer">Viewer (Read only)</option>
            <option value="analyst">Analyst (View + Upload)</option>
            <option value="manager">Manager (View + Upload + Targets)</option>
            <option value="admin">Admin (Full Access)</option>
          </select>
          <select value={branchScope} onChange={(e) => setBranchScope(e.target.value)} className="fo-input text-xs">
            <option value="">All Branches</option>
            <option value="Lagos">Lagos Only</option>
            <option value="Port Harcourt">Port Harcourt Only</option>
            <option value="Abuja">Abuja Only</option>
            <option value="Ibadan">Ibadan Only</option>
          </select>
          <button type="submit" disabled={creating} className="fo-btn-primary text-xs">
            <UserPlus className="h-3.5 w-3.5" />
            {creating ? "Creating..." : "Add User"}
          </button>
        </form>
      </div>

      <ChartCard title="Registered Users" subtitle="Role-based access control directory" loading={loading} empty={!users.length}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-3">Name</th>
                <th className="py-3 pr-3">Email</th>
                <th className="py-3 pr-3">Role</th>
                <th className="py-3 pr-3">Branch Scope</th>
                <th className="py-3 pr-3">Status</th>
                <th className="py-3 pr-3">Created</th>
                <th className="py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-topaz-50/40">
                  <td className="py-3 pr-3 font-semibold text-navy-900">{u.full_name}</td>
                  <td className="py-3 pr-3 text-xs text-slate-600">{u.email}</td>
                  <td className="py-3 pr-3">
                    <span className="rounded-full bg-navy-50 px-2.5 py-0.5 text-xs font-bold capitalize text-navy-800">
                      {u.role}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-xs text-slate-600">{u.branch_scope || "All Branches"}</td>
                  <td className="py-3 pr-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${u.is_active ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                      {u.is_active ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-xs text-slate-500">{formatDate(u.created_at.slice(0, 10))}</td>
                  <td className="py-3 text-right">
                    <button type="button" onClick={() => toggleActive(u)} className="fo-btn-outline px-2.5 py-1 text-xs">
                      {u.is_active ? "Deactivate" : "Activate"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>
    </div>
  );
};
