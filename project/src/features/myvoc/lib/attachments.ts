'use client';

export const ATTACH_BUCKET = 'voc-attachments';

export const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB

export const ALLOWED_MIME = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
]);

export const ALLOWED_ACCEPT = [
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.sldh',
].join(',');

export function validateFile(file: File): string | null {
  if (file.size > MAX_FILE_SIZE) return `${file.name}: 파일 크기는 20MB 이하여야 합니다.`;
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'sldh') return null; // SLDH 는 MIME 체크 생략
  if (!ALLOWED_MIME.has(file.type)) return `${file.name}: 지원하지 않는 파일 형식입니다.`;
  return null;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function publicUrl(supabaseUrl: string, path: string): string {
  return `${supabaseUrl}/storage/v1/object/public/${ATTACH_BUCKET}/${path}`;
}
