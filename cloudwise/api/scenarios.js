import { neon } from '@neondatabase/serverless';
import { estimate, validate } from '../lib/engine.js';
export default async function handler(req, res) {
  try {
    const sql = neon(process.env.DATABASE_URL);
    await sql`CREATE TABLE IF NOT EXISTS scenarios (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), workload jsonb NOT NULL, created timestamptz DEFAULT now())`;
    if (req.method === 'POST') {
      const error = validate(req.body);
      if (error) return res.status(400).json({ error });
      const [r] = await sql`INSERT INTO scenarios (workload) VALUES (${JSON.stringify(req.body)}) RETURNING id`;
      return res.status(201).json(r);
    }
    const [r] = await sql`SELECT workload FROM scenarios WHERE id::text = ${String(req.query.id)}`;
    if (!r) return res.status(404).json({ error: 'Scenario not found' });
    res.json({ workload: r.workload, result: estimate(r.workload) });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Database unavailable. Check DATABASE_URL.' }); }
}
