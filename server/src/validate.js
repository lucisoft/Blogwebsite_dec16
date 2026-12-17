import { z } from 'zod';

const slug = z.string().regex(/^[a-z0-9-]{3,80}$/, 'slug: lowercase letters, digits and hyphens only');
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const httpsUrl = z.string().url().max(500).refine((u) => /^https?:\/\//.test(u), 'must be http(s)');

// This site has no politics. Reject such categories everywhere.
export const noPolitics = (s) => !/politic|அரசியல்/i.test(s);

export const postInput = z.object({
  slug: slug.optional(),
  title: z.string().trim().min(3).max(200),
  summary: z.string().trim().max(400).default(''),
  body: z.string().max(200_000).default(''),
  cover_url: httpsUrl.nullable().optional(),
  cover_alt: z.string().trim().max(200).default(''),
  category_id: z.string().uuid(),
  tags: z.array(z.string().trim().min(1).max(40)).max(12).default([]),
  kind: z.enum(['explain', 'guide', 'review']).default('explain'),
  status: z.enum(['draft', 'scheduled', 'published']).default('draft'),
  published_at: z.string().datetime({ offset: true }).nullable().optional(),
});

export const categoryInput = z.object({
  slug: z.string().regex(/^[a-z0-9-]{2,40}$/),
  name_ta: z.string().trim().min(1).max(60),
  color: color.default('#e4232b'),
  sort: z.number().int().min(0).max(999).default(0),
  show_in_menu: z.boolean().default(true),
  description: z.string().trim().max(300).default(''),
}).refine((c) => noPolitics(c.slug) && noPolitics(c.name_ta), { message: 'Political categories are not allowed on this site' });

export const adSlotInput = z.object({
  slot_id: z.string().regex(/^[0-9]{0,20}$/),
  enabled: z.boolean(),
});

export const settingsInput = z.object({
  site_name: z.string().trim().min(1).max(60).optional(),
  contact_email: z.string().email().max(120).optional(),
  seo_description: z.string().trim().max(300).optional(),
  owner_name: z.string().trim().max(80).optional(),   // shown on About page and as article author
  owner_bio: z.string().trim().max(600).optional(),
  youtube_url: z.string().trim().max(200).regex(/^(https:\/\/[^\s"'<>]+)?$/, 'must start with https://').optional(),
  app_url: z.string().trim().max(200).regex(/^(https:\/\/[^\s"'<>]+)?$/, 'must start with https://').optional(),
  publisher_id: z.string().regex(/^(pub-[0-9]{16})?$/, 'must look like pub-1234567890123456').optional(),
});

export const contactInput = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(120),
  subject: z.string().trim().max(120).default(''),
  message: z.string().trim().min(5).max(3000),
  website: z.string().max(0).optional(), // honeypot: real people leave it empty
});

export const newsletterInput = z.object({
  email: z.string().trim().email().max(120),
  website: z.string().max(0).optional(),
});

export const userInput = z.object({
  email: z.string().trim().toLowerCase().email().max(120),
  password: z.string().min(12, 'Password must be at least 12 characters').max(72),
  display_name: z.string().trim().max(60).default(''),
  role: z.enum(['admin', 'editor', 'writer']),
});
export const userUpdate = z.object({
  display_name: z.string().trim().max(60).optional(),
  role: z.enum(['admin', 'editor', 'writer']).optional(),
});

export const ratingInput = z.object({ stars: z.number().int().min(1).max(5) });

export const listQuery = z.object({
  page: z.coerce.number().int().min(1).max(500).default(1),
  limit: z.coerce.number().int().min(1).max(24).default(9),
  category: z.string().regex(/^[a-z0-9-]{2,40}$/).optional(),
  q: z.string().trim().max(60).optional(),
});

export const parse = (schema, data, res) => {
  const r = schema.safeParse(data);
  if (!r.success) {
    res.status(400).json({ error: 'invalid_input', details: r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) });
    return null;
  }
  return r.data;
};

export const makeSlug = () => `post-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
