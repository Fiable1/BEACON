import { PrismaClient, Prisma } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();

const PERMISSIONS: { key: string; group: string; description: string }[] = [
  { key: 'dashboard:read', group: 'Dashboard', description: 'View the administration dashboard' },
  { key: 'content:read', group: 'Content', description: 'View pages and content' },
  { key: 'content:write', group: 'Content', description: 'Create and edit pages' },
  { key: 'content:publish', group: 'Content', description: 'Publish and unpublish content' },
  { key: 'services:read', group: 'Services', description: 'View services' },
  { key: 'services:write', group: 'Services', description: 'Create and edit services' },
  { key: 'projects:read', group: 'Projects', description: 'View projects' },
  { key: 'projects:write', group: 'Projects', description: 'Create and edit projects' },
  { key: 'careers:read', group: 'Careers', description: 'View vacancies' },
  { key: 'careers:write', group: 'Careers', description: 'Create and edit vacancies' },
  { key: 'applications:read', group: 'Applications', description: 'View job applications and CVs' },
  { key: 'applications:write', group: 'Applications', description: 'Update application status and notes' },
  { key: 'enquiries:read', group: 'Enquiries', description: 'View website enquiries' },
  { key: 'enquiries:write', group: 'Enquiries', description: 'Update enquiries and add notes' },
  { key: 'media:read', group: 'Media', description: 'View and download media' },
  { key: 'media:write', group: 'Media', description: 'Upload, edit and delete media' },
  { key: 'seo:read', group: 'SEO', description: 'View SEO settings and redirects' },
  { key: 'seo:write', group: 'SEO', description: 'Manage redirects and SEO metadata' },
  { key: 'newsletter:read', group: 'Newsletter', description: 'View newsletter subscribers' },
  { key: 'newsletter:write', group: 'Newsletter', description: 'Manage newsletter subscribers' },
  { key: 'analytics:read', group: 'Analytics', description: 'View traffic analytics' },
  { key: 'settings:read', group: 'Settings', description: 'View site settings' },
  { key: 'settings:write', group: 'Settings', description: 'Change site settings' },
  { key: 'users:read', group: 'Users', description: 'View administrator accounts' },
  { key: 'users:write', group: 'Users', description: 'Create, edit and disable administrators' },
  { key: 'roles:read', group: 'Roles', description: 'View roles and permissions' },
  { key: 'roles:write', group: 'Roles', description: 'Create and edit roles' },
  { key: 'audit:read', group: 'Audit', description: 'View the audit log' },
];

const CONTENT_PERMISSIONS = [
  'dashboard:read',
  'content:read',
  'content:write',
  'content:publish',
  'services:read',
  'services:write',
  'projects:read',
  'projects:write',
  'media:read',
  'media:write',
  'seo:read',
  'seo:write',
  'newsletter:read',
  'newsletter:write',
  'analytics:read',
];

const RECRUITER_PERMISSIONS = [
  'dashboard:read',
  'careers:read',
  'careers:write',
  'applications:read',
  'applications:write',
  'media:read',
  'media:write',
  'analytics:read',
];

const VIEWER_PERMISSIONS = [
  'dashboard:read',
  'content:read',
  'services:read',
  'projects:read',
  'careers:read',
  'media:read',
  'seo:read',
  'analytics:read',
];

