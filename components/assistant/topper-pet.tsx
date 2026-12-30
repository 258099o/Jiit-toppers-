"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import {
  Cpu,
  Footprints,
  Mic,
  MicOff,
  Send,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import { RichText, speakable } from "./rich-text";
import { useVoiceChat } from "./use-voice-chat";
import { ASK_TOPPER_EVENT } from "@/lib/site/events";
import {
  dispatchAiPetEvent,
  sendAiPetMessage,
  type AiPetChatTurn,
} from "@/lib/ai-pet-bridge";
import { myDataFor } from "@/lib/client/assistant-context";
import { useRouter } from "next/navigation";
import { parseAction } from "@/lib/assistant/actions.mjs";
import { briefNow, runTopperAction } from "@/lib/client/automation";
import { rememberTarget } from "@/lib/client/attendance-history";
import { istYmd } from "@/lib/calendar/festivals.mjs";
import { dashboardNav, primaryNav } from "@/lib/site/nav";
import {
  LOCAL_AI_SIZE,
  askLocalAi,
  detectLocalAi,
  enableLocalAi,
  getLocalAi,
  getLocalAiServer,
  subscribeLocalAi,
  stopLocalAi,
  cancelLocalAi,
} from "@/lib/client/local-ai";
import "./topper-pet.css";

/** A chat turn; `offer` shows the button that turns on the free on-device AI. */
type Turn = AiPetChatTurn & { offer?: boolean; rated?: "up" | "down" };

/**
 * Topper: the JIIT Toppers study owl. It lives in the corner, idles, blinks,
 * strolls along the bottom edge, dances, follows the pointer with its eyes,
 * thinks while answering and dozes off when left alone. Clicking it opens the
 * assistant. With reduced motion, Topper stays still.
 */

export type Mood =
  | "idle"
  | "walk"
  | "dance"
  | "wave"
  | "sleep"
  | "think"
  | "cheer"
  | "look";
type Prefs = { hidden: boolean; still: boolean };

const PREFS_KEY = "jiit-toppers:pet:v1";
const ROAM_PX = 220;
const WALK_SPEED = 46; // px per second
const SLEEP_AFTER_MS = 60_000;

const PROMPTS: Record<string, string[]> = {
  portal: [
    "Which subject is my attendance worst in?",
    "How many classes can I miss?",
    "Set attendance target to 80",
  ],
  academics: [
    "What grades will I get this semester?",
    "What SGPA am I heading for?",
    "What SGPA do I need for 8 CGPA?",
  ],
  exams: [
    "Plan my revision",
    "When is my next exam?",
    "Add task solve T2 past papers by friday",
  ],
  resources: [
    "Find notes for a subject",
    "How do I share notes?",
    "Where are past papers?",
  ],
  placements: [
    "Track my applications",
    "Prep plan for placements",
    "Share an interview experience",
  ],
  default: [
    "What's on today?",
    "Plan my revision",
    "Explain Fourier series simply",
    "What's in the mess today?",
  ],
  mess: [
    "What's in the mess today?",
    "When is dinner?",
    "Weather at JIIT now?",
  ],
  timetable: ["When is T1?", "When do classes start?", "Next holiday?"],
  dashboard: [
    "What's on today?",
    "Plan my revision",
    "What SGPA am I heading for?",
  ],
};

const TIPS: Record<string, string> = {
  portal: "Connect once to see how many classes you can miss.",
  academics:
    "Your grades are predicted for you. Ask me what SGPA you are heading for.",
  exams: "Add your datesheet and I will count down with you.",
  dashboard: "You can rearrange this dashboard.",
};

const IDLE_LINES = [
  "Hoo! Need a hand?",
  "Study break?",
  "You got this.",
  "Ask me anything!",
];

function readPrefs(): Prefs {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(PREFS_KEY) ?? "{}");
    return { hidden: parsed.hidden === true, still: parsed.still === true };
  } catch {
    return { hidden: false, still: false };
  }
}

function reducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function OwlFigure({ mood }: { mood: Mood }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg
      className="topper-svg"
      viewBox="0 0 80 86"
      width="72"
      height="77"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={`${uid}-eye-l`}>
          <circle cx="31" cy="39" r="9.5" />
        </clipPath>
        <clipPath id={`${uid}-eye-r`}>
          <circle cx="49" cy="39" r="9.5" />
        </clipPath>
      </defs>
      <ellipse className="topper-shadow" cx="40" cy="81" rx="19" ry="3.4" />
      <g className="topper-body">
        <g className="topper-feet">
          <ellipse
            className="topper-foot topper-foot-l"
            cx="32"
            cy="75"
            rx="5.2"
            ry="3"
          />
          <ellipse
            className="topper-foot topper-foot-r"
            cx="48"
            cy="75"
            rx="5.2"
            ry="3"
          />
        </g>
        <path
          className="topper-wing topper-wing-l"
          d="M18 45 C9 51 10 63 19 67 C22 59 23 51 18 45Z"
        />
        <path
          className="topper-wing topper-wing-r"
          d="M62 45 C71 51 70 63 61 67 C58 59 57 51 62 45Z"
        />
        <path
          className="topper-torso"
          d="M40 23 C56 23 64 35 64 51 C64 65 54 75 40 75 C26 75 16 65 16 51 C16 35 24 23 40 23Z"
        />
        <path
          className="topper-belly"
          d="M40 47 C50 47 55 55 55 62 C55 69 48 73 40 73 C32 73 25 69 25 62 C25 55 30 47 40 47Z"
        />
        <path
          className="topper-marks"
          d="M34.5 58 l2 2 l2 -2 M41.5 58 l2 2 l2 -2 M38 64 l2 2 l2 -2"
        />
        <path
          className="topper-tuft"
          d="M24 29 L19.5 18.5 L31 26Z M56 29 L60.5 18.5 L49 26Z"
        />
        <circle className="topper-eye" cx="31" cy="39" r="9.5" />
        <circle className="topper-eye" cx="49" cy="39" r="9.5" />
        <g className="topper-pupils">
          <circle className="topper-pupil" cx="31" cy="39.5" r="4.6" />
          <circle className="topper-pupil" cx="49" cy="39.5" r="4.6" />
          <circle className="topper-glint" cx="32.7" cy="37.7" r="1.45" />
          <circle className="topper-glint" cx="50.7" cy="37.7" r="1.45" />
        </g>
        <rect
          className="topper-lid"
          x="20"
          y="28"
          width="22"
          height="22"
          clipPath={`url(#${uid}-eye-l)`}
        />
        <rect
          className="topper-lid"
          x="38"
          y="28"
          width="22"
          height="22"
          clipPath={`url(#${uid}-eye-r)`}
        />
        {mood === "sleep" && (
          <path
            className="topper-closed"
            d="M26 40 q5 3.6 10 0 M44 40 q5 3.6 10 0"
          />
        )}
        <circle className="topper-cheek" cx="23.5" cy="48" r="2.6" />
        <circle className="topper-cheek" cx="56.5" cy="48" r="2.6" />
        <path
          className="topper-beak"
          d="M40 44 L36.6 48.4 L40 52 L43.4 48.4Z"
        />
        <g className="topper-cap">
          <path
            className="topper-cap-base"
            d="M30 24 L30 29.5 C35 32.5 45 32.5 50 29.5 L50 24 L40 28.6Z"
          />
          <path
            className="topper-cap-board"
            d="M21 21.5 L40 13.5 L59 21.5 L40 29.5Z"
          />
          <g className="topper-tassel">
            <path d="M40 21.5 L55.5 24.6 L55.5 33" />
            <circle cx="55.5" cy="34.6" r="2.1" />
          </g>
          <circle className="topper-cap-button" cx="40" cy="21.5" r="1.5" />
        </g>
      </g>
      <g className="topper-fx topper-notes">
        <path d="M66 20 v-8 l6 -2 v8" />
        <circle cx="64.5" cy="20" r="1.8" />
        <circle cx="70.5" cy="18" r="1.8" />
      </g>
      <g className="topper-fx topper-zzz">
        <text x="60" y="16">
          z
        </text>
        <text x="66" y="9">
          z
        </text>
      </g>
      <g className="topper-fx topper-sparkles">
        <path d="M10 14 l1.5 3.5 l3.5 1.5 l-3.5 1.5 l-1.5 3.5 l-1.5 -3.5 l-3.5 -1.5 l3.5 -1.5Z" />
        <path d="M68 8 l1 2.4 l2.4 1 l-2.4 1 l-1 2.4 l-1 -2.4 l-2.4 -1 l2.4 -1Z" />
      </g>
      <g className="topper-fx topper-dots">
        <circle cx="62" cy="14" r="1.8" />
        <circle cx="68" cy="10" r="2.3" />
        <circle cx="75" cy="5" r="2.8" />
      </g>
    </svg>
  );
}

