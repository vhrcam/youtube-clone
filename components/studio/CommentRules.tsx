import { COMMENTERS, type Commenters, type CommentMode, MODERATION, WAITS } from "@/lib/videoOptions";
import Select from "./Select";

type Rules = { comments: CommentMode; commentsWho?: Commenters; commentsWait?: number; commentsSort?: "top" | "newest" };

export default function CommentRules({ value, onChange, sortable = true }: { value: Rules; onChange: (patch: Partial<Rules>) => void; sortable?: boolean }) {
  const shown = value.comments === "off" || value.comments === "paused" ? value.comments : "on";
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Select
        label="Comments"
        value={shown}
        options={[
          ["on", "On"],
          ["paused", "Pause"],
          ["off", "Off"],
        ]}
        onChange={(comments) => onChange({ comments })}
      />
      {shown === "on" && (
        <>
          <Select<CommentMode> label="Moderation" value={value.comments} options={MODERATION.map(([key, label, help]) => [key, `${label} – ${help}`] as const)} onChange={(comments) => onChange({ comments })} />
          <Select label="Who can comment" value={value.commentsWho ?? "anyone"} options={Object.entries(COMMENTERS) as [Commenters, string][]} onChange={(commentsWho) => onChange({ commentsWho })} />
          {value.commentsWho === "subscribers" && (
            <Select label="Minimum subscription time" value={String(value.commentsWait ?? 0)} options={WAITS.map(([ms, text]) => [String(ms), text] as const)} onChange={(ms) => onChange({ commentsWait: Number(ms) })} />
          )}
        </>
      )}
      {sortable && shown !== "off" && (
        <Select
          label="Sort by"
          value={value.commentsSort ?? "top"}
          options={[
            ["top", "Top"],
            ["newest", "Newest"],
          ]}
          onChange={(commentsSort) => onChange({ commentsSort })}
        />
      )}
    </div>
  );
}
