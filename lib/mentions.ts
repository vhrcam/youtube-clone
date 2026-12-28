export const handlesIn = (text: string) => [...new Set([...text.matchAll(/(?<![\w/])@([\w.-]{3,30})/g)].map((m) => m[1].replace(/[.-]+$/, "").toLowerCase()))].slice(0, 10);
