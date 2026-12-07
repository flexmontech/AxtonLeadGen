import { useState, useRef, useEffect, type FormEvent } from 'react';
import { MessageSquare, Send, Sparkles, X } from 'lucide-react';
import { chatWithAssistantApi } from '../api/client';
import { getLeadQualification } from '../utils/qualification';
import type { Lead } from '../types/lead';

interface ChatbotWidgetProps {
  leads: Lead[];
}

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

const QUICK_SUGGESTIONS = [
  'How do I qualify leads?',
  'Tips for clinching venue GMs',
  'What is iDrink app?',
  'Summarize my workspace',
];

export function ChatbotWidget({ leads }: ChatbotWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      text: "Hello! I'm your iDrink Assistant. How can I help you discover, qualify, or clinch nightlife venues today?",
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [isOpen, messages]);

  const highFitCount = leads.filter(
    (l) => getLeadQualification(l).grade === 'high',
  ).length;

  const categories = Array.from(new Set(leads.map((l) => l.category)));

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend ?? inputValue).trim();
    if (!text || sending) return;

    if (!textToSend) {
      setInputValue('');
    }

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', text }];
    setMessages(nextMessages);
    setSending(true);

    try {
      const history = nextMessages.slice(0, -1);
      const res = await chatWithAssistantApi({
        message: text,
        history,
        leadsContext: {
          total: leads.length,
          categories,
          highFitCount,
        },
      });
      setMessages([...nextMessages, { role: 'model', text: res.reply }]);
    } catch (err) {
      setMessages([
        ...nextMessages,
        {
          role: 'model',
          text:
            err instanceof Error
              ? `Assistant note: ${err.message}`
              : 'Sorry, I encountered an error answering your question.',
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleSendMessage();
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="group relative inline-flex items-center gap-2.5 px-4.5 py-3.5 bg-gradient-to-r from-[#6E1220] to-[#8C1D2E] text-white rounded-full shadow-2xl border-2 border-[#F6D36B] hover:scale-105 transition-all duration-200"
          aria-label="Open iDrink Assistant"
        >
          <span className="absolute -top-1 -right-1 flex h-3 w-3">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#F6D36B] opacity-75" />
            <span className="relative inline-flex rounded-full h-3 w-3 bg-[#F6D36B]" />
          </span>
          <MessageSquare className="w-5 h-5 text-[#FFE7A3]" />
          <span className="text-xs font-semibold tracking-wide pr-1">
            iDrink Assistant
          </span>
        </button>
      ) : (
        <div className="w-[360px] sm:w-[410px] h-[540px] bg-[#FFFDFB] border border-[#C8949E] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-3 duration-200">
          {/* Header */}
          <div className="px-4 py-3 bg-gradient-to-r from-[#6E1220] to-[#8C1D2E] text-white flex items-center justify-between border-b border-[#8A2331]">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 bg-white/15 rounded-lg">
                <Sparkles className="w-4 h-4 text-[#FFE7A3]" />
              </div>
              <div>
                <h3 className="text-xs font-semibold text-white">
                  iDrink Assistant
                </h3>
                <p className="text-[10px] text-[#FFE7A3]">
                  Partner &amp; Outreach Expert
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1.5 text-white/80 hover:text-white rounded-lg hover:bg-white/15 transition-colors"
              aria-label="Close chat"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FFFDF8]">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-xs ${
                    msg.role === 'user'
                      ? 'bg-[#9E1424] text-white rounded-br-xs'
                      : 'bg-white text-[#180408] border border-[#C8949E] rounded-bl-xs'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.text}</p>
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className="bg-white border border-[#C8949E] rounded-2xl px-4 py-2 text-xs text-[#56202C] italic shadow-xs flex items-center gap-2">
                  <span className="animate-pulse">Assistant is thinking...</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggestions Chips */}
          <div className="px-3 py-2 bg-[#F6E4E7] border-t border-[#C8949E] flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {QUICK_SUGGESTIONS.map((chip, i) => (
              <button
                key={i}
                type="button"
                onClick={() => void handleSendMessage(chip)}
                className="px-2.5 py-1 text-[11px] font-semibold text-[#180408] bg-white border border-[#B9828D] rounded-full hover:bg-[#F9EBEE] whitespace-nowrap shrink-0 transition-colors shadow-2xs"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Input Form */}
          <form
            onSubmit={onSubmit}
            className="p-3 bg-white border-t border-[#C8949E] flex items-center gap-2"
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask about venues, outreach, or iDrink..."
              className="flex-1 px-3 py-2 text-xs text-[#180408] placeholder:text-[#6E3B46] bg-[#FFFDFB] border border-[#B9828D] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#D4AA46]/30 focus:border-[#9E1424]"
            />
            <button
              type="submit"
              disabled={sending || !inputValue.trim()}
              className="inline-flex items-center justify-center p-2.5 text-white bg-[#9E1424] rounded-xl hover:bg-[#820F1C] disabled:opacity-50 transition-colors shrink-0 shadow-xs"
              aria-label="Send message"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
