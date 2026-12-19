import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowUp,
  ChevronLeft,
  FileText,
  Mic,
  MicOff,
  MoreHorizontal,
  Paperclip,
  Smile,
  Trash2,
  X,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useLanguage, type AppLanguage } from '@/lib/i18n';
import { LivingOrb } from './LivingOrb';
import { EmojiPicker } from './EmojiPicker';
import { FormattedReply } from './FormattedReply';
import { useSpeechToText } from './useSpeechToText';
import type { AssistantContext, AssistantResponse } from '@shared/schemas/assistant';

interface AttachedFile {
  id: string;
  name: string;
  size: number;
  type: string;
  previewUrl?: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  attachments?: AttachedFile[];
  suggestedChips?: string[];
  timestamp?: string;
}

const SPEECH_LOCALE: Record<AppLanguage, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  te: 'te-IN',
  kn: 'kn-IN',
};

const CHAT_COPY: Record<
  AppLanguage,
  {
    title: string;
    subtitle: string;
    clearHistory: string;
    welcome: (area: string) => string;
    suggestedLabel: string;
    suggestedQueries: string[];
    typing: string;
    listening: string;
    stop: string;
    placeholder: string;
    justNow: string;
    aiAgent: string;
    notConfigured: string;
    unavailable: string;
  }
