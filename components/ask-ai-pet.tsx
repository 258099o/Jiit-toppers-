'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Send, X } from 'lucide-react';
import {
  dispatchAiPetEvent,
  hasExternalAiHandler,
  sendAiPetMessage,
  type AiPetChatTurn,
} from '@/lib/ai-pet-bridge';
import type { Section } from './jt-navigation';
import './ask-ai-pet.css';

const STARTER_PROMPTS = [
  '75% attendance buffer?',
  'Latest JIIT placements',
  'Active hackathons',
  'How to calculate SGPA?',
];

function PetMascotSvg({ size = 26 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
    >
      {/* Graduation / Codex antenna spark */}
      <line x1="18" y1="4" x2="18" y2="8.5" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="18" cy="3.5" r="2.2" fill="#fde047" />
      {/* Little ears / headphones */}
      <rect x="3" y="14" width="4" height="9" rx="2" fill="#f59e0b" />
      <rect x="29" y="14" width="4" height="9" rx="2" fill="#f59e0b" />
      {/* Friendly cream-gold head */}
      <rect x="6" y="8" width="24" height="21" rx="10.5" fill="#fffdf7" stroke="#fde68a" strokeWidth="1.6" />
      {/* Visor */}
      <rect x="9.5" y="13.5" width="17" height="9.5" rx="4.75" fill="#0d402d" />
      {/* Eyes */}
      <circle className="jt-pet-eye" cx="14.5" cy="18" r="1.9" fill="#fde047" />
      <circle className="jt-pet-eye" cx="21.5" cy="18" r="1.9" fill="#fde047" />
      {/* Little smile */}
      <path
        d="M15.5 25.5C16.8 26.8 19.2 26.8 20.5 25.5"
        stroke="#0e4431"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function AskAiPet({
  currentSection,
  endpoint,
}: {
  currentSection: Section;
  endpoint?: string;
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [connectedExternally, setConnectedExternally] = useState(false);
  const [messages, setMessages] = useState<AiPetChatTurn[]>([
    {
      role: 'assistant',
      text: 'Hey! I am JT Buddy — click any topic below or type a question. Teammates can connect any AI chatbot directly via window.__JIIT_AI_CHAT_HANDLER__ or NEXT_PUBLIC_AI_CHAT_ENDPOINT.',
    },
  ]);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, open]);

  function toggleOpen() {
    const next = !open;
    if (next) {
      setConnectedExternally(hasExternalAiHandler(endpoint));
    }
    setOpen(next);
    dispatchAiPetEvent(next ? 'open' : 'close', { section: currentSection });
  }

  async function submitPrompt(rawPrompt: string) {
    const prompt = rawPrompt.trim();
    if (!prompt || sending) return;

    const historySnapshot = [...messages, { role: 'user' as const, text: prompt }];
    setMessages(historySnapshot);
    setInput('');
    setSending(true);

    try {
      const result = await sendAiPetMessage({
        prompt,
        history: historySnapshot,
        section: currentSection,
        customEndpoint: endpoint,
      });
      if (result.mode !== 'local_preview') {
        setConnectedExternally(true);
      }
      setMessages((prev) => [...prev, { role: 'assistant', text: result.reply }]);
    } finally {
      setSending(false);
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitPrompt(input);
  }

  return (
    <div className="jt-pet-anchor">
      {open ? (
        <section
          className="jt-pet-drawer"
          role="dialog"
          aria-label="JIIT AI Assistant"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
            }
          }}
        >
          <header className="jt-pet-head">
            <div className="jt-pet-head-id">
              <span className="jt-pet-avatar">
                <PetMascotSvg size={24} />
              </span>
              <div className="jt-pet-head-title">
                <strong>JT Buddy · Ask AI</strong>
                <span>
                  <i className="jt-pet-head-dot" aria-hidden="true" />
                  {connectedExternally ? 'Chatbot Connected' : 'Bot Hook Ready'}
                </span>
              </div>
            </div>
            <button
              type="button"
              className="jt-pet-close"
              aria-label="Close AI chat"
              onClick={() => setOpen(false)}
            >
              <X size={16} />
            </button>
          </header>

          <div className="jt-pet-quick-row">
            {STARTER_PROMPTS.map((q) => (
              <button
                key={q}
                type="button"
                className="jt-pet-quick-chip"
                onClick={() => void submitPrompt(q)}
              >
                {q}
              </button>
            ))}
          </div>

          <div ref={listRef} className="jt-pet-messages">
            {messages.map((msg, idx) => (
              <div key={`${msg.role}-${idx}`} className={`jt-pet-msg ${msg.role}`}>
                {msg.text}
              </div>
            ))}
            {sending ? (
              <div className="jt-pet-msg assistant">Thinking...</div>
            ) : null}
          </div>

          <form className="jt-pet-form" onSubmit={handleFormSubmit}>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about JIIT, placements, hacks..."
              aria-label="Ask JT Buddy AI"
            />
            <button
              type="submit"
              className="jt-pet-send"
              disabled={sending || !input.trim()}
              aria-label="Send message"
            >
              <Send size={15} />
            </button>
          </form>
        </section>
      ) : null}

      <button
        type="button"
        className="jt-pet-launcher"
        aria-expanded={open}
        aria-label={open ? 'Hide JT Buddy AI pet' : 'Ask AI with JT Buddy'}
        onClick={toggleOpen}
      >
        <span className="jt-pet-avatar">
          <PetMascotSvg size={26} />
        </span>
        <span className="jt-pet-label">
          <strong>Ask AI</strong>
          <small>JT Buddy</small>
        </span>
      </button>
    </div>
  );
}
