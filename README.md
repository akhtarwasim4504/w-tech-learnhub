# w-tech-learnhub
W.Tech LearnHub Learning Website

## Hosting

### Frontend: GitHub Pages

The static website is served from the repository root. In GitHub, open **Settings → Pages**, choose **Deploy from a branch**, then select the `main` branch and `/ (root)`. No build command is needed. The published site URL is:

`https://akhtarwasim4504.github.io/w-tech-learnhub/`

### Backend: Render

Use the existing Render web service connected to this repository. Its settings should be:

- **Root Directory:** `my-website-backend`
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Runtime:** Node.js 20 or newer

Set these variables in the Render service's **Environment** settings. Use the values from your MySQL provider; do not put real credentials in this repository:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `FRONTEND_ORIGIN` | `https://akhtarwasim4504.github.io` |
| `MYSQL_HOST` | MySQL server hostname |
| `MYSQL_PORT` | MySQL server port, usually `3306` |
| `MYSQL_USER` | MySQL username |
| `MYSQL_PASSWORD` | MySQL password |
| `MYSQL_DATABASE` | Database name |

`FRONTEND_ORIGIN` must be the website's origin only—do not add `/w-tech-learnhub/` or a trailing slash. The database must accept connections from the Render service and support TLS; the backend uses TLS for MySQL connections.

After saving environment settings, redeploy the Render service. Check `https://w-tech-learnhub.onrender.com/api/health`; success returns HTTP `200` with `"status":"ok"` and `"database":"connected"`. If it returns HTTP `503` with `"database":"disconnected"`, verify the MySQL host, port, user, password, database name, TLS support, and any database IP allowlist in Render. The backend creates its required tables when it successfully connects.

### Deployment check

1. Open the GitHub Pages URL and confirm the homepage and course pages load.
2. Confirm the Render health endpoint reports a connected database.
3. Test registration, sign-in, and sign-out on the hosted site. These use cross-origin session cookies, so keep `NODE_ENV=production` and set `FRONTEND_ORIGIN` exactly as shown above.
