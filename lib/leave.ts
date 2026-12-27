export const leave = (url: string, event: string) => `/redirect?${new URLSearchParams({ event, q: url })}`;

export const destination = (q: unknown) => (typeof q === "string" ? URL.parse(/^https?:\/\//i.test(q) ? q : `http://${q}`) : null);
