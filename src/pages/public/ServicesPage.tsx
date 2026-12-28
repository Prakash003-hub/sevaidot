import { useSearchParams } from 'react-router-dom';
import { ServiceChatbot } from '../../components/chatbot/ServiceChatbot';

export function ServicesPage() {
  const [searchParams] = useSearchParams();
  const initialServiceSlug = searchParams.get('service') || undefined;

  return (
    <div className="px-3 sm:px-6 pt-3 pb-6">
      <ServiceChatbot initialServiceSlug={initialServiceSlug} />
    </div>
  );
}
