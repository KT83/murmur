'use client';

import { useState, useCallback } from 'react';
import { copyToClipboard } from '@/lib/utils/markdown';

interface UseClipboardReturn {
  copied: boolean;
  copy: (text: string) => Promise<boolean>;
  reset: () => void;
}

export function useClipboard(timeout: number = 2000): UseClipboardReturn {
  const [copied, setCopied] = useState(false);

  const copy = useCallback(async (text: string): Promise<boolean> => {
    try {
      const success = await copyToClipboard(text);

      if (success) {
        setCopied(true);
        setTimeout(() => setCopied(false), timeout);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
      return false;
    }
  }, [timeout]);

  const reset = useCallback(() => {
    setCopied(false);
  }, []);

  return { copied, copy, reset };
}