# Responsive layout regression check

Install the project with `pnpm install --frozen-lockfile`, then install the browser engines with `pnpm exec playwright install chromium webkit`.

Run `pnpm test:responsive`. This builds the app, starts local test-only services on `127.0.0.1:3100` and `127.0.0.1:3101`, runs Chromium and WebKit checks, and stops the services. The tests use mock pricing and do not submit orders or contact messages.

The suite checks for persistent horizontal document overflow. Follow it with a real iPhone swipe check whenever a reported issue involves Safari touch gestures or browser controls.
