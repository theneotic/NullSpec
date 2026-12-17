import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createSessionSupabase } from "@/lib/supabase/ssr-server";
import { createAdminSupabase } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Dashboard — CompareLab",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    return (
      <div className="shell" style={{ paddingTop: 50, paddingBottom: 70 }}>
        <div className="notice">
          Admin is not configured. Set <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
          <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, and <code>SUPABASE_SERVICE_ROLE_KEY</code> in your server environment.
        </div>
      </div>
    );
  }

  let user;
  try {
    const sessionClient = await createSessionSupabase();
    const res = await sessionClient.auth.getUser();
    user = res.data.user;
  } catch {
    return (
      <div className="shell" style={{ paddingTop: 50, paddingBottom: 70 }}>
        <div className="notice">Unable to verify admin session. Check Supabase configuration.</div>
      </div>
    );
  }

  if (!user) redirect("/admin/login");

  let role: string | null = null;
  let stats = { phones: 0, pending: 0, sources: 0 };
  try {
    const adminDb = createAdminSupabase();
    const { data: roleRow } = await adminDb
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();
    role = roleRow?.role ?? null;

    if (role === "admin") {
      const [phones, pending, sources] = await Promise.all([
        adminDb.from("phones").select("*", { count: "exact", head: true }),
        adminDb.from("phones").select("*", { count: "exact", head: true }).eq("verification_status", "unverified"),
        adminDb.from("phone_sources").select("*", { count: "exact", head: true }),
      ]);
      stats = {
        phones: phones.count ?? 0,
        pending: pending.count ?? 0,
        sources: sources.count ?? 0,
      };
    }
  } catch {
    return (
      <div className="shell" style={{ paddingTop: 50, paddingBottom: 70 }}>
        <div className="notice">Admin database connection failed. Check server environment variables.</div>
      </div>
    );
  }

  if (role !== "admin") {
    return (
      <div className="shell" style={{ paddingTop: 50, paddingBottom: 70 }}>
        <div className="notice">
          Your account is signed in but does not have the admin role. Ask the project owner to grant the role in Supabase.
        </div>
      </div>
    );
  }

  return (
    <div className="shell">
      <div
        className="page-title"
        style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16, flexWrap: "wrap" }}
      >
        <div>
          <div className="eyebrow">Control centre · Admin</div>
          <h1>Admin dashboard</h1>
          <p>Signed in as {user.email}. Monitor catalogue imports, data quality and source coverage.</p>
        </div>
        <form method="post" action="/api/admin/logout">
          <button type="submit" className="secondary-btn">Sign out</button>
        </form>
      </div>
      <div className="admin-grid">
        <div className="stat"><span className="muted">Phone records</span><b>{stats.phones.toLocaleString()}</b></div>
        <div className="stat"><span className="muted">Unverified records</span><b>{stats.pending.toLocaleString()}</b></div>
        <div className="stat"><span className="muted">Source records</span><b>{stats.sources.toLocaleString()}</b></div>
      </div>
      <div className="compare-panel" style={{ marginTop: 18, marginBottom: 45 }}>
        <h2>Data operations</h2>
        <p className="muted" style={{ fontSize: 13 }}>
          Run bulk imports from a trusted local machine or private CI job. Do not trigger full imports from public browser routes.
        </p>
        <ul style={{ color: "#475467", fontSize: 13, lineHeight: 2 }}>
          <li>Import: <code>npm run import:techapi</code></li>
          <li>Test import: <code>IMPORT_MAX_RECORDS=100 npm run import:techapi</code></li>
          <li>Review source and licence obligations before publishing imported content.</li>
        </ul>
        <Link href="/api/v1/health" className="secondary-btn">Check API health</Link>
      </div>
    </div>
  );
}
