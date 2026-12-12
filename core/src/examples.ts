// Built-in examples. Each one is a pattern seen in real deployments; the
// hosts are made up.

export interface Example {
  id: string
  title: string
  story: string
  url: string
  headers: string
}

export const EXAMPLES: Example[] = [
  {
    id: 'year-long-page',
    title: 'A page cached for a year',
    story: 'Someone copied the asset rule onto index.html. The next deploy never reaches returning visitors.',
    url: 'https://shop.example.com/',
    headers: `HTTP/2 200
content-type: text/html; charset=utf-8
cache-control: public, max-age=31536000, immutable
etag: "5f1c-9a2b"
date: Sat, 12 Dec 2026 09:00:00 GMT
content-length: 38214`,
  },
  {
    id: 'account-page',
    title: 'An account page the CDN can share',
    story: 'A short max-age to take load off the server, on a page that shows the signed-in user.',
    url: 'https://shop.example.com/account/orders',
    headers: `HTTP/2 200
content-type: text/html; charset=utf-8
cache-control: public, max-age=60
date: Sat, 12 Dec 2026 09:00:00 GMT
content-length: 24120`,
  },
  {
    id: 'cookie-on-home',
    title: 'A home page that sets a session cookie',
    story: 'The framework starts a session on every page, and the CDN is told to keep the page for five minutes.',
    url: 'https://news.example.com/',
    headers: `HTTP/1.1 200 OK
Content-Type: text/html; charset=UTF-8
Cache-Control: public, s-maxage=300, max-age=0
Set-Cookie: sessionid=8f2e5a0c41; Path=/; HttpOnly; Secure
Vary: Accept-Encoding
Date: Sat, 12 Dec 2026 09:00:00 GMT
Content-Length: 51877`,
  },
  {
    id: 'bundle-no-cache',
    title: 'A hashed bundle checked on every visit',
    story: 'The file name changes with every build, but the server sends no-cache and no validator.',
    url: 'https://app.example.com/assets/index-BzK3a8Qx.js',
    headers: `HTTP/2 200
content-type: application/javascript
cache-control: no-cache
date: Sat, 12 Dec 2026 09:00:00 GMT
content-length: 412883`,
  },
  {
    id: 'api-no-fallback',
    title: 'A public API with nothing to fall back on',
    story: 'A price list read by every page view. When the server goes down, so does every visit.',
    url: 'https://api.example.com/v1/prices',
    headers: `HTTP/1.1 200 OK
Content-Type: application/json
Cache-Control: public, max-age=30, must-revalidate
ETag: W/"prices-7741"
Date: Sat, 12 Dec 2026 09:00:00 GMT
Content-Length: 5120`,
  },
  {
    id: 'pragma-expires',
    title: 'Old-style headers from an older server',
    story: 'Pragma and Expires: 0 meant to stop caching. Only one of them does anything.',
    url: 'https://intranet.example.com/reports/weekly',
    headers: `HTTP/1.1 200 OK
Content-Type: text/html
Pragma: no-cache
Expires: 0
Last-Modified: Tue, 01 Sep 2026 08:00:00 GMT
Date: Sat, 12 Dec 2026 09:00:00 GMT
Content-Length: 18000`,
  },
  {
    id: 'good-page',
    title: 'A page set up well',
    story: 'Browsers check every time; the CDN keeps a minute and covers outages for a day.',
    url: 'https://docs.example.com/guide/',
    headers: `HTTP/2 200
content-type: text/html; charset=utf-8
cache-control: no-cache
cdn-cache-control: max-age=60, stale-if-error=86400
etag: "guide-31c0"
date: Sat, 12 Dec 2026 09:00:00 GMT
content-length: 29410`,
  },
]
