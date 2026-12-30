import { toast } from "@/components/Toast";
import { queueVideo } from "@/lib/actions/watch";
import { playerStore, playInMini, type PlayerVideo, type QueueItem, setQueue } from "./store";

type Navigate = (href: string) => void;

const loaded = new Map<string, PlayerVideo>();

const itemFor = (v: PlayerVideo): QueueItem => ({ id: v.id, title: v.title, channel: v.channel.name, thumbnail: v.poster, duration: v.duration, live: Boolean(v.live) });

export const queueIndex = () => {
  const { queue, video } = playerStore.get();
  return queue.findIndex((q) => q.id === video?.id);
};

async function load(id: string) {
  const cached = loaded.get(id);
  if (cached) return cached;
  const data = await queueVideo(id);
  if (data) loaded.set(id, data.player);
  return data?.player ?? null;
}

export async function enqueue(id: string) {
  if (playerStore.get().queue.some((q) => q.id === id)) return;
  const data = await queueVideo(id);
  if (!data) return toast("This video can't be added to the queue");
  loaded.set(id, data.player);
  const { video, queue } = playerStore.get();
  if (!video) {
    setQueue([data.item]);
    playInMini(data.player);
    return;
  }
  setQueue([...(queue.length ? queue : [itemFor(video)]), data.item]);
  toast("Added to queue");
}

export function clearQueue() {
  const n = playerStore.get().queue.length;
  setQueue([]);
  toast(n === 1 ? "1 video in the queue removed" : `${n} videos in the queue removed`);
}

export async function playQueued(id: string, navigate: Navigate) {
  if (playerStore.get().slot) return navigate(`/watch?v=${id}`);
  const player = await load(id);
  if (player) playInMini(player);
}

export function stepQueue(dir: 1 | -1, navigate: Navigate) {
  const target = playerStore.get().queue[queueIndex() + dir];
  if (!target) return false;
  void playQueued(target.id, navigate);
  return true;
}

export function removeQueued(id: string) {
  setQueue(playerStore.get().queue.filter((q) => q.id !== id));
}
