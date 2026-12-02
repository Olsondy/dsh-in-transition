import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const requirePlugin = createRequire(new URL('../../docs/prototypes/workbench/package.json', import.meta.url));
const requireMammoth = createRequire(requirePlugin.resolve('mammoth'));
const { default: JSZip } = await import(pathToFileURL(requireMammoth.resolve('jszip')).href);
export async function docxFixture(text) {
  const archive = new JSZip();
  archive.file('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
  archive.file('_rels/.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
  archive.file('word/document.xml', '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>' + text.replaceAll('&', '&amp;').replaceAll('<', '&lt;') + '</w:t></w:r></w:p></w:body></w:document>');
  return archive.generateAsync({ type: 'nodebuffer' });
}
