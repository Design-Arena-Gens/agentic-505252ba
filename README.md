## LinkedIn Tech News Agent

Automated Next.js application that scans trusted technology sources every six hours, rewrites the most relevant stories into a polished LinkedIn update, and can automatically publish to your profile. Includes a control dashboard for manual triggers and run monitoring, and schedules production runs through Vercel cron jobs.

### Features

- Aggregates news from TechCrunch, Wired, The Verge, Ars Technica, BBC Technology, Reuters Tech, Hacker News, GitHub Trending, and tech subreddits.
- Scores stories for recency and keyword relevance (AI/ML, cybersecurity, SaaS, startups, emerging tech).
- Extracts full-article content via Reader mode for richer summaries.
- Generates LinkedIn-ready posts via OpenAI (with deterministic fallback).
- Optional auto-publishing to LinkedIn with source attribution and AI disclaimer.
- Dashboards drafts, run history, and automation controls on the home page.
- Persists history via Vercel KV when configured.

### Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment**

   Create `.env.local` with at minimum:
   ```bash
   CRON_SECRET=your-secure-token
   LINKEDIN_ACCESS_TOKEN=urn-access-token
   LINKEDIN_AUTHOR_URN=urn:li:person:xxxxxxxx
   ```

   Optional variables:
   ```bash
   OPENAI_API_KEY=sk-...
   OPENAI_MODEL=gpt-4o-mini
   LINKEDIN_AUTOPOST=false         # enable true to auto publish
   LINKEDIN_DRY_RUN=false          # true keeps autopost but skips API calls
   AGENT_TIMEZONE=America/New_York
   AGENT_MAX_AGE_HOURS=12
   AGENT_MIN_SCORE=8
   KV_REST_API_URL=...
   KV_REST_API_TOKEN=...
   ```

3. **Run locally**
   ```bash
   npm run dev
   ```

4. **Trigger the agent**

   - Visit `http://localhost:3000` for the dashboard.
   - Use “Generate Draft Now” for a preview run (never posts).
   - Use “Post Immediately” to force publication (respects dry-run).

### Automated Scheduling

- Configure a Vercel Cron Job targeting `/api/cron` with schedule `0 */6 * * *`.
- Pass the `x-cron-secret: $CRON_SECRET` header via the Cron job configuration.
- Manual triggering: `curl -X POST "https://your-app.vercel.app/api/cron?secret=$CRON_SECRET"`.

### LinkedIn Posting

- Requires a long-lived LinkedIn OAuth 2.0 access token with the `w_organization_social` or `w_member_social` scope depending on the author URN.
- The agent posts using `ugcPosts` with formatted text and hyperlinks.
- Draft mode writes to the dashboard only.

### News & Content Quality

- Favors stories < 12 hours old by default.
- Skip cycles automatically when no stories exceed the relevance threshold.
- Always appends `🤖 This post was curated with AI assistance. Thoughts are my own.` and cites the original source.

### Deployment

```bash
npm run build
vercel deploy --prod --yes --token $VERCEL_TOKEN --name agentic-505252ba
```

After deployment, verify:

```bash
curl https://agentic-505252ba.vercel.app
```

### Testing the Pipeline Manually

Trigger preview:
```bash
curl -X POST "http://localhost:3000/api/cron?secret=$CRON_SECRET"
```
Monitor run history on the dashboard or in Vercel KV (`agentic:run-log` sorted set).
