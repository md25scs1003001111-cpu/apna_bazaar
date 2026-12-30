"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckCircle2,
  Maximize2,
  Mic,
  MicOff,
  Minus,
  Send,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import { ApnaBazaarAssistantAvatar } from "@/components/ui/ApnaBazaarAssistantAvatar";
import { useStore } from "@/context/StoreContext";
import {
  ASSISTANT_LANGUAGES,
  buildRetailerResponse,
  CUSTOMER_SUGGESTED_PROMPTS,
  MatchedGroceryLine,
  parseCustomerQuery,
  RETAILER_SUGGESTED_PROMPTS,
} from "@/lib/assistantLogic";
import { UserRole } from "@/types";

interface FloatingAssistantButtonProps {
  role: UserRole;
  desktopBreakpoint?: "md" | "lg";
}

interface ChatMessage {
  id: string;
  sender: "user" | "assistant";
  text: string;
  matchedLines?: MatchedGroceryLine[];
  metrics?: { label: string; value: string; tone?: "default" | "error" }[];
  stockDraft?: { productId: string; productName: string; unit: string; delta: number } | null;
  confirmed?: boolean;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
}

function getSpeechRecognitionCtor(): (new () => BrowserSpeechRecognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function FloatingAssistantButton({
  role,
  desktopBreakpoint = "md",
}: FloatingAssistantButtonProps) {
  const pathname = usePathname();
  const {
    session,
    activeRetailerStore,
    products,
    ownerOrders,
    ownerProducts,
    addToCart,
    adjustStock,
  } = useStore();

  const isCustomer = role === "customer";
  const isAuthorized = isCustomer
    ? session.role === "customer"
    : session.role === "retailer" &&
      activeRetailerStore?.approvalStatus === "Approved";

  const isHiddenRoute =
    pathname.startsWith("/assistant") ||
    pathname.startsWith("/owner/copilot") ||
    pathname.startsWith("/checkout");

  const [open, setOpen] = useState(false);
  const [selectedLang, setSelectedLang] = useState("Hinglish");
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const [uncheckedMap, setUncheckedMap] = useState<Record<string, string[]>>({});
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: "welcome",
      sender: "assistant",
      text: isCustomer
        ? "Namaste! I'm Bazaar Buddy. Type or speak what groceries you need."
        : "Namaste! I'm your Bazaar Business Assistant. Ask about sales, low stock, or restocking.",
    },
  ]);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const replyTimerRef = useRef<number | null>(null);
  const msgCounterRef = useRef(1);

  // Stop speech recognition & pending timers on unmount
  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (replyTimerRef.current) window.clearTimeout(replyTimerRef.current);
    };
  }, []);

  // Auto-focus message input on open + Escape to close
  useEffect(() => {
    if (!open) {
      recognitionRef.current?.stop();
      return;
    }
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 80);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        recognitionRef.current?.stop();
        setIsListening(false);
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  // Keep latest message scrolled into view
  useEffect(() => {
    if (!open) return;
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, isTyping, open]);

  if (!isAuthorized || isHiddenRoute) return null;

  const handleClose = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleSendMessage = (raw?: string) => {
    const text = (raw ?? inputText).trim();
    if (!text || isTyping) return;

    // Stop active mic if sending
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    const userMsgId = `u-${msgCounterRef.current++}`;
    const userMsg: ChatMessage = {
      id: userMsgId,
      sender: "user",
      text,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInputText("");
    setVoiceNotice("");
    setIsTyping(true);

    replyTimerRef.current = window.setTimeout(() => {
      const assistantMsgId = `a-${msgCounterRef.current++}`;
      if (isCustomer) {
        const matched = parseCustomerQuery(text, products);
        const reply: ChatMessage = {
          id: assistantMsgId,
          sender: "assistant",
          text:
            matched.length > 0
              ? `I found ${matched.length} matching ${matched.length === 1 ? "item" : "items"} at current store prices. Review and tap Add to Cart:`
              : "I couldn't find an exact match. Try searching Atta, Dal, Rice, Oil, or Tomatoes.",
          matchedLines: matched,
        };
        setMessages((prev) => [...prev, reply]);
      } else {
        const res = buildRetailerResponse(
          text,
          ownerOrders,
          ownerProducts,
          activeRetailerStore?.id
        );
        const reply: ChatMessage = {
          id: assistantMsgId,
          sender: "assistant",
          text: res.replyText,
          metrics: res.metrics,
          stockDraft: res.stockDraft
            ? {
                productId: res.stockDraft.product.id,
                productName: res.stockDraft.product.name,
                unit: res.stockDraft.product.unit,
                delta: res.stockDraft.delta,
              }
            : null,
        };
        setMessages((prev) => [...prev, reply]);
      }
      setIsTyping(false);
    }, 350);
  };

  const handleToggleVoice = () => {
    setVoiceNotice("");

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const SpeechCtor = getSpeechRecognitionCtor();
    if (!SpeechCtor) {
      const sample = isCustomer
        ? CUSTOMER_SUGGESTED_PROMPTS[1]
        : RETAILER_SUGGESTED_PROMPTS[3];
      setInputText(sample);
      setVoiceNotice(
        "Voice recognition isn't supported in this browser (or requires HTTPS). Loaded a sample command—edit or tap Send."
      );
      inputRef.current?.focus();
      return;
    }

    try {
      const langObj =
        ASSISTANT_LANGUAGES.find((l) => l.value === selectedLang) ??
        ASSISTANT_LANGUAGES[0];
      const recognition = new SpeechCtor();
      recognition.lang = langObj.speechLang;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onresult = (event) => {
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i]?.[0]?.transcript;
          if (item) parts.push(item);
        }
        const transcript = parts.join(" ").trim();
        if (transcript) {
          setInputText(transcript);
        }
      };

      recognition.onerror = (err) => {
        setIsListening(false);
        const reason = err?.error;
        if (reason === "not-allowed" || reason === "service-not-allowed") {
          setVoiceNotice(
            "Microphone access was denied or blocked (mobile browsers require HTTPS for mic). You can still type below."
          );
        } else {
          setVoiceNotice("Could not capture speech. Please try again or type.");
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        inputRef.current?.focus();
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceNotice(
        "Microphone could not start in this browser. Type your message instead."
      );
    }
  };

  const toggleProductCheck = (msgId: string, productId: string) => {
    setUncheckedMap((prev) => {
      const cur = prev[msgId] ?? [];
      const next = cur.includes(productId)
        ? cur.filter((x) => x !== productId)
        : [...cur, productId];
      return { ...prev, [msgId]: next };
    });
  };

  const handleAddMatchedToCart = (msgId: string, lines: MatchedGroceryLine[]) => {
    const unchecked = uncheckedMap[msgId] ?? [];
    const chosen = lines.filter((l) => !unchecked.includes(l.product.id));
    if (chosen.length === 0) return;
    for (const line of chosen) {
      addToCart(line.product.id, line.quantity);
    }
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, confirmed: true } : m))
    );
  };

  const handleConfirmStockDraft = (
    msgId: string,
    draft: NonNullable<ChatMessage["stockDraft"]>
  ) => {
    adjustStock({
      productId: draft.productId,
      type: "stock-in",
      quantity: draft.delta,
      note: "Owner AI Copilot chat update",
    });
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, confirmed: true } : m))
    );
  };

  const posClass =
    desktopBreakpoint === "lg"
      ? "bottom-[calc(var(--ab-bottom-nav-offset)+env(safe-area-inset-bottom)+12px)] right-3.5 lg:bottom-6 lg:right-6"
      : "bottom-[calc(var(--ab-bottom-nav-offset)+env(safe-area-inset-bottom)+12px)] right-3.5 md:bottom-6 md:right-6";

  const quickChips = isCustomer
    ? CUSTOMER_SUGGESTED_PROMPTS
    : RETAILER_SUGGESTED_PROMPTS;

  return (
    <>
      {/* Compact Floating AI Assistant Avatar */}
      {!open && (
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={
            isCustomer
              ? "Open Bazaar Buddy AI Chat"
              : "Open Owner AI Copilot Chat"
          }
          title={isCustomer ? "Bazaar Buddy AI" : "Owner AI Copilot"}
          className={`fixed z-30 ${posClass} w-14 h-14 rounded-full glass-strong border-2 border-primary/35 shadow-[0_10px_28px_rgba(36,92,67,0.22)] flex items-center justify-center apna-float-breathe active:scale-95 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2`}
        >
          <ApnaBazaarAssistantAvatar size="md" showIndicator={false} />
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-accent border-2 border-surface flex items-center justify-center shadow-sm"
          >
            <Sparkles className="w-2.5 h-2.5 text-on-accent" strokeWidth={2.5} />
          </span>
        </button>
      )}

      {/* Direct Multi-Turn AI Chat Panel (Keyboard-safe dvh height) */}
      {open && (
        <div
          role="presentation"
          onClick={handleClose}
          className="fixed inset-0 z-50 bg-on-surface/35 backdrop-blur-[2px] flex items-end md:justify-end p-0 md:p-5"
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label={
              isCustomer
                ? "Bazaar Buddy AI Shopping Chat"
                : "Owner AI Copilot Chat"
            }
            onClick={(e) => e.stopPropagation()}
            className="w-full md:w-[400px] h-[min(86dvh,640px)] max-h-[calc(100dvh-16px)] glass-strong rounded-t-2xl md:rounded-2xl flex flex-col overflow-hidden floating-elevation"
          >
            {/* Sticky Chat Header */}
            <header className="shrink-0 px-3.5 py-2.5 border-b border-outline-variant/60 bg-white/75 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <ApnaBazaarAssistantAvatar size="sm" />
                <div className="min-w-0">
                  <h2 className="font-headline text-label-lg font-bold text-on-surface truncate leading-tight">
                    {isCustomer ? "Bazaar Buddy" : "Owner AI Copilot"}
                  </h2>
                  <span className="font-body text-[11px] text-primary block truncate">
                    {isListening ? "Listening..." : "Simulated AI · Text & Voice"}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <select
                  aria-label="Chat language"
                  value={selectedLang}
                  onChange={(e) => setSelectedLang(e.target.value)}
                  className="min-h-[34px] max-w-[98px] rounded-full border border-outline-variant bg-surface px-2 font-label text-[11px] text-on-surface focus:border-primary focus:outline-none"
                >
                  {ASSISTANT_LANGUAGES.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.value}
                    </option>
                  ))}
                </select>

                <Link
                  href={isCustomer ? "/assistant" : "/owner/copilot"}
                  onClick={() => setOpen(false)}
                  aria-label="Open full-screen chat"
                  title="Expand"
                  className="hidden sm:inline-flex w-8 h-8 rounded-full border border-outline-variant bg-surface items-center justify-center text-on-surface-variant hover:text-primary"
                >
                  <Maximize2 className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                </Link>

                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Minimise chat"
                  title="Minimise"
                  className="w-9 h-9 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:border-primary"
                >
                  <Minus className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label="Close chat"
                  title="Close"
                  className="w-9 h-9 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:border-primary"
                >
                  <X className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
                </button>
              </div>
            </header>

            {/* Scrollable Conversation Area */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto px-3.5 py-3 flex flex-col gap-3"
            >
              {messages.map((msg) => {
                if (msg.sender === "user") {
                  return (
                    <div
                      key={msg.id}
                      className="self-end max-w-[85%] rounded-2xl rounded-br-sm bg-primary text-on-primary px-3.5 py-2.5 shadow-sm"
                    >
                      <p className="font-body text-body-sm leading-relaxed">
                        {msg.text}
                      </p>
                    </div>
                  );
                }

                const unchecked = uncheckedMap[msg.id] ?? [];
                const selectedCount = msg.matchedLines
                  ? msg.matchedLines.filter((l) => !unchecked.includes(l.product.id)).length
                  : 0;
                const selectedTotal = msg.matchedLines
                  ? msg.matchedLines
                      .filter((l) => !unchecked.includes(l.product.id))
                      .reduce((s, l) => s + l.lineTotal, 0)
                  : 0;

                return (
                  <div
                    key={msg.id}
                    className="self-start max-w-[92%] rounded-2xl rounded-bl-sm bg-surface border border-outline-variant/70 px-3.5 py-2.5 shadow-sm flex flex-col gap-2.5"
                  >
                    <p className="font-body text-body-sm text-on-surface leading-relaxed">
                      {msg.text}
                    </p>

                    {/* Customer matched grocery lines */}
                    {msg.matchedLines && msg.matchedLines.length > 0 && (
                      <div className="flex flex-col gap-1.5">
                        {msg.matchedLines.map((line) => {
                          const checked = !unchecked.includes(line.product.id);
                          return (
                            <label
                              key={line.product.id}
                              className="flex items-center justify-between gap-2 rounded-xl bg-surface-container/70 px-2.5 py-2 cursor-pointer"
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={msg.confirmed}
                                  onChange={() =>
                                    toggleProductCheck(msg.id, line.product.id)
                                  }
                                  className="rounded border-outline-variant text-primary focus:ring-primary"
                                />
                                <span className="min-w-0">
                                  <span className="font-label text-[12px] font-semibold text-on-surface block truncate">
                                    {line.product.name}
                                  </span>
                                  <span className="font-body text-[11px] text-on-surface-variant block">
                                    {line.quantity} × {line.product.packSize}
                                  </span>
                                </span>
                              </span>
                              <span className="font-label text-[12px] font-bold text-on-surface tabular-nums shrink-0">
                                ₹{line.lineTotal}
                              </span>
                            </label>
                          );
                        })}

                        {msg.confirmed ? (
                          <div className="inline-flex items-center gap-1.5 text-success font-label text-[12px] font-semibold pt-1">
                            <CheckCircle2 className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                            <span>Added to your cart!</span>
                            <Link href="/cart" onClick={() => setOpen(false)} className="underline ml-auto text-primary">
                              View Cart
                            </Link>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={selectedCount === 0}
                            onClick={() =>
                              handleAddMatchedToCart(msg.id, msg.matchedLines!)
                            }
                            className="w-full min-h-[40px] rounded-full bg-accent text-on-accent font-label text-label-sm font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" strokeWidth={2.2} aria-hidden="true" />
                            <span>
                              Add {selectedCount} {selectedCount === 1 ? "item" : "items"} · ₹{selectedTotal}
                            </span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Retailer metrics */}
                    {msg.metrics && msg.metrics.length > 0 && (
                      <div className="grid grid-cols-3 gap-1.5">
                        {msg.metrics.map((m) => (
                          <div
                            key={m.label}
                            className="rounded-xl bg-surface-container/80 p-2 text-center"
                          >
                            <span className="block font-body text-[10px] text-on-surface-variant truncate">
                              {m.label}
                            </span>
                            <span
                              className={`block font-headline text-[12px] font-bold tabular-nums truncate ${
                                m.tone === "error" ? "text-error" : "text-on-surface"
                              }`}
                            >
                              {m.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Retailer stock-in confirmation */}
                    {msg.stockDraft && (
                      msg.confirmed ? (
                        <div className="inline-flex items-center gap-1.5 text-success font-label text-[12px] font-semibold">
                          <CheckCircle2 className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                          <span>
                            Stock updated (+{msg.stockDraft.delta} {msg.stockDraft.unit})
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            handleConfirmStockDraft(msg.id, msg.stockDraft!)
                          }
                          className="w-full min-h-[40px] rounded-full bg-primary text-on-primary font-label text-label-sm font-semibold hover:opacity-92"
                        >
                          Confirm +{msg.stockDraft.delta} {msg.stockDraft.unit} ({msg.stockDraft.productName})
                        </button>
                      )
                    )}
                  </div>
                );
              })}

              {/* Typing / loading indicator */}
              {isTyping && (
                <div
                  aria-label="Assistant is typing"
                  className="self-start rounded-2xl rounded-bl-sm bg-surface border border-outline-variant/70 px-4 py-3 inline-flex items-center gap-1.5"
                >
                  <span className="w-2 h-2 rounded-full bg-primary/60 animate-bounce [animation-delay:-0.2s]" />
                  <span className="w-2 h-2 rounded-full bg-primary/60 animate-bounce [animation-delay:-0.1s]" />
                  <span className="w-2 h-2 rounded-full bg-primary/60 animate-bounce" />
                </div>
              )}

              {/* Subtle quick suggestion chips at the start of conversation */}
              {messages.length === 1 && !isTyping && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {quickChips.slice(0, 3).map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => handleSendMessage(chip)}
                      className="min-h-[34px] px-3 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-[11px] hover:border-primary text-left"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Voice Notice (Honest feedback when unsupported or blocked) */}
            {voiceNotice && (
              <div
                role="status"
                className="shrink-0 mx-3 mb-2 rounded-xl bg-accent-container/85 px-3 py-2 font-body text-[11px] text-on-accent-container flex items-start justify-between gap-2"
              >
                <span>{voiceNotice}</span>
                <button
                  type="button"
                  onClick={() => setVoiceNotice("")}
                  aria-label="Dismiss voice notice"
                  className="font-bold shrink-0"
                >
                  ×
                </button>
              </div>
            )}

            {/* Pinned Keyboard-Safe Input Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="shrink-0 p-2.5 border-t border-outline-variant/60 bg-white/85 flex items-center gap-2 safe-area-pb"
            >
              <button
                type="button"
                onClick={handleToggleVoice}
                aria-label={isListening ? "Stop voice input" : "Start voice input"}
                aria-pressed={isListening}
                className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-all ${
                  isListening
                    ? "bg-error text-on-error animate-pulse"
                    : "bg-surface border border-outline-variant text-primary hover:border-primary"
                }`}
              >
                {isListening ? (
                  <MicOff className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Mic className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
                )}
              </button>

              <input
                ref={inputRef}
                type="text"
                enterKeyHint="send"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={
                  isListening
                    ? "Listening... speak now"
                    : isCustomer
                      ? "Type or speak groceries..."
                      : "Ask sales, stock, or restock..."
                }
                className="flex-1 min-w-0 min-h-[44px] rounded-full border border-outline-variant bg-surface px-4 text-base md:text-body-sm text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />

              <button
                type="submit"
                disabled={!inputText.trim() || isTyping}
                aria-label="Send message"
                className="w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 hover:opacity-92 disabled:opacity-45 disabled:cursor-not-allowed transition-opacity"
              >
                <Send className="w-[18px] h-[18px]" strokeWidth={2} aria-hidden="true" />
              </button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
