import { useCallback, useEffect, useRef, useState } from 'react';
import { Send, Sparkles } from 'lucide-react';
import { askAi, fetchAiStatus } from '../api/ai';
import { errorMessage } from '../api/client';
import AiAnswer from './AiAnswer';
import Drawer from './Drawer';

const SUGGESTIONS = [
  'Which products are declining and what does our policy recommend?',
  'Which products are low on stock?',
  'Why is the Smart Watch price going up?',
];

export default function AskAi() {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(null);
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef(null);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (open)
      fetchAiStatus()
        .then(setStatus)
        .catch(() => setStatus({ online: false }));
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
      <button className="btn-secondary" onClick={() => setOpen(true)}>
        <Sparkles size={16} /> Ask AI
      </button>
      <Drawer open={open} title="AI Pricing Assistant" onClose={close}>
        {offline && (
          <p role="alert" className="mb-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
            AI assistant offline. {status.reason && `${status.reason}. `}The rest of the app works
            as usual.
          </p>
        )}
        <div className="space-y-3 pb-3">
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
                  ? 'ml-8 rounded-lg bg-primary-50 p-3 text-sm'
                  : 'rounded-lg border border-line p-3'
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
          className="sticky bottom-0 flex gap-2 bg-white py-2"
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
        >
          <input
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
      </Drawer>
    </>
  );
}
