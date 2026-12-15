const MOJIBAKE_PATTERN = /(?:Ã[\u0080-\u00BF]|Â[\u0080-\u00BF])/;

/**
 * Repara cadenas UTF-8 que fueron doblemente codificadas como Latin-1/Windows-1252
 * (ej. "jamÃ³n" -> "jamón", "AÃ±o" -> "Año", "Â·" -> "·").
 * Si la cadena ya está en UTF-8 válido o contiene caracteres > 255, la devuelve intacta.
 */
export function fixMojibake(input: string): string {
  if (!input || !MOJIBAKE_PATTERN.test(input)) return input;
  try {
    const bytes = new Uint8Array(input.length);
    for (let i = 0; i < input.length; i++) {
      const code = input.charCodeAt(i);
      if (code > 0xff) return input;
      bytes[i] = code;
    }
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return input;
  }
}

export function fixMojibakeDeep<T>(value: T): T {
  if (typeof value === 'string') {
    return fixMojibake(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => fixMojibakeDeep(item)) as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = fixMojibakeDeep(v);
    }
    return out as T;
  }
  return value;
}