> = {
  en: {
    title: 'Home Assistance',
    subtitle: 'The team can also help',
    clearHistory: 'Clear history',
    welcome: (area) =>
      `Hi there! You're speaking with Home Assistance AI. I'm well trained on your SmartHome appliances, Neighbor Share peer-to-peer trading in ${area}, and the live 50.00 Hz National Grid Network.`,
    suggestedLabel: 'Suggested Queries',
    suggestedQueries: [
      'Report a data problem 🗓️',
      'When is the cleanest time today? ☀️',
      'Tell me about Rehan (House 2) 🏡',
      'Check EV charging ⚡',
      "What's the grid frequency? 📈",
      'Community battery status 🔋',
    ],
    typing: 'Home Assistance is typing...',
    listening: 'Listening... speak now',
    stop: 'Stop',
    placeholder: 'Message...',
    justNow: 'Just now',
    aiAgent: 'Home Assistance · AI Agent',
    notConfigured: 'Not configured: connect Supabase to enable Home Assistance.',
    unavailable: 'Assistant unavailable. Please sign in and verify the `assistant` Edge Function is active.',
  },
  hi: {
    title: 'होम असिस्टेंस',
    subtitle: 'टीम भी मदद कर सकती है',
    clearHistory: 'चैट इतिहास साफ़ करें',
    welcome: (area) =>
      `नमस्ते! आप होम असिस्टेंस AI से बात कर रहे हैं। मैं आपके स्मार्ट होम उपकरणों, ${area} में पड़ोसी ऊर्जा साझाकरण और लाइव 50.00 Hz नेशनल ग्रिड नेटवर्क के बारे में मदद कर सकता हूँ।`,
    suggestedLabel: 'सुझाए गए प्रश्न',
    suggestedQueries: [
      'डेटा समस्या रिपोर्ट करें 🗓️',
      'आज बिजली उपयोग का सबसे स्वच्छ समय कब है? ☀️',
      'Rehan (House 2) के बारे में बताएं 🏡',
      'ईवी चार्जिंग जांचें ⚡',
      'ग्रिड फ़्रीक्वेंसी क्या है? 📈',
      'कम्युनिटी बैटरी स्थिति 🔋',
    ],
    typing: 'होम असिस्टेंस टाइप कर रहा है...',
    listening: 'सुन रहा है... अब बोलें',
    stop: 'रोकें',
    placeholder: 'संदेश लिखें...',
    justNow: 'अभी',
    aiAgent: 'होम असिस्टेंस · AI एजेंट',
    notConfigured: 'कॉन्फ़िगर नहीं है: होम असिस्टेंस चालू करने के लिए Supabase जोड़ें।',
    unavailable: 'असिस्टेंट उपलब्ध नहीं है। कृपया साइन इन करें और पुनः प्रयास करें।',
  },
  te: {
    title: 'హోమ్ అసిస్టెన్స్',
    subtitle: 'టీమ్ కూడా సహాయం చేయగలదు',
    clearHistory: 'చరిత్రను తొలగించండి',
    welcome: (area) =>
      `నమస్కారం! మీరు హోమ్ అసిస్టెన్స్ AI తో మాట్లాడుతున్నారు. మీ స్మార్ట్ హోమ్ పరికరాలు, ${area} లోని పొరుగువారి ఎనర్జీ షేరింగ్ మరియు లైవ్ 50.00 Hz నేషనల్ గ్రిడ్ నెట్‌వర్క్ గురించి నేను సహాయం చేయగలను.`,
    suggestedLabel: 'సూచించిన ప్రశ్నలు',
    suggestedQueries: [
      'డేటా సమస్యను నివేదించండి 🗓️',
      'ఈరోజు అత్యంత శుభ్రమైన సమయం ఎప్పుడు? ☀️',
      'Rehan (House 2) గురించి చెప్పండి 🏡',
      'ఈవీ ఛార్జింగ్ తనిఖీ చేయండి ⚡',
      'గ్రిడ్ ఫ్రీక్వెన్సీ ఎంత? 📈',
      'కమ్యూనిటీ బ్యాటరీ స్థితి 🔋',
    ],
    typing: 'హోమ్ అసిస్టెన్స్ టైప్ చేస్తోంది...',
    listening: 'వింటోంది... ఇప్పుడు మాట్లాడండి',
    stop: 'ఆపండి',
    placeholder: 'సందేశం రాయండి...',
    justNow: 'ఇప్పుడే',
    aiAgent: 'హోమ్ అసిస్టెన్స్ · AI ఏజెంట్',
    notConfigured: 'కాన్ఫిగర్ చేయబడలేదు: హోమ్ అసిస్టెన్స్ కోసం Supabase కనెక్ట్ చేయండి.',
    unavailable: 'అసిస్టెంట్ అందుబాటులో లేదు. దయచేసి సైన్ ఇన్ చేసి మళ్ళీ ప్రయత్నించండి.',
  },
  kn: {
    title: 'ಹೋಮ್ ಅಸಿಸ್ಟೆನ್ಸ್',
    subtitle: 'ತಂಡವೂ ಸಹಾಯ ಮಾಡಬಹುದು',
    clearHistory: 'ಇತಿಹಾಸ ಅಳಿಸಿ',
    welcome: (area) =>
      `ನಮಸ್ಕಾರ! ನೀವು ಹೋಮ್ ಅಸಿಸ್ಟೆನ್ಸ್ AI ಜೊತೆ ಮಾತನಾಡುತ್ತಿದ್ದೀರಿ. ನಿಮ್ಮ ಸ್ಮಾರ್ಟ್ ಹೋಮ್ ಉಪಕರಣಗಳು, ${area} ನಲ್ಲಿ ನೆರೆಹೊರೆಯವರ ಎನರ್ಜಿ ಶೇರಿಂಗ್ ಮತ್ತು ಲೈವ್ 50.00 Hz ನ್ಯಾಷನಲ್ ಗ್ರಿಡ್ ನೆಟ್‌ವರ್ಕ್ ಬಗ್ಗೆ ನಾನು ಸಹಾಯ ಮಾಡಬಲ್ಲೆ.`,
    suggestedLabel: 'ಸೂಚಿಸಿದ ಪ್ರಶ್ನೆಗಳು',
    suggestedQueries: [
      'ಡೇಟಾ ಸಮಸ್ಯೆ ವರದಿ ಮಾಡಿ 🗓️',
      'ಇಂದು ಅತ್ಯಂತ ಸ್ವಚ್ಛ ಸಮಯ ಯಾವಾಗ? ☀️',
      'Rehan (House 2) ಬಗ್ಗೆ ತಿಳಿಸಿ 🏡',
      'ಇವಿ ಚಾರ್ಜಿಂಗ್ ಪರಿಶೀಲಿಸಿ ⚡',
      'ಗ್ರಿಡ್ ಫ್ರೀಕ್ವೆನ್ಸಿ ಎಷ್ಟು? 📈',
      'ಸಮುದಾಯ ಬ್ಯಾಟರಿ ಸ್ಥಿತಿ 🔋',
    ],
    typing: 'ಹೋಮ್ ಅಸಿಸ್ಟೆನ್ಸ್ ಟೈಪ್ ಮಾಡುತ್ತಿದೆ...',
    listening: 'ಆಲಿಸುತ್ತಿದೆ... ಈಗ ಮಾತನಾಡಿ',
    stop: 'ನಿಲ್ಲಿಸಿ',
    placeholder: 'ಸಂದೇಶ ಬರೆಯಿರಿ...',
    justNow: 'ಈಗಷ್ಟೇ',
    aiAgent: 'ಹೋಮ್ ಅಸಿಸ್ಟೆನ್ಸ್ · AI ಏಜೆಂಟ್',
    notConfigured: 'ಕಾನ್ಫಿಗರ್ ಆಗಿಲ್ಲ: ಹೋಮ್ ಅಸಿಸ್ಟೆನ್ಸ್ ಸಕ್ರಿಯಗೊಳಿಸಲು Supabase ಸಂಪರ್ಕಿಸಿ.',
    unavailable: 'ಅಸಿಸ್ಟೆಂಟ್ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಸೈನ್ ಇನ್ ಮಾಡಿ ಮತ್ತು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  },
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface ChatPanelProps {
  open: boolean;
  onClose: () => void;
  context: AssistantContext;
}

export function ChatPanel({ open, onClose, context }: ChatPanelProps) {
  const { language } = useLanguage();
  const copy = CHAT_COPY[language];
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [attachments, setAttachments] = useState<AttachedFile[]>([]);

  const menuRef = useRef<HTMLDivElement>(null);
  const emojiRef = useRef<HTMLFormElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textInputRef = useRef<HTMLInputElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const { listening, error: micError, toggle: toggleMic, stop: stopMic, clearError } = useSpeechToText({
    lang: SPEECH_LOCALE[language],
    onTranscript: (spoken) => {
      setInput((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
      textInputRef.current?.focus();
    },
  });

  useEffect(() => {
    if (!open) {
      setMenuOpen(false);
      setEmojiOpen(false);
      stopMic();
    }
  }, [open, stopMic]);

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuOpen && menuRef.current && !menuRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (emojiOpen && emojiRef.current && !emojiRef.current.contains(target)) {
        setEmojiOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [menuOpen, emojiOpen]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  if (!open) return null;

  const handleClearHistory = () => {
    setMessages([]);
    setAttachments([]);
    setMenuOpen(false);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;

    const added: AttachedFile[] = Array.from(fileList).map((file) => ({
      id: `f-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: file.name,
      size: file.size,
      type: file.type,
      previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
    }));

    setAttachments((prev) => [...prev, ...added]);
    e.target.value = '';
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
  };

  const handleEmojiSelect = (emoji: string) => {
    setInput((prev) => `${prev}${emoji}`);
    textInputRef.current?.focus();
  };

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if ((!trimmed && attachments.length === 0) || sending) return;

    const currentAttachments = attachments;
    const attachmentSummary =
      currentAttachments.length > 0
        ? `[Attached: ${currentAttachments.map((f) => f.name).join(', ')}]`
        : '';
    const promptForModel = [trimmed, attachmentSummary].filter(Boolean).join(' ');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed || `Sent ${currentAttachments.length} attachment${currentAttachments.length > 1 ? 's' : ''}`,
      attachments: currentAttachments.length > 0 ? currentAttachments : undefined,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setAttachments([]);
    setEmojiOpen(false);
    clearError();
    setSending(true);

    try {
      if (!supabase) {
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: copy.notConfigured,
            timestamp: copy.justNow,
          },
        ]);
        return;
      }

      const { data, error } = await supabase.functions.invoke<AssistantResponse>('assistant', {
        body: {
          message: promptForModel,
          history: nextHistory.slice(-10).map((m) => ({ role: m.role, content: m.content })),
          context,
          language,
        },
      });

      const reply = error
        ? copy.unavailable
        : data?.reply ?? copy.unavailable;

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: reply,
          suggestedChips: data?.suggested_chips ?? [],
          timestamp: copy.justNow,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const canSend = (Boolean(input.trim()) || attachments.length > 0) && !sending;

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 w-[calc(100vw-32px)] sm:w-[400px] h-[580px] max-h-[85vh] rounded-3xl bg-[#111216] border border-white/10 shadow-2xl flex flex-col overflow-hidden">
      <div className="relative px-4 py-3 bg-[#15161b] border-b border-white/[0.08] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="p-1 text-neutral-400 hover:text-white cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <LivingOrb size="sm" thinking={sending} />
          <div>
            <p className="text-xs font-semibold text-white">{copy.title}</p>
            <p className="text-[10px] text-neutral-400">{copy.subtitle}</p>
          </div>
        </div>

        <div className="relative flex items-center gap-1" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Chat options"
            aria-expanded={menuOpen}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/[0.06] cursor-pointer transition-colors"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/[0.06] cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-10 z-30 w-44 rounded-xl bg-[#1d1f25] border border-white/10 shadow-2xl p-1.5">
              <button
                type="button"
                onClick={handleClearHistory}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-red-400 hover:bg-red-500/10 cursor-pointer transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                {copy.clearHistory}
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar p-4 flex flex-col gap-3">
        {messages.length === 0 ? (
          <>
            <div className="p-3.5 rounded-2xl bg-[#1e2026] text-xs text-neutral-200 leading-relaxed">
              {copy.welcome(
                context.location_label ? context.location_label.split(',')[0] ?? 'Mahalakshmi Layout' : 'Mahalakshmi Layout'
              )}
            </div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-500 mt-2">
              {copy.suggestedLabel}
            </p>
            <div className="flex flex-wrap gap-2">
              {copy.suggestedQueries.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendMessage(q)}
                  className="px-3 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs text-neutral-200 cursor-pointer transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </>
        ) : (
          messages.map((msg, idx) => {
            const isLatestAssistant = msg.role === 'assistant' && idx === messages.length - 1;
            return (
              <div
                key={msg.id}
                className={`flex flex-col gap-2 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[90%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed flex flex-col gap-2 ${
                    msg.role === 'user'
                      ? 'bg-white text-neutral-900 font-medium'
                      : 'bg-[#1f2128] text-neutral-200 border border-white/[0.06]'
                  }`}
                >
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {msg.attachments.map((file) =>
                        file.previewUrl ? (
                          <img
                            key={file.id}
                            src={file.previewUrl}
                            alt={file.name}
                            className="w-28 h-20 object-cover rounded-lg border border-black/10"
                          />
                        ) : (
                          <span
                            key={file.id}
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/10 text-[11px]"
                          >
                            <FileText className="w-3 h-3 shrink-0" />
                            <span className="truncate max-w-[140px]">{file.name}</span>
                          </span>
                        )
                      )}
                    </div>
                  )}
                  {msg.role === 'assistant' ? (
                    <FormattedReply content={msg.content} />
                  ) : (
                    <span>{msg.content}</span>
                  )}
                </div>

                {msg.role === 'assistant' && (
                  <span className="px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.06] text-[10.5px] text-neutral-500">
                    {copy.aiAgent} · {msg.timestamp ?? copy.justNow}
                  </span>
                )}

                {isLatestAssistant && msg.suggestedChips && msg.suggestedChips.length > 0 && !sending && (
                  <div className="flex flex-wrap gap-2 mt-0.5">
                    {msg.suggestedChips.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => sendMessage(chip)}
                        className="px-3 py-1.5 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs text-neutral-200 cursor-pointer transition-colors"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
        {sending && (
          <div className="self-start px-3.5 py-2 rounded-2xl bg-[#1f2128] text-[11px] text-neutral-400">
            {copy.typing}
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      <form onSubmit={handleSubmit} className="p-3 bg-[#141519] border-t border-white/[0.08]" ref={emojiRef}>
        {emojiOpen && <EmojiPicker onSelect={handleEmojiSelect} />}

        {micError && (
          <div className="mb-2 px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-300 flex items-center justify-between gap-2">
            <span>{micError}</span>
            <button type="button" onClick={clearError} className="text-amber-200 hover:text-white cursor-pointer">
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {listening && (
          <div className="mb-2 px-3 py-1.5 rounded-xl bg-red-500/10 border border-red-500/25 text-[11px] text-red-300 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
              {copy.listening}
            </span>
            <button type="button" onClick={stopMic} className="text-[11px] underline cursor-pointer">
              {copy.stop}
            </button>
          </div>
        )}

        {attachments.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {attachments.map((file) => (
              <div
                key={file.id}
                className="flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-xl bg-[#1f2128] border border-white/10 text-[11px] text-neutral-200 max-w-[180px]"
              >
                {file.previewUrl ? (
                  <img src={file.previewUrl} alt={file.name} className="w-5 h-5 rounded object-cover shrink-0" />
                ) : (
                  <FileText className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                )}
                <span className="truncate">{file.name}</span>
                <span className="text-[10px] text-neutral-500 shrink-0">{formatFileSize(file.size)}</span>
                <button
                  type="button"
                  onClick={() => removeAttachment(file.id)}
                  aria-label={`Remove ${file.name}`}
                  className="text-neutral-400 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="rounded-2xl bg-[#1b1d24] border border-white/10 px-3 py-2 flex flex-col gap-2">
          <input
            ref={textInputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={copy.placeholder}
            className="w-full bg-transparent text-xs text-white placeholder:text-neutral-500 focus:outline-none"
          />
          <input
            ref={fileInputRef}
            type="file"
            multiple
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach files"
                title="Attach files"
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <Paperclip className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setEmojiOpen((prev) => !prev)}
                aria-label="Insert emoji"
                title="Emojis"
                aria-expanded={emojiOpen}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  emojiOpen
                    ? 'text-white bg-white/10'
                    : 'text-neutral-400 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <Smile className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={toggleMic}
                aria-label={listening ? 'Stop microphone' : 'Voice input'}
                title={listening ? 'Stop voice input' : 'Voice input'}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  listening
                    ? 'text-red-400 bg-red-500/15 animate-pulse'
                    : 'text-neutral-400 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              </button>
            </div>
            <button
              type="submit"
              disabled={!canSend}
              aria-label="Send message"
              className="w-7 h-7 rounded-full bg-white text-black flex items-center justify-center disabled:opacity-40 cursor-pointer transition-opacity"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
