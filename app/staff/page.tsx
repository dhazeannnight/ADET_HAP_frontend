"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getAccessToken, getUserRole, homeForRole, clearTokens } from "@/lib/auth";

const prettyRole = (role: string | null) =>
  (role ?? "").split("_").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

export default function StaffPage() {
  const router = useRouter();
  const [roleLabel, setRoleLabel] = useState("");

  useEffect(() => {
    const role = getUserRole();
    if (!getAccessToken()) router.push("/login");
    else if (homeForRole(role) !== "/staff") router.push(homeForRole(role));
    else setRoleLabel(prettyRole(role));
  }, [router]);

  return (
    <main style={{ padding: 24 }}>
      <h1>Staff Page (coming soon)</h1>
      <p>Logged in as: Staff ({roleLabel})</p>
      <button onClick={() => { clearTokens(); router.push("/login"); }}>Logout</button>
    </main>
  );
}