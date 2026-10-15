import fs from 'fs';
import path from 'path';
import { PDFDocument } from 'pdf-lib';

async function main() {
  const pdfPath = path.join(process.cwd(), 'captures', 'reddit_chat_history.pdf');
  const outPath = path.join(process.cwd(), 'captures', 'reddit_chat_history_trimmed.pdf');
  
  if (!fs.existsSync(pdfPath)) {
    console.error(`Error: Could not find ${pdfPath}`);
    process.exit(1);
  }

  console.log('Loading PDF...');
  const pdfBytes = fs.readFileSync(pdfPath);
  const pdfDoc = await PDFDocument.load(pdfBytes);
  
  const pageCount = pdfDoc.getPageCount();
  console.log(`Original PDF has ${pageCount} pages.`);
  
  const pagesToRemove = 24;
  
  if (pageCount <= pagesToRemove) {
    console.error(`Error: Cannot remove ${pagesToRemove} pages from a PDF that only has ${pageCount} pages.`);
    process.exit(1);
  }
  
  console.log(`Removing the first ${pagesToRemove} pages...`);
  // Remove the page at index 0 exactly 24 times.
  // (As we remove index 0, the next page shifts into the 0 position)
  for (let i = 0; i < pagesToRemove; i++) {
    pdfDoc.removePage(0);
  }
  
  console.log(`Saving trimmed PDF (now has ${pdfDoc.getPageCount()} pages)...`);
  const modifiedBytes = await pdfDoc.save();
  fs.writeFileSync(outPath, modifiedBytes);
  
  console.log(`\n[✔] Success! Trimmed PDF saved to:\n${outPath}`);
}

main().catch((err) => {
  console.error('\nAn error occurred:', err);
  process.exit(1);
});
