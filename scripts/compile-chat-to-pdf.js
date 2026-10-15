import fs from 'fs';
import path from 'path';
import { PDFDocument } from 'pdf-lib';

async function main() {
  const capturesDir = path.join(process.cwd(), 'captures', 'reddit_chat');
  
  if (!fs.existsSync(capturesDir)) {
    console.error(`Error: Directory not found at ${capturesDir}`);
    console.error('Please run the scraping script to capture screenshots first.');
    process.exit(1);
  }

  // Get all PNG files and sort them sequentially
  const files = fs.readdirSync(capturesDir)
    .filter(file => file.endsWith('.png'))
    .sort(); // Sorts ascending: chat_0001.png, chat_0002.png, etc.

  if (files.length === 0) {
    console.error('No PNG files found in the captures directory.');
    process.exit(1);
  }

  console.log(`Found ${files.length} screenshots.`);
  
  // Since we scrolled UP during capture, chat_0001.png is the bottom-most (newest) part of the chat,
  // and the last image is the top-most (oldest). 
  // By reversing the array, the PDF will read chronologically from oldest to newest.
  console.log('Reversing the order so the PDF reads chronologically (top to bottom)...');
  files.reverse();

  console.log('Compiling PDF. This might take a few seconds depending on the number of images...');
  const pdfDoc = await PDFDocument.create();

  for (const [index, file] of files.entries()) {
    process.stdout.write(`\rProcessing image ${index + 1} of ${files.length}...`);
    const imgPath = path.join(capturesDir, file);
    const imgBytes = fs.readFileSync(imgPath);
    
    try {
      // Embed the PNG into the PDF document
      const image = await pdfDoc.embedPng(imgBytes);
      const { width, height } = image.scale(1); // Use original dimensions

      // Add a page matching the image dimensions
      const page = pdfDoc.addPage([width, height]);

      // Draw the image on the page
      page.drawImage(image, {
        x: 0,
        y: 0,
        width,
        height,
      });
    } catch (err) {
      console.warn(`\nFailed to process ${file}: ${err.message}`);
    }
  }

  const pdfBytes = await pdfDoc.save();
  const outputPath = path.join(process.cwd(), 'captures', 'reddit_chat_history.pdf');
  fs.writeFileSync(outputPath, pdfBytes);

  console.log(`\n\n[✔] Success! PDF compiled and saved to: \n${outputPath}`);
}

main().catch((err) => {
  console.error('\nAn error occurred:', err);
  process.exit(1);
});
