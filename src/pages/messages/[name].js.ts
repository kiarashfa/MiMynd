// The messages of a language as a script, loaded in the head of its pages.
import type { APIRoute } from 'astro';
import { messagesFiles } from '../../i18n/server.ts';

export const getStaticPaths = () =>
  messagesFiles().map(({ name, body }) => ({ params: { name }, props: { body } }));

export const GET: APIRoute = ({ props }) =>
  new Response(props['body'] as string, {
    headers: { 'Content-Type': 'text/javascript; charset=utf-8' },
  });
