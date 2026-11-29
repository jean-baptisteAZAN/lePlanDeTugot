import { ImageManipulator, type ImageRef, SaveFormat } from 'expo-image-manipulator';

import { MAX_PHOTO_BASE64_LENGTH } from '@/features/photos/types';

export type CompressedPhoto = {
  data: string;
  width: number;
  height: number;
};

/** Tried in order until the base64 output fits under the Firestore cap. */
const ATTEMPTS: readonly { maxSide: number; quality: number }[] = [
  { maxSide: 1280, quality: 0.6 },
  { maxSide: 1024, quality: 0.5 },
  { maxSide: 800, quality: 0.45 },
  { maxSide: 640, quality: 0.4 },
];

async function encode(source: ImageRef, maxSide: number, quality: number): Promise<CompressedPhoto | null> {
  const longest = Math.max(source.width, source.height);
  const context = ImageManipulator.manipulate(source);
  if (longest > maxSide) {
    context.resize(source.width >= source.height ? { width: maxSide } : { height: maxSide });
  }
  const rendered = await context.renderAsync();
  try {
    const result = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: quality, base64: true });
    if (!result.base64) return null;
    return { data: result.base64, width: result.width, height: result.height };
  } finally {
    rendered.release();
    context.release();
  }
}

/** Resizes + JPEG-compresses a local image into a base64 string small enough for a Firestore doc. */
export async function compressPhoto(uri: string): Promise<CompressedPhoto> {
  const loader = ImageManipulator.manipulate(uri);
  const source = await loader.renderAsync();
  try {
    for (const { maxSide, quality } of ATTEMPTS) {
      const photo = await encode(source, maxSide, quality);
      if (photo && photo.data.length > 0 && photo.data.length <= MAX_PHOTO_BASE64_LENGTH) {
        return photo;
      }
    }
    throw new Error('Photo too large after compression');
  } finally {
    source.release();
    loader.release();
  }
}
