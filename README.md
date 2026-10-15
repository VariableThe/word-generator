# Next.js template

This is a Next.js template with shadcn/ui.

## Adding components

To add components to your app, run the following command:

```bash
npx shadcn@latest add button
```

This will place the ui components in the `components` directory.

## Using components

To use the components in your app, import them as follows:

```tsx
import { Button } from "@/components/ui/button";
```

## Capture a webpage into a PDF

This project includes a browser automation utility that opens a URL, takes a screenshot, scrolls down, repeats until the bottom of the page, converts each screenshot into a PDF, and merges the PDFs into one file.

```bash
bun run capture:pdf https://example.com
```

By default it tries to use installed Google Chrome, then falls back to Playwright Chromium. The merged PDF is saved to `captures/combined.pdf`, and the individual screenshots/PDFs are saved in `captures/parts`.

If Playwright says the browser executable is missing, run this once:

```bash
bunx playwright install chromium
```

Useful options:

```bash
bun run capture:pdf https://example.com --output captures/example.pdf --headless
bun run capture:pdf https://example.com --width 1280 --height 900 --delay 800
```

For websites that need login, use manual mode:

```bash
bun run capture:pdf https://example.com --manual
```

This opens the target page and a small local control panel. Log in on the target page, then click **Start Capture** in the control panel. Click **Stop Capture** to stop early and save a partial PDF.
