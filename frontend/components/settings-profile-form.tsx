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
      className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 space-y-5"
    >
      <div>
        <h2 className="text-base font-semibold text-zinc-100">Profile & Preferences</h2>
        <p className="mt-1 text-xs text-zinc-400">
          Update your display name, role, organization, and workspace defaults.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200">
          {error}
        </div>
      )}

      {saved && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          Profile details saved.
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="mb-1 block text-xs font-medium text-zinc-300">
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
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="email" className="mb-1 block text-xs font-medium text-zinc-300">
            Email Address
          </label>
          <input
            id="email"
            type="email"
            disabled
            value={initialValues.email}
            className="w-full rounded-lg border border-zinc-800 bg-zinc-950/60 px-3 py-2 text-sm text-zinc-400"
          />
        </div>

        <div>
          <label htmlFor="role" className="mb-1 block text-xs font-medium text-zinc-300">
            Role / Persona
          </label>
          <select
            id="role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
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
            className="mb-1 block text-xs font-medium text-zinc-300"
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
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="defaultBranch"
            className="mb-1 block text-xs font-medium text-zinc-300"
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
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="preferredExport"
            className="mb-1 block text-xs font-medium text-zinc-300"
          >
            Preferred Export Format
          </label>
          <select
            id="preferredExport"
            value={preferredExport}
            onChange={(e) =>
              setPreferredExport(e.target.value as "zip" | "md" | "json")
            }
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-indigo-500 focus:outline-none"
          >
            <option value="zip">ZIP Bundle (Markdown + JSON)</option>
            <option value="md">Markdown (.md)</option>
            <option value="json">JSON (.json)</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="bio" className="mb-1 block text-xs font-medium text-zinc-300">
            Bio / Notes
          </label>
          <textarea
            id="bio"
            rows={3}
            maxLength={400}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Tell us about your team, project focus, or task generation preferences..."
            className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save Profile"}
        </button>
      </div>
    </form>
  );
}
