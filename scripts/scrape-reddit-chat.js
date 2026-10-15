import { chromium } from 'playwright';
import readline from 'readline';
import fs from 'fs';
import path from 'path';

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

const askQuestion = (query) => new Promise((resolve) => rl.question(query, resolve));

async function main() {
  console.log('Launching browser...');
  // Launch the browser in non-headless mode using your actual Google Chrome
  // We add stealth arguments to try and hide the fact that this is an automated browser from Google.
  const browser = await chromium.launch({ 
    headless: false,
    channel: 'chrome',
    args: ['--disable-blink-features=AutomationControlled']
  });
  const context = await browser.newContext({
    viewport: null // This will use the default viewport, resize the window as you like
  });
  
  // Inject a script to hide the 'webdriver' property, which is how Google detects Playwright
  await context.addInitScript("Object.defineProperty(navigator, 'webdriver', {get: () => undefined})");
  
  const page = await context.newPage();

  console.log('Navigating to Reddit Chat...');
  await page.goto('https://chat.reddit.com/', { waitUntil: 'domcontentloaded' });

  console.log('\n======================================================');
  console.log('                 INSTRUCTIONS                 ');
  console.log('======================================================');
  console.log('1. Please log in to Reddit in the browser window.');
  console.log('2. Navigate to the specific chat you want to capture.');
  console.log('3. Leave your mouse hovered over the middle of the chat window.');
  console.log('   (This ensures the scrolling affects the chat container.)');
  console.log('======================================================\n');
  
  await askQuestion('>>> When you are ready and looking at the chat, press ENTER to start capturing...');

  // Ensure output directory exists
  const outputDir = path.join(process.cwd(), 'captures', 'reddit_chat');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // Most chat apps require scrolling UP to see history, but we let you choose
  let directionInput = await askQuestion('\nDo you want to scroll UP (for older history) or DOWN (for newer messages)? (u/d) [Default: u]: ');
  // Negative Y scrolls up, Positive Y scrolls down
  const scrollDelta = directionInput.toLowerCase() === 'd' ? 600 : -600;

  console.log('\n--- Starting capture process ---');
  console.log('The script will take screenshots and scroll in a loop.');
  console.log('To stop it, press Ctrl+C in this terminal.');
  console.log('--------------------------------\n');
  
  let i = 1;
  while (true) {
    const filename = path.join(outputDir, `chat_${String(i).padStart(4, '0')}.png`);
    
    // Take the screenshot
    await page.screenshot({ path: filename });
    console.log(`[✔] Captured: ${filename}`);
    
    // Since Reddit's React frontend can aggressively block JavaScript scrolling, 
    // the most bulletproof way to scroll is simulating native keyboard presses.
    const key = scrollDelta < 0 ? 'PageUp' : 'PageDown';
    
    // Press the key once. PageUp/PageDown natively scrolls exactly one "page" height.
    await page.keyboard.press(key);
    
    // Alternatively, we throw in a few Arrow keys just to ensure it moves if PageUp is intercepted
    for(let j=0; j<5; j++) {
      await page.keyboard.press(scrollDelta < 0 ? 'ArrowUp' : 'ArrowDown');
      await page.waitForTimeout(50);
    }

    // Wait a few seconds to let older messages load in the DOM
    await page.waitForTimeout(2500); 

    i++;
  }
}

main().catch((err) => {
  console.error('An error occurred:', err);
  process.exit(1);
});
