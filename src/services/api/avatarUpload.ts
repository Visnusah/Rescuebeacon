import { createAppError, type AppError } from '@/core/errors/AppError';
import { err, ok, type Result } from '@/core/result/Result';
import type { AvatarPhoto, User } from '@/domain/entities';
import { apiRequest } from './apiClient';
import { base64ToBytes } from './base64';

const UPLOAD_TIMEOUT_MS = 45_000;

interface PresignResponse {
  readonly upload: { readonly uploadUrl: string; readonly key: string; readonly contentType: string };
}

function offline(cause?: unknown): AppError {
  return createAppError(
    'NETWORK_UNAVAILABLE',
    'The photo didn’t upload. Check your signal and try again.',
    { cause }
  );
}

async function putPhoto(
  upload: PresignResponse['upload'],
  photo: AvatarPhoto
): Promise<Result<void, AppError>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);
  try {
    const res = await fetch(upload.uploadUrl, {
      method: 'PUT',
      headers: { 'Content-Type': upload.contentType },
      body: base64ToBytes(photo.base64),
      signal: controller.signal,
    });
    if (res.ok) return ok(undefined);
    return err(
      createAppError('UNEXPECTED_ERROR', `Photo storage refused the upload (${res.status}). Try again.`)
    );
  } catch (cause) {
    return err(offline(cause));
  } finally {
    clearTimeout(timer);
  }
}

/** Phone → R2 with a short-lived signed URL, then the API points the profile at it. */
export async function saveAvatar(
  idToken: string,
  photo: AvatarPhoto | null
): Promise<Result<User, AppError>> {
  let key: string | null = null;
  if (photo) {
    const signed = await apiRequest<PresignResponse>('/v1/uploads/presign', {
      method: 'POST',
      idToken,
      body: { kind: 'avatar', contentType: 'image/jpeg' },
    });
    if (!signed.ok) return signed.error.code === 'NETWORK_UNAVAILABLE' ? err(offline()) : signed;
    const uploaded = await putPhoto(signed.value.upload, photo);
    if (!uploaded.ok) return uploaded;
    key = signed.value.upload.key;
  }
  const res = await apiRequest<{ user: User }>('/v1/me/avatar', {
    method: 'PATCH',
    idToken,
    body: { key },
  });
  if (!res.ok) return res.error.code === 'NETWORK_UNAVAILABLE' ? err(offline()) : res;
  return ok(res.value.user);
}
