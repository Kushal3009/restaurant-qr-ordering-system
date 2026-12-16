import {
  ChefHat,
  ClipboardList,
  MessageSquareText,
  ReceiptText,
  BookOpen,
  Users,
  SlidersHorizontal,
  type LucideIcon,
} from 'lucide-react';
import type { Section } from '@/types/staff';
export const sectionIcons: Record<Section, LucideIcon> = {
  Orders: ClipboardList,
  Kitchen: ChefHat,
  Requests: MessageSquareText,
  Menu: BookOpen,
  Billing: ReceiptText,
  Staff: Users,
  Access: SlidersHorizontal,
};