const SERVICES = [
  {
    slug: 'software-development',
    name: 'Software Development',
    tagline: 'Custom software built around how your business actually runs.',
    summary:
      'Web platforms, internal tools, ERP and CRM systems, APIs and integrations — built to scale and easy to maintain.',
    description:
      '<p>Custom software built around how your business actually runs: web platforms, internal tools, ERP and CRM systems, APIs and integrations, made to scale and easy to maintain.</p>',
    icon: 'code',
    benefits: ['Web platforms & SaaS', 'Business systems (ERP/CRM)', 'APIs & integrations'],
    capabilities: ['Discovery and product planning', 'Full-stack web application development', 'API design and system integration'],
    deliverables: ['Working software', 'Technical documentation', 'Handover and training'],
    order: 1,
    featured: true,
  },
  {
    slug: 'artificial-intelligence',
    name: 'Artificial Intelligence',
    tagline: 'Practical AI that saves time and surfaces insight.',
    summary:
      'Chatbots and assistants, document and data processing, predictions and workflow automation tailored to your own data.',
    description:
      '<p>Practical AI that saves time and surfaces insight: chatbots and assistants, document and data processing, predictions and workflow automation tailored to your own data.</p>',
    icon: 'ai',
    benefits: ['AI chatbots & assistants', 'Process automation', 'Data analysis & insights'],
    capabilities: ['Assistant design and evaluation', 'Retrieval over your own documents', 'Workflow automation and integrations'],
    deliverables: ['Configured assistant or automation', 'Evaluation notes', 'Support plan'],
    order: 2,
    featured: true,
  },
  {
    slug: 'digital-solutions',
    name: 'Digital Solutions',
    tagline: 'End-to-end digital products that work on any phone.',
    summary:
      'Websites, mobile apps, online ordering and payments that work well on any phone, even on slow connections.',
    description:
      '<p>End-to-end digital products for businesses and communities: websites, mobile apps, online ordering and payments that work well on any phone, even on slow connections.</p>',
    icon: 'devices',
    benefits: ['Websites & PWAs', 'Mobile apps', 'Payments & online ordering'],
    capabilities: ['Product design and build', 'Mobile-first performance', 'Payment and ordering integrations'],
    deliverables: ['Launched product', 'Content and admin access', 'Post-launch support'],
    order: 3,
    featured: true,
  },
  {
    slug: 'cloud-devops',
    name: 'Cloud & DevOps',
    tagline: 'Reliable hosting and infrastructure for systems that cannot stop.',
    summary:
      'Cloud setup and migration, automated deployments, monitoring, backups and security hardening so your systems stay fast and online.',
    description:
      '<p>Reliable hosting and infrastructure: cloud setup and migration, automated deployments, monitoring, backups and security hardening so your systems stay fast and online.</p>',
    icon: 'cloud',
    benefits: ['Cloud setup & migration', 'CI/CD pipelines', 'Monitoring & backups'],
    capabilities: ['Infrastructure review', 'Deployment automation', 'Monitoring, backup and incident response'],
    deliverables: ['Configured environments', 'Deployment pipelines', 'Runbook and monitoring access'],
    order: 4,
    featured: false,
  },
  {
    slug: 'ui-ux-design',
    name: 'UI/UX Design',
    tagline: 'Research-led interface and brand design.',
    summary:
      'User flows, wireframes, high-fidelity prototypes and design systems your team can build from with confidence.',
    description:
      '<p>Research-led interface and brand design: user flows, wireframes, high-fidelity prototypes and design systems your team can build from with confidence.</p>',
    icon: 'design',
    benefits: ['UX research & flows', 'Prototypes & UI kits', 'Brand & design systems'],
    capabilities: ['User research and journey mapping', 'Interactive prototyping', 'Design system definition'],
    deliverables: ['Research findings', 'Prototype and UI kit', 'Design system documentation'],
    order: 5,
    featured: false,
  },
  {
    slug: 'it-consulting',
    name: 'IT Consulting',
    tagline: 'Straightforward advice on the right technology for your goals.',
    summary:
      'Technology roadmaps, system audits, team training and maintenance plans, so your tools keep delivering after launch.',
    description:
      '<p>Strategy, training and long-term support: technology roadmaps, system audits, team training and maintenance plans, so your tools keep delivering after launch.</p>',
    icon: 'consulting',
    benefits: ['Digital strategy & audits', 'Training & handover', 'Maintenance & support'],
    capabilities: ['Technology roadmaps', 'System and security audits', 'Team training and maintenance planning'],
    deliverables: ['Roadmap and recommendations', 'Training sessions', 'Support agreement'],
    order: 6,
    featured: false,
  },
];

const CATEGORIES = [
  { slug: 'software-development', name: 'Software Development', order: 1 },
  { slug: 'digital-solutions', name: 'Digital Solutions', order: 2 },
  { slug: 'ui-ux-design', name: 'UI/UX Design', order: 3 },
  { slug: 'artificial-intelligence', name: 'Artificial Intelligence', order: 4 },
];

const DRAFT_PROJECTS = [
  {
    slug: 'macoco',
    title: 'Macoco',
    category: 'digital-solutions',
    summary: 'Reference website describes a digital platform built for Macoco.',
  },
  {
    slug: 'smart-andika',
    title: 'Smart Andika',
    category: 'software-development',
    summary: 'Reference website describes a smart system built with Smart Andika.',
  },
  {
    slug: 'jersey-in-rwanda',
    title: 'Jersey in Rwanda',
    category: 'digital-solutions',
    summary: 'Reference website describes online ordering for Jersey in Rwanda.',
  },
  {
    slug: 'imari',
    title: 'Imari',
    category: 'ui-ux-design',
    summary: 'Reference website describes brand and product design for Imari.',
  },
  {
    slug: 'nura',
    title: 'Nura',
    category: 'artificial-intelligence',
    summary: 'Reference website describes smart automation for Nura.',
  },
];

