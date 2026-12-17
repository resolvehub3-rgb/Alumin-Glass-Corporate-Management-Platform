import { useEffect } from 'react';

interface SeoProps {
  title: string;
  description: string;
  noIndex?: boolean;
  localBusinessJsonLd?: Record<string, unknown> | null;
}

export function usePageSeo({ title, description, noIndex = false, localBusinessJsonLd }: SeoProps) {
  useEffect(() => {
    document.title = title;

    const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    setMeta('name', 'description', description);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta('name', 'robots', noIndex ? 'noindex, nofollow' : 'index, follow');

    const scriptId = 'local-business-jsonld';
    const existing = document.getElementById(scriptId);
    if (localBusinessJsonLd && !noIndex) {
      const script = existing || document.createElement('script');
      script.id = scriptId;
      script.setAttribute('type', 'application/ld+json');
      script.textContent = JSON.stringify(localBusinessJsonLd);
      if (!existing) document.head.appendChild(script);
    } else if (existing) {
      existing.remove();
    }
  }, [title, description, noIndex, localBusinessJsonLd]);
}
