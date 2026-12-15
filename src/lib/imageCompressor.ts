/**
 * Comprime y redimensiona imágenes del celular a formato WebP ligero en el navegador
 * antes de subir a Supabase Storage o guardar en vista previa local (protege el Free Tier de 1 GB).
 */
export interface CompressedImageResult {
  dataUrl: string;
  originalBytes: number;
  compressedBytes: number;
  width: number;
  height: number;
}

export async function compressImageToWebP(
  file: File,
  maxDimension = 1200,
  quality = 0.82,
): Promise<CompressedImageResult> {
  const originalBytes = file.size;

  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
      el.src = imgUrl;
    });

    let { width, height } = img;
    if (width > maxDimension || height > maxDimension) {
      if (width >= height) {
        height = Math.round((height * maxDimension) / width);
        width = maxDimension;
      } else {
        width = Math.round((width * maxDimension) / height);
        height = maxDimension;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas no disponible en este navegador.');
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/webp', quality);
    // Estimación del peso en bytes del DataURL base64
    const base64Length = dataUrl.split(',')[1]?.length ?? 0;
    const compressedBytes = Math.round((base64Length * 3) / 4);

    return { dataUrl, originalBytes, compressedBytes, width, height };
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
