import { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, X } from 'lucide-react';
import { askAi, fetchAiStatus } from '../api/ai';
import { errorMessage } from '../api/client';
import AiAnswer from './AiAnswer';

const SUGGESTIONS = [
  'Which products are declining and what does our policy recommend?',
  'Which products are low on stock?',
  'Why is the Smart Watch price going up?',
];

// Floating assistant in the bottom-right corner. It stays mounted, so the chat is kept.
export default function AskAi() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(null);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  const input = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    fetchAiStatus()
      .then(setStatus)
      .catch(() => setStatus({ online: false }));
    input.current?.focus();
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, busy]);

  const ask = async (text) => {
    const q = text.trim();
    if (!q || busy) return;
    const history = messages
      .filter((m) => !m.error)
      .slice(-6)
      .map((m) => ({ role: m.role, content: (m.content ?? m.result.answer).slice(0, 4000) }));
    setMessages((list) => [...list, { role: 'user', content: q }]);
    setQuestion('');
    setBusy(true);
    try {
      const result = await askAi(q, history);
      setMessages((list) => [...list, { role: 'assistant', result }]);
    } catch (err) {
      setMessages((list) => [
        ...list,
        { role: 'assistant', content: errorMessage(err), error: true },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const offline = status && !status.online;

  return (
    <>
      <section
        role="dialog"
        aria-label="AI Pricing Assistant"
        className={`fixed bottom-24 right-6 z-40 flex h-[34rem] max-h-[calc(100vh-8rem)] w-96 max-w-[calc(100vw-3rem)] origin-bottom-right flex-col overflow-hidden rounded-lg border border-line bg-white shadow-xl transition-all duration-200 ${
          open ? 'visible scale-100 opacity-100' : 'invisible scale-95 opacity-0'
        }`}
      >
        <header className="flex items-center gap-3 border-b border-line px-4 py-3">
          <div className="flex-1">
            <h2 className="text-sm font-semibold text-slate-900">Pricing assistant</h2>
            <p className="text-xs text-slate-500">
              {status ? (offline ? 'Offline' : 'Online') : 'Checking…'}
            </p>
          </div>
          <button
            onClick={() => setOpen(false)}
            aria-label="Close assistant"
            className="text-slate-400 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </header>
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {offline && (
            <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              AI assistant offline. {status.reason && `${status.reason}. `}The rest of the app works
              as usual.
            </p>
          )}
          {!messages.length &&
            SUGGESTIONS.map((s) => (
              <button
                key={s}
                className="btn-secondary w-full !justify-start text-left"
                disabled={offline}
                onClick={() => ask(s)}
              >
                {s}
              </button>
            ))}
          {messages.map((m, i) => (
            <div
              key={i}
              className={
                m.role === 'user'
                  ? 'ml-8 rounded-lg bg-slate-100 p-3 text-sm'
                  : 'mr-4 rounded-lg border border-line p-3'
              }
            >
              {m.result ? (
                <AiAnswer result={m.result} />
              ) : (
                <p className={`text-sm ${m.error ? 'text-down-fg' : ''}`}>{m.content}</p>
              )}
            </div>
          ))}
          {busy && (
            <p className="animate-pulse text-sm text-slate-500">
              Thinking… this can take a minute.
            </p>
          )}
          <div ref={end} />
        </div>
        <form
          className="flex gap-2 border-t border-line p-3"
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
        >
          <input
            ref={input}
            className="input"
            aria-label="Question"
            placeholder="Ask about demand, stock or prices"
            maxLength={1000}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <button
            className="btn-primary"
            aria-label="Send"
            disabled={busy || offline || !question.trim()}
          >
            <Send size={16} />
          </button>
        </form>
      </section>
      <button
        onClick={() => setOpen(!open)}
        aria-label={open ? 'Hide AI assistant' : 'Ask AI'}
        aria-expanded={open}
        className={`fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-primary-600 text-white shadow-lg transition-colors hover:bg-primary-700 ${
          open ? '' : 'motion-safe:animate-float'
        }`}
      >
        {open ? <X size={24} /> : <MessageSquare size={22} />}
      </button>
    </>
  );
}
