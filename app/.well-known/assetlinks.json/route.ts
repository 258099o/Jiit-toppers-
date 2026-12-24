/**
 * Digital Asset Links: tells Android that the JIIT Toppers app may open this
 * site full screen (a Trusted Web Activity) without a browser bar. Set
 * ANDROID_APP_PACKAGE and ANDROID_APP_SHA256 (the signing key's SHA-256
 * fingerprint, colon-separated; several may be comma-separated) once the APK
 * is built. Until then this answers 404 and the app shows a browser bar.
 */
export function GET() {
  const pkg = process.env.ANDROID_APP_PACKAGE?.trim();
  const prints = (process.env.ANDROID_APP_SHA256 ?? '').split(',').map(s => s.trim()).filter(s => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/i.test(s));
  if (!pkg || !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/i.test(pkg) || !prints.length) {
    return new Response('Not configured', { status: 404 });
  }
  return Response.json(
    [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: pkg, sha256_cert_fingerprints: prints } }],
    { headers: { 'Cache-Control': 'public, max-age=3600' } },
  );
}
