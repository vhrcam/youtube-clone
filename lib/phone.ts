export function normalizePhone(text: string) {
  const digits = text.replace(/\D/g, "");
  if (/[a-z@]/i.test(text) || digits.length < 7 || digits.length > 15) return null;
  return `+${digits.length === 10 ? `1${digits}` : digits}`;
}

export const formatPhone = (phone: string) => phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");

export const maskPhone = (phone: string) => formatPhone(phone).replace(/\d(?=(?:\D*\d){2})/g, "•");

export function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  const shown = name.slice(0, Math.min(2, name.length - 1));
  return `${shown}${"•".repeat(name.length - shown.length)}@${domain}`;
}
