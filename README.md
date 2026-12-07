# StudyMate AI

מערכת למידה בעברית: Netlify Functions, Netlify Database (PostgreSQL), Netlify Blobs, Gemini (default).

## Project structure
- `frontend/`: browser HTML and JavaScript, copied to `dist/` by the build.
- `backend/functions/`: Netlify Functions API.
- `backend/lib/`: server-side security helpers.
- `netlify/database/migrations/`: managed database migrations (kept in Netlify's expected location).
- `test/`: automated tests.

## Setup
Netlify Database is provisioned by Netlify when it detects @netlify/database. SQL migrations in netlify/database/migrations are automatically applied before publication. No external DATABASE_URL is required. The existing Neon HTTP driver uses the managed connection string to preserve parameterized queries and transactions.
Set GEMINI_API_KEY in Netlify Functions environment variables; optionally GEMINI_MODEL. OpenAI is an optional explicitly configured alternative. Use a credit-based plan supporting Netlify Database. Never commit secrets.
Run npm install, npm test and npm run build with Node 22. Before merging a PR, verify the deploy log and /.netlify/functions/api?action=health, then test registration, login, uploads, summaries, quizzes, grades and isolation between two test accounts. Preview database branches are managed by Netlify. No external data import is performed.

## Limitations
No OCR, email verification, password recovery, or migration of existing browser-local records yet. Do not use sensitive documents. Registration is open; rate limits are applied by the server. Unit tests do not replace live integration tests. Review before merging.
