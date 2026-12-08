# mauiza

## Production routes

Publish the Vite `dist` directory. On a VPS using Nginx, add these rules to the Mauiza server block so old links indexed by search engines reach the current pages. Keep the existing API and WebSocket locations.

```nginx
if ($request_uri ~ "^/index\.html(?:\?|$)") { return 301 /$is_args$args; }
location = /courses.php { return 301 /courses$is_args$args; }
location = /about.php { return 301 /about$is_args$args; }
location = /contact.php { return 301 /contact$is_args$args; }
location = /resources.php { return 301 /resources$is_args$args; }
location = /registration.php { return 301 /registration$is_args$args; }
location = /volunteers.php { return 301 /volunteers$is_args$args; }
location = /reflection.php { return 301 /reflection$is_args$args; }

location / {
    try_files $uri $uri/ /index.html;
}
```

If a `location /` already exists, update its `try_files` rule. Matching `$request_uri` on the homepage redirect leaves the internal SPA fallback working for direct links.

A shared URL can include `?lang=ur`, `?lang=en`, or another language code from the site’s language menu. If the URL already contains a query string, append `&lang=ur`.
