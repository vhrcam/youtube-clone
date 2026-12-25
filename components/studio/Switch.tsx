export default function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onChange} className={`flex h-6 w-10 shrink-0 rounded-full p-0.5 transition-colors ${on ? "bg-text" : "bg-text/30"}`}>
      <span className={`size-5 rounded-full bg-bg transition-transform ${on ? "translate-x-4" : ""}`} />
    </button>
  );
}
