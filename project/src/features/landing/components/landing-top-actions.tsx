'use client';

import { Mail, Bell, ChevronDown, MoreHorizontal } from 'lucide-react';
import { motion } from 'framer-motion';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

export function LandingTopActions() {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      className="absolute right-6 top-5 z-20 flex items-center gap-1"
    >
      <button
        aria-label="메일"
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-container-low hover:text-foreground"
      >
        <Mail className="h-4 w-4" />
      </button>
      <button
        aria-label="알림"
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-container-low hover:text-foreground"
      >
        <Bell className="h-4 w-4" />
      </button>
      <div className="mx-1 h-4 w-px bg-outline-variant/50" />
      <button
        aria-label="마이페이지"
        className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 transition-colors hover:bg-surface-container-low"
      >
        <Avatar className="h-7 w-7">
          <AvatarImage src="https://i.pravatar.cc/32?img=7" alt="User" />
          <AvatarFallback className="text-[0.62rem] font-bold bg-primary-fixed text-on-primary-fixed-variant">
            GF
          </AvatarFallback>
        </Avatar>
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
      </button>
      <button
        aria-label="더보기"
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-surface-container-low hover:text-foreground"
      >
        <MoreHorizontal className="h-4 w-4" />
      </button>
    </motion.div>
  );
}
