import {
  BookMarked,
  GraduationCap,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Users,
} from 'lucide-react';
import { CATEGORY_META, type SermonCategory } from '../types';

export function CategorySymbol({
  category,
  className = 'h-3.5 w-3.5',
}: {
  category: SermonCategory;
  className?: string;
}) {
  switch (category) {
    case 'sunday_am':
      return <Sun className={className} />;
    case 'sunday_pm':
      return <Sunset className={className} />;
    case 'dawn':
      return <Sunrise className={className} />;
    case 'wednesday':
      return <BookMarked className={className} />;
    case 'seasonal':
      return <Sparkles className={className} />;
    case 'special':
      return <Star className={className} />;
    case 'youth':
      return <Users className={className} />;
    case 'teen':
      return <GraduationCap className={className} />;
  }
}

export function CategoryIconBox({
  category,
  size = 'md',
}: {
  category: SermonCategory;
  size?: 'sm' | 'md';
}) {
  const meta = CATEGORY_META[category];
  const dims = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-9 w-9 rounded-xl';
  const iconCls = size === 'sm' ? 'h-4 w-4' : 'h-4 w-4';
  return (
    <div
      className={`flex shrink-0 flex-col items-center justify-center border ${dims} ${meta.iconBoxClass}`}
      title={meta.label}
    >
      <CategorySymbol category={category} className={iconCls} />
    </div>
  );
}

export function CategoryPill({ category }: { category: SermonCategory }) {
  const meta = CATEGORY_META[category];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${meta.pillClass}`}
    >
      <CategorySymbol category={category} className="h-2.5 w-2.5" />
      <span>{meta.label}</span>
    </span>
  );
}