const DRAFT_CAREERS = [
  {
    slug: 'frontend-developer',
    title: 'Frontend Developer',
    department: 'Engineering',
    location: 'Kigali, Rwanda',
    employmentType: 'FULL_TIME' as const,
    workMode: 'ONSITE' as const,
    description: '<p>Build fast, accessible web interfaces for the products we deliver to clients across Rwanda.</p>',
    responsibilities: [
      'Turn designs into responsive, polished web pages and apps',
      'Work with backend developers to connect interfaces to APIs',
      'Review code and help improve our shared components',
    ],
    requirements: [
      'Strong HTML, CSS and JavaScript, with React experience',
      'A good eye for detail and for user experience',
      'Clear communication and a willingness to learn',
    ],
    deadline: new Date('2026-12-20T23:59:59.000Z'),
    order: 1,
  },
  {
    slug: 'ai-engineer',
    title: 'AI Engineer',
    department: 'AI',
    location: 'Kigali, Rwanda',
    employmentType: 'FULL_TIME' as const,
    workMode: 'ONSITE' as const,
    description:
      '<p>Design and ship AI assistants and automations, including WhatsApp tools that help businesses serve their customers.</p>',
    responsibilities: [
      'Build and test AI assistants for real business use',
      'Connect AI features to existing systems and messaging tools',
      'Monitor quality and keep improving results',
    ],
    requirements: [
      'Experience with Python or Node.js and working with language models',
      'Understanding of prompt design and data handling',
      'A practical, problem-solving mindset',
    ],
    deadline: new Date('2026-12-18T23:59:59.000Z'),
    order: 2,
  },
  {
    slug: 'cloud-devops-engineer',
    title: 'Cloud & DevOps Engineer',
    department: 'Engineering',
    location: 'Kigali, Rwanda',
    employmentType: 'FULL_TIME' as const,
    workMode: 'ONSITE' as const,
    description: '<p>Keep client systems secure, fast and always online.</p>',
    responsibilities: [
      'Set up and manage cloud hosting and deployments',
      'Automate testing and release pipelines',
      'Monitor systems, handle backups and respond to incidents',
    ],
    requirements: [
      'Experience with Linux, Docker and CI/CD',
      'Knowledge of cloud platforms and basic security',
      'A calm, reliable approach under pressure',
    ],
    deadline: new Date('2026-12-12T23:59:59.000Z'),
    order: 3,
  },
  {
    slug: 'software-engineering-intern',
    title: 'Software Engineering Intern',
    department: 'Engineering',
    location: 'Kigali, Rwanda',
    employmentType: 'INTERNSHIP' as const,
    workMode: 'ONSITE' as const,
    description: '<p>Learn on real projects alongside our developers.</p>',
    responsibilities: [
      'Support the team on web and mobile projects',
      'Fix bugs and build small features with guidance',
      'Test and document your work',
    ],
    requirements: [
      'Basic programming knowledge in any language',
      'Eagerness to learn and take feedback',
      'Able to work from Kigali',
    ],
    deadline: new Date('2026-12-31T23:59:59.000Z'),
    order: 4,
  },
];

const SETTINGS: { key: string; value: Prisma.InputJsonValue; group: string; isPublic: boolean }[] = [
  { key: 'organization.name', value: 'BEACON Tech Rwanda', group: 'organization', isPublic: true },
  { key: 'organization.tagline', value: 'The Power of Transformation.', group: 'organization', isPublic: true },
  {
    key: 'organization.description',
    value:
      'BEACON is a technology company building intelligent software, digital solutions and products for businesses, institutions and communities.',
    group: 'organization',
    isPublic: true,
  },
  { key: 'contact.email', value: '', group: 'contact', isPublic: true },
  { key: 'contact.phone', value: '', group: 'contact', isPublic: true },
  { key: 'contact.whatsapp', value: '', group: 'contact', isPublic: true },
  { key: 'contact.address', value: 'Norrsken House Kigali, Kigali, Rwanda', group: 'contact', isPublic: true },
  { key: 'contact.hours', value: '', group: 'contact', isPublic: true },
  { key: 'contact.inboxEmail', value: '', group: 'contact', isPublic: false },
  { key: 'social.linkedin', value: '', group: 'social', isPublic: true },
  { key: 'social.x', value: '', group: 'social', isPublic: true },
  { key: 'social.instagram', value: '', group: 'social', isPublic: true },
  { key: 'social.facebook', value: '', group: 'social', isPublic: true },
  { key: 'seo.defaultTitle', value: 'BEACON Tech Rwanda — The Power of Transformation', group: 'seo', isPublic: true },
  {
    key: 'seo.defaultDescription',
    value:
      'BEACON builds intelligent software, digital solutions and products for businesses, institutions and communities in Rwanda.',
    group: 'seo',
    isPublic: true,
  },
  { key: 'seo.titleTemplate', value: '%s | BEACON Tech Rwanda', group: 'seo', isPublic: true },
  { key: 'seo.organizationType', value: 'Organization', group: 'seo', isPublic: true },
  { key: 'features.newsletter', value: true, group: 'features', isPublic: true },
  { key: 'features.turnstile', value: false, group: 'features', isPublic: true },
];

