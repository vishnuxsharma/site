// The machine-readable edition of the Act, like the XML that real statutes publish.
import type { APIRoute } from 'astro';
import profile from '../../content/profile.json';
import { BUILD } from '../lib/build';

export const GET: APIRoute = () => {
  const { personal, ...act } = profile;
  const body = {
    $schema: 'https://vishnuxsharma.github.io/site/act.json',
    title: { en: 'An Act respecting Vishnu Sharma', fr: 'Loi concernant Vishnu Sharma' },
    bill: profile.bill.number,
    build: { sha: BUILD.sha, committed: BUILD.committed, source: BUILD.repo },
    ...act,
    office: { records: personal.records, books: personal.books, shows: personal.shows, games: personal.games },
  };
  return new Response(JSON.stringify(body, null, 2), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
};
