# Test results

Node.js unit and integration tests write the JUnit XML report to `unit-integration.xml` and print the results in the terminal. Playwright writes browser artifacts to `artifacts/` and the HTML report to `report/`. The generated files are ignored by Git. Run `npm run test:all` to create fresh reports.