export function TopperPet({
  currentSection,
  endpoint,
  firstName = null,
}: {
  currentSection: string;
  endpoint?: string;
  firstName?: string | null;
}) {
  const [prefs, setPrefs] = useState<Prefs>({ hidden: false, still: false });
  const [open, setOpen] = useState(false);
  const [mood, setMood] = useState<Mood>("idle");
  const [x, setX] = useState(0);
  const [walkMs, setWalkMs] = useState(0);
  const [facing, setFacing] = useState<"left" | "right">("left");
  const [bubble, setBubble] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [connected, setConnected] = useState(false);
  const localAi = useSyncExternalStore(
    subscribeLocalAi,
    getLocalAi,
    getLocalAiServer,
  );
  const [messages, setMessages] = useState<Turn[]>([
    {
      role: "assistant",
      text: `Hoo${firstName ? `, ${firstName}` : ""}! I'm Topper. Ask me any study doubt or problem to solve, code to explain, or anything about JIIT: dates, mess, attendance, notes, placements. Tap the mic to talk.`,
    },
  ]);

  const router = useRouter();
  const briefed = useRef(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const lastActivity = useRef(0);
  const timers = useRef<number[]>([]);
  const xRef = useRef(0);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timers.current = timers.current.filter(timer => timer !== id);
      fn();
    }, ms);
    timers.current.push(id);
    return id;
  }, []);

  // Load saved preferences after mount (localStorage is client-only).
  useEffect(() => {
    const id = window.setTimeout(() => setPrefs(readPrefs()), 0);
    lastActivity.current = Date.now();
    return () => window.clearTimeout(id);
  }, []);

  const savePrefs = (next: Prefs) => {
    setPrefs(next);
    try {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    } catch {
      /* storage blocked */
    }
  };

  const walkTo = useCallback((target: number) => {
    const distance = Math.abs(target - xRef.current);
    if (distance < 8) return 0;
    const ms = Math.round((distance / WALK_SPEED) * 1000);
    setFacing(target < xRef.current ? "left" : "right");
    setWalkMs(ms);
    setMood("walk");
    setX(target);
    xRef.current = target;
    return ms;
  }, []);

  // Behaviour loop: every few seconds pick something to do.
  useEffect(() => {
    if (prefs.hidden || reducedMotion() || window.matchMedia('(max-width: 720px)').matches || document.documentElement.classList.contains('lite')) return;
    let cancelled = false;
    const tick = () => {
      if (cancelled) return;

      const narrow = window.innerWidth < 720;
      const roll = Math.random();
      if (!prefs.still && !narrow && roll < 0.32) {
        const target = -Math.round(
          Math.random() * Math.min(ROAM_PX, window.innerWidth * 0.25),
        );
        const ms = walkTo(target);
        later(() => {
          setMood("idle");
          later(tick, 2500 + Math.random() * 4000);
        }, ms || 600);
        return;
      }
      if (roll < 0.44) {
        setMood("dance");
        later(() => {
          setMood("idle");
          later(tick, 4000 + Math.random() * 5000);
        }, 2700);
        return;
      }
      if (roll < 0.62) {
        setMood("look");
        later(() => {
          setMood("idle");
          later(tick, 3000 + Math.random() * 4000);
        }, 2200);
        return;
      }
      if (roll < 0.7) {
        setBubble(IDLE_LINES[Math.floor(Math.random() * IDLE_LINES.length)]);
        later(() => setBubble(null), 3200);
      }
      setMood("idle");
      later(tick, 4500 + Math.random() * 5000);
    };
    const first = later(tick, 3500);
    
    return () => {
      cancelled = true;
      window.clearTimeout(first);

      timers.current = [];
    };
  }, [prefs.hidden, prefs.still, open, sending, walkTo, later]);

  // One contextual tip per page section.
  useEffect(() => {
    const tip = TIPS[currentSection];
    if (!tip || prefs.hidden || window.matchMedia('(max-width: 720px)').matches || document.documentElement.classList.contains('lite')) return;
    const show = window.setTimeout(() => setBubble(tip), 2200);
    const hide = window.setTimeout(
      () => setBubble((current) => (current === tip ? null : current)),
      8200,
    );
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(hide);
    };
  }, [currentSection, prefs.hidden]);

  // Eyes follow the pointer (CSS variables, no re-render); any activity wakes Topper.
  useEffect(() => {
    if (prefs.hidden || window.matchMedia('(pointer: coarse)').matches) return;
    let frame = 0;
    const onMove = (event: PointerEvent) => {
      lastActivity.current = Date.now();
      setMood((current) => (current === "sleep" ? "idle" : current));
      if (frame || reducedMotion()) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const el = rootRef.current;
        if (!el) return;
        const box = el.getBoundingClientRect();
        const dx = event.clientX - (box.left + box.width / 2);
        const dy = event.clientY - (box.top + box.height / 3);
        const length = Math.hypot(dx, dy) || 1;
        el.style.setProperty(
          "--look-x",
          `${((dx / length) * 2.4).toFixed(2)}px`,
        );
        el.style.setProperty("--look-y", `${((dy / length) * 2).toFixed(2)}px`);
      });
    };
    const onActivity = () => {
      lastActivity.current = Date.now();
      setMood((current) => (current === "sleep" ? "idle" : current));
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("keydown", onActivity);
    window.addEventListener("scroll", onActivity, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("keydown", onActivity);
      window.removeEventListener("scroll", onActivity);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [prefs.hidden]);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (listRef.current)
      listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, open, sending]);

  const toggle = () => {
    const next = !open;
    if (next) {
      walkTo(0);
      setBubble(null);
      setMood("wave");
      later(() => setMood("idle"), 1200);
    }
    setOpen(next);
    if (next && !briefed.current) {
      briefed.current = true;
      const items = briefNow();
      if (items.length) {
        setMessages((previous) => [
          ...previous,
          {
            role: "assistant",
            text: `Here’s your day:\n${items.map((item) => `- ${item.text}`).join("\n")}`,
            links: items
              .slice(0, 3)
              .map((item) => ({
                label:
                  item.id === "attendance"
                    ? "Attendance"
                    : item.id === "exam" ||
                        item.id === "plan" ||
                        item.id === "tasks" ||
                        item.id === "today"
                      ? "Study plan"
                      : item.id === "class"
                        ? "Timetable"
                        : item.id === "classroom"
                          ? "Classroom"
                          : "Open",
                href: item.href,
              }))
              .filter(
                (link, i, all) =>
                  all.findIndex((other) => other.href === link.href) === i,
              ),
          },
        ]);
      }
    }
    if (next) void detectLocalAi();
    dispatchAiPetEvent(next ? "open" : "close", { section: currentSection });
  };

  const submit = async (raw: string, voice = false): Promise<string | null> => {
    const prompt = raw.trim();
    if (!prompt || sending) return null;
    const history: Turn[] = [
      ...messages,
      { role: "user" as const, text: prompt },
    ];
    setMessages(history);
    setInput("");
    // Things Topper can just do, on this device.
    const action = parseAction(prompt, istYmd(), [...primaryNav, dashboardNav]);
    if (action) {
      const done = runTopperAction(action, (value) => {
        rememberTarget(value);
        return Boolean(
          window.localStorage.getItem("jiit-toppers:attendance-history:v1"),
        );
      });
      setMessages((previous) => [
        ...previous,
        { role: "assistant", text: done.reply, links: done.links },
      ]);
      setMood("cheer");
      later(() => setMood("idle"), 1100);
      if (done.navigate) router.push(done.navigate);
      return speakable(done.reply);
    }
    if (
      /^(what'?s|what is) (on )?(today|my day)\??$|^(brief|today|my day)\??$/i.test(
        prompt,
      )
    ) {
      const items = briefNow();
      const reply = items.length
        ? items.map((item) => `- ${item.text}`).join("\n")
        : "Nothing needs you today. Connect My JIIT and add your timetable, and I’ll tell you your next class, exams and attendance each day.";
      setMessages((previous) => [
        ...previous,
        { role: "assistant", text: reply },
      ]);
      return speakable(reply);
    }
    setSending(true);
    setMood("think");
    try {
      const past = history.slice(-12).map(({ role, text }) => ({ role, text }));
      const result = await sendAiPetMessage({
        prompt,
        history: past,
        section: currentSection,
        customEndpoint: endpoint ?? "/api/assistant",
        voice,
        myData: myDataFor(prompt),
      });
      setConnected(
        result.mode === "assistant_llm" ||
          result.mode === "connected_endpoint" ||
          result.mode === "connected_handler",
      );
      let reply = result.reply;
      // No hosted model: answer on this device when it can (free, private).
      if (result.mode === "assistant_local" && result.context) {
        const ai =
          getLocalAi().status === "unknown"
            ? await detectLocalAi()
            : getLocalAi();
        if (ai.status === "loading") await enableLocalAi();
        if (getLocalAi().status === "ready") {
          setMessages((previous) => [
            ...previous,
            { role: "assistant", text: "", links: result.links },
          ]);
          setSending(false);
          const local = await askLocalAi(
            result.context,
            past.slice(0, -1),
            prompt,
            (text) => {
              setMessages((previous) => {
                const next = previous.slice();
                next[next.length - 1] = {
                  role: "assistant",
                  text,
                  links: result.links,
                };
                return next;
              });
            },
            voice,
          );
          if (local) {
            setMood("cheer");
            later(() => setMood("idle"), 1100);
            return speakable(local);
          }
          setMessages((previous) => previous.slice(0, -1));
        } else if (
          result.needsModel &&
          (ai.status === "off" || ai.status === "error")
        ) {
          reply = `I can solve this with a free AI that runs on your own device. Turn it on once: it downloads ${LOCAL_AI_SIZE} (use Wi-Fi), then works for free, even offline. Your questions stay on your device.`;
          setMessages((previous) => [
            ...previous,
            {
              role: "assistant",
              text: reply,
              links: result.links,
              offer: true,
            },
          ]);
          setMood("idle");
          return speakable(reply);
        }
      }
      setMessages((previous) => [
        ...previous,
        { role: "assistant", text: reply, links: result.links },
      ]);
      setMood("cheer");
      later(() => setMood("idle"), 1100);
      return speakable(reply);
    } catch {
      return null;
    } finally {
      setSending(false);
    }
  };

  /** Turns on the free model, then answers the question that asked for it. */
  const turnOnLocalAi = async () => {
    const ok = await enableLocalAi();
    if (!ok) return;
    const lastQuestion = [...messages]
      .reverse()
      .find((turn) => turn.role === "user")?.text;
    setMessages((previous) =>
      previous.map((turn) => (turn.offer ? { ...turn, offer: false } : turn)),
    );
    if (lastQuestion) void submit(lastQuestion);
  };

  const voiceChat = useVoiceChat((text) => submit(text, true));
  const talking = voiceChat.state !== "off" && voiceChat.state !== "error";
  const VOICE_LABEL: Record<string, string> = {
    listening: "Listening… speak now",
    thinking: "Thinking…",
    speaking: "Speaking… tap to interrupt",
  };

  const onKey = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      void submit(input);
    }
  };

  // Questions sent from elsewhere (the search panel's "Ask Topper").
  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });
  useEffect(() => {
    const onAsk = (event: Event) => {
      const prompt = (event as CustomEvent<{ prompt?: string }>).detail?.prompt;
      if (typeof prompt !== "string" || !prompt.trim()) return;
      if (prefs.hidden) savePrefs({ ...prefs, hidden: false });
      setOpen(true);
      void submitRef.current(prompt);
    };
    window.addEventListener(ASK_TOPPER_EVENT, onAsk);
    return () => window.removeEventListener(ASK_TOPPER_EVENT, onAsk);
  });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void submit(input);
  };

  if (prefs.hidden) {
    return (
      <button
        type="button"
        className="topper-peek"
        onClick={() => savePrefs({ ...prefs, hidden: false })}
        aria-label="Bring back Topper, the assistant"
      >
        <span aria-hidden="true">🦉</span>
      </button>
    );
  }

  const prompts = PROMPTS[currentSection] ?? PROMPTS.default;
  const displayMood: Mood = sending ? "think" : mood;

  return (
    <div ref={rootRef} className="topper-anchor" data-open={open || undefined}>
      {open && (
        <section
          className="topper-chat"
          role="dialog"
          aria-modal="false"
          aria-labelledby="topper-title"
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
          }}
        >
          <header className="topper-chat-head">
            <div>
              <strong id="topper-title">Topper</strong>
              <span className="topper-status">
                <i
                  aria-hidden="true"
                  data-on={connected || localAi.status === "ready" || undefined}
                />
                {connected
                  ? "AI tutor on"
                  : localAi.status === "ready"
                    ? "Free AI on this device"
                    : localAi.status === "loading"
                      ? `Loading free AI… ${localAi.progress}%`
                      : "JIIT calendar, weather and this site"}
              </span>
            </div>
            <div className="topper-head-actions">
              <button
                type="button"
                className="topper-icon-btn"
                aria-pressed={!prefs.still}
                title={
                  prefs.still
                    ? "Let Topper walk around"
                    : "Keep Topper in place"
                }
                aria-label={
                  prefs.still
                    ? "Let Topper walk around"
                    : "Keep Topper in place"
                }
                onClick={() => savePrefs({ ...prefs, still: !prefs.still })}
              >
                <Footprints size={15} />
              </button>
              <button
                type="button"
                className="topper-icon-btn"
                onClick={() => {
                  setOpen(false);
                  savePrefs({ ...prefs, hidden: true });
                }}
                aria-label="Hide Topper"
                title="Hide Topper"
              >
                <span
                  aria-hidden="true"
                  style={{ fontSize: 13, fontWeight: 800 }}
                >
                  –
                </span>
              </button>
              <button
                type="button"
                className="topper-icon-btn"
                onClick={() => {
                  voiceChat.stop();
                  stopLocalAi();
                  setOpen(false);
                }}
                aria-label="Close assistant"
              >
                <X size={16} />
              </button>
            </div>
          </header>
          <div ref={listRef} className="topper-messages" aria-live="polite">
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`topper-msg is-${message.role}`}
              >
                {message.role === "assistant" ? (
                  <RichText text={message.text} />
                ) : (
                  <p>{message.text}</p>
                )}
                {message.role === "assistant" &&
                  index > 0 &&
                  message.text &&
                  !message.offer && (
                    <div
                      className="topper-rate"
                      role="group"
                      aria-label="Was this answer helpful?"
                    >
                      {message.rated ? (
                        <small>
                          {message.rated === "up"
                            ? "Thanks!"
                            : "Thanks. This helps fix answers that missed."}
                        </small>
                      ) : (
                        (["up", "down"] as const).map((rating) => (
                          <button
                            key={rating}
                            type="button"
                            className="topper-icon-btn"
                            aria-label={
                              rating === "up" ? "Helpful" : "Not helpful"
                            }
                            title={rating === "up" ? "Helpful" : "Not helpful"}
                            onClick={() => {
                              setMessages((previous) =>
                                previous.map((turn, i) =>
                                  i === index
                                    ? { ...turn, rated: rating }
                                    : turn,
                                ),
                              );
                              const question =
                                [...messages.slice(0, index)]
                                  .reverse()
                                  .find((turn) => turn.role === "user")?.text ??
                                "";
                              void fetch("/api/assistant/feedback", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  rating,
                                  source: connected
                                    ? "server"
                                    : localAi.status === "ready"
                                      ? "device"
                                      : "facts",
                                  question: question.slice(0, 300),
                                }),
                              }).catch(() => undefined);
                            }}
                          >
                            {rating === "up" ? (
                              <ThumbsUp size={13} />
                            ) : (
                              <ThumbsDown size={13} />
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                {message.offer && (
                  <div className="topper-offer">
                    {localAi.status === "loading" ? (
                      <div
                        className="topper-progress"
                        role="progressbar"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={localAi.progress}
                        aria-label="Downloading the free AI"
                      >
                        <span style={{ width: `${localAi.progress}%` }} />
                        <small>
                          {localAi.progress}% · {localAi.note.slice(0, 60)}
                        </small>
                      </div>
                    ) : null}
                    {localAi.status === "loading" ? (
                      <button
                        type="button"
                        onClick={() => void cancelLocalAi()}
                      >
                        Cancel download
                      </button>
                    ) : localAi.status === "unsupported" ? (
                      <small>{localAi.note}</small>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void turnOnLocalAi()}
                      >
                        <Cpu size={14} aria-hidden="true" /> Turn on free AI (
                        {LOCAL_AI_SIZE})
                      </button>
                    )}
                    {localAi.status === "error" && (
                      <small>Couldn&apos;t start: {localAi.note}</small>
                    )}
                  </div>
                )}
                {message.links && message.links.length > 0 && (
                  <ul className="topper-links">
                    {message.links.map((link) => (
                      <li key={link.href + link.label}>
                        <Link href={link.href} onClick={() => setOpen(false)}>
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
            {sending && (
              <p
                className="topper-msg is-assistant topper-typing"
                aria-label="Topper is thinking"
              >
                <span />
                <span />
                <span />
              </p>
            )}
          </div>
          {(talking || voiceChat.state === "error") && (
            <div
              className="topper-voice"
              data-state={voiceChat.state}
              role="status"
            >
              <button
                type="button"
                className="topper-voice-orb"
                onClick={voiceChat.interrupt}
                aria-label={
                  voiceChat.state === "speaking"
                    ? "Stop Topper talking and listen"
                    : (VOICE_LABEL[voiceChat.state] ?? "Voice chat")
                }
              >
                <Mic size={22} aria-hidden="true" />
              </button>
              <div className="topper-voice-text">
                <strong>
                  {voiceChat.state === "error"
                    ? voiceChat.problem
                    : VOICE_LABEL[voiceChat.state]}
                </strong>
                {voiceChat.heard && <span>“{voiceChat.heard}”</span>}
              </div>
              <button
                type="button"
                className="topper-icon-btn"
                onClick={voiceChat.stop}
                aria-label="End voice chat"
              >
                <MicOff size={16} />
              </button>
            </div>
          )}
          <div className="topper-prompts">
            {prompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void submit(prompt)}
                disabled={sending}
              >
                {prompt}
              </button>
            ))}
          </div>
          <form className="topper-form" onSubmit={onSubmit}>
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={onKey}
              placeholder="Ask a doubt, paste a question…"
              aria-label="Message Topper (Enter to send, Shift+Enter for a new line)"
              maxLength={4000}
            />
            <button
              type="button"
              className="topper-mic"
              onClick={talking ? voiceChat.stop : voiceChat.start}
              aria-pressed={talking}
              aria-label={talking ? "End voice chat" : "Talk to Topper"}
              title={talking ? "End voice chat" : "Talk to Topper"}
            >
              {talking ? <MicOff size={15} /> : <Mic size={15} />}
            </button>
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
            >
              <Send size={15} />
            </button>
          </form>
        </section>
      )}

      {/* On the home page Topper already stands in the middle of the page, so the corner one stays out of the way until the chat opens. */}
      <div
        className={`topper-stage${currentSection === "home" && !open ? " is-home" : ""}`}
        style={{
          transform: `translateX(${x}px)`,
          transitionDuration: `${walkMs}ms`,
        }}
      >
        {bubble && !open && (
          <span className="topper-bubble" aria-hidden="true">
            {bubble}
          </span>
        )}
        <button
          type="button"
          className="topper-button"
          data-mood={displayMood}
          data-facing={facing}
          aria-expanded={open}
          aria-label={
            open ? "Close Topper, the assistant" : "Open Topper, the assistant"
          }
          onClick={toggle}
          onMouseEnter={() => {
            if (mood === "idle" || mood === "sleep") {
              setMood("wave");
              later(
                () =>
                  setMood((current) => (current === "wave" ? "idle" : current)),
                1300,
              );
            }
          }}
        >
          <OwlFigure mood={displayMood} />
        </button>
      </div>
    </div>
  );
}
