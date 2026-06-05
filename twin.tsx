'use client';

import Image from 'next/image';
import { ReactNode, useEffect, useRef, useState } from 'react';
import {
    ArrowUpRight,
    BriefcaseBusiness,
    Code2,
    MoonStar,
    Send,
    SunMedium,
    User,
} from 'lucide-react';

interface Message {
    id: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp: Date;
}

type ThemeMode = 'light' | 'dark';

const THEME_STORAGE_KEY = 'dishan-twin-theme';
const starterPrompts = [
    'What are Dishan’s strongest technical skills?',
    'Which projects best represent Dishan’s product thinking?',
    'How does Dishan use AI in real production workflows?',
    'Why would Dishan be a strong fit for an AI-focused company?',
];

const spotlightItems = [
    'Explains projects, tools, and technical decision-making in plain English.',
    'Helps recruiters understand delivery style, strengths, and product mindset.',
    'Presents Dishan as a builder who can ship, not just describe ideas.',
];

const profileStats = [
    { label: 'Role focus', value: 'AI Engineer' },
    { label: 'Company lens', value: 'Skills + fit' },
    { label: 'Conversation mode', value: 'Live resume bot' },
];

const renderInlineContent = (text: string) =>
    text
        .split(/(\*\*.*?\*\*)/g)
        .filter(Boolean)
        .map((segment, index) => {
            const boldMatch = segment.match(/^\*\*(.*?)\*\*$/);

            if (boldMatch) {
                return (
                    <strong key={`${boldMatch[1]}-${index}`} className="font-semibold">
                        {boldMatch[1]}
                    </strong>
                );
            }

            return segment.replace(/\*\*/g, '');
        });

