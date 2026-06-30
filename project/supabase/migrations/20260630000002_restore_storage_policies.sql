-- ============================================================
-- voc-attachments Storage 정책 복구
-- 20260629 schema_split 이후 storage.objects 정책이 소실됨 → 재생성
-- ============================================================

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
    AND policyname = 'voc-attachments public read'
  ) THEN
    CREATE POLICY "voc-attachments public read"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'voc-attachments');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
    AND policyname = 'voc-attachments anon upload'
  ) THEN
    CREATE POLICY "voc-attachments anon upload"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'voc-attachments');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
    AND policyname = 'voc-attachments anon delete'
  ) THEN
    CREATE POLICY "voc-attachments anon delete"
    ON storage.objects FOR DELETE
    USING (bucket_id = 'voc-attachments');
  END IF;
END $$;
