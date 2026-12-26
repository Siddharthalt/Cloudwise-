import { estimate, validate } from '../lib/engine.js';
export default function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Use POST' });
  const error = validate(req.body);
  if (error) return res.status(400).json({ error });
  res.json(estimate(req.body));
}
