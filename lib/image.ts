const MAX_DIMENSION = 1600;
/** Must stay within the limit in app/actions/vision.ts */
const MAX_BASE64_LENGTH = 3 * 1024 * 1024;

/**
 * Shrinks a photo in the browser and returns base64 JPEG data. Phone photos are
 * far larger than a server action accepts, and the model doesn't need full size.
 */
export async function imageToJpegBase64(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available');
  ctx.fillStyle = '#ffffff'; // JPEG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (const quality of [0.85, 0.6, 0.4]) {
    const data = canvas.toDataURL('image/jpeg', quality).split(',')[1];
    if (data.length <= MAX_BASE64_LENGTH) return data;
  }
  throw new Error('Image is too large');
}
