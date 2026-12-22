import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    description: z.string().optional(),
    tags: z.array(z.string()).optional(),
    // A share image under public/, e.g. "/posts/my-post.png", and what it shows.
    image: z.string().optional(),
    imageAlt: z.string().optional(),
  }),
});

/*
 * Tenure is stored to the month so a six-month stint reads as one. Quoted in
 * frontmatter because bare YYYY-MM-DD would parse as a YAML timestamp, and a
 * Date here would only have to be turned back into a month.
 */
// Only http(s): the value ends up in an href, where a `javascript:` URL would run.
const webUrl = z.url({ protocol: /^https?$/ });

const month = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Expected a month as "YYYY-MM", e.g. "2025-06"');

const experience = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/experience' }),
  // An omitted end means the role (or the stay) is still current. List roles
  // newest first. Without a logo the entry shows the company's initial instead.
  schema: ({ image }) => z.object({
    company: z.string(),
    url: webUrl.optional(),
    // A square-ish mark, path relative to this file, e.g. "../../assets/logos/acme.png".
    logo: image().optional(),
    // For a one-colour mark on a transparent background: drawn in this colour in the light
    // theme and in the text colour in the dark one, so it stays legible in both.
    logoColor: z.string().regex(/^#[0-9a-f]{6}$/i).optional(),
    start: month,
    end: month.optional(),
    order: z.number().default(0),
    roles: z
      .array(
        z.object({
          title: z.string(),
          // Needed when a company has several roles, to show when each ran.
          start: month.optional(),
          end: month.optional(),
          // Shown when the entry is opened, with the tools used.
          description: z.string().optional(),
          // Specific things done in the role, shown as a short list under the description.
          highlights: z.array(z.string()).optional(),
          tech: z.array(z.string()).optional(),
        }),
      )
      .min(1, 'An entry needs at least one role'),
  }).refine((entry) => !entry.logoColor || entry.logo, {
    message: 'logoColor only applies to an entry that has a logo',
    path: ['logoColor'],
  }).refine((entry) => entry.roles.length < 2 || entry.roles.every((role) => role.start), {
    message: 'A company with more than one role needs a start month on every role',
    path: ['roles'],
  }),
});

const education = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/education' }),
  schema: z.object({
    degree: z.string(),
    institution: z.string(),
    url: webUrl.optional(),
    range: z.string(),
    order: z.number().default(0),
  }),
});

export const collections = { posts, experience, education };
