# 0005: Limits on the share server

Bodies over 64 kB are refused before parsing. Each address may create 20 links an hour and read 120 a minute (fixed windows in memory, enough for one instance). Links expire after 30 days and a sweep deletes expired rows. The client address comes from `X-Forwarded-For` only as far as `TRUSTED_PROXY_HOPS` allows, so it cannot be spoofed past Render's proxy.
