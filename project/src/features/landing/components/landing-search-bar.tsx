'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Search, Mic, MicOff } from 'lucide-react';
import { cn } from '@/lib/utils';

// 최소 SpeechRecognition 타입 (브라우저 표준에 lib 정의가 없음)
type SpeechRecognitionResultLike = { 0: { transcript: string }; isFinal?: boolean };
type SpeechRecognitionEventLike = { results: ArrayLike<SpeechRecognitionResultLike> };
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SRConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognition(): SRConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SRConstructor;
    webkitSpeechRecognition?: SRConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function LandingSearchBar() {
  const router = useRouter();
  const [value, setValue] = useState('');
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  useEffect(() => {
    const SR = getSpeechRecognition();
    if (!SR) return;
    setSupported(true);
    const rec = new SR();
    rec.lang = 'ko-KR';
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (event) => {
      let transcript = '';
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setValue(transcript);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    recognitionRef.current = rec;
    return () => {
      try {
        rec.stop();
      } catch {
        /* ignore */
      }
    };
  }, []);

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = value.trim();
    router.push(q ? `/aichat?q=${encodeURIComponent(q)}` : '/aichat');
  };

  const toggleVoice = () => {
    const rec = recognitionRef.current;
    if (!rec) return;
    if (listening) {
      rec.stop();
      return;
    }
    setValue('');
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  return (
    <motion.form
      onSubmit={onSubmit}
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="w-full max-w-2xl"
      role="search"
    >
      <label className="sr-only" htmlFor="landing-search">
        AI Chat 검색
      </label>
      <div className="group relative flex items-center rounded-full border border-outline-variant/40 bg-card shadow-[0_2px_12px_rgba(0,0,0,0.04)] transition-all duration-200 focus-within:border-primary/40 focus-within:shadow-[0_4px_24px_rgba(95,58,221,0.12)] hover:shadow-[0_4px_18px_rgba(0,0,0,0.06)]">
        <Search
          aria-hidden
          className="ml-5 h-4 w-4 shrink-0 text-muted-foreground transition-colors group-focus-within:text-primary"
        />
        <input
          id="landing-search"
          type="search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Ask anything — internal documents, equipment data, KPIs..."
          className="h-12 flex-1 bg-transparent px-4 text-sm text-foreground placeholder:text-muted-foreground/70 outline-none"
          autoComplete="off"
        />

        {supported && (
          <button
            type="button"
            onClick={toggleVoice}
            aria-label={listening ? '음성 입력 중지' : '음성으로 검색'}
            title={listening ? '음성 입력 중지' : '음성으로 검색'}
            className={cn(
              'mr-1.5 flex h-9 w-9 items-center justify-center rounded-full transition-colors',
              listening
                ? 'bg-destructive/10 text-destructive'
                : 'text-muted-foreground hover:bg-surface-container-low hover:text-primary',
            )}
          >
            {listening ? (
              <MicOff className="h-4 w-4 animate-pulse" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </button>
        )}

        <button
          type="submit"
          className="mr-2 inline-flex h-9 items-center justify-center rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:opacity-50"
        >
          myBOT
        </button>
      </div>

      {listening && (
        <p className="mt-2 text-center text-[0.7rem] text-muted-foreground" role="status">
          듣는 중... 마이크에 말씀해주세요.
        </p>
      )}
    </motion.form>
  );
}
