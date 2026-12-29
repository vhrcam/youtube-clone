export default function CourseProgress({ done, total }: { done: number; total: number }) {
  return (
    <section className="py-4">
      <h2 className="text-xl leading-7 font-bold">Course progress</h2>
      <p className="pt-2.5 pb-4 text-sm leading-5">
        {done} of {total} lesson{total === 1 ? "" : "s"} complete
      </p>
      <div className="h-2 max-w-[600px] rounded-full bg-black/10 dark:bg-white/20">
        <div className="h-full rounded-full bg-text" style={{ width: `${(done / total) * 100}%` }} />
      </div>
    </section>
  );
}
