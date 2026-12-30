import Link from "next/link";
import { Icon } from "@/components/icons";
import { useFinished } from "@/components/player/finished";
import CourseProgress from "@/components/playlist/CourseProgress";
import type { Course } from "@/lib/playlists";

export default function CourseSection({ course, videoId, now }: { course: Course; videoId: string; now: number }) {
  const finished = useFinished(course.done, now);
  const done = new Set(finished.has(videoId) ? [...course.done, videoId] : course.done).size;
  return (
    <>
      <section className="py-4">
        <h2 className="text-xl leading-7 font-bold">Explore this course</h2>
        <Link href={`/playlist?list=${course.id}`} className="mt-3 flex w-fit max-w-full gap-3">
          <span className="relative aspect-video w-40 shrink-0 overflow-hidden rounded-lg bg-skeleton">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {course.thumbnail && <img src={course.thumbnail} alt="" className="size-full object-cover" />}
            <span className="absolute inset-x-0 bottom-0 flex h-6 items-center justify-center gap-1 bg-black/60 text-xs font-medium text-white">
              <Icon name="courses" size={16} />
              {`${course.count} lesson${course.count === 1 ? "" : "s"}`}
            </span>
          </span>
          <span translate="no" className="min-w-0">
            <span className="line-clamp-2 font-medium">{course.title}</span>
            <span className="mt-1 line-clamp-2 text-xs leading-[18px] text-muted">{course.owner}</span>
          </span>
        </Link>
      </section>
      <CourseProgress done={done} total={course.count} />
    </>
  );
}
