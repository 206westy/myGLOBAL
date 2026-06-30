'use client';

import * as React from 'react';
import { forwardRef } from 'react';
import { Input, type InputProps } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

type TextareaProps = React.ComponentProps<'textarea'>;

export const KoreanInput = forwardRef<HTMLInputElement, InputProps>(
  (props, ref) => <Input {...props} ref={ref} />,
);
KoreanInput.displayName = 'KoreanInput';

export const KoreanTextarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  (props, ref) => <Textarea {...props} ref={ref} />,
);
KoreanTextarea.displayName = 'KoreanTextarea';
