import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChevronsRight, MessageCircle } from 'lucide-react';
import { useSite } from '../../context/SiteContext';

export function ChatbotLauncher() {
  const { settings } = useSite();
  const location = useLocation();
  const [hiddenByForm, setHiddenByForm] = useState(false);

  useEffect(() => {
    const onHide = (e: Event) => {
      const ce = e as CustomEvent<boolean>;
      setHiddenByForm(Boolean(ce.detail));
    };
    window.addEventListener('hide-chatbot-launcher', onHide);
    return () => window.removeEventListener('hide-chatbot-launcher', onHide);
  }, []);

  const enabled = settings?.chatbot?.enabled !== false;
  const path = location.pathname.toLowerCase();
  const hideOnRoute =
    path.startsWith('/chatbot') || path.startsWith('/services') || path.startsWith('/admin');

  if (!enabled || hideOnRoute || hiddenByForm) return null;

  return (
    <Link
      to="/chatbot"
      aria-label={settings?.chatbot?.launcherLabel || 'e Sevai 2.0 Chatbot'}
      className="fixed bottom-20 right-3 z-30 inline-flex items-center gap-2 rounded-full border border-emerald-300/80 bg-gradient-to-r from-[#065f46] via-[#0c7a49] to-[#0e9348] p-1 pr-2 text-white shadow-[0_8px_22px_rgba(6,95,70,0.4)] hover:brightness-105 active:scale-[0.98] transition-all"
    >
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#25D366] text-white">
          <MessageCircle className="h-4 w-4 fill-white/20" strokeWidth={2.3} />
        </span>
      </span>

      <span className="leading-tight pr-1">
        <span className="block text-[12px] font-extrabold tracking-tight text-white whitespace-nowrap">
          {settings?.chatbot?.launcherLabel || 'e Sevai 2.0 Chatbot'}
        </span>
        <span className="block text-[8px] font-bold uppercase tracking-wider text-emerald-100/95 whitespace-nowrap">
          Get Instant Service Help
        </span>
      </span>

      <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#a3e635] text-[#064e3b] shadow-xs">
        <ChevronsRight className="h-3.5 w-3.5 stroke-[2.8]" />
      </span>

      {/* Top-right subtle online indicator dot */}
      <span className="absolute -top-0.5 right-3 h-2.5 w-2.5 rounded-full bg-emerald-300 ring-2 ring-[#065f46]" />
    </Link>
  );
}
