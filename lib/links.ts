export const videoIdFrom = (text: string) =>
  text.trim().match(/^[\w-]{11}$/)?.[0] ?? text.match(/(?:[?&]v=|youtu\.be\/|\/(?:shorts|embed|live|v)\/)([\w-]{11})(?![\w-])/)?.[1] ?? null;
