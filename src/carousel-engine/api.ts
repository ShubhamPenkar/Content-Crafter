import type { SlideViewProps } from './SlideView';

export interface PhotoResult {
  id: number;
  thumbnail: string;
  credit: string;
  creditUrl: string;
}

async function call(url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, init).catch(() => {
    throw new Error('The app is not responding. Check that it is still running.');
  });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? `Something went wrong (${res.status})`);
  return res;
}
const post = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

/** Turns any picture into a JPEG no longer than 2400 px, which also keeps uploads small. */
async function toJpeg(file: Blob): Promise<{ blob: Blob; width: number; height: number }> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error('That file could not be read as a picture. Try a JPG or PNG.');
  });
  const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('That picture could not be converted.'))), 'image/jpeg', 0.92));
  return { blob, width: canvas.width, height: canvas.height };
}

export const carouselApi = {
  render: async (props: SlideViewProps) => (await call('/api/carousels/slide', post(props))).blob(),
  searchPhotos: async (q: string): Promise<PhotoResult[]> => (await call(`/api/photos?q=${encodeURIComponent(q)}`)).json(),
  usePhoto: async (q: string, id: number): Promise<string> => (await (await call('/api/photos/use', post({ q, id }))).json()).url,
  upload: async (file: Blob): Promise<string> => {
    const { blob } = await toJpeg(file);
    return (await (await call('/api/photos', { method: 'PUT', headers: { 'content-type': 'application/octet-stream' }, body: blob })).json()).url;
  },
};

export function saveFile(data: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(data);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}

/** One picture per page, which is what LinkedIn needs for a document post. */
export async function toPdf(images: Blob[]): Promise<Blob> {
  const parts: Uint8Array[] = [];
  const offsets: number[] = [];
  let size = 0;
  const push = (p: Uint8Array | string) => {
    const bytes = typeof p === 'string' ? new TextEncoder().encode(p) : p;
    parts.push(bytes);
    size += bytes.length;
  };
  const object = (n: number, ...body: (Uint8Array | string)[]) => {
    offsets[n] = size;
    [`${n} 0 obj\n`, ...body, '\nendobj\n'].forEach(push);
  };
  push('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${images.length} /Kids [${images.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  for (const [i, png] of images.entries()) {
    const { blob, width: w, height: h } = await toJpeg(png);
    const jpeg = new Uint8Array(await blob.arrayBuffer());
    const draw = `q ${w} 0 0 ${h} 0 0 cm /I Do Q`;
    const n = 3 + i * 3;
    object(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /I ${n + 1} 0 R >> >> /Contents ${n + 2} 0 R >>`);
    object(n + 1, `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, jpeg, '\nendstream');
    object(n + 2, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
  }
  const xref = size;
  const table = offsets.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
  push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n${table}trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}
