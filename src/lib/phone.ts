const digit = (c: string) => String(c.charCodeAt(0) & 0xf);

/** Persian (۰-۹) and Arabic (٠-٩) digits to Latin. */
export const latinDigits = (text: string) => text.replace(/[۰-۹٠-٩]/g, digit);

/** Any usual way of writing an Iranian mobile number to 09xxxxxxxxx, or null. */
export function normalizePhone(input: string): string | null {
  const digits = latinDigits(input).replace(/[\s\-().\u200c\u200e\u200f]/g, "");
  const match = /^(?:\+98|0098|98|0)?(9\d{9})$/.exec(digits);
  return match ? `0${match[1]}` : null;
}
