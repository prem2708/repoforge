"use client";

import { useState } from "react";
import { CheckCircle2, Save } from "lucide-react";

export interface ProfileFormValues {
  name: string;
  email: string;
  role: string;
  organization: string;
  bio: string;
  defaultBranch: string;
  preferredExport: "zip" | "md" | "json";
}

const ROLE_OPTIONS = [
  "Engineering Lead",
  "Assessment / Benchmark Designer",
  "Educator / Instructor",
  "OSS Maintainer",
  "Full-Stack Developer",
  "Other",
];

export function SettingsProfileForm({
  initialValues,
}: {
  initialValues: ProfileFormValues;
}) {
  const [name, setName] = useState(initialValues.name);
  const [role, setRole] = useState(initialValues.role);
  const [organization, setOrganization] = useState(initialValues.organization);
  const [bio, setBio] = useState(initialValues.bio);
  const [defaultBranch, setDefaultBranch] = useState(initialValues.defaultBranch);
  const [preferredExport, setPreferredExport] = useState<"zip" | "md" | "json">(
    initialValues.preferredExport
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);

    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          role,
          organization,
          bio,
          defaultBranch,
          preferredExport,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Failed to update profile.");
      } else {
        setSaved(true);
      }
    } catch {
      setError("Network error while saving profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="glass-panel overflow-hidden rounded-xl transition-colors hover:border-white/15"
    >
      <div className="border-b border-white/10 bg-white/[0.03] px-5 py-3.5">
        <h2 className="font-display text-sm font-semibold text-[#F3F1EC]">
          Profile & Workspace Defaults
        </h2>
        <p className="mt-0.5 text-xs text-[#9AA0AD]">
          Configure your identity, default branch, and preferred export bundle.
        </p>
      </div>

      <div className="space-y-5 p-5">
        {error && (
          <div className="rounded-md border border-[#EF4444]/35 bg-[#EF4444]/10 p-3 text-xs text-[#FCA5A5]">
            {error}
          </div>
        )}

        {saved && (
          <div className="flex items-center gap-2 rounded-md border border-[#22C55E]/35 bg-[#22C55E]/10 p-3 text-xs text-[#86EFAC]">
            <CheckCircle2 className="h-4 w-4 text-[#22C55E]" />
            Profile details saved.
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="name"
              className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[#9AA0AD]"
            >
              Full Name
            </label>
            <input
              id="name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full rounded-md border border-white/10 bg-black/45 px-3 py-2 text-sm text-[#F3F1EC] placeholder-[#4B5563] transition hover:border-white/20 focus:border-[#F97316] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[#9AA0AD]"
            >
              Email Address
            </label>
            <input
              id="email"
              type="email"
              disabled
              value={initialValues.email}
              className="w-full rounded-md border border-white/10 bg-black/25 px-3 py-2 font-mono text-xs text-[#6B7280]"
            />
          </div>

          <div>
            <label
              htmlFor="role"
              className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[#9AA0AD]"
            >
              Role / Persona
            </label>
            <select
              id="role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full rounded-md border border-white/10 bg-black/45 px-3 py-2 text-sm text-[#F3F1EC] transition hover:border-white/20 focus:border-[#F97316] focus:outline-none"
            >
              <option value="">Select role (optional)</option>
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="organization"
              className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[#9AA0AD]"
            >
              Organization / Team
            </label>
            <input
              id="organization"
              type="text"
              maxLength={100}
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              placeholder="e.g. Acme Engineering"
              className="w-full rounded-md border border-white/10 bg-black/45 px-3 py-2 text-sm text-[#F3F1EC] placeholder-[#4B5563] transition hover:border-white/20 focus:border-[#F97316] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="defaultBranch"
              className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[#9AA0AD]"
            >
              Default Git Branch
            </label>
            <input
              id="defaultBranch"
              type="text"
              maxLength={100}
              value={defaultBranch}
              onChange={(e) => setDefaultBranch(e.target.value)}
              placeholder="e.g. main"
              className="w-full rounded-md border border-white/10 bg-black/45 px-3 py-2 font-mono text-xs text-[#F3F1EC] placeholder-[#4B5563] transition hover:border-white/20 focus:border-[#F97316] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="preferredExport"
              className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[#9AA0AD]"
            >
              Preferred Export Format
            </label>
            <select
              id="preferredExport"
              value={preferredExport}
              onChange={(e) =>
                setPreferredExport(e.target.value as "zip" | "md" | "json")
              }
              className="w-full rounded-md border border-white/10 bg-black/45 px-3 py-2 font-mono text-xs text-[#F3F1EC] transition hover:border-white/20 focus:border-[#F97316] focus:outline-none"
            >
              <option value="zip">ZIP Bundle (Markdown + JSON + PDF)</option>
              <option value="md">Markdown (.md)</option>
              <option value="json">JSON (.json)</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="bio"
              className="mb-1.5 block font-mono text-[11px] uppercase tracking-wider text-[#9AA0AD]"
            >
              Bio / Notes
            </label>
            <textarea
              id="bio"
              rows={3}
              maxLength={400}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Team focus, benchmark criteria, or task generation notes..."
              className="w-full rounded-md border border-white/10 bg-black/45 px-3 py-2 text-sm text-[#F3F1EC] placeholder-[#4B5563] transition hover:border-white/20 focus:border-[#F97316] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-white/10 pt-4">
          <button
            type="submit"
            disabled={saving}
            className="btn-forge inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-semibold disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </div>
      </div>
    </form>
  );
}
