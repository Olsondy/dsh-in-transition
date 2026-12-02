import { parentPort, workerData } from 'node:worker_threads';

try {
  let text = '';
  if (workerData.mediaType === 'application/pdf') {
    const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const task = getDocument({ data: new Uint8Array(workerData.data), isEvalSupported: false, useSystemFonts: false, disableFontFace: true, verbosity: 0 });
    try {
      const document = await task.promise;
      if (document.numPages > 50) throw new Error('limit');
      for (let number = 1; number <= document.numPages; number++) {
        const page = await document.getPage(number);
        const content = await page.getTextContent();
        text += content.items.map(item => item.str + (item.hasEOL ? '\n' : ' ')).join('') + '\n';
        if (text.length > 200000) throw new Error('limit');
        page.cleanup();
      }
    } finally { await task.destroy(); }
  } else if (workerData.mediaType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
    const mammoth = await import('mammoth');
    text = (await mammoth.default.extractRawText({ buffer: Buffer.from(workerData.data) }, { externalFileAccess: false })).value;
  } else {
    parentPort.postMessage({ ok: false, error: '暂不支持旧版 DOC 正文解析；请转为 DOCX / 文字型 PDF，或手工录入。原附件仍可独立使用。' });
    process.exit(0);
  }
  if (!text.trim()) throw new Error('empty');
  if (text.length > 200000) throw new Error('limit');
  parentPort.postMessage({ ok: true, text });
} catch {
  parentPort.postMessage({ ok: false, error: '无法读取正文：可能损坏、加密、扫描图片或超过 50 页 / 200000 字符。请手工补充；原附件未改动。' });
}
