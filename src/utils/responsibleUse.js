import { CONTACT_EMAIL } from './contact';

export const RESPONSIBLE_USE_TITLE = 'One Way of Knowing Kelp Forests';
export const RESPONSIBLE_USE_SUBTITLE = 'Responsible Use';

export const RESPONSIBLE_USE_INTRO =
  'KelpExplorer makes kelp forest data and trends derived from remote sensing openly ' +
  'available to support research, conservation, and informed decision-making along the ' +
  'BC coast. While using the platform, please keep the following in mind:';

export const RESPONSIBLE_USE_POINTS = [
  {
    lead: 'KelpExplorer does not see what communities know.',
    body:
      'Kelp forests grow in the territories of coastal First Nations, who have stewarded ' +
      'them for millennia. These maps cannot show the cultural, traditional, and local ' +
      'knowledge held by First Nations. We encourage users of KelpExplorer to learn more ' +
      'about, and engage with, the Nations who steward kelp forests in their area of interest.',
  },
  {
    lead: 'An ongoing conversation.',
    body:
      'We welcome feedback and conversations with anyone looking to work with the data, ' +
      `or who have questions about how the data are generated and represented. Get in touch ` +
      `with us at ${CONTACT_EMAIL}.`,
  },
];

/**
 * Word-wraps a run of styled segments, returning the y position after the last line.
 * @param {object} pdf jsPDF instance
 * @param {Array<{text: string, bold?: boolean}>} segments
 */
const drawSegments = (pdf, segments, x, y, maxWidth, lineHeight) => {
  let cursorX = x;
  let cursorY = y;

  segments.forEach(({ text, bold }) => {
    pdf.setFont('helvetica', bold ? 'bold' : 'normal');

    text
      .trim()
      .split(/\s+/)
      .forEach((word) => {
        if (!word) return;
        const atLineStart = cursorX === x;
        const chunk = atLineStart ? word : ` ${word}`;
        const chunkWidth = pdf.getTextWidth(chunk);

        if (!atLineStart && cursorX + chunkWidth > x + maxWidth) {
          cursorX = x;
          cursorY += lineHeight;
          pdf.text(word, cursorX, cursorY);
          cursorX += pdf.getTextWidth(word);
        } else {
          pdf.text(chunk, cursorX, cursorY);
          cursorX += chunkWidth;
        }
      });
  });

  return cursorY;
};

/**
 * Appends the responsible use statement as a final A4 page.
 * @param {object} pdf jsPDF instance
 */
export const addResponsibleUsePage = (pdf) => {
  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 20;
  const maxWidth = pageWidth - margin * 2;

  pdf.addPage([pageWidth, pageHeight], 'portrait');

  let y = margin + 4;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(14);
  pdf.setTextColor(31, 41, 55);
  pdf.text(RESPONSIBLE_USE_TITLE, margin, y);

  y += 7;
  pdf.setFontSize(11);
  pdf.setTextColor(107, 114, 128);
  pdf.text(RESPONSIBLE_USE_SUBTITLE, margin, y);

  y += 4;
  pdf.setDrawColor(209, 213, 219);
  pdf.line(margin, y, pageWidth - margin, y);

  y += 8;
  pdf.setFontSize(10);
  pdf.setTextColor(55, 65, 81);
  y = drawSegments(pdf, [{ text: RESPONSIBLE_USE_INTRO }], margin, y, maxWidth, 5);

  RESPONSIBLE_USE_POINTS.forEach(({ lead, body }) => {
    y += 8;
    y = drawSegments(pdf, [{ text: lead, bold: true }, { text: body }], margin, y, maxWidth, 5);
  });
};