async function seedPermissions(): Promise<void> {
  for (const permission of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key: permission.key },
      create: permission,
      update: { description: permission.description, group: permission.group },
    });
  }
}

async function seedRoles(): Promise<void> {
  const all = await prisma.permission.findMany({ select: { id: true, key: true } });
  const byKey = new Map(all.map((permission) => [permission.key, permission.id]));

  const definitions = [
    {
      name: 'SUPER_ADMIN',
      description: 'Full access to every part of the administration platform.',
      isSystem: true,
      keys: all.map((permission) => permission.key),
    },
    {
      name: 'CONTENT_MANAGER',
      description: 'Manages website content, services, projects, media, SEO and the newsletter.',
      isSystem: true,
      keys: CONTENT_PERMISSIONS,
    },
    {
      name: 'RECRUITER',
      description: 'Manages vacancies, applications and candidate CVs.',
      isSystem: true,
      keys: RECRUITER_PERMISSIONS,
    },
    {
      name: 'VIEWER',
      description: 'Read-only access to content, careers and analytics.',
      isSystem: true,
      keys: VIEWER_PERMISSIONS,
    },
  ];

  for (const definition of definitions) {
    const role = await prisma.role.upsert({
      where: { name: definition.name },
      create: { name: definition.name, description: definition.description, isSystem: true },
      update: { description: definition.description, isSystem: true },
    });

    const permissionIds = definition.keys
      .map((key) => byKey.get(key))
      .filter((id): id is string => Boolean(id));

    if (definition.name === 'SUPER_ADMIN') {
      await prisma.rolePermission.deleteMany({ where: { roleId: role.id, permissionId: { notIn: permissionIds } } });
    }
    await prisma.rolePermission.createMany({
      data: permissionIds.map((permissionId) => ({ roleId: role.id, permissionId })),
      skipDuplicates: true,
    });
  }
}

