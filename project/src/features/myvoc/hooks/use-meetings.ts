'use client';

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/hooks/use-toast';
import {
  fetchMeetings,
  createMeeting,
  updateMeeting,
  completeMeeting,
  deleteMeeting,
} from '../api';
import type { VocMeetingCreate, VocMeetingUpdate, VocMeetingResult } from '../lib/types';

export const MEETINGS_KEY = ['voc-meetings'] as const;

export function useMeetings() {
  return useQuery({
    queryKey: MEETINGS_KEY,
    queryFn: fetchMeetings,
    staleTime: 30_000,
  });
}

export function useCreateMeeting() {
  const qc = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (input: VocMeetingCreate) => createMeeting(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: MEETINGS_KEY });
      toast({ title: '미팅이 등록되었습니다.' });
    },
    onError: (e: Error) =>
      toast({ title: '오류', description: e.message, variant: 'destructive' }),
  });
}

export function useUpdateMeeting() {
  const qc = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: VocMeetingUpdate }) =>
      updateMeeting(id, input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: MEETINGS_KEY });
      toast({ title: '미팅이 수정되었습니다.' });
    },
    onError: (e: Error) =>
      toast({ title: '오류', description: e.message, variant: 'destructive' }),
  });
}

export function useCompleteMeeting() {
  const qc = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: ({ id, result }: { id: string; result: VocMeetingResult }) =>
      completeMeeting(id, result),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: MEETINGS_KEY });
      toast({ title: '미팅 결과가 저장되었습니다.' });
    },
    onError: (e: Error) =>
      toast({ title: '오류', description: e.message, variant: 'destructive' }),
  });
}

export function useDeleteMeeting() {
  const qc = useQueryClient();
  const { toast } = useToast();
  return useMutation({
    mutationFn: (id: string) => deleteMeeting(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: MEETINGS_KEY });
      toast({ title: '미팅이 삭제되었습니다.' });
    },
    onError: (e: Error) =>
      toast({ title: '오류', description: e.message, variant: 'destructive' }),
  });
}
