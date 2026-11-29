const fs = require('fs');
const path = require('path');
const PizZip = require('pizzip');
const Docxtemplater = require('docxtemplater');
const libre = require('libreoffice-convert');

const TEMPLATE_PATH = path.join(
  __dirname,
  '../templates/Bricknbath_Agreement.docx'
);

const convertToPdf = (docxBuffer) =>
  new Promise((resolve, reject) => {
    libre.convert(docxBuffer, '.pdf', undefined, (error, pdfBuffer) => {
      if (error) return reject(error);
      resolve(pdfBuffer);
    });
  });

const removeDeveloperGuide = (zip) => {
  const documentFile = zip.file('word/document.xml');
  if (!documentFile) return;

  let xml = documentFile.asText();
  const heading = 'AUTOMATION FIELD GUIDE';

  const headingIndex = xml.indexOf(heading);
  const bodySectionIndex = xml.lastIndexOf('<w:sectPr');

  if (
    headingIndex === -1 ||
    bodySectionIndex === -1 ||
    headingIndex > bodySectionIndex
  ) {
    return;
  }

  // The page-break paragraph immediately before the developer guide is removed too.
  const headingParagraphStart = xml.lastIndexOf('<w:p', headingIndex);
  const pageBreakIndex = xml.lastIndexOf(
    '<w:br w:type="page"',
    headingParagraphStart
  );

  const removeFrom =
    pageBreakIndex !== -1
      ? xml.lastIndexOf('<w:p', pageBreakIndex)
      : headingParagraphStart;

  if (removeFrom !== -1 && removeFrom < bodySectionIndex) {
    xml = xml.slice(0, removeFrom) + xml.slice(bodySectionIndex);
    zip.file('word/document.xml', xml);
  }
};

const generateAgreementPdf = async (agreementData) => {
  if (!fs.existsSync(TEMPLATE_PATH)) {
    throw new Error(
      `Agreement template not found. Place BRICKNBATH_Agreement_Automation_Annotated.docx inside backend/templates. Expected: ${TEMPLATE_PATH}`
    );
  }

  const zip = new PizZip(fs.readFileSync(TEMPLATE_PATH));

  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    delimiters: { start: '{{', end: '}}' },
    nullGetter: () => '',
  });

  const renderData = Object.fromEntries(
    Object.entries(agreementData || {}).map(([key, value]) => [
      key,
      value === null || value === undefined
        ? ''
        : Array.isArray(value)
          ? value.join('\n')
          : String(value),
    ])
  );

  // The template's introductory key says "Yellow-highlighted {{fields}}".
  renderData.fields = 'fields';

  doc.render(renderData);

  // This section is explicitly marked in the supplied template as not part
  // of the agreement. Keep the agreement pages and omit the developer guide.
  removeDeveloperGuide(zip);

  const completedDocx = doc.getZip().generate({
    type: 'nodebuffer',
    compression: 'DEFLATE',
  });

  try {
    return await convertToPdf(completedDocx);
  } catch (error) {
    throw new Error(
      `Agreement was filled, but DOCX-to-PDF conversion failed. Install LibreOffice on the backend server. Details: ${error.message}`
    );
  }
};

module.exports = { generateAgreementPdf };
