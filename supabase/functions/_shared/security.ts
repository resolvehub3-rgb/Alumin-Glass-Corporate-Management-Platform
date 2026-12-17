export async function sha256Hex(input: string): Promise<string> {
  const pepper = Deno.env.get('TOKEN_HMAC_SECRET') || '';
  const data = new TextEncoder().encode(`${pepper}:${input}`);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateRandomToken(byteLength = 32): string {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateNumericOtp(digits = 6): string {
  const max = 10 ** digits;
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(arr[0] % max).padStart(digits, '0');
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[^0-9+]/g, '');
}

export function interpolateTemplate(
  template: string,
  variables: Record<string, string | null | undefined>,
): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const val = variables[key];
    return val !== undefined && val !== null ? String(val) : '';
  });
}
