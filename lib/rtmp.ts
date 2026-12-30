import "server-only";
import { randomBytes } from "node:crypto";
import { createServer, type Server, type Socket } from "node:net";
import { AUDIO, type Tag, VIDEO } from "./flv";

export const RTMP_PORT = Number(process.env.RTMP_PORT) || 1935;
export const RTMP_APP = "live2";

export type Metadata = Record<string, unknown>;
export type Publisher = { metadata(data: Metadata): void; media(tag: Tag): void; closed(): void };
export type Accept = (key: string, disconnect: () => void) => Promise<Publisher | null>;

type Amf = number | boolean | string | null | Amf[] | { [key: string]: Amf };
type Chunk = { type: number; length: number; time: number; field: number; extended: boolean; got: number; parts: Buffer[] };

const HANDSHAKE = 1536;
const CHUNK_SIZE = 4096;
const WINDOW = 5_000_000;
const MAX_MESSAGE = 16 * 1024 * 1024;
const HEADER_BYTES = [11, 7, 3, 0];

function text(value: string) {
  const body = Buffer.from(value);
  const out = Buffer.alloc(2 + body.length);
  out.writeUInt16BE(body.length);
  body.copy(out, 2);
  return out;
}

function encode(value: Amf): Buffer {
  if (typeof value === "number") {
    const out = Buffer.alloc(9);
    out.writeDoubleBE(value, 1);
    return out;
  }
  if (typeof value === "boolean") return Buffer.from([1, value ? 1 : 0]);
  if (typeof value === "string") return Buffer.concat([Buffer.from([2]), text(value)]);
  if (value === null || Array.isArray(value)) return Buffer.from([5]);
  return Buffer.concat([Buffer.from([3]), ...Object.entries(value).flatMap(([key, v]) => [text(key), encode(v)]), Buffer.from([0, 0, 9])]);
}

function decode(data: Buffer): Amf[] {
  let at = 0;
  const string = (size: 2 | 4) => {
    const length = data.readUIntBE(at, size);
    at += size + length;
    return data.toString("utf8", at - length, at);
  };
  const fields = () => {
    const out: { [key: string]: Amf } = {};
    while (at < data.length) {
      const key = string(2);
      if (!key && data[at] === 9) {
        at++;
        break;
      }
      out[key] = value();
    }
    return out;
  };
  const value = (): Amf => {
    const kind = data[at++];
    if (kind === 0) return data.readDoubleBE((at += 8) - 8);
    if (kind === 1) return data[at++] !== 0;
    if (kind === 2) return string(2);
    if (kind === 3) return fields();
    if (kind === 5 || kind === 6) return null;
    if (kind === 8) {
      at += 4;
      return fields();
    }
    if (kind === 10) {
      const length = data.readUInt32BE((at += 4) - 4);
      if (length > data.length) throw new Error("Bad array");
      return Array.from({ length }, value);
    }
    if (kind === 11) return data.readDoubleBE((at += 10) - 10);
    if (kind === 12) return string(4);
    throw new Error(`Unknown AMF type ${kind}`);
  };
  const out: Amf[] = [];
  while (at < data.length) out.push(value());
  return out;
}

const isObject = (value: Amf | undefined): value is { [key: string]: Amf } => typeof value === "object" && value !== null && !Array.isArray(value);

class Connection {
  private buffer: Buffer = Buffer.alloc(0);
  private stage: "hello" | "echo" | "chunks" = "hello";
  private chunks = new Map<number, Chunk>();
  private chunkSize = 128;
  private window = WINDOW;
  private received = 0;
  private acknowledged = 0;
  private publisher: Publisher | null = null;
  private asked = false;
  private over = false;

  constructor(
    private socket: Socket,
    private accept: Accept,
  ) {
    socket.setNoDelay(true);
    socket.setTimeout(30_000, () => socket.destroy());
    socket.on("data", (data) => this.read(data));
    socket.on("error", () => socket.destroy());
    socket.on("close", () => this.finish());
  }

