# ZANTA LEAKED BY ANONYMOUS

Multi-session WhatsApp bot with a built-in website (splash, landing, server select, pair terminal).

Config Vars: `MONGO_URI`, `OWNER_NUMBER`, `ALLOWED_NUMBERS` (optional), `APP_ID` (default 1), `ADMIN_PASSWORD`.

Website Config Vars (all optional):
- `SERVER1_URL`, `SERVER2_URL` - where the Server 1 / Server 2 buttons go (default `/pair`). Use full URLs for other deployments, e.g. `https://zanta-mini-pair.onrender.com/pair`
- `SERVER1_NAME`, `SERVER2_NAME` - button labels
- `SETTINGS_URL` - Bot Settings button link (default `/login`, the built-in settings dashboard)
- `SITE_URL` - your public site address, used in links the bot sends in WhatsApp (e.g. `https://zanta-mini.store`)
- `SETTINGS_SECRET` - any random text, signs dashboard login tokens (falls back to `MONGO_URI`)
- `REACT_URL` - Free React button link (e.g. your WhatsApp channel link)

Pages: `/` landing, `/pair` pairing (code + QR), `/login` + `/dashboard` (bot settings), `/stats`, `/admin`.

Dashboard login: the bot password is set from WhatsApp - send `.settings`, then reply `5 yourpassword`.

Note: when a session connects, the bot follows the official ZANTA channel and auto-reacts to its new posts.
