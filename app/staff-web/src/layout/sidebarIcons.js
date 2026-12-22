import {
  Armchair, Building2, CalendarDays, CalendarMinus, ChartNoAxesCombined, Clapperboard, CreditCard, DoorOpen,
  Images, KeyRound, RotateCcw, LayoutGrid, PackageCheck, ScanLine, ShoppingBasket,
  SlidersHorizontal, Tags, Ticket, TicketPercent, UsersRound, Warehouse,
} from 'lucide-react';

// Route IDs come from the role's existing page list. Only their visual icons live here.
export const sidebarIcons = {
  'quan-tri/hoan-thu-tre': RotateCcw,
  'quan-tri/cum-rap': Building2,
  'quan-ly/phim': Clapperboard,
  'quan-ly/lich-chieu': CalendarDays,
  'quan-ly/uu-dai': TicketPercent,
  'quan-ly/quan-ly-dich-vu': LayoutGrid,
  'quan-ly/ton-kho': Warehouse,
  'quan-ly/nhan-vien': UsersRound,
  'quan-ly/doanh-thu': ChartNoAxesCombined,
  'quay/ban-ve-quay': Ticket,
  'quay/thu-ngan': CreditCard,
  'dich-vu/ban-dich-vu': ShoppingBasket,
  'dich-vu/giao-mon': PackageCheck,
  'quan-tri/tai-khoan': KeyRound,
  'quan-tri/phim': Clapperboard,
  'quan-tri/bang-gia-ve': Tags,
  'quan-tri/tham-so-he-thong': SlidersHorizontal,
  'quan-tri/banner': Images,
  'ky-thuat/bao-tri-phong': DoorOpen,
  'ky-thuat/bao-tri-ghe': Armchair,
  'soat-ve/ca-truc': ScanLine,
  'chung/nghi-phep': CalendarMinus,
};
