'use client';

import * as React from 'react';
import { forwardRef, useRef, type ChangeEvent, type CompositionEvent } from 'react';
import { Input, type InputProps } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

type TextareaProps = React.ComponentProps<'textarea'>;

/**
 * 한글 IME 조합 중 onChange 중복 발화를 방지하는 Input 래퍼.
 * react-hook-form field spread와 호환됩니다.
 */
export const KoreanInput = forwardRef<HTMLInputElement, InputProps>(
  ({ onChange, ...props }, ref) => {
    const composing = useRef(false);

    return (
      <Input
        {...props}
        ref={ref}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          if (!composing.current) onChange?.(e);
        }}
        onCompositionStart={() => { composing.current = true; }}
        onCompositionEnd={(e: CompositionEvent<HTMLInputElement>) => {
          composing.current = false;
          onChange?.({
            ...e,
            target: e.currentTarget,
            currentTarget: e.currentTarget,
          } as unknown as ChangeEvent<HTMLInputElement>);
        }}
      />
    );
  },
);
KoreanInput.displayName = 'KoreanInput';

/**
 * 한글 IME 조합 중 onChange 중복 발화를 방지하는 Textarea 래퍼.
 */
export const KoreanTextarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ onChange, ...props }, ref) => {
    const composing = useRef(false);

    return (
      <Textarea
        {...props}
        ref={ref}
        onChange={(e: ChangeEvent<HTMLTextAreaElement>) => {
          if (!composing.current) onChange?.(e);
        }}
        onCompositionStart={() => { composing.current = true; }}
        onCompositionEnd={(e: CompositionEvent<HTMLTextAreaElement>) => {
          composing.current = false;
          onChange?.({
            ...e,
            target: e.currentTarget,
            currentTarget: e.currentTarget,
          } as unknown as ChangeEvent<HTMLTextAreaElement>);
        }}
      />
    );
  },
);
KoreanTextarea.displayName = 'KoreanTextarea';
