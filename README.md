# StudyMate AI

מערכת למידה בעברית: Netlify Functions, Netlify Database (PostgreSQL), Netlify Blobs, Gemini (default).

## Project structure
- `client/`: browser HTML and JavaScript, copied to `dist/` by the build.
- `server/functions/`: Netlify Functions API.
- `server/lib/`: server-side security helpers.
- `netlify/database/migrations/`: managed database migrations (kept in Netlify's expected location).
- `tests/`: automated tests.

## Client / server layout

```text
client/
  index.html
  pages/
  css/
  js/
server/
  functions/
  lib/
netlify/
  database/migrations/
scripts/
tests/
```

Both source directories use the shared root Node.js package. The client build
publishes only `dist/`; Netlify deploys functions separately from
`server/functions/`. Public API URLs remain `/.netlify/functions/...`.
The database migrations remain in Netlify's expected directory.

Local development from the repository root (after linking the Netlify site and
configuring its environment variables):

```bash
npm ci
npm run build
npx netlify dev
```

The build can run on its own, but the full client needs the Netlify Functions
API for login, uploads and AI. Use Netlify Dev to run the complete application.

## Setup
Netlify Database is provisioned by Netlify when it detects @netlify/database. SQL migrations in netlify/database/migrations are automatically applied before publication. No external DATABASE_URL is required. The existing Neon HTTP driver uses the managed connection string to preserve parameterized queries and transactions.
Set GEMINI_API_KEY in Netlify Functions environment variables; optionally GEMINI_MODEL. OpenAI is an optional explicitly configured alternative. Use a credit-based plan supporting Netlify Database. Never commit secrets.
Run npm install, npm test and npm run build with Node 22. Before merging a PR, verify the deploy log and /.netlify/functions/api?action=health, then test registration, login, uploads, summaries, quizzes, grades and isolation between two test accounts. Preview database branches are managed by Netlify. No external data import is performed.

## Limitations
OCR, email confirmation and password recovery are implemented; live service behavior must be verified separately. No automatic migration of existing browser-local records. Do not use sensitive documents. Registration is open; rate limits are applied by the server. Unit tests do not replace live integration tests. Review before merging.

## בדיקות אוטומטיות

```bash
npm install
npm test
npx playwright install chromium
npm run test:e2e
npm run test:all
```

- `npm test`: בדיקות היחידה וכן בדיקות אינטגרציה מול ה-API האמיתי ומסד PostgreSQL מבודד (PGlite), שמופעל באמצעות כל המיגרציות של הפרויקט. כולל אימות, העלאה והורדה, שלוש גרסאות סיכום, כל שילובי הכמויות ורמות הקושי בשני סוגי המבחנים, ציון ומשוב, היסטוריה, צ'אט, העברת משימות לרקע, מקרי כשל ובידוד משתמשים.
- `npm run test:e2e`: בדיקות Playwright של ממשק המשתמש בדפדפן Chromium במחשב ובתצוגת מובייל. השרת המבודד מריץ את קוד הממשק שנבנה ואת ה-API.
- `npm run test:all`: שתי חבילות הבדיקות ברצף.
- משתנה `PLAYWRIGHT_CHROMIUM_EXECUTABLE` אופציונלי מאפשר שימוש בדפדפן מותקן במקום הורדת Chromium של Playwright.

שירותי Google Gemini, Netlify Identity ואחסון Blobs מוחלפים במימושי בדיקה מקומיים ודטרמיניסטיים. הבדיקות אינן פונות לשירותים חיצוניים, אינן דורשות מפתחות אמיתיים ואינן משנות נתוני משתמשים פעילים. בדיקות אלו אינן תחליף לבדיקת תקינות מודל Gemini חי, למשל איכות הסיכום, או לאימות שליחת דוא"ל בפועל בסביבת Netlify.

Netlify ממשיך להריץ `npm test` לפני בנייה; בדיקות הדפדפן מופעלות בנפרד כדי לא להוריד דפדפן או להאריך את הפריסה. ניתן להריץ אותן מקומית, או ב-GitHub Actions לפי צורך.

### מבנה קובצי הבדיקות

```text
tests/
  unit/         # Unit tests
  integration/  # API and database integration tests
  e2e/          # Playwright browser tests
  support/      # Test harness and isolated fixtures
  results/      # Generated JUnit/HTML reports and artifacts (ignored by Git)
```

לאחר הרצת בדיקות הדפדפן, הצגת הדוח: `npx playwright show-report tests/results/report`.

לפירוט מטריצת הכיסוי, בדיקות האיכות והאבטחה, ובדיקות הקבלה הידניות מול שירותי הענן: [tests/README.md](tests/README.md).

### הרחבות בדיקות
- `npm run test:coverage` — מדידת כיסוי קוד השרת (שורות, הסתעפויות ופונקציות).
- `npm run test:client-coverage` — מדידת טווחי קוד JavaScript שהופעלו בדפדפן Chromium. הפקודה הישנה נשמרה ככינוי לתאימות בלבד.
- `npm run test:load` — בדיקת עבודה מקבילית מבודדת.
- `npm run test:cross-browser` — Firefox ו-WebKit לאחר התקנת הדפדפנים.
- `npm run test:manual` — תיעוד בדיקות קבלה אנושיות.
- `npm run test:gemini-reference` — בדיקת Gemini אמיתי מול חומר ייחוס, רק לאחר אישור המסלול החינמי ובחירה מפורשת של מודל.
- `npm run test:gemini-matrix` — השוואה מוגבלת בין מודלים מאושרים, ללא הרצה אוטומטית.
- `npm run test:gemini-review -- <report.json>` — סקירת נכונות עובדתית של תוצרים, שאלות ותשובות מול חומר המקור ללא קריאות AI נוספות.
- בדיקות הענן וה-AI החי הן בהפעלה מפורשת בלבד. ראו [מדריך הבדיקות](tests/README.md).

