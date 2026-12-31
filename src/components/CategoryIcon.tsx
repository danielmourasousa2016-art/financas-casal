import { useState, type CSSProperties } from 'react';
import {
  Apple, Baby, Banknote, Bath, BedDouble, Beef, Beer, Bike, Bird, Bone, BookOpen, Brain, BriefcaseBusiness, BrushCleaning, Bus,
  Cake, Calendar, Camera, Candy, Car, CarTaxiFront, Carrot, Cat, ChartLine, Church, CircleParking, Clapperboard, Coffee, Coins,
  CreditCard, Croissant, Cross, CupSoda, Dices, Dog, Droplets, Drumstick, Dumbbell, FileText, Fish, FishingHook, Flame, Flower2,
  Footprints, Fuel, Gamepad2, Gem, Gift, Glasses, GraduationCap, Guitar, Hammer, HandCoins, HandHeart, Handbag, Heart, HeartPulse,
  Hospital, House, IceCreamCone, KeyRound, Landmark, Languages, Laptop, Lightbulb, Luggage, Motorbike, Music, PackageOpen,
  PaintRoller, Palette, PartyPopper, PawPrint, Pencil, Percent, PiggyBank, Pill, Plane, Plug, Popcorn, Printer, ReceiptText,
  Refrigerator, Route, Sandwich, Scale, School, Scissors, Shapes, ShieldCheck, Shirt, ShoppingBag, ShoppingCart, Smartphone,
  Smile, Sofa, Sparkles, SprayCan, Sprout, Star, Stethoscope, Store, Tag, Tent, Ticket, ToyBrick, TrainFront, TreePalm,
  TrendingUp, Trophy, Truck, TvMinimalPlay, Users, Utensils, Volleyball, WashingMachine, Watch, Waves, Wifi, Wine, Wrench, type
  LucideIcon,
} from 'lucide-react';
import { resolveIcon, searchIcons } from '../lib/categoryIcons';
import type { Category } from '../lib/types';

export const DRAWINGS: Record<string, LucideIcon> = {
  '🛒': ShoppingCart, '🍕': Utensils, '🍔': Sandwich, '☕': Coffee, '🥐': Croissant, '🥩': Beef,
  '🍗': Drumstick, '🐟': Fish, '🍎': Apple, '🥕': Carrot, '🍦': IceCreamCone, '🍬': Candy,
  '🍺': Beer, '🍷': Wine, '🥤': CupSoda, '🏠': House, '💡': ReceiptText, '🔆': Lightbulb,
  '💧': Droplets, '🔥': Flame, '🌐': Wifi, '📱': Smartphone, '🧹': BrushCleaning, '🧺': WashingMachine,
  '🛋️': Sofa, '🛏️': BedDouble, '🧊': Refrigerator, '🔧': Wrench, '🎨': PaintRoller, '🔌': Plug,
  '🔑': KeyRound, '🌷': Flower2, '🔒': ShieldCheck, '🚗': Car, '🚕': CarTaxiFront, '🚌': Bus,
  '🚆': TrainFront, '🏍️': Motorbike, '🚲': Bike, '⛽': Fuel, '🅿️': CircleParking, '🛣️': Route,
  '🚚': Truck, '💊': HeartPulse, '💉': Pill, '🩺': Stethoscope, '🏥': Hospital, '🦷': Smile,
  '🧠': Brain, '👓': Glasses, '🏋️': Dumbbell, '💇': Scissors, '💄': Sparkles, '🧴': SprayCan,
  '🛁': Bath, '👶': Baby, '🧸': ToyBrick, '❤️': Heart, '👨‍👩‍👧': Users, '🐾': PawPrint,
  '🐶': Dog, '🐱': Cat, '🦴': Bone, '🐦': Bird, '🎁': Gift, '🎂': Cake,
  '🥳': PartyPopper, '📚': GraduationCap, '🏫': School, '📖': BookOpen, '✏️': Pencil, '🗣️': Languages,
  '💼': BriefcaseBusiness, '💻': Laptop, '🖨️': Printer, '🌱': Sprout, '🎉': Popcorn, '🎬': Clapperboard,
  '🎟️': Ticket, '🎮': Gamepad2, '🎲': Dices, '📺': TvMinimalPlay, '🎵': Music, '🎸': Guitar,
  '⚽': Volleyball, '🏆': Trophy, '✈️': Plane, '🧳': Luggage, '🏖️': TreePalm, '🏊': Waves,
  '⛺': Tent, '🎣': FishingHook, '📷': Camera, '🖌️': Palette, '👚': Shirt, '👟': Footprints,
  '👜': Handbag, '💍': Gem, '⌚': Watch, '🏪': Store, '🛍️': ShoppingBag, '📬': PackageOpen,
  '💳': CreditCard, '🏦': Landmark, '📄': FileText, '🧾': Percent, '🐷': PiggyBank, '📊': ChartLine,
  '💵': Banknote, '⚖️': Scale, '⛪': Church, '✝️': Cross, '🪙': HandCoins, '🤝': HandHeart,
  '📅': Calendar, '⭐': Star, '📦': Shapes, '🔖': Tag,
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

/** Coleção de desenhos, em grupos e com busca, para escolher com um toque. */
export function IconPicker({ value, onChange }: { value: string; onChange: (emoji: string) => void }) {
  const [query, setQuery] = useState('');
  const groups = searchIcons(query);
  return (
    <div className="space-y-2">
      <input
        type="search"
        className="input"
        placeholder="Buscar desenho, ex.: praia"
        aria-label="Buscar desenho"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        // Enter aqui só busca; não salva a categoria.
        onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
        enterKeyHint="search"
        autoComplete="off"
      />
      <div className="max-h-72 space-y-3 overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 p-3 dark:border-white/10">
        {groups.map((g) => (
          <div key={g.name} role="group" aria-label={g.name}>
            <p className="mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">{g.name}</p>
            <div className="grid grid-cols-5 gap-2">
              {g.icons.map((o) => (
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
          </div>
        ))}
        {groups.length === 0 && <p className="py-2 text-center text-sm text-slate-500">Nenhum desenho com esse nome. Tente outra palavra.</p>}
      </div>
    </div>
  );
}
