import { useState, useEffect, useRef } from 'react';
import {
    FiCpu,
    FiSend,
    FiTrash2,
    FiTrendingUp,
    FiCopy,
    FiZap,
    FiMessageSquare,
    FiInfo
} from 'react-icons/fi';
import { apiFetch } from '../config/api';
import { useToast } from '../context/ToastContext';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { Spinner } from '../components/ui/Feedback';

function parseList(raw = '') {
    return raw
        .split('\n')
        .map((line) => line.replace(/^\d+[.)]\s*/, '').trim())
        .filter(Boolean);
}

function BittuChatTab() {
    const toast = useToast();
    const [messages, setMessages] = useState([]);
    const [starters, setStarters] = useState([]);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(true);
    const [sending, setSending] = useState(false);
    const [isFallback, setIsFallback] = useState(false);
    const endRef = useRef(null);

    useEffect(() => {
        Promise.all([
            apiFetch('/chatbot/history?limit=60'),
            apiFetch('/chatbot/suggestions')
        ])
            .then(([hist, sugg]) => {
                setMessages(Array.isArray(hist?.history) ? hist.history : []);
                setStarters(Array.isArray(sugg?.suggestions) ? sugg.suggestions : []);
            })
            .catch((err) => toast.error(err.message || 'Could not load AI chat'))
            .finally(() => setLoading(false));
    }, [toast]);

    useEffect(() => {
        endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages.length, sending]);

    const sendMessage = async (rawText) => {
        const text = (rawText ?? input).trim();
        if (!text || sending) return;
        setInput('');
        setSending(true);
        const tempId = `temp-${Date.now()}`;
        setMessages((prev) => [...prev, { id: tempId, sender: 'user', message: text, createdAt: new Date().toISOString() }]);

        try {
            const res = await apiFetch('/chatbot/message', {
                method: 'POST',
                body: { message: text }
            });
            if (res.isFallback) setIsFallback(true);
            setMessages((prev) => [
                ...prev,
                res.message || { id: `bot-${Date.now()}`, sender: 'bot', message: res.response, createdAt: new Date().toISOString() }
            ]);
        } catch (err) {
            toast.error(err.message || 'Could not get a reply');
            setMessages((prev) => prev.filter((m) => m.id !== tempId));
        } finally {
            setSending(false);
        }
    };

    const handleClear = async () => {
        const ok = await toast.confirm({
            title: 'Clear chat history?',
            message: 'All previous messages with Bittu will be deleted.',
            confirmLabel: 'Clear history',
            danger: true
        });
        if (!ok) return;
        try {
            await apiFetch('/chatbot/clear', { method: 'DELETE' });
            setMessages([]);
            toast.success('Chat history cleared');
        } catch (err) {
            toast.error(err.message);
        }
    };

    return (
        <div className="rounded-3xl bg-surface border border-line flex flex-col h-[calc(100vh-14.5rem)] min-h-[460px] overflow-hidden card-shadow">
            <div className="px-5 py-3.5 border-b border-line flex items-center justify-between shrink-0">
                <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#6d28d9] to-[#d93e1b] text-white flex items-center justify-center">
                        <FiCpu className="w-4 h-4" />
                    </div>
                    <div>
                        <p className="text-sm font-bold text-ink">Bittu AI Companion</p>
                        <p className="text-xs text-muted">
                            {isFallback ? 'Offline fallback mode' : 'Powered by Mistral AI'}
                        </p>
                    </div>
                </div>
                {messages.length > 0 && (
                    <Button variant="ghost" size="sm" onClick={handleClear}>
                        <FiTrash2 className="w-4 h-4" /> Clear
                    </Button>
                )}
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
                {loading ? (
                    <Spinner size="sm" label="Loading conversation..." />
                ) : messages.length === 0 ? (
                    <div className="text-center py-8 space-y-5">
                        <div className="space-y-1.5">
                            <h3 className="font-display text-lg font-bold text-ink">Hey! I am Bittu.</h3>
                            <p className="text-sm text-muted max-w-md mx-auto">
                                Ask me for captions, post ideas, Samvaad tips, or just chat about your day.
                            </p>
                        </div>
                        <div className="flex flex-wrap justify-center gap-2 max-w-xl mx-auto">
                            {starters.map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    onClick={() => sendMessage(s)}
                                    className="px-3.5 py-2 rounded-2xl bg-subtle hover:bg-accent-soft hover:text-accent border border-line text-xs font-medium text-ink transition text-left"
                                >
                                    {s}
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    messages.map((m) => (
                        <div key={m.id} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <div
                                className={`max-w-[82%] px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                                    m.sender === 'user'
                                        ? 'bg-accent-fill text-white rounded-br-sm'
                                        : 'bg-subtle text-ink border border-line rounded-bl-sm'
                                }`}
                            >
                                {m.message}
                            </div>
                        </div>
                    ))
                )}

                {sending && (
                    <div className="flex justify-start">
                        <div className="px-4 py-3 rounded-2xl bg-subtle border border-line text-xs text-muted inline-flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-accent animate-bounce" />
                            Bittu is thinking...
                        </div>
                    </div>
                )}
                <div ref={endRef} />
            </div>

            <form
                onSubmit={(e) => {
                    e.preventDefault();
                    sendMessage();
                }}
                className="p-3.5 border-t border-line flex items-center gap-2 shrink-0 bg-surface"
            >
                <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder="Ask Bittu anything..."
                    maxLength={1000}
                    className="flex-1 px-4 py-2.5 rounded-2xl bg-subtle text-ink placeholder:text-muted text-sm outline-none focus:ring-2 focus:ring-accent"
                />
                <Button type="submit" disabled={!input.trim() || sending} aria-label="Send message">
                    <FiSend className="w-4 h-4" />
                </Button>
            </form>
        </div>
    );
}

function ContentIdeasTab() {
    const toast = useToast();
    const [topic, setTopic] = useState('');
    const [ideas, setIdeas] = useState([]);
    const [trends, setTrends] = useState([]);
    const [loadingIdeas, setLoadingIdeas] = useState(false);
    const [loadingTrends, setLoadingTrends] = useState(true);
    const [activeIdea, setActiveIdea] = useState(null);
    const [analysis, setAnalysis] = useState('');
    const [loadingAnalysis, setLoadingAnalysis] = useState(false);

    useEffect(() => {
        apiFetch('/chatbot/trending-topics')
            .then((res) => setTrends(parseList(res?.response)))
            .catch(() => setTrends([]))
            .finally(() => setLoadingTrends(false));
    }, []);

    const generate = async (selectedTopic) => {
        const clean = (selectedTopic ?? topic).trim();
        if (!clean) return;
        setTopic(clean);
        setLoadingIdeas(true);
        try {
            const res = await apiFetch('/chatbot/content-suggestions', {
                method: 'POST',
                body: { message: clean }
            });
            setIdeas(parseList(res?.response));
            if (res?.isFallback) {
                toast.info('Showing curated fallback ideas (AI service unreachable).');
            }
        } catch (err) {
            toast.error(err.message || 'Could not generate ideas');
        } finally {
            setLoadingIdeas(false);
        }
    };

    const copyIdea = async (text) => {
        try {
            await navigator.clipboard.writeText(text);
            toast.success('Copied to clipboard');
        } catch {
            toast.error('Could not copy text');
        }
    };

    const elaborate = async (idea) => {
        setActiveIdea(idea);
        setAnalysis('');
        setLoadingAnalysis(true);
        try {
            const res = await apiFetch('/chatbot/elaborate-suggestion', {
                method: 'POST',
                body: { suggestion: idea }
            });
            setAnalysis(res?.analysis || '');
        } catch (err) {
            setAnalysis(err.message || 'Could not analyze idea');
        } finally {
            setLoadingAnalysis(false);
        }
    };

    return (
        <div className="grid lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-5">
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        generate();
                    }}
                    className="rounded-3xl bg-surface border border-line p-5 card-shadow space-y-3"
                >
                    <label htmlFor="ai-topic" className="block text-sm font-bold text-ink">
                        Generate Viral Reel & Post Ideas
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                        <input
                            id="ai-topic"
                            type="text"
                            value={topic}
                            onChange={(e) => setTopic(e.target.value)}
                            placeholder="e.g. College hackathons, coffee photography, React tips..."
                            maxLength={200}
                            className="flex-1 px-4 py-2.5 rounded-xl bg-subtle text-ink placeholder:text-muted text-sm outline-none focus:ring-2 focus:ring-accent"
                        />
                        <Button type="submit" loading={loadingIdeas} disabled={!topic.trim()}>
                            <FiZap className="w-4 h-4" /> Generate
                        </Button>
                    </div>
                </form>

                {loadingIdeas ? (
                    <Spinner label="Brainstorming ideas..." />
                ) : ideas.length > 0 ? (
                    <div className="space-y-3">
                        {ideas.map((idea, idx) => (
                            <div
                                key={`${idx}-${idea.slice(0, 12)}`}
                                className="rounded-2xl bg-surface border border-line p-4 flex items-start gap-3 card-shadow hover:border-accent/40 transition"
                            >
                                <span className="w-7 h-7 rounded-xl bg-accent-soft text-accent text-xs font-bold flex items-center justify-center shrink-0">
                                    {idx + 1}
                                </span>
                                <p className="flex-1 text-sm text-ink leading-relaxed">{idea}</p>
                                <div className="flex items-center gap-1 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => elaborate(idea)}
                                        aria-label="Break down idea"
                                        title="Strategy breakdown"
                                        className="p-2 rounded-xl text-muted hover:text-accent hover:bg-accent-soft transition"
                                    >
                                        <FiInfo className="w-4 h-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => copyIdea(idea)}
                                        aria-label="Copy idea"
                                        title="Copy"
                                        className="p-2 rounded-xl text-muted hover:text-ink hover:bg-subtle transition"
                                    >
                                        <FiCopy className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="rounded-3xl border border-dashed border-line p-10 text-center text-sm text-muted">
                        Enter a topic above or click a trending theme to generate 8 ready-to-post ideas.
                    </div>
                )}
            </div>

            <aside className="lg:col-span-4 rounded-3xl bg-surface border border-line p-5 card-shadow h-fit">
                <div className="flex items-center gap-2 mb-4">
                    <FiTrendingUp className="w-4 h-4 text-rose" />
                    <h3 className="text-sm font-bold text-ink">Trending Themes</h3>
                </div>
                {loadingTrends ? (
                    <Spinner size="sm" />
                ) : trends.length === 0 ? (
                    <p className="text-xs text-muted">No trending themes loaded.</p>
                ) : (
                    <div className="flex flex-wrap gap-2">
                        {trends.map((t) => (
                            <button
                                key={t}
                                type="button"
                                onClick={() => generate(t)}
                                className="px-3 py-1.5 rounded-xl bg-subtle hover:bg-accent-soft hover:text-accent border border-line text-xs font-semibold text-ink transition"
                            >
                                {t}
                            </button>
                        ))}
                    </div>
                )}
            </aside>

            {activeIdea && (
                <Modal open onClose={() => setActiveIdea(null)} title="Idea Breakdown" subtitle={activeIdea} maxWidth="max-w-md">
                    {loadingAnalysis ? (
                        <Spinner size="sm" label="Analyzing hook & execution..." />
                    ) : (
                        <p className="text-sm text-ink leading-relaxed whitespace-pre-wrap">{analysis}</p>
                    )}
                </Modal>
            )}
        </div>
    );
}

export default function AIStudio({ defaultTab = 'chat' }) {
    const [tab, setTab] = useState(defaultTab);

    return (
        <div className="max-w-5xl mx-auto px-3 sm:px-6 pt-5 pb-10 space-y-5">
            <div className="rounded-[30px] bg-gradient-to-r from-[#6d28d9] via-[#7c3aed] to-[#d93e1b] text-white p-6 sticker-shadow flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#fde68a]">Creative Lab · Mistral AI</p>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">Bittu AI Studio</h1>
                    <p className="text-sm text-white/90">Riff on ideas, catch trends, or chat like a creative co-pilot</p>
                </div>

                <div className="inline-flex p-1 rounded-2xl bg-black/20 backdrop-blur-sm self-start">
                    <button
                        type="button"
                        onClick={() => setTab('chat')}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition ${
                            tab === 'chat' ? 'bg-white text-[#1b1714] shadow-sm' : 'text-white/90 hover:text-white'
                        }`}
                    >
                        <FiMessageSquare className="w-4 h-4" /> Bittu Chat
                    </button>
                    <button
                        type="button"
                        onClick={() => setTab('ideas')}
                        className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition ${
                            tab === 'ideas' ? 'bg-amber-fill text-[#1b1714] shadow-sm' : 'text-white/90 hover:text-white'
                        }`}
                    >
                        <FiZap className="w-4 h-4" /> Idea Lab
                    </button>
                </div>
            </div>

            {tab === 'chat' ? <BittuChatTab /> : <ContentIdeasTab />}
        </div>
    );
}
