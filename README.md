# StudyMate AI

מערכת למידה בעברית: Netlify Functions, Neon PostgreSQL, Netlify Blobs, OpenAI.

## Setup
1. Create a Neon PostgreSQL database (use a separate test database for Deploy Previews).
2. Set DATABASE_URL in Netlify environment variables for Functions, with distinct values for Production and Deploy Previews. Set OPENAI_API_KEY for Functions; optionally OPENAI_MODEL (default gpt-4o-mini). Never commit secrets.
3. With Node 22, run `npm install`, `npm test`, `npm run build`. Run `npm run migrate` with DATABASE_URL set to the intended database in your local environment. Repeat for each database. Do not use production credentials for previews.
4. Netlify uses netlify.toml to build and publish dist. Blobs are accessed through Functions. Verify `/.netlify/functions/api?action=health` returns database:true.
5. In Deploy Preview, register two test users, upload a UTF-8 TXT or text PDF (up to 4MB), generate a summary and quiz, submit answers, refresh and log in again, check persistence and verify that the second user cannot read or delete the first user's files. Test logout and invalid requests. AI requests may incur charges.

## Limitations
No OCR, email verification, password recovery, or migration of existing browser-local records yet. Do not use sensitive documents. Registration is open; rate limits are applied by the server. Unit tests do not replace live integration tests. Review before merging.
