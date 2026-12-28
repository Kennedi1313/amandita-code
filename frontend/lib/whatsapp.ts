export function whatsappNumber(value?: string | null): string {
  const phone = value?.trim() || "";
  if (!/^\+?[\d\s().-]+$/.test(phone)) return "";

  const digits = phone.replace(/\D/g, "");
  if (!phone.startsWith("+") && /^[1-9]\d{9,10}$/.test(digits)) {
    return "55" + digits;
  }
  return /^55[1-9]\d{9,10}$/.test(digits) ? digits : "";
}
