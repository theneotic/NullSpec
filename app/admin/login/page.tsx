import type { Metadata } from "next";
import { AdminLoginForm } from "@/components/admin-login-form";

export const metadata: Metadata = {
  title: "Admin Sign In — CompareLab",
  robots: { index: false, follow: false },
};

export default function AdminLoginPage() {
  return (
    <div className="shell" style={{ maxWidth: 480, paddingTop: 55, paddingBottom: 80 }}>
      <div className="compare-panel">
        <div className="eyebrow">Restricted access</div>
        <h1 style={{ fontSize: 30 }}>Admin sign in</h1>
        <p className="muted" style={{ fontSize: 13 }}>
          Sign in with the Supabase user you granted the admin role to.
        </p>
        <AdminLoginForm />
      </div>
    </div>
  );
}
