import {
  BellRing,
  BriefcaseBusiness,
  Building2,
  CreditCard,
  FileCheck2,
  FileText,
  Fingerprint,
  IdCard,
  IndianRupee,
  MapPin,
  Plane,
  ShieldCheck,
  Vote,
  Zap,
  type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  FileCheck2,
  FileText,
  CreditCard,
  Vote,
  MapPin,
  IdCard,
  Fingerprint,
  Zap,
  Plane,
  ShieldCheck,
  Building2,
  IndianRupee,
  BellRing,
  BriefcaseBusiness,
};

export function DynamicIcon({ name, className }: { name?: string; className?: string }) {
  const Icon = (name && ICON_MAP[name]) || FileText;
  return <Icon className={className} />;
}
