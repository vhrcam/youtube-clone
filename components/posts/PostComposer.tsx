"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import Avatar from "@/components/Avatar";
import { Icon } from "@/components/icons";
import { toast } from "@/components/Toast";
import { createPost } from "@/lib/actions/posts";

export default function PostComposer({ channel, members = false }: { channel: { name: string; avatar: string | null }; members?: boolean }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [membersOnly, setMembersOnly] = useState(false);
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  const [poll, setPoll] = useState<string[] | null>(null);
  const [quiz, setQuiz] = useState(false);
  const [answer, setAnswer] = useState(0);
  const [explanation, setExplanation] = useState("");
  const [video, setVideo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const ready = Boolean(text.trim() || image || video?.trim());

  const reset = () => {
    setText("");
    setImage(null);
    setPoll(null);
    setQuiz(false);
    setAnswer(0);
    setExplanation("");
    setVideo(null);
    setError(null);
  };

  const post = () =>
    start(async () => {
      const form = new FormData();
      form.set("text", text);
      if (image) form.set("image", image.file);
      if (poll) form.set("poll", JSON.stringify(poll));
      if (poll && quiz) {
        form.set("answer", String(answer));
        form.set("explanation", explanation);
      }
      if (video) form.set("video", video);
      if (membersOnly) form.set("membersOnly", "1");
      const result = await createPost(form);
      if ("error" in result) return setError(result.error);
      reset();
      toast("Post published");
      router.refresh();
    });

  const attach = "flex size-10 items-center justify-center rounded-full hover:bg-hover disabled:opacity-40";

  return (
    <div className="rounded-xl border border-divider p-4">
      <div className="flex items-center gap-3">
        <Avatar src={channel.avatar} name={channel.name} size={40} />
        <div>
          <p className="text-[13px] font-medium">{channel.name}</p>
          {members ? (
            <label className="flex items-center gap-1 text-xs text-muted">
              Visibility:
              <select value={membersOnly ? "members" : "public"} onChange={(e) => setMembersOnly(e.target.value === "members")} className="bg-transparent font-medium text-text outline-none">
                <option value="public" className="bg-menu">
                  Public
                </option>
                <option value="members" className="bg-menu">
                  Members only
                </option>
              </select>
            </label>
          ) : (
            <p className="text-xs text-muted">Visibility: Public</p>
          )}
        </div>
      </div>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value.slice(0, 5000))}
        rows={Math.min(8, Math.max(2, text.split("\n").length))}
        placeholder={poll ? "Ask a question" : "Post an update to your fans"}
        className="mt-3 w-full resize-none bg-transparent text-sm outline-none placeholder:text-muted"
      />
      {image && (
        <div className="relative mt-2 w-fit">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.url} alt="" className="max-h-72 rounded-xl" />
          <button aria-label="Remove image" onClick={() => setImage(null)} className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-full bg-black/70 text-white">
            <Icon name="close" size={18} />
          </button>
        </div>
      )}
      {poll && (
        <div className="mt-2 max-w-[560px] space-y-2">
          {poll.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              {quiz && (
                <input type="radio" name="answer" checked={answer === i} onChange={() => setAnswer(i)} aria-label={`Mark option ${i + 1} as the correct answer`} title="Correct answer" className="size-5 shrink-0 accent-[#2ba640]" />
              )}
              <input
                value={o}
                onChange={(e) => setPoll(poll.map((x, j) => (j === i ? e.target.value.slice(0, 65) : x)))}
                placeholder={`Add option`}
                className="h-10 flex-1 rounded-lg border border-divider bg-transparent px-3 text-sm outline-none focus:border-text"
              />
              {poll.length > 2 && (
                <button
                  aria-label="Remove option"
                  onClick={() => {
                    setPoll(poll.filter((_, j) => j !== i));
                    if (answer >= i && answer > 0) setAnswer(answer - 1);
                  }}
                  className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
                  <Icon name="close" size={18} />
                </button>
              )}
            </div>
          ))}
          {quiz && (
            <textarea
              value={explanation}
              onChange={(e) => setExplanation(e.target.value.slice(0, 350))}
              rows={2}
              placeholder="Explain why the answer is correct (optional)"
              className="w-full resize-none rounded-lg border border-divider bg-transparent p-3 text-sm outline-none focus:border-text"
            />
          )}
          <div className="flex gap-2">
            {poll.length < (quiz ? 4 : 5) && (
              <button onClick={() => setPoll([...poll, ""])} className="h-9 rounded-full px-3 text-sm font-medium text-blue hover:bg-blue-hover">
                Add option
              </button>
            )}
            <button
              onClick={() => {
                setPoll(null);
                setQuiz(false);
              }}
              className="h-9 rounded-full px-3 text-sm font-medium hover:bg-hover"
            >
              {quiz ? "Remove quiz" : "Remove poll"}
            </button>
          </div>
        </div>
      )}
      {video != null && (
        <div className="mt-2 flex max-w-[560px] items-center gap-2">
          <input
            autoFocus
            value={video}
            onChange={(e) => setVideo(e.target.value)}
            placeholder="Paste a video link"
            className="h-10 flex-1 rounded-lg border border-divider bg-transparent px-3 text-sm outline-none focus:border-text"
          />
          <button aria-label="Remove video" onClick={() => setVideo(null)} className="flex size-9 items-center justify-center rounded-full hover:bg-hover">
            <Icon name="close" size={18} />
          </button>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-[#cc0000]">{error}</p>}
      <div className="mt-3 flex items-center border-t border-divider pt-3">
        <label className={`${attach} cursor-pointer ${poll || video != null ? "pointer-events-none opacity-40" : ""}`} aria-label="Add image" title="Image">
          <Icon name="image" />
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) setImage({ file, url: URL.createObjectURL(file) });
            }}
          />
        </label>
        <button
          aria-label="Add poll"
          title="Poll"
          disabled={Boolean(image || video != null)}
          onClick={() => {
            setPoll(poll ?? ["", ""]);
            setQuiz(false);
          }}
          className={attach}
        >
          <Icon name="poll" />
        </button>
        <button
          aria-label="Add quiz"
          title="Quiz"
          disabled={Boolean(image || video != null)}
          onClick={() => {
            setPoll((poll ?? ["", ""]).slice(0, 4));
            setQuiz(true);
          }}
          className={attach}
        >
          <Icon name="help" />
        </button>
        <button aria-label="Add video" title="Video" disabled={Boolean(image || poll)} onClick={() => setVideo(video ?? "")} className={attach}>
          <Icon name="yourVideos" />
        </button>
        <div className="ml-auto flex gap-2">
          {(text || image || poll || video != null) && (
            <button onClick={reset} className="h-9 rounded-full px-4 text-sm font-medium hover:bg-hover">
              Cancel
            </button>
          )}
          <button disabled={!ready || pending} onClick={post} className="h-9 rounded-full bg-blue px-4 text-sm font-medium text-white disabled:bg-chip disabled:text-muted">
            Post
          </button>
        </div>
      </div>
    </div>
  );
}