  private finish() {
    this.over = true;
    this.publisher?.closed();
    this.publisher = null;
  }

  private read(data: Buffer) {
    this.received += data.length;
    this.buffer = this.buffer.length ? Buffer.concat([this.buffer, data]) : data;
    try {
      while (!this.over && this.step());
    } catch {
      this.socket.destroy();
    }
    if (this.stage === "chunks" && this.received - this.acknowledged >= this.window / 2) {
      this.acknowledged = this.received;
      const body = Buffer.alloc(4);
      body.writeUInt32BE(this.received % 2 ** 32);
      this.send(2, 3, 0, body);
    }
  }

  private step() {
    if (this.stage === "chunks") return this.chunk();
    const size = this.stage === "hello" ? HANDSHAKE + 1 : HANDSHAKE;
    if (this.buffer.length < size) return false;
    if (this.stage === "hello") {
      if (this.buffer[0] !== 3) throw new Error("Not RTMP");
      const echo = this.buffer.subarray(1, size);
      this.socket.write(Buffer.concat([Buffer.from([3]), Buffer.alloc(8), randomBytes(HANDSHAKE - 8), echo]));
      this.stage = "echo";
    } else this.stage = "chunks";
    this.buffer = this.buffer.subarray(size);
    return true;
  }

  private chunk() {
    const b = this.buffer;
    if (!b.length) return false;
    const format = b[0] >> 6;
    let id = b[0] & 63;
    let at = id > 1 ? 1 : id + 2;
    if (b.length < at + HEADER_BYTES[format]) return false;
    if (id === 0) id = 64 + b[1];
    else if (id === 1) id = 64 + b[1] + b[2] * 256;

    const last = this.chunks.get(id);
    if (!last && format > 1) throw new Error("Chunk without a header");
    const next: Chunk = last && format === 3 ? { ...last } : { type: last?.type ?? 0, length: last?.length ?? 0, time: last?.time ?? 0, field: 0, extended: false, got: 0, parts: [] };
    if (format < 3) next.field = b.readUIntBE(at, 3);
    if (format < 2) {
      next.length = b.readUIntBE(at + 3, 3);
      next.type = b[at + 6];
    }
    at += HEADER_BYTES[format];
    if (format < 3) next.extended = next.field === 0xffffff;
    if (next.extended) {
      if (b.length < at + 4) return false;
      const full = b.readUInt32BE(at);
      if (format < 3) next.field = full;
      if (full === next.field) at += 4;
    }
    if (next.length > MAX_MESSAGE) throw new Error("Message too large");
    if (!next.got) next.time = (format === 0 ? next.field : next.time + next.field) >>> 0;
    const size = Math.min(this.chunkSize, next.length - next.got);
    if (b.length < at + size) return false;

    next.parts = [...next.parts, b.subarray(at, at + size)];
    next.got += size;
    this.buffer = b.subarray(at + size);
    const done = next.got >= next.length;
    const body = done ? Buffer.concat(next.parts) : null;
    this.chunks.set(id, done ? { ...next, got: 0, parts: [] } : next);
    if (body) this.message(next.type, next.time, body);
    return true;
  }

  private message(type: number, time: number, data: Buffer) {
    if (type === AUDIO || type === VIDEO) this.publisher?.media({ type, time, data });
    else if (type === 1) this.chunkSize = Math.min(Math.max(1, data.readUInt32BE(0) & 0x7fffffff), MAX_MESSAGE);
    else if (type === 2) this.chunks.delete(data.readUInt32BE(0));
    else if (type === 4 && data.readUInt16BE(0) === 6) this.send(2, 4, 0, Buffer.concat([Buffer.from([0, 7]), data.subarray(2, 6)]));
    else if (type === 5) this.window = Math.max(1, data.readUInt32BE(0));
    else if (type === 15 || type === 18) this.data(decode(type === 15 ? data.subarray(1) : data));
    else if (type === 17 || type === 20) this.command(decode(type === 17 ? data.subarray(1) : data));
    else if (type === 22) this.aggregate(time, data);
  }

