import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildPageSeoSchema, CORE_SITELINKS } from './seoSchemas.ts';
import type { BusinessSettings, FaqItem, PortfolioProject, ServiceItem } from '../types/database.ts';

describe('buildPageSeoSchema', () => {
  it('builds WebSite, HomeAndConstructionBusiness, and sitelink SiteNavigationElement nodes without fake contact fields when DB is empty', () => {
    const schema = buildPageSeoSchema({
      origin: 'https://aluglass.vercel.app',
      pathname: '/',
      pageTitle: 'Architectural Aluminium & Glass | Custom Fabrication',
      pageDescription: 'Aluminium windows, doors, curtain walls, partitions, and glass railings.',
      settings: null,
      breadcrumbs: [{ name: 'Home', path: '/' }],
    });

    const graph = schema['@graph'] as Array<Record<string, unknown>>;
    assert.ok(Array.isArray(graph));

    const business = graph.find((n) => n['@type'] === 'HomeAndConstructionBusiness');
    assert.ok(business);
    assert.equal(business.telephone, undefined);
    assert.equal(business.email, undefined);
    assert.equal(business.address, undefined);

    const website = graph.find((n) => n['@type'] === 'WebSite');
    assert.ok(website);
    const nav = website.hasPart as Array<Record<string, unknown>>;
    assert.equal(nav.length, CORE_SITELINKS.length);
    assert.ok(nav.some((item) => item.url === 'https://aluglass.vercel.app/request-site-visit'));
    assert.ok(nav.some((item) => item.url === 'https://aluglass.vercel.app/about'));

    const breadcrumbs = graph.find((n) => n['@type'] === 'BreadcrumbList');
    assert.ok(breadcrumbs);
  });

  it('enriches structured data from live Supabase settings, services, FAQs, and projects', () => {
    const settings = {
      id: 1,
      company_name: 'Apex Aluminium & Glazing',
      tagline: 'Structural curtain wall & architectural glass',
      primary_phone: '+233 30 000 1111',
      email: 'desk@apexaluglass.com',
      physical_address: 'Plot 14 Spintex Industrial Area',
      city_region: 'Accra',
      working_hours: 'Mon-Sat 8:00-17:00',
    } as BusinessSettings;

    const services = [
      {
        id: 's1',
        title: 'Unitized Curtain Walls',
        short_description: 'Commercial aluminium glass facades.',
        service_categories: { name: 'Curtain Wall Systems' },
      },
    ] as ServiceItem[];

    const faqs = [
      {
        id: 'f1',
        question: 'Do you perform site measurements before quoting?',
        answer: 'Yes, an inspection officer visits and records verified opening dimensions.',
      },
    ] as FaqItem[];

    const projects = [
      {
        id: 'p1',
        title: 'Airport Commercial Tower',
        description: 'Curtain wall & frameless glass lobby.',
        main_image_url: 'https://cdn.example.com/tower.jpg',
      },
    ] as PortfolioProject[];

    const schema = buildPageSeoSchema({
      origin: 'https://apexaluglass.vercel.app',
      pathname: '/services',
      pageTitle: 'Services | Apex Aluminium & Glazing',
      pageDescription: 'Architectural aluminium and glazing installations.',
      settings,
      services,
      faqs,
      projects,
    });

    const graph = schema['@graph'] as Array<Record<string, unknown>>;
    const business = graph.find((n) => n['@type'] === 'HomeAndConstructionBusiness');
    assert.equal(business?.name, 'Apex Aluminium & Glazing');
    assert.equal(business?.telephone, '+233 30 000 1111');
    assert.ok(business?.hasOfferCatalog);

    const faqPage = graph.find((n) => n['@type'] === 'FAQPage');
    assert.ok(faqPage);

    const itemList = graph.find((n) => n['@type'] === 'ItemList');
    assert.ok(itemList);
  });
});