const renderAssistantContent = (content: string) => {
    const lines = content.replace(/\r/g, '').split('\n');
    const blocks: ReactNode[] = [];
    let index = 0;

    while (index < lines.length) {
        const currentLine = lines[index].trim();

        if (!currentLine) {
            index += 1;
            continue;
        }

        const headingMatch = currentLine.match(/^#{1,3}\s+(.*)$/);
        if (headingMatch) {
            blocks.push(
                <h4 key={`heading-${index}`} className="message-heading">
                    {renderInlineContent(headingMatch[1])}
                </h4>
            );
            index += 1;
            continue;
        }

        if (/^\d+\.\s+/.test(currentLine)) {
            const items: ReactNode[] = [];

            while (index < lines.length) {
                const listLine = lines[index].trim();
                const listMatch = listLine.match(/^\d+\.\s+(.*)$/);

                if (!listMatch) {
                    break;
                }

                items.push(
                    <li key={`ordered-${index}`}>{renderInlineContent(listMatch[1])}</li>
                );
                index += 1;
            }

            blocks.push(
                <ol key={`ordered-block-${index}`} className="message-list message-list-ordered">
                    {items}
                </ol>
            );
            continue;
        }

        if (/^[-*]\s+/.test(currentLine)) {
            const items: ReactNode[] = [];

            while (index < lines.length) {
                const listLine = lines[index].trim();
                const listMatch = listLine.match(/^[-*]\s+(.*)$/);

                if (!listMatch) {
                    break;
                }

                items.push(
                    <li key={`unordered-${index}`}>{renderInlineContent(listMatch[1])}</li>
                );
                index += 1;
            }

            blocks.push(
                <ul key={`unordered-block-${index}`} className="message-list message-list-unordered">
                    {items}
                </ul>
            );
            continue;
        }

        const paragraphLines: string[] = [];

        while (index < lines.length) {
            const paragraphLine = lines[index].trim();

            if (
                !paragraphLine ||
                /^#{1,3}\s+/.test(paragraphLine) ||
                /^\d+\.\s+/.test(paragraphLine) ||
                /^[-*]\s+/.test(paragraphLine)
            ) {
                break;
            }

            paragraphLines.push(paragraphLine.replace(/\s{2,}$/g, ''));
            index += 1;
        }

        blocks.push(
            <p key={`paragraph-${index}`} className="message-paragraph">
                {renderInlineContent(paragraphLines.join(' '))}
            </p>
        );
    }

    return <div className="message-rich-text">{blocks}</div>;
};

export default function Twin() {
    const [messages, setMessages] = useState<Message[]>([]);
    const [input, setInput] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [sessionId, setSessionId] = useState<string>('');
    const [theme, setTheme] = useState<ThemeMode>(() => {
        if (typeof window === 'undefined') {
            return 'light';
        }

        const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (storedTheme === 'light' || storedTheme === 'dark') {
            return storedTheme;
        }

        return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    });
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    useEffect(() => {
        document.documentElement.dataset.theme = theme;
        window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    }, [theme]);

    const handleThemeToggle = () => {
        setTheme((currentTheme) => (currentTheme === 'dark' ? 'light' : 'dark'));
    };

    const handlePromptClick = (prompt: string) => {
        setInput(prompt);
        inputRef.current?.focus();
    };

    const formatTime = (timestamp: Date) =>
        timestamp.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
        });

    const sendMessage = async () => {
        if (!input.trim() || isLoading) return;

        const userMessage: Message = {
            id: Date.now().toString(),
            role: 'user',
            content: input,
            timestamp: new Date(),
        };

        setMessages(prev => [...prev, userMessage]);
        setInput('');
        setIsLoading(true);

        try {
            const response = await fetch('https://49f2fwwaub.execute-api.ap-south-1.amazonaws.com/chat', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    message: input,
                    session_id: sessionId || undefined,
                }),
            });

            if (!response.ok) throw new Error('Failed to send message');

            const data = await response.json();

            if (!sessionId) {
                setSessionId(data.session_id);
            }

            const assistantMessage: Message = {
                id: (Date.now() + 1).toString(),
                role: 'assistant',
                content: data.response,
                timestamp: new Date(),
            };

            setMessages(prev => [...prev, assistantMessage]);
        } catch (error) {
            console.error('Error:', error);
            // Add error message
            const errorMessage: Message = {
                id: (Date.now() + 1).toString(),
                role: 'assistant',
                content: 'Sorry, I encountered an error. Please try again.',
                timestamp: new Date(),
            };
            setMessages(prev => [...prev, errorMessage]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    };

    return (
        <main className="relative min-h-screen overflow-hidden px-4 py-5 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-7xl flex-col gap-5">
                <header className="liquid-panel flex items-center justify-between rounded-[28px] px-5 py-4 sm:px-6">
                    <div className="flex items-center gap-3">
                        <div className="brand-mark">
                            <Image
                                src="/dishan-ai-twin-mark.png"
                                alt="Dishan ai twin mark"
                                width={44}
                                height={44}
                                className="h-full w-full rounded-full object-cover"
                            />
                        </div>
                        <div>
                            <p className="label-text">Resume AI Bot</p>
                            <h1 className="text-lg font-semibold tracking-[-0.03em] sm:text-xl">
                                <strong>Dishan ai twin</strong>
                            </h1>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="hidden items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs text-[var(--text-secondary)] backdrop-blur-xl sm:flex">
                            <span className="status-dot" />
                            Apple-inspired light and dark surfaces
                        </div>
                        <button
                            type="button"
                            onClick={handleThemeToggle}
                            className="theme-toggle"
                            aria-label="Toggle color theme"
                        >
                            <SunMedium className="theme-icon h-4 w-4" />
                            <MoonStar className="theme-icon theme-icon-overlay h-4 w-4" />
                        </button>
                    </div>
                </header>

                <div className="grid gap-5 lg:grid-cols-[1.02fr_1.38fr]">
                    <section className="liquid-panel relative overflow-hidden rounded-[32px] p-6 sm:p-8">
                        <div className="absolute inset-x-8 top-0 h-32 rounded-full bg-[radial-gradient(circle,_rgba(110,200,255,0.24),_transparent_65%)] blur-3xl" />

                        <div className="relative">
                            <div className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/14 px-3 py-1 text-xs font-medium text-[var(--text-secondary)] backdrop-blur-xl">
                                <BriefcaseBusiness className="h-3.5 w-3.5" />
                                Designed for hiring teams and recruiters
                            </div>

                            <h2 className="mt-5 max-w-xl text-4xl font-semibold tracking-[-0.05em] sm:text-5xl">
                                <strong>Dishan ai twin</strong>
                            </h2>

                            <div className="mt-6 flex flex-wrap gap-3">
                                {spotlightItems.map((item) => (
                                    <div key={item} className="glass-chip">
                                        <ArrowUpRight className="h-4 w-4" />
                                        <span>{item}</span>
                                    </div>
                                ))}
                            </div>

                            <div className="mt-8 grid gap-3 sm:grid-cols-3">
                                {profileStats.map((stat) => (
                                    <div key={stat.label} className="hero-stat">
                                        <p className="label-text">{stat.label}</p>
                                        <p className="mt-2 text-lg font-semibold tracking-[-0.03em]">
                                            {stat.value}
                                        </p>
                                    </div>
                                ))}
                            </div>

                            <div className="mt-8 rounded-[28px] border border-[var(--subtle-border)] bg-[var(--surface-secondary)] p-5 shadow-[var(--shadow-soft)]">
                                <div className="flex items-center gap-2">
                                    <Code2 className="h-4 w-4 text-[var(--accent-strong)]" />
                                    <p className="label-text">Suggested recruiter prompts</p>
                                </div>
                                <div className="mt-4 grid gap-3">
                                    {starterPrompts.map((prompt) => (
                                        <button
                                            key={prompt}
                                            type="button"
                                            onClick={() => handlePromptClick(prompt)}
                                            className="prompt-card text-left"
                                        >
                                            {prompt}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </section>

                    <section className="liquid-panel flex min-h-[720px] flex-col rounded-[32px] p-3 sm:p-4">
                        <div className="chat-toolbar">
                            <div className="flex items-center gap-3">
                                <div className="avatar-shell">
                                    <Image
                                        src="/dishan-ai-twin-mark.png"
                                        alt="Dishan ai twin"
                                        width={36}
                                        height={36}
                                        className="h-full w-full rounded-full object-cover"
                                    />
                                </div>
                                <div>
                                    <p className="text-sm font-semibold tracking-[-0.03em]">
                                        <strong>Dishan ai twin</strong>
                                    </p>
                                    <p className="text-xs text-[var(--text-secondary)]">
                                        Resume intelligence for companies
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2 rounded-full border border-[var(--subtle-border)] bg-[var(--surface-secondary)] px-3 py-1 text-xs text-[var(--text-secondary)]">
                                <span className="status-dot" />
                                {sessionId ? 'Session active' : 'Ready to start'}
                            </div>
                        </div>

                        <div className="relative mt-3 flex-1 overflow-hidden rounded-[28px] border border-[var(--subtle-border)] bg-[var(--chat-surface)]">
                            <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[var(--chat-top-glow)] to-transparent" />

                            <div className="message-scroll h-full overflow-y-auto px-4 py-5 sm:px-6">
                                {messages.length === 0 ? (
                                    <div className="flex h-full flex-col items-center justify-center px-2 py-10 text-center">
                                        <div className="empty-orb">
                                            <Image
                                                src="/dishan-ai-twin-mark.png"
                                                alt="Dishan ai twin"
                                                width={68}
                                                height={68}
                                                className="h-full w-full rounded-[1.4rem] object-cover"
                                            />
                                        </div>
                                        <h3 className="mt-5 text-2xl font-semibold tracking-[-0.04em]">
                                            Meet Dishan&apos;s digital twin
                                        </h3>
                                        <p className="mt-3 max-w-xl text-sm leading-6 text-[var(--text-secondary)] sm:text-base">
                                            Ask about projects, technical depth, AI workflows,
                                            product judgment, or the kinds of teams where Dishan
                                            can create the most leverage.
                                        </p>
                                        <div className="mt-8 grid w-full max-w-2xl gap-3 sm:grid-cols-2">
                                            {starterPrompts.map((prompt) => (
                                                <button
                                                    key={prompt}
                                                    type="button"
                                                    onClick={() => handlePromptClick(prompt)}
                                                    className="prompt-card text-left"
                                                >
                                                    {prompt}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        {messages.map((message) => (
                                            <div
                                                key={message.id}
                                                className={`flex items-end gap-3 ${
                                                    message.role === 'user'
                                                        ? 'justify-end'
                                                        : 'justify-start'
                                                }`}
                                            >
                                                {message.role === 'assistant' && (
                                                    <div className="avatar-shell">
                                                        <Image
                                                            src="/dishan-ai-twin-mark.png"
                                                            alt="Dishan ai twin"
                                                            width={36}
                                                            height={36}
                                                            className="h-full w-full rounded-full object-cover"
                                                        />
                                                    </div>
                                                )}

                                                <div
                                                    className={`message-bubble ${
                                                        message.role === 'user'
                                                            ? 'message-user'
                                                            : 'message-assistant'
                                                    }`}
                                                >
                                                    <div className="mb-2 flex items-center justify-between gap-4 text-[11px] uppercase tracking-[0.16em]">
                                                        <span>
                                                            {message.role === 'user'
                                                                ? 'You'
                                                                : 'DISHAN TWIN'}
                                                        </span>
                                                        <span>{formatTime(message.timestamp)}</span>
                                                    </div>
                                                    {message.role === 'assistant' ? (
                                                        renderAssistantContent(message.content)
                                                    ) : (
                                                        <p className="whitespace-pre-wrap text-sm leading-6 sm:text-[15px]">
                                                            {message.content}
                                                        </p>
                                                    )}
                                                </div>

                                                {message.role === 'user' && (
                                                    <div className="avatar-shell user-avatar">
                                                        <User className="h-[18px] w-[18px]" />
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {isLoading && (
                                    <div className="mt-4 flex items-end gap-3 justify-start">
                                        <div className="avatar-shell">
                                            <Image
                                                src="/dishan-ai-twin-mark.png"
                                                alt="Dishan ai twin"
                                                width={36}
                                                height={36}
                                                className="h-full w-full rounded-full object-cover"
                                            />
                                        </div>
                                        <div className="message-bubble message-assistant max-w-[240px]">
                                            <div className="flex items-center gap-2">
                                                <div className="typing-dot animate-bounce" />
                                                <div className="typing-dot animate-bounce delay-100" />
                                                <div className="typing-dot animate-bounce delay-200" />
                                            </div>
                                        </div>
                                    </div>
                                )}

                                <div ref={messagesEndRef} />
                            </div>
                        </div>

                        <div className="mt-3 rounded-[28px] border border-[var(--subtle-border)] bg-[var(--composer-surface)] p-3 shadow-[var(--shadow-soft)]">
                            <div className="flex items-end gap-3">
                                <textarea
                                    ref={inputRef}
                                    value={input}
                                    onChange={(e) => setInput(e.target.value)}
                                    onKeyDown={handleKeyPress}
                                    placeholder="Ask about Dishan’s strengths, projects, or fit for your team..."
                                    className="composer-textarea"
                                    disabled={isLoading}
                                    rows={1}
                                />
                                <button
                                    type="button"
                                    onClick={sendMessage}
                                    disabled={!input.trim() || isLoading}
                                    className="send-button"
                                >
                                    <Send className="h-5 w-5" />
                                </button>
                            </div>
                        </div>
                    </section>
                </div>
            </div>
        </main>
    );
}
