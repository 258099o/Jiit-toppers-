'use client';

import { useEffect, useRef, type RefObject } from 'react';

/**
 * On a slow connection a field is on screen before React is listening, so text
 * typed or autofilled by then never reaches state and the next render wipes it.
 * Put the returned ref on the field and that text is handed over once.
 */
export function useEarlyTyping<T extends HTMLInputElement | HTMLTextAreaElement = HTMLInputElement>(value: string, onText: (text: string) => void): RefObject<T | null> {
  const field = useRef<T>(null);
  const first = useRef({ value, onText });
  useEffect(() => {
    const typed = field.current?.value;
    if (typed && typed !== first.current.value) first.current.onText(typed);
  }, []);
  return field;
}
