import React, { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { Lock, Mail, ArrowRight, ShieldCheck, BarChart3, Building2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export const LoginPage: React.FC = () => {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("admin@firstoptiontech.com");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-[#F4F6FA]">
      {/* Left Brand Panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-navy-900 p-12 text-white lg:flex">
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full opacity-25 blur-3xl"
          style={{ background: "#027DC3" }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full opacity-20 blur-3xl"
          style={{ background: "#299DE0" }}
        />

        <div className="relative flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white p-1.5 shadow-lg">
            <img src="/logo.png" alt="FirstOption" className="h-full w-full object-contain" />
          </div>
          <div>
            <div className="text-lg font-extrabold tracking-wider">FIRSTOPTION</div>
            <div className="text-xs font-medium text-topaz-300">Solar Energy Company</div>
          </div>
        </div>

        <div className="relative max-w-md space-y-6">
          <h1 className="text-4xl font-extrabold leading-tight tracking-tight">
            Sales Intelligence <span className="text-topaz-300">Built for Decisions</span>
          </h1>
          <p className="text-sm leading-relaxed text-white/75">
            Monitor branch performance, evaluate salesperson execution, track solar product demand,
            validate daily uploads and measure targets from one unified platform.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2">
            {[
              { icon: Building2, text: "Lagos, Port Harcourt, Abuja & Ibadan live rollups" },
              { icon: BarChart3, text: "Real-time MoM & YoY trends with zero fabricated figures" },
              { icon: ShieldCheck, text: "Role-based access & automated CSV/Excel validation" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 rounded-lg bg-white/5 px-4 py-2.5 text-xs font-medium text-white/90">
                <Icon className="h-4 w-4 shrink-0 text-topaz-300" />
                {text}
              </div>
            ))}
          </div>
        </div>

        <div className="relative text-xs text-white/40">
          www.firstoptiontech.com &bull; Enterprise Sales Reporting
        </div>
      </div>

      {/* Right Sign-in Form */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <img src="/logo.png" alt="FirstOption" className="h-11 w-11 rounded-lg bg-white p-1 shadow-sm" />
            <div>
              <div className="text-base font-extrabold text-navy-900">FIRSTOPTION</div>
              <div className="text-xs font-medium text-topaz-600">Sales Intelligence</div>
            </div>
          </div>

          <div className="fo-card p-8 shadow-elevated">
            <h2 className="text-2xl font-extrabold tracking-tight text-navy-900">Sign in</h2>
            <p className="mt-1 text-sm text-slate-500">
              Enter your FirstOption credentials to access the dashboard.
            </p>

            {error && (
              <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="fo-input w-full pl-9"
                    placeholder="name@firstoptiontech.com"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="fo-input w-full pl-9"
                    placeholder="Enter password"
                  />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="fo-btn-navy mt-2 w-full py-2.5">
                {submitting ? "Signing in..." : "Sign in to Dashboard"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-6 rounded-lg border border-topaz-100 bg-topaz-50/60 p-3 text-[11px] text-slate-600">
              <div className="font-semibold text-navy-800">Local Development Bootstrap Account</div>
              <div className="mt-1">
                Email: <code className="font-mono text-navy-900">admin@firstoptiontech.com</code>
              </div>
              <div>
                Password: <code className="font-mono text-navy-900">FirstOption@2026</code>
              </div>
              <div className="mt-1 text-[10px] text-slate-500">
                Change via <code>ADMIN_EMAIL</code> / <code>ADMIN_PASSWORD</code> env vars in production.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
