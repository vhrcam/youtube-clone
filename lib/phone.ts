export function normalizePhone(text: string) {
  const digits = text.replace(/\D/g, "");
  if (/[a-z@]/i.test(text) || digits.length < 7 || digits.length > 15) return null;
  return `+${digits.length === 10 ? `1${digits}` : digits}`;
}

const DIAL = new Map("AF93 AX358 AL355 DZ213 AS1 AD376 AO244 AI1 AG1 AR54 AM374 AW297 AU61 AT43 AZ994 BS1 BH973 BD880 BB1 BY375 BE32 BZ501 BJ229 BM1 BT975 BO591 BA387 BW267 BR55 BN673 BG359 BF226 BI257 KH855 CM237 CA1 CV238 KY1 CF236 TD235 CL56 CN86 CO57 KM269 CG242 CD243 CR506 CI225 HR385 CU53 CY357 CZ420 DK45 DJ253 DM1 DO1 EC593 EG20 SV503 GQ240 ER291 EE372 SZ268 ET251 FJ679 FI358 FR33 GA241 GM220 GE995 DE49 GH233 GR30 GD1 GU1 GT502 GN224 GW245 GY592 HT509 HN504 HK852 HU36 IS354 IN91 ID62 IR98 IQ964 IE353 IL972 IT39 JM1 JP81 JO962 KZ7 KE254 KI686 KW965 KG996 LA856 LV371 LB961 LS266 LR231 LY218 LI423 LT370 LU352 MO853 MG261 MW265 MY60 MV960 ML223 MT356 MH692 MR222 MU230 MX52 FM691 MD373 MC377 MN976 ME382 MA212 MZ258 MM95 NA264 NR674 NP977 NL31 NZ64 NI505 NE227 NG234 MK389 NO47 OM968 PK92 PW680 PS970 PA507 PG675 PY595 PE51 PH63 PL48 PT351 PR1 QA974 RO40 RU7 RW250 KN1 LC1 VC1 WS685 SM378 ST239 SA966 SN221 RS381 SC248 SL232 SG65 SK421 SI386 SB677 SO252 ZA27 KR82 SS211 ES34 LK94 SD249 SR597 SE46 CH41 SY963 TW886 TJ992 TZ255 TH66 TL670 TG228 TO676 TT1 TN216 TR90 TM993 TV688 UG256 UA380 AE971 GB44 US1 UY598 UZ998 VU678 VE58 VN84 YE967 ZM260 ZW263".split(" ").map((c) => [c.slice(0, 2), c.slice(2)]));
const ZERO_STAYS = ["IT", "SM", "CI", "CG", "GA"];

export function fullPhone(country: string, text: string) {
  const digits = text.replace(/\D/g, "");
  const dial = DIAL.get(country);
  if (!dial || /[a-z@]/i.test(text)) return null;
  const local = ZERO_STAYS.includes(country) ? digits : dial === "1" ? digits.replace(/^1(?=\d{10}$)/, "") : digits.replace(/^0+/, "");
  const full = text.trim().startsWith("+") ? digits : dial + local;
  return /^(1\d{10}|[2-9]\d{7,14})$/.test(full) ? `+${full}` : null;
}

export const formatPhone = (phone: string) => phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");

export const maskPhone = (phone: string) => formatPhone(phone).replace(/\d(?=(?:\D*\d){2})/g, "•");

export function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  const shown = name.slice(0, Math.min(2, name.length - 1));
  return `${shown}${"•".repeat(name.length - shown.length)}@${domain}`;
}
