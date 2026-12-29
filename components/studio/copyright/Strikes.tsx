"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "@/components/Toast";
import { finishSchool } from "@/lib/actions/copyright";
import type { Strike } from "@/lib/copyright";
import { formatDate } from "@/lib/format";
import { Only } from "../Access";
import Card from "../dashboard/Card";
import { Radio } from "../DetailsForm";
import { LearnMore } from "../Hint";
import StudioDialog from "../StudioDialog";
import { primary, secondary } from "../styles";

const QUIZ: { ask: string; answers: string[]; right: number }[] = [
  { ask: "You bought a song online. Can you use it in your videos without asking?", answers: ["Yes, because I paid for it", "No, buying a copy doesn't give me the right to publish it"], right: 1 },
  { ask: "Is it OK to upload someone else's video if you credit them in the description?", answers: ["Yes, if I name the owner", "Only if the video doesn't earn money", "No, credit isn't permission"], right: 2 },
  { ask: "Which of these can you upload?", answers: ["A video you filmed with music you have permission to use", "A short part of a TV show you recorded", "A concert you filmed on your phone"], right: 0 },
  { ask: "What should you do if one of your videos was removed by mistake?", answers: ["Upload it again", "Submit a counter notification or ask the claimant to retract", "Delete the video to clear the strike"], right: 1 },
];

function School({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [wrong, setWrong] = useState<number[]>([]);
  const [pending, start] = useTransition();
  const submit = () => {
    const missed = QUIZ.flatMap((q, i) => (picked[i] === q.right ? [] : [i]));
    setWrong(missed);
    if (missed.length) return;
    start(async () => {
      await finishSchool();
      toast("Copyright School finished");
      onClose();
      router.refresh();
    });
  };
  return (
    <StudioDialog
      title="Copyright School"
      width={640}
      scroll
      onClose={onClose}
      actions={
        <>
          <button type="button" onClick={onClose} className={secondary}>
            Cancel
          </button>
          <button type="button" disabled={pending || Object.keys(picked).length < QUIZ.length} onClick={submit} className={primary}>
            Submit
          </button>
        </>
      }
    >
      <p className="text-sm text-muted">When you make something original, like a song, a video or a photo, you own its copyright. Other people need your permission to publish it, and you need theirs. Answer all four questions correctly to finish.</p>
      {QUIZ.map((q, i) => (
        <fieldset key={q.ask} className="mt-6">
          <legend className="text-base font-medium">{q.ask}</legend>
          <div className="mt-1.5">
            {q.answers.map((a, x) => (
              <Radio
                key={a}
                checked={picked[i] === x}
                onChange={() => {
                  setPicked({ ...picked, [i]: x });
                  setWrong(wrong.filter((w) => w !== i));
                }}
                label={a}
              />
            ))}
          </div>
          {wrong.includes(i) && <p className="mt-1 text-sm text-[#ba0c2f] dark:text-[#ff4e45]">That&apos;s not right. Try again.</p>}
        </fieldset>
      ))}
    </StudioDialog>
  );
}

export default function Strikes({ strikes }: { strikes: Strike[] }) {
  const [learning, setLearning] = useState(false);
  const open = strikes.some((s) => s.expiresAt === null);
  return (
    <Card title="Channel violations">
      <div className="mt-3 flex items-baseline justify-between text-sm">
        <h3 className="font-medium">Active copyright strikes</h3>
        <span className="text-base font-medium text-[#ba0c2f] dark:text-[#ff4e45]">{strikes.length}</span>
      </div>
      <ul className="mt-1 divide-y divide-studio-border">
        {strikes.map((s) => (
          <li key={s.id} className="py-3 text-sm">
            {s.videoId ? (
              <Link href={`/studio/video/${s.videoId}/copyright`} className="line-clamp-2 hover:underline">
                {s.title}
              </Link>
            ) : (
              <p className="line-clamp-2">{s.title}</p>
            )}
            <p className="mt-0.5 text-xs text-muted">{`Claimed by ${s.owner} • ${s.expiresAt ? `Expires ${formatDate(s.expiresAt)}` : "Doesn't expire yet"}`}</p>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">
        {strikes.length > 2 ? "With 3 active strikes, your channel and any linked channels can be terminated." : open ? "Finish Copyright School, and your strike expires after 90 days." : "Your channel can be terminated if you get 3 copyright strikes."} <LearnMore article="strikes" />
      </p>
      {open && (
        <Only>
          <button type="button" onClick={() => setLearning(true)} className={`${secondary} mt-4`}>
            Finish Copyright School
          </button>
        </Only>
      )}
      {learning && <School onClose={() => setLearning(false)} />}
    </Card>
  );
}
