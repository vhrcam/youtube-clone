import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { loadAgreements } from "@/lib/actions/partner";
import { formatDate } from "@/lib/format";
import { AGREEMENTS } from "@/lib/partnerTypes";
import { Field } from "./DetailsForm";
import { Terms } from "./EarnActions";

export default function Agreements() {
  const [list, setList] = useState<Awaited<ReturnType<typeof loadAgreements>> | null>(null);
  useEffect(() => void loadAgreements().then(setList), []);
  return (
    <Field title="Agreements" text="Agreements your channel accepted in YouTube Studio.">
      {!list && <p className="text-sm text-muted">Loading…</p>}
      {list?.length === 0 && <p className="text-sm">You haven&apos;t accepted any agreements yet.</p>}
      {list?.map(({ kind, at }) => (
        <details key={kind} className="group border-t border-studio-border">
          <summary className="flex cursor-pointer list-none items-center gap-4 py-3 [&::-webkit-details-marker]:hidden">
            <span className="flex-1">
              <span className="block text-sm">{AGREEMENTS[kind].name}</span>
              <span className="block text-xs text-muted">Accepted on {formatDate(at)}</span>
            </span>
            <Icon name="chevronDown" size={20} className="group-open:rotate-180" />
          </summary>
          <Terms kind={kind} />
        </details>
      ))}
    </Field>
  );
}
