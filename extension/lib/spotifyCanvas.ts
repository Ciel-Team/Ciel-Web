// Spotify's canvaz-cache uses a protobuf message containing a track URI.
function varint(value: number): number[] {
  const bytes: number[] = [];
  while (value > 127) { bytes.push((value & 127) | 128); value >>>= 7; }
  return [...bytes, value];
}

export function canvasRequest(uri: string): Uint8Array<ArrayBuffer> {
  const text = [...new TextEncoder().encode(uri)];
  const track = [10, ...varint(text.length), ...text];
  return new Uint8Array([10, ...varint(track.length), ...track]);
}

type Field = { number: number; data: Uint8Array };
function fields(bytes: Uint8Array): Field[] {
  let pos = 0;
  const read = () => {
    let value = 0;
    for (let shift = 0; shift < 35 && pos < bytes.length; shift += 7) {
      const byte = bytes[pos++]!;
      value += (byte & 127) * 2 ** shift;
      if (!(byte & 128)) return value;
    }
    throw new Error('Invalid protobuf');
  };
  const result: Field[] = [];
  while (pos < bytes.length) {
    const tag = read(), wire = tag & 7;
    if (!tag) throw new Error('Invalid protobuf tag');
    if (wire === 2) {
      const length = read();
      if (length > bytes.length - pos) throw new Error('Invalid protobuf length');
      result.push({ number: tag >>> 3, data: bytes.subarray(pos, pos + length) });
      pos += length;
    } else if (wire === 0) read();
    else if (wire === 1 || wire === 5) {
      pos += wire === 1 ? 8 : 4;
      if (pos > bytes.length) throw new Error('Invalid protobuf length');
    } else throw new Error('Unsupported protobuf wire type');
  }
  return result;
}

export function canvasResponse(bytes: Uint8Array, uri: string): string | null {
  const decode = new TextDecoder();
  try {
    const hits = fields(bytes).filter((f) => f.number === 1).map((f) => {
      const parts = fields(f.data);
      return {
        url: parts.find((p) => p.number === 2),
        uri: parts.find((p) => p.number === 5),
      };
    });
    for (const hit of hits) {
      if (!hit.url || (hit.uri && decode.decode(hit.uri.data) !== uri)) continue;
      const url = decode.decode(hit.url.data);
      if (/^https:\/\/[^\s]+\.mp4(?:[?#]|$)/i.test(url)) return url;
    }
  } catch { /* Malformed responses contain no usable canvas. */ }
  return null;
}
