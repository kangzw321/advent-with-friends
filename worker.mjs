import { handleApi } from "./backend/app.mjs";
import { getAssetFromKV } from "@cloudflare/kv-asset-handler";

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const hostname = url.hostname.toLowerCase();
    const isLocal = hostname === "localhost" || hostname === "127.0.0.1" || /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname === "[::1]";
    const isProduction = env.SHIPSITE_ENVIRONMENT === "production";
    const canonicalHost = (() => { try { return new URL(env.NEXT_PUBLIC_SITE_URL || url.origin).hostname; } catch { return hostname; } })();
    const productionHost = isProduction && !isLocal && hostname.endsWith(".workers.dev") && canonicalHost !== hostname;
    const earlyHeaders = securityHeaders(isProduction, productionHost);
    if (url.protocol === "http:" && !isLocal) {
      const target = new URL(url.href);
      target.protocol = "https:";
      return new Response(null, { status: request.method === "GET" || request.method === "HEAD" ? 301 : 308, headers: { ...earlyHeaders, Location: target.href } });
    }
    if (productionHost) return new Response(null, { status: 301, headers: { ...earlyHeaders, Location: new URL(url.pathname + url.search, env.NEXT_PUBLIC_SITE_URL).href } });
    if (request.method !== "GET" && request.method !== "HEAD" && !url.pathname.startsWith("/api/")) {
      return new Response("Method Not Allowed", { status: 405, headers: { ...earlyHeaders, Allow: "GET, HEAD" } });
    }

    let response;
    try {
      if (url.pathname.startsWith("/api/")) response = await handleApi(request, env);
      else if (/^\/c\/[A-Za-z0-9-]+\/?$/.test(url.pathname)) {
        const token = url.pathname.split("/")[2];
        const destination = new URL("/code/", url.origin);
        destination.searchParams.set("calendar", token);
        response = new Response(null, { status: 308, headers: { Location: destination.href } });
      } else if (url.pathname === "/indexnow-key.txt") response = new Response((env.INDEXNOW_KEY || "") + "\n", { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
      else if (url.pathname.length > 1 && !url.pathname.endsWith("/") && !url.pathname.split("/").pop().includes(".")) {
        const target = new URL(url.href); target.pathname += "/";
        response = new Response(null, { status: 308, headers: { Location: target.href } });
      } else response = await serveAsset(request, env, ctx);
    } catch (cause) {
      console.error("worker request failed", cause);
      response = url.pathname.startsWith("/api/") ? Response.json({ code: "request_failed", error: "The request could not be completed. Please try again." }, { status: 500 }) : new Response("This page could not be loaded. Please return home and try again.", { status: 500, headers: { "Content-Type": "text/plain; charset=utf-8" } });
    }
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(earlyHeaders)) headers.set(key, value);
    if (url.pathname.startsWith("/_next/static/")) headers.set("Cache-Control", "public, max-age=31536000, immutable");
    else if (/\.html$/i.test(url.pathname) || !url.pathname.includes(".") || url.pathname.startsWith("/api/")) headers.set("Cache-Control", "no-store");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
};

async function serveAsset(request, env, ctx) {
  const url = new URL(request.url);
  try {
    return await getAssetFromKV({ request, waitUntil: (promise) => ctx.waitUntil(promise) }, { ASSET_NAMESPACE: env.__STATIC_CONTENT, ASSET_MANIFEST: env.__STATIC_CONTENT_MANIFEST ? JSON.parse(env.__STATIC_CONTENT_MANIFEST) : {}, mapRequestToAsset: (req) => new Request(new URL(req.url).pathname === "/" ? new URL("/index.html", req.url).href : req.url, req) });
  } catch {}
  if (env.ASSETS) {
    const clean = new URL(url.href);
    const assetPaths = [clean.pathname];
    if (clean.pathname === "/" || clean.pathname.endsWith("/")) assetPaths.push(clean.pathname + "index.html");
    else if (!/\.[a-z0-9]+$/i.test(clean.pathname)) assetPaths.push(clean.pathname + "/index.html", clean.pathname + ".html");
    for (const path of assetPaths) {
      const target = new URL(clean.href); target.pathname = path;
      const response = await env.ASSETS.fetch(new Request(target.href, request));
      if (response.status !== 404) return response;
    }
    const target = new URL(clean.href); target.pathname = "/404.html";
    const missing = await env.ASSETS.fetch(new Request(target.href, request));
    return new Response(missing.body, { status: 404, headers: missing.headers });
  }
  return new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
function securityHeaders(isProduction, productionHost) {
  return {
    "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
    "X-Content-Type-Options": "nosniff",
    ...(isProduction && !productionHost ? { "X-Frame-Options": "DENY" } : {}),
    ...(isProduction ? {} : { "X-Robots-Tag": "noindex, nofollow" }),
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Content-Security-Policy": "default-src 'self'; base-uri 'self'; form-action 'self' https://api.paypal.com https://www.paypal.com https://www.sandbox.paypal.com; frame-ancestors 'none'; object-src 'none'; img-src 'self' data: https:; font-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; connect-src 'self' https:; frame-src https://www.paypal.com https://www.sandbox.paypal.com",
  };
}
