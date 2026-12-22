'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/** The parts of the Web Speech API this uses (not in TypeScript's DOM types). */
type Recognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};
type RecognitionCtor = new () => Recognition;

export type VoiceState = 'off' | 'listening' | 'thinking' | 'speaking' | 'error';

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function pickVoice() {
  const voices = window.speechSynthesis.getVoices();
  return voices.find(v => v.lang === 'en-IN') ?? voices.find(v => v.lang.startsWith('en') && /female|zira|heera|google/i.test(v.name)) ?? voices.find(v => v.lang.startsWith('en')) ?? null;
}

/**
 * Hands-free conversation: listen, send what was said, read the reply aloud,
 * then listen again, until stopped. Uses the browser's own speech recognition
 * and speech synthesis (Chrome, Edge and Safari); nothing is recorded here.
 */
export function useVoiceChat(ask: (text: string) => Promise<string | null>) {
  const [state, setState] = useState<VoiceState>('off');
  const [heard, setHeard] = useState('');
  const [problem, setProblem] = useState('');
  const recognition = useRef<Recognition | null>(null);
  const active = useRef(false);
  const askRef = useRef(ask);
  useEffect(() => { askRef.current = ask; });

  const supported = typeof window !== 'undefined' && Boolean(recognitionCtor()) && 'speechSynthesis' in window;

  const listenRef = useRef<() => void>(() => undefined);

  const speak = useCallback((text: string) => {
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickVoice();
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang ?? 'en-IN';
    utterance.rate = 1.02;
    utterance.onend = () => { if (active.current) listenRef.current(); };
    utterance.onerror = () => { if (active.current) listenRef.current(); };
    setState('speaking');
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, []);

  const listen = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor || !active.current) return;
    const rec = new Ctor();
    rec.lang = 'en-IN';
    rec.interimResults = true;
    rec.continuous = false;
    let finalText = '';
    rec.onresult = event => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result.isFinal) finalText += result[0].transcript;
        else interim += result[0].transcript;
      }
      setHeard((finalText + interim).trim());
    };
    rec.onerror = event => {
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      active.current = false;
      setProblem(event.error === 'not-allowed' || event.error === 'service-not-allowed' ? 'Microphone access is blocked. Allow it in the browser’s site settings.' : 'Could not hear you. Check your microphone and try again.');
      setState('error');
    };
    rec.onend = () => {
      recognition.current = null;
      if (!active.current) return;
      const said = finalText.trim();
      if (!said) { listenRef.current(); return; }
      setState('thinking');
      void askRef.current(said).then(reply => {
        if (!active.current) return;
        if (!reply) { listenRef.current(); return; }
        speak(reply);
      });
    };
    recognition.current = rec;
    setHeard('');
    setState('listening');
    try { rec.start(); } catch { /* already started */ }
  }, [speak]);
  useEffect(() => { listenRef.current = listen; }, [listen]);


  const start = useCallback(() => {
    if (!supported) { setProblem('Voice chat needs Chrome, Edge or Safari.'); setState('error'); return; }
    setProblem('');
    active.current = true;
    window.speechSynthesis.getVoices();
    listen();
  }, [supported, listen]);

  const stop = useCallback(() => {
    active.current = false;
    recognition.current?.abort();
    recognition.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    setState('off');
    setHeard('');
  }, []);

  /** Tap while Topper is talking: stop talking and listen. */
  const interrupt = useCallback(() => {
    if (state !== 'speaking') return;
    window.speechSynthesis.cancel();
    listen();
  }, [state, listen]);

  useEffect(() => () => { active.current = false; recognition.current?.abort(); if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel(); }, []);

  return { state, heard, problem, supported, start, stop, interrupt };
}
