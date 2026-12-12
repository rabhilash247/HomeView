import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';

interface EmojiCategory {
  id: string;
  label: string;
  icon: string;
  emojis: string[];
}

const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'smileys',
    label: 'Smileys',
    icon: '😀',
    emojis: [
      '😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '🙃', '😉', '😊', '😇', '🥰', '😍', '🤩',
      '😘', '😗', '😚', '😙', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨',
      '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢',
      '🤮', '🤧', '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '😎', '🤓', '🧐', '😕', '😟', '🙁', '😮',
      '😯', '😲', '😳', '🥺', '😦', '😧', '😨', '😰', '😥', '😢', '😭', '😱', '😖', '😣', '😞', '😓',
      '😩', '😫', '🥱', '😤', '😡', '😠', '🤬', '😈', '👿', '💀', '💩', '🤡', '👻', '👽', '🤖', '🫶',
    ],
  },
  {
    id: 'gestures',
    label: 'People & Hands',
    icon: '👋',
    emojis: [
      '👋', '🤚', '🖐️', '✋', '🖖', '👌', '🤌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆',
      '🖕', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '✍️',
      '💪', '🦾', '🧠', '👀', '👁️', '🗣️', '👤', '👥', '🙋', '💁', '🙆', '🙅', '🤷', '🤦', '🙇', '🧑‍💻',
    ],
  },
  {
    id: 'energy',
    label: 'Energy & Nature',
    icon: '⚡',
    emojis: [
      '⚡', '🔋', '🔌', '💡', '🔦', '🕯️', '☀️', '🌤️', '⛅', '🌥️', '☁️', '🌦️', '🌧️', '⛈️', '🌩️', '🌨️',
      '❄️', '🌬️', '💨', '🌪️', '🌈', '🔥', '💧', '🌊', '🌍', '🌎', '🌏', '🌱', '🌿', '☘️', '🍀', '🪴',
      '🌲', '🌳', '🌴', '🌵', '🌾', '🌻', '🌼', '🌷', '🌸', '🌺', '🍃', '🍂', '🍁', '🌙', '⭐', '🌟',
    ],
  },
  {
    id: 'home',
    label: 'Home & Objects',
    icon: '🏡',
    emojis: [
      '🏠', '🏡', '🏘️', '🏢', '🏭', '🏗️', '🚗', '🚙', '🚕', '🚌', '🚐', '🏎️', '🛵', '🚲', '🛴', '⛽',
      '🛣️', '🗺️', '🧭', '📊', '📈', '📉', '📋', '📌', '📍', '📎', '📁', '📂', '📅', '📆', '⏰', '⏱️',
      '⏲️', '🕰️', '📱', '💻', '🖥️', '🖨️', '⌨️', '🖱️', '💾', '📡', '🛰️', '🔧', '🔨', '🛠️', '⚙️', '🧰',
    ],
  },
  {
    id: 'symbols',
    label: 'Symbols',
    icon: '✅',
    emojis: [
      '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖',
      '✅', '☑️', '✔️', '❌', '❎', '➕', '➖', '➗', '✖️', '♾️', '‼️', '⁉️', '❓', '❔', '❕', '❗',
      '⚠️', '🚫', '⛔', '🔴', '🟠', '🟡', '🟢', '🔵', '🟣', '⚫', '⚪', '🔺', '🔻', '🔹', '🔸', '✨',
      '🎉', '🎊', '🏆', '🥇', '🎯', '🚀', '💯', '🔔', '🔕', '🔒', '🔓', '🔑', '💬', '💭', '🗯️', '♻️',
    ],
  },
  {
    id: 'food',
    label: 'Food & Drink',
    icon: '☕',
    emojis: [
      '☕', '🍵', '🧃', '🥤', '🧋', '🍺', '🍻', '🥂', '🍷', '🍎', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓',
      '🫐', '🍒', '🍑', '🥭', '🍍', '🥥', '🥑', '🍕', '🍔', '🍟', '🌭', '🥪', '🌮', '🌯', '🍜', '🍛',
      '🍚', '🍣', '🥟', '🍰', '🧁', '🍩', '🍪', '🍫', '🍿', '🥨', '🥐', '🍞', '🥗', '🍲', '🥣', '🧊',
    ],
  },
];

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
}

export function EmojiPicker({ onSelect }: EmojiPickerProps) {
  const [activeCategory, setActiveCategory] = useState<string>('smileys');
  const [search, setSearch] = useState('');

  const visibleEmojis = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) {
      return EMOJI_CATEGORIES.find((c) => c.id === activeCategory)?.emojis ?? [];
    }
    const matchingCategories = EMOJI_CATEGORIES.filter(
      (c) => c.label.toLowerCase().includes(q) || c.id.toLowerCase().includes(q)
    );
    if (matchingCategories.length > 0) {
      return matchingCategories.flatMap((c) => c.emojis);
    }
    return EMOJI_CATEGORIES.flatMap((c) => c.emojis);
  }, [activeCategory, search]);

  return (
    <div className="mb-2 rounded-2xl bg-[#18191e] border border-white/10 shadow-2xl overflow-hidden">
      <div className="p-2 border-b border-white/[0.08] flex items-center gap-1.5">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search for Emoji's"
            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg bg-[#111216] border border-white/[0.08] text-[11px] text-white placeholder:text-neutral-500 focus:outline-none focus:border-white/20"
          />
        </div>
      </div>

      <div className="flex items-center justify-between px-2 py-1.5 border-b border-white/[0.06] bg-[#141519]">
        {EMOJI_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            title={cat.label}
            onClick={() => {
              setActiveCategory(cat.id);
              setSearch('');
            }}
            className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm transition-colors cursor-pointer ${activeCategory === cat.id && !search
                ? 'bg-white/15'
                : 'hover:bg-white/[0.06] opacity-75 hover:opacity-100'
              }`}
          >
            {cat.icon}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-8 gap-0.5 p-2 max-h-44 overflow-y-auto custom-scrollbar">
        {visibleEmojis.map((emoji, idx) => (
          <button
            key={`${emoji}-${idx}`}
            type="button"
            onClick={() => onSelect(emoji)}
            className="h-8 w-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-base transition-colors cursor-pointer"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
