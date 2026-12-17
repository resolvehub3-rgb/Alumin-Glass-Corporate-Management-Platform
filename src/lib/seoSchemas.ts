import type { BusinessSettings, FaqItem, PortfolioProject, ServiceItem } from '../types/database';

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export interface SeoSchemaInput {
  origin: string;
  pathname: string;
  pageTitle: string;
  pageDescription: string;
  settings: BusinessSettings | null;
  breadcrumbs?: BreadcrumbItem[];
  services?: ServiceItem[];
  projects?: PortfolioProject[];
  faqs?: FaqItem[];
}

export const CORE_SITELINKS = [
  {
    name: 'Request a Site Visit',
    description: 'Book an on-site aperture survey and technical aluminium & glass measurement.',
    path: '/request-site-visit',
  },
  {
    name: 'Aluminium & Glass Services',
    description: 'Curtain walls, sliding windows, office partitions, and tempered glass railings.',
    path: '/services',
  },
  {
    name: 'About Us',
    description: 'Our fabrication workshop, engineering standards, mission, and capabilities.',
    path: '/about',
  },
  {
    name: 'Completed Projects',
    description: 'Verified commercial and residential aluminium & structural glass portfolio.',
    path: '/projects',
  },
  {
    name: 'Make an Enquiry',
    description: 'Send project drawings, measurements, or glazing specifications to our team.',
    path: '/enquiry',
  },
  {
    name: 'Contact Us',
    description: 'Reach our showroom and fabrication desk by phone, email, or WhatsApp.',
    path: '/contact',
  },
] as const;

export const ALUMINIUM_GLAZING_TOPICS = [
  'Architectural Aluminium Fabrication',
  'Unitized & Stick Curtain Wall Systems',
  'Thermal-Break Aluminium Windows & Doors',
  'Frameless Tempered Glass Office Partitions',
  'Glass Railings & Structural Balustrades',
  'Commercial Glazing & Shopfront Installations',
] as const;

function absUrl(origin: string, pathOrUrl: string): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const cleanOrigin = origin.replace(/\/+$/, '');
  const cleanPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`;
  return `${cleanOrigin}${cleanPath}`;
}

export function buildPageSeoSchema(input: SeoSchemaInput): Record<string, unknown> {
  const origin = input.origin.replace(/\/+$/, '') || 'https://example.com';
  const pageUrl = absUrl(origin, input.pathname || '/');
  const businessId = `${origin}/#business`;
  const websiteId = `${origin}/#website`;

  const companyName = input.settings?.company_name?.trim() || 'Architectural Aluminium & Glass';
  const tagline =
    input.settings?.tagline?.trim() ||
    'Precision architectural aluminium fabrication, curtain walling, windows, doors, partitions, and structural glazing.';

  const logoUrl = input.settings?.logo_url?.trim()
    ? absUrl(origin, input.settings.logo_url.trim())
    : absUrl(origin, '/favicon.svg');

  const heroImageUrl = absUrl(origin, '/src/assets/images/hero_curtain_wall_1797388285861.jpg');

  const businessNode: Record<string, unknown> = {
    '@type': 'HomeAndConstructionBusiness',
    '@id': businessId,
    name: companyName,
    description: input.settings?.about_intro?.trim() || tagline,
    url: origin,
    logo: logoUrl,
    image: heroImageUrl,
    knowsAbout: [...ALUMINIUM_GLAZING_TOPICS],
  };

  if (input.settings?.primary_phone?.trim()) {
    businessNode.telephone = input.settings.primary_phone.trim();
  }
  if (input.settings?.email?.trim()) {
    businessNode.email = input.settings.email.trim();
  }
  if (input.settings?.physical_address?.trim() || input.settings?.city_region?.trim()) {
    const addr: Record<string, unknown> = { '@type': 'PostalAddress' };
    if (input.settings.physical_address?.trim()) {
      addr.streetAddress = input.settings.physical_address.trim();
    }
    if (input.settings.city_region?.trim()) {
      addr.addressLocality = input.settings.city_region.trim();
    }
    businessNode.address = addr;
  }
  if (input.settings?.working_hours?.trim()) {
    businessNode.openingHours = input.settings.working_hours.trim();
  }

  if (input.services && input.services.length > 0) {
    businessNode.hasOfferCatalog = {
      '@type': 'OfferCatalog',
      name: `${companyName} Aluminium & Glass Services`,
      itemListElement: input.services.map((srv) => ({
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          name: srv.title,
          description: srv.short_description,
          serviceType: srv.service_categories?.name || 'Architectural Aluminium & Glass',
        },
      })),
    };
  }

  const navigationNodes = CORE_SITELINKS.map((item) => ({
    '@type': 'SiteNavigationElement',
    name: item.name,
    description: item.description,
    url: absUrl(origin, item.path),
  }));

  const websiteNode: Record<string, unknown> = {
    '@type': 'WebSite',
    '@id': websiteId,
    name: companyName,
    url: origin,
    description: tagline,
    publisher: { '@id': businessId },
    hasPart: navigationNodes,
  };

  const webpageNode: Record<string, unknown> = {
    '@type': 'WebPage',
    '@id': `${pageUrl}#webpage`,
    url: pageUrl,
    name: input.pageTitle,
    description: input.pageDescription,
    isPartOf: { '@id': websiteId },
    about: { '@id': businessId },
    primaryImageOfPage: heroImageUrl,
  };

  const graph: Record<string, unknown>[] = [businessNode, websiteNode, webpageNode];

  if (input.breadcrumbs && input.breadcrumbs.length > 0) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: input.breadcrumbs.map((crumb, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: crumb.name,
        item: absUrl(origin, crumb.path),
      })),
    });
  }

  if (input.faqs && input.faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      mainEntity: input.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    });
  }

  if (input.projects && input.projects.length > 0) {
    graph.push({
      '@type': 'ItemList',
      name: `${companyName} Portfolio Projects`,
      itemListElement: input.projects.map((proj, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        name: proj.title,
        description: proj.description,
        image: proj.main_image_url ? absUrl(origin, proj.main_image_url) : undefined,
      })),
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}
