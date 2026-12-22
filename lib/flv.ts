export const AUDIO = 8;
export const VIDEO = 9;

export type Tag = { type: number; time: number; data: Buffer };

export const flvHeader = (audio: boolean) => Buffer.from([0x46, 0x4c, 0x56, 1, audio ? 5 : 1, 0, 0, 0, 9, 0, 0, 0, 0]);

export function flvTag({ type, time, data }: Tag) {
  const out = Buffer.alloc(15 + data.length);
  out[0] = type;
  out.writeUIntBE(data.length, 1, 3);
  out.writeUIntBE(time & 0xffffff, 4, 3);
  out[7] = (time >>> 24) & 0xff;
  data.copy(out, 11);
  out.writeUInt32BE(11 + data.length, 11 + data.length);
  return out;
}

const VIDEO_CODECS: Record<string, string> = { 7: "H.264", 12: "HEVC", avc1: "H.264", hvc1: "HEVC", av01: "AV1", vp09: "VP9" };
const AUDIO_CODECS: Record<string, string> = { 2: "MP3", 10: "AAC", 14: "MP3", mp4a: "AAC", ".mp3": "MP3", Opus: "Opus", fLaC: "FLAC", "ac-3": "AC-3", "ec-3": "E-AC-3" };

const fourCc = (data: Buffer) => data.toString("latin1", 1, 5);

export function readTag({ type, data }: Tag): { config: boolean; key: boolean; codec: string } {
  if (data.length < 2) return { config: false, key: false, codec: "" };
  if (type === VIDEO) {
    const enhanced = Boolean(data[0] & 0x80);
    const id = enhanced ? fourCc(data) : String(data[0] & 15);
    return {
      config: enhanced ? (data[0] & 15) === 0 : (id === "7" || id === "12") && data[1] === 0,
      key: ((data[0] >> 4) & 7) === 1,
      codec: VIDEO_CODECS[id] ?? "",
    };
  }
  const format = data[0] >> 4;
  const id = format === 9 ? fourCc(data) : String(format);
  return { config: format === 9 ? (data[0] & 15) === 0 : format === 10 && data[1] === 0, key: false, codec: AUDIO_CODECS[id] ?? "" };
}
