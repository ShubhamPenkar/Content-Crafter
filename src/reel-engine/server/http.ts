import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { UserError } from './env';

export const BrandInput = z.object({
  name: z.string().trim().min(1).max(40),
  handle: z.string().trim().max(40),
  logoUrl: z.string().max(3_000_000).regex(/^(\/(?!\/)|data:image\/|$)/, 'Upload the logo instead of linking to it'),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  font: z.enum(['Montserrat', 'Anton', 'Poppins']),
  cta: z.string().trim().max(40),
});

type Handler = (req: Request, res: Response) => Promise<unknown> | unknown;
export const wrap = (fn: Handler) => async (req: Request, res: Response, _next: NextFunction) => {
  try {
    await fn(req, res);
  } catch (e) {
    if (res.headersSent) return;
    if (e instanceof z.ZodError) return res.status(400).json({ error: e.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') });
    if (e instanceof UserError) return res.status(400).json({ error: e.message });
    console.error('[studio]', e);
    res.status(500).json({ error: e instanceof Error ? e.message : 'Something went wrong' });
  }
};
