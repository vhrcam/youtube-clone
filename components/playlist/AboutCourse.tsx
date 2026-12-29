import Modal, { CloseButton } from "@/components/watch/Modal";
import CourseProgress from "./CourseProgress";
import { PlaylistIcon } from "./icons";

function length(seconds: number): [number, string] {
  const [n, unit] = seconds < 3600 ? [Math.round(seconds / 60), "Minute"] : [Math.round(seconds / 3600), "Hour"];
  return [n, n === 1 ? unit : `${unit}s`];
}

type Props = { description: string; createdAt: number; seconds: number; done: number; total: number; onClose: () => void };

export default function AboutCourse({ description, createdAt, seconds, done, total, onClose }: Props) {
  const date = new Date(createdAt);
  const facts = [
    [total, total === 1 ? "Lesson" : "Lessons"],
    length(seconds),
    [date.getFullYear(), date.toLocaleDateString("en-US", { month: "short", day: "numeric" })],
  ];
  return (
    <Modal label="About this course" onClose={onClose} className="flex w-[480px] flex-col text-text">
      <h2 className="py-3.5 pr-14 pl-6 text-xl leading-7 font-bold">About this course</h2>
      <CloseButton onClick={onClose} />
      <div className="min-h-0 overflow-y-auto border-t border-divider px-6 pb-4">
        <dl className="flex py-4 text-center">
          {facts.map(([value, label]) => (
            <div key={label} className="flex flex-1 flex-col-reverse gap-0.5">
              <dt className="text-xs leading-[18px] font-medium text-muted">{label}</dt>
              <dd className="text-lg leading-[26px] font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        {description && (
          <p translate="no" className="py-4 text-sm leading-5 break-words whitespace-pre-line">
            {description}
          </p>
        )}
        <CourseProgress done={done} total={total} />
        <section className="py-4">
          <h2 className="text-xl leading-7 font-bold">What&apos;s included</h2>
          <p className="flex items-center gap-4 pt-4 text-sm leading-5">
            <PlaylistIcon name="trophy" />
            Earn a badge when you finish
          </p>
        </section>
      </div>
    </Modal>
  );
}
