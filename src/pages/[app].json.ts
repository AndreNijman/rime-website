// /darkroom.json: the list this build was made from, and how the deploy
// workflow knows whether a new version is on the site yet. It exists as soon as
// a list does, even one with no version in it.
import type { APIRoute } from "astro";
import { feed } from "../lib/darkroom";
export const getStaticPaths = () => (feed ? [{ params: { app: "darkroom" } }] : []);
export const GET: APIRoute = () => new Response(JSON.stringify(feed, null, 2), { headers: { "Content-Type": "application/json; charset=utf-8" } });
