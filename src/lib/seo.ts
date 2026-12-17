import { useEffect } from 'react';

interface SeoProps {
  title: string;
  description: string;
  keywords?: string;
  image?: string;
  siteName?: string;
  noIndex?: boolean;
  jsonLd?: Record<string, unknown> | null;
  /** @deprecated Prefer `jsonLd` */
  localBusinessJsonLd?: Record<string, unknown> | null;
}

const DEFAULT_SHARE_IMAGE = '/src/assets/images/hero_curtain_wall_1797388285861.jpg';

export function usePageSeo({
  title,
  description,
  keywords,
  image,
  siteName,
  noIndex = false,
  jsonLd,
  localBusinessJsonLd,
}: SeoProps) {
  const schemaPayload = jsonLd ?? localBusinessJsonLd ?? null;

  useEffect(() => {
    document.title = title;

    const origin = window.location.origin;
    const canonicalUrl = `${origin}${window.location.pathname}`;
    const rawImage = image?.trim() || DEFAULT_SHARE_IMAGE;
    const resolvedImage = /^https?:\/\//i.test(rawImage)
      ? rawImage
      : `${origin}${rawImage.startsWith('/') ? rawImage : `/${rawImage}`}`;

    const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
      let el = document.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalUrl);

    setMeta('name', 'description', description);
    if (keywords) {
      setMeta('name', 'keywords', keywords);
    }
    setMeta(
      'name',
      'robots',
      noIndex
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    );

    // OpenGraph tags
    setMeta('property', 'og:type', 'website');
    setMeta('property', 'og:url', canonicalUrl);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:image', resolvedImage);
    setMeta('property', 'og:image:alt', title);
    if (siteName) {
      setMeta('property', 'og:site_name', siteName);
    }

    // Twitter / X card tags
    setMeta('name', 'twitter:card', 'summary_large_image');
    setMeta('name', 'twitter:title', title);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'twitter:image', resolvedImage);

    // Structured data JSON-LD
    const scriptId = 'structured-data-jsonld';
    const legacyId = 'local-business-jsonld';
    document.getElementById(legacyId)?.remove();

    const existing = document.getElementById(scriptId);
    if (schemaPayload && !noIndex) {
      const script = existing || document.createElement('script');
      script.id = scriptId;
      script.setAttribute('type', 'application/ld+json');
      script.textContent = JSON.stringify(schemaPayload);
      if (!existing) document.head.appendChild(script);
    } else if (existing) {
      existing.remove();
    }
  }, [title, description, keywords, image, siteName, noIndex, schemaPayload]);
}