  private aggregate(time: number, data: Buffer) {
    let first: number | null = null;
    for (let at = 0; at + 11 <= data.length; ) {
      const size = data.readUIntBE(at + 1, 3);
      const stamp = (data.readUIntBE(at + 4, 3) | (data[at + 7] << 24)) >>> 0;
      first ??= stamp;
      this.message(data[at], (time + stamp - first) >>> 0, Buffer.from(data.subarray(at + 11, at + 11 + size)));
      at += 15 + size;
    }
  }

  private data(values: Amf[]) {
    if (values[0] === "@setDataFrame") values.shift();
    if (values[0] === "onMetaData" && isObject(values[1])) this.publisher?.metadata(values[1]);
  }

  private command([name, id, info, ...args]: Amf[]) {
    if (name === "connect") {
      const app = isObject(info) ? String(info.app ?? "").split("?")[0].replace(/\/+$/, "") : "";
      if (app !== RTMP_APP) return this.socket.destroy();
      const size = Buffer.alloc(4);
      size.writeUInt32BE(CHUNK_SIZE);
      const window = Buffer.alloc(5);
      window.writeUInt32BE(WINDOW);
      window[4] = 2;
      this.send(2, 1, 0, size);
      this.send(2, 5, 0, window.subarray(0, 4));
      this.send(2, 6, 0, window);
      this.reply("_result", id, { fmsVer: "FMS/3,5,7,7009", capabilities: 31, mode: 1 }, { level: "status", code: "NetConnection.Connect.Success", description: "Connection succeeded.", objectEncoding: 0 });
    } else if (name === "createStream") this.reply("_result", id, null, 1);
    else if (name === "publish") this.publish(String(args[0] ?? "").split("?")[0]);
    else if (name === "FCUnpublish" || name === "deleteStream" || name === "closeStream") {
      this.finish();
      this.socket.end();
    }
  }

  private async publish(key: string) {
    if (this.asked) return;
    this.asked = true;
    const publisher = await this.accept(key, () => this.socket.destroy()).catch(() => null);
    if (this.over) return publisher?.closed();
    if (!publisher) {
      this.status("error", "NetStream.Publish.BadName", "This stream key isn't valid.");
      return void this.socket.end();
    }
    this.publisher = publisher;
    this.send(2, 4, 0, Buffer.from([0, 0, 0, 0, 0, 1]));
    this.status("status", "NetStream.Publish.Start", "Publishing started.");
  }

  private status(level: string, code: string, description: string) {
    this.send(5, 20, 1, Buffer.concat(["onStatus", 0, null, { level, code, description }].map(encode)));
  }

  private reply(...values: Amf[]) {
    this.send(3, 20, 0, Buffer.concat(values.map(encode)));
  }

  private send(chunk: number, type: number, stream: number, body: Buffer) {
    const head = Buffer.alloc(12);
    head[0] = chunk;
    head.writeUIntBE(body.length, 4, 3);
    head[7] = type;
    head.writeUInt32LE(stream, 8);
    if (this.socket.writable) this.socket.write(Buffer.concat([head, body]));
  }
}

const g = globalThis as typeof globalThis & { __ytRtmp?: Server };

export function startRtmp(accept: Accept) {
  if (g.__ytRtmp) return;
  const server = createServer((socket) => new Connection(socket, accept));
  server.on("error", (e) => {
    console.error(`Streaming from an encoder is off: ${e.message}`);
    g.__ytRtmp = undefined;
  });
  server.listen(RTMP_PORT);
  g.__ytRtmp = server;
}

export const stopRtmp = () => g.__ytRtmp?.close();

export const rtmpRunning = () => Boolean(g.__ytRtmp?.listening);
