import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { getKey, UserError } from './env';

/** Turns the API's errors into something the user can act on. */
function explain(e: unknown): unknown {
  const status = (e as { status?: number })?.status;
  const text = e instanceof Error ? e.message : String(e);
  if (status === 401 || status === 403 || /API[_ ]key/i.test(text)) return new UserError('Gemini rejected GEMINI_API_KEY in .env. Check that it was pasted in full.');
  if (status === 429) return new UserError('The free Gemini limit was reached. Wait a minute and try again.');
  if (status === 404) return new UserError('That Gemini model is not available. Remove GEMINI_MODEL from .env to use the default.');
  if (status && status >= 500) return new UserError('Gemini is busy right now. Try again in a minute.');
  return e;
}

/**
 * Asks for JSON that fits `schema`. A bad answer gets one more try, with the reason.
 * `check` can reject an answer by returning what is wrong with it. Returns null if both tries fail.
 */
export async function askGemini<T extends z.ZodType>(schema: T, system: string, prompt: string, check?: (value: z.infer<T>) => string | undefined): Promise<z.infer<T> | null> {
  const apiKey = getKey('GEMINI_API_KEY');
  if (!apiKey) throw new UserError('Add GEMINI_API_KEY to the .env file to have scripts written for you.');
  const ai = new GoogleGenAI({ apiKey });
  let feedback = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    let text = '';
    try {
      const res = await ai.models.generateContent({
        model: getKey('GEMINI_MODEL') || 'gemini-3.8-flash',
        contents: prompt + feedback,
        config: { systemInstruction: system, temperature: 0.9, responseMimeType: 'application/json', responseJsonSchema: z.toJSONSchema(schema) },
      });
      text = res.text || '';
    } catch (e) {
      throw explain(e);
    }
    let problem: string | undefined;
    try {
      const value = schema.parse(JSON.parse(text));
      problem = check?.(value);
      if (!problem) return value;
    } catch (e) {
      problem = (e as Error).message;
    }
    feedback = `\n\nYour previous answer was rejected: ${problem.slice(0, 400)}\nReturn corrected JSON.`;
  }
  return null;
}
