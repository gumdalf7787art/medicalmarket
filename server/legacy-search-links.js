const catalog = 'https://medicalmarket.co.kr/#catalog/all/1';

export function legacySearchRedirect({request}) {
  const query = new URL(request.url).searchParams.get('q')?.trim();
  const destination = query ? catalog + '?q=' + encodeURIComponent(query) : catalog;
  return Response.redirect(destination, 301);
}
