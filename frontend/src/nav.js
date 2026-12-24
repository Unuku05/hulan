import {
  Home, Dumbbell, UtensilsCrossed, TrendingUp, CreditCard, ShoppingBag, User, CalendarDays, Users, ClipboardCheck, LayoutGrid,
  Inbox, BookOpen, GraduationCap, Award, FileText, Bell, Shield, Settings, Package, Receipt, BarChart3, UserCog, ScrollText, Tags,
} from 'lucide-react'

export const NAV = {
  member: [
    ['/', 'Нүүр', Home], ['/workout-today', 'Өнөөдөр', Dumbbell], ['/workouts', 'Дасгал', CalendarDays], ['/meals', 'Хоол', UtensilsCrossed],
    ['/progress', 'Ахиц', TrendingUp], ['/pay', 'Төлбөр', CreditCard], ['/shop', 'Дэлгүүр', ShoppingBag], ['/profile', 'Профайл', User],
  ],
  reception: [
    ['/', 'Нүүр', Home], ['/attendance', 'Өдрийн ирц', ClipboardCheck], ['/checkin', 'Ирц бүртгэх', Users], ['/lockers', 'Локер', LayoutGrid],
    ['/pay-requests', 'Төлбөрийн хүсэлт', Inbox], ['/members', 'Гишүүд', Users], ['/students', 'Сурагчид', GraduationCap], ['/billing', 'Төлбөр', Receipt], ['/shop-orders', 'Захиалга', ShoppingBag], ['/profile', 'Профайл', User],
  ],
  trainer: [
    ['/', 'Нүүр', Home], ['/members', 'Гишүүд', Users], ['/planner', 'Төлөвлөгөө', Dumbbell], ['/calendar', 'Календар', CalendarDays], ['/profile', 'Профайл', User],
  ],
  teacher: [
    ['/', 'Нүүр', Home], ['/lessons-today', 'Өнөөдрийн хичээл', BookOpen], ['/lessons', 'Хичээлийн хуваарь', CalendarDays], ['/exams', 'Шалгалт', FileText],
    ['/students-pay', 'Төлбөр', CreditCard], ['/certificates', 'Сертификат', Award], ['/students', 'Сурагчид', Users], ['/profile', 'Профайл', User],
  ],
  student: [
    ['/', 'Нүүр', Home], ['/lessons-today', 'Өнөөдөр', BookOpen], ['/lessons', 'Хуваарь', CalendarDays], ['/progress', 'Ахиц', TrendingUp],
    ['/exams', 'Шалгалт', FileText], ['/pay', 'Төлбөр', CreditCard], ['/certificates', 'Сертификат', GraduationCap], ['/profile', 'Профайл', User],
  ],
  admin: [
    ['/', 'Нүүр', Home], ['/users', 'Хэрэглэгчид', UserCog], ['/r/member', 'Гишүүд', Users], ['/r/trainer', 'Дасгажуулагч', Dumbbell], ['/r/student', 'Сурагч', GraduationCap],
    ['/r/reception', 'Ресепшион', Inbox], ['/r/teacher', 'Багш', BookOpen], ['/attendance', 'Ирц', ClipboardCheck], ['/lockers', 'Локер', LayoutGrid],
    ['/billing', 'Төлбөр', Receipt], ['/products', 'Бүтээгдэхүүн', Package], ['/shop-orders', 'Захиалга', ShoppingBag], ['/prices', 'Төлбөр/үнэ', Tags], ['/reports', 'Тайлан', BarChart3],
    ['/settings', 'Тохиргоо', Settings], ['/audit', 'Audit log', ScrollText], ['/notifications', 'Мэдэгдэл', Bell], ['/profile', 'Профайл', Shield],
  ],
}
// Гар утасны доод цэс — эхний 4 + "Цэс"
export const BOTTOM = 4
