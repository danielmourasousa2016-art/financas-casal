import type { CSSProperties } from 'react';
import {
  Baby, Beer, Bike, BriefcaseBusiness, BrushCleaning, Cake, Car, Church, Coffee, Coins, CreditCard, Dumbbell, Fuel, Gamepad2, Gift,
  GraduationCap, Hammer, HandHeart, HeartPulse, House, Landmark, PawPrint, PiggyBank, Plane, Popcorn, ReceiptText, Scissors, Shapes,
  Shirt, ShoppingCart, Smartphone, Sofa, Sparkles, Store, Tag, TrendingUp, TvMinimalPlay, Utensils, Wrench, type LucideIcon,
} from 'lucide-react';
import { CATEGORY_ICONS, resolveIcon } from '../lib/categoryIcons';
import type { Category } from '../lib/types';

const DRAWINGS: Record<string, LucideIcon> = {
  '🛒': ShoppingCart, '🍕': Utensils, '☕': Coffee, '🍺': Beer, '💡': ReceiptText, '📱': Smartphone, '🧹': BrushCleaning,
  '🔧': Wrench, '🛋️': Sofa, '⛽': Fuel, '🏍️': Bike, '🚗': Car, '🏋️': Dumbbell, '💊': HeartPulse, '💇': Scissors, '💄': Sparkles,
  '👶': Baby, '🎮': Gamepad2, '⛪': Church, '🤝': HandHeart, '📚': GraduationCap, '✈️': Plane, '🎂': Cake, '🎉': Popcorn,
  '📺': TvMinimalPlay, '🐾': PawPrint, '🎁': Gift, '👚': Shirt, '💳': CreditCard, '🏦': Landmark, '🐷': PiggyBank,
  '💼': BriefcaseBusiness, '🏪': Store, '🏠': House, '📦': Shapes, '🔖': Tag,
  // Só nas entradas de dinheiro.
  '🛠️': Hammer, '📈': TrendingUp, '💰': Coins,
};

/** Desenho de um emoji guardado. Um emoji sem desenho aparece como ele mesmo. */
export function Glyph({ emoji, size = 22 }: { emoji: string; size?: number }) {
  const Drawing = DRAWINGS[emoji];
  return Drawing ? <Drawing size={size} strokeWidth={2} className="shrink-0" aria-hidden /> : <span aria-hidden>{emoji}</span>;
}

type IconCategory = Pick<Category, 'name' | 'icon' | 'color'>;

/** Só o desenho. Usa a cor da categoria, ou a do texto em volta com `plain`. */
export function CategoryIcon({ category, size = 18, plain = false }: { category?: IconCategory; size?: number; plain?: boolean }) {
  return (
    <span className={`inline-flex shrink-0 ${plain ? '' : 'cat-color'}`} style={colorVar(category)} aria-hidden>
      <Glyph emoji={resolveIcon(category)} size={size} />
    </span>
  );
}

/** Desenho dentro do quadradinho colorido. */
export function CategoryTile({ category }: { category?: IconCategory }) {
  return (
    <span className="tile cat-color cat-tile" style={colorVar(category)} aria-hidden>
      <Glyph emoji={resolveIcon(category)} />
    </span>
  );
}

function colorVar(category?: IconCategory) {
  return { '--cat': category?.color ?? '#64748b' } as CSSProperties;
}

/** Grade para escolher o desenho com um toque. */
export function IconPicker({ value, onChange }: { value: string; onChange: (emoji: string) => void }) {
  return (
    <div className="grid grid-cols-6 gap-2" role="group" aria-label="Desenho da categoria">
      {CATEGORY_ICONS.map((o) => (
        <button
          key={o.emoji}
          type="button"
          title={o.label}
          aria-label={o.label}
          aria-pressed={o.emoji === value}
          onClick={() => onChange(o.emoji)}
          className={`flex min-h-11 items-center justify-center rounded-xl border ${
            o.emoji === value
              ? 'border-emerald-600 bg-emerald-50 text-emerald-700 dark:border-emerald-400 dark:bg-emerald-950 dark:text-emerald-300'
              : 'border-slate-200 text-slate-600 dark:border-white/10 dark:text-slate-300'
          }`}
        >
          <Glyph emoji={o.emoji} />
        </button>
      ))}
    </div>
  );
}