async function seedAdmin(): Promise<void> {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) {
    console.warn(
      'Skipping administrator seed. Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD to create the first account.',
    );
    return;
  }
  if (password.length < 10) {
    throw new Error('SEED_ADMIN_PASSWORD must be at least 10 characters.');
  }

  const role = await prisma.role.findUniqueOrThrow({ where: { name: 'SUPER_ADMIN' } });
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Administrator ${email} already exists; password left unchanged.`);
    return;
  }

  const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
  await prisma.user.create({
    data: {
      email,
      passwordHash,
      firstName: process.env.SEED_ADMIN_FIRST_NAME?.trim() || 'BEACON',
      lastName: process.env.SEED_ADMIN_LAST_NAME?.trim() || 'Administrator',
      roleId: role.id,
    },
  });
  console.log(`Created administrator ${email}.`);
}

async function seedSettings(): Promise<void> {
  for (const setting of SETTINGS) {
    await prisma.siteSetting.upsert({
      where: { key: setting.key },
      create: setting,
      update: { group: setting.group, isPublic: setting.isPublic },
    });
  }
}

async function seedPages(): Promise<void> {
  const home = await prisma.page.upsert({
    where: { slug: 'home' },
    create: {
      slug: 'home',
      title: 'Home',
      eyebrow: 'BEACON Tech Rwanda',
      heroTitle: 'The Power of Transformation.',
      heroSubtitle:
        'We build intelligent technology, digital solutions and products that move businesses and communities forward.',
      status: 'PUBLISHED',
      publishedAt: new Date(),
    },
    update: {},
  });
  await prisma.pageSection.deleteMany({ where: { pageId: home.id } });
  await prisma.pageSection.createMany({
    data: [
      {
        pageId: home.id,
        key: 'about',
        type: 'text',
        heading: 'Technology that moves business forward.',
        body:
          '<p>We are a technology company building intelligent software, digital solutions and products for businesses, institutions and communities.</p>',
        order: 1,
      },
      {
        pageId: home.id,
        key: 'approach',
        type: 'steps',
        heading: 'Getting started is simple.',
        body: '<p>Share your project, add your details, and we will reply.</p>',
        items: [
          { title: 'Share your project', description: 'A few quick questions about your idea.' },
          { title: 'Add your details', description: 'Your name, email and phone come last.' },
          { title: 'We reply', description: 'We get back to you soon.' },
        ],
        order: 2,
      },
    ],
  });

  const about = await prisma.page.upsert({
    where: { slug: 'about' },
    create: {
      slug: 'about',
      title: 'About BEACON',
      eyebrow: 'About BEACON',
      heroTitle: 'Technology that moves business forward.',
      heroSubtitle:
        'We are a technology company building intelligent software, digital solutions and products for businesses, institutions and communities.',
      status: 'PUBLISHED',
      publishedAt: new Date(),
    },
    update: {},
  });
  await prisma.pageSection.deleteMany({ where: { pageId: about.id } });
  await prisma.pageSection.createMany({
    data: [
      {
        pageId: about.id,
        key: 'who-we-are',
        type: 'text',
        heading: 'Who we are',
        body:
          '<p>We apply engineering, intelligence and thoughtful design to the real challenges our customers face. Like a beacon, we aim to guide organisations toward better, more efficient and more connected ways of working.</p>',
        order: 1,
      },
      {
        pageId: about.id,
        key: 'location',
        type: 'text',
        heading: 'Where we work',
        body: '<p>We are based at Norrsken House in Kigali, Rwanda.</p>',
        order: 2,
      },
    ],
  });
}

async function seedServices(): Promise<void> {
  for (const service of SERVICES) {
    const record = await prisma.service.upsert({
      where: { slug: service.slug },
      create: {
        ...service,
        status: 'PUBLISHED',
        publishedAt: new Date(),
      },
      update: {
        name: service.name,
        tagline: service.tagline,
        summary: service.summary,
        description: service.description,
        icon: service.icon,
        benefits: service.benefits,
        capabilities: service.capabilities,
        deliverables: service.deliverables,
        order: service.order,
        featured: service.featured,
      },
    });
    await prisma.seoMetadata.upsert({
      where: { serviceId: record.id },
      create: {
        serviceId: record.id,
        title: `${service.name} — BEACON Tech Rwanda`,
        description: service.summary.slice(0, 300),
        focusKeyword: service.name,
      },
      update: {},
    });
  }
}

async function seedProjectCategories(): Promise<void> {
  for (const category of CATEGORIES) {
    await prisma.projectCategory.upsert({
      where: { slug: category.slug },
      create: category,
      update: { name: category.name, order: category.order },
    });
  }
}

async function seedDraftProjects(): Promise<void> {
  for (const [index, project] of DRAFT_PROJECTS.entries()) {
    const category = await prisma.projectCategory.findUniqueOrThrow({ where: { slug: project.category } });
    await prisma.project.upsert({
      where: { slug: project.slug },
      create: {
        slug: project.slug,
        title: project.title,
        summary: project.summary,
        description:
          '<p><strong>Draft record.</strong> The reference design lists this project, but the brief, scope, outcomes, images and client approval must be verified with BEACON before this page is published.</p>',
        outcomes: [],
        technologies: [],
        featured: false,
        order: index + 1,
        status: 'DRAFT',
        categoryId: category.id,
      },
      update: {},
    });
  }
}

async function seedDraftCareers(): Promise<void> {
  for (const career of DRAFT_CAREERS) {
    const { order: _order, ...data } = career;
    await prisma.career.upsert({
      where: { slug: career.slug },
      create: {
        ...data,
        niceToHave: [],
        positions: 1,
        status: 'DRAFT',
        postedAt: null,
      },
      update: {},
    });
  }
}

async function main(): Promise<void> {
  console.log('Seeding BEACON platform…');
  await seedPermissions();
  await seedRoles();
  await seedAdmin();
  await seedSettings();
  await seedPages();
  await seedServices();
  await seedProjectCategories();
  await seedDraftProjects();
  await seedDraftCareers();
  console.log('Seed complete.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
