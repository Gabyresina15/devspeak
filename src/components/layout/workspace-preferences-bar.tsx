"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Languages, Loader2 } from "lucide-react";
import type { DevRole } from "@/types/database";
import { DEV_ROLE_OPTIONS } from "@/lib/validations/domain";
import { Switch } from "@/components/ui/switch";

interface WorkspacePreferencesBarProps {
  initialDevRole: DevRole;
  initialSpanishSupport: boolean;
}

export function WorkspacePreferencesBar({
  initialDevRole,
  initialSpanishSupport,
}: WorkspacePreferencesBarProps) {
  const router = useRouter();
  const [devRole, setDevRole] = React.useState<DevRole>(initialDevRole);
  const [spanishSupport, setSpanishSupport] = React.useState<boolean>(
    initialSpanishSupport
  );
  const [saving, setSaving] = React.useState(false);

  async function patchPreferences(patch: {
    devRole?: DevRole;
    spanishSupportEnabled?: boolean;
  }) {
    setSaving(true);
    try {
      const response = await fetch("/api/profile/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });

      if (response.ok) {
        router.refresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-1.5 rounded-md border border-border bg-card/70 px-2.5 py-1">
        <span className="text-[11px] text-muted-foreground">Role:</span>
        <select
          aria-label="Developer Role"
          value={devRole}
          disabled={saving}
          onChange={(e) => {
            const nextRole = e.target.value as DevRole;
            setDevRole(nextRole);
            void patchPreferences({ devRole: nextRole });
          }}
          className="bg-transparent text-xs font-medium text-foreground focus:outline-none"
        >
          {DEV_ROLE_OPTIONS.map((opt) => (
            <option
              key={opt.value}
              value={opt.value}
              className="bg-zinc-900 text-zinc-100"
            >
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-2 rounded-md border border-border bg-card/70 px-2.5 py-1">
        <Languages className="h-3.5 w-3.5 text-muted-foreground" />
        <span className="text-[11px] text-muted-foreground">ES Support</span>
        <Switch
          aria-label="Toggle Spanish Support"
          checked={spanishSupport}
          disabled={saving}
          onCheckedChange={(checked) => {
            setSpanishSupport(checked);
            void patchPreferences({ spanishSupportEnabled: checked });
          }}
        />
        {saving && <Loader2 className="h-3 w-3 animate-spin text-primary" />}
      </div>
    </div>
  );
}
