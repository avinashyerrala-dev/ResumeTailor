import "server-only";
import { PDFDocument, StandardFonts, rgb, degrees, type PDFFont } from "pdf-lib";
import type { ResumeExtract, TailoredResume } from "./schemas";

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 48;

type PreviewInput = {
  contact: ResumeExtract["contact"];
  tailored: TailoredResume;
};

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number) {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";

  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }

  if (line) {
    lines.push(line);
  }
  return lines;
}

function roleTitle(role: { title: string | null; company: string | null; start: string | null; end: string | null }) {
  const left = [role.title, role.company].filter(Boolean).join(" | ");
  const right = [role.start, role.end].filter(Boolean).join(" - ");
  if (!left && !right) return "";
  if (!right) return left;
  if (!left) return right;
  return `${left} (${right})`;
}

export async function generatePreviewPdf(input: PreviewInput) {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  let page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
  let y = PAGE_HEIGHT - MARGIN;

  const addLine = (line: string, size = 11, spacing = 6) => {
    if (y < MARGIN + size) {
      page = pdfDoc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
      y = PAGE_HEIGHT - MARGIN;
    }
    page.drawText(line, {
      x: MARGIN,
      y,
      size,
      font,
      color: rgb(0.1, 0.12, 0.2),
    });
    y -= size + spacing;
  };

  const addHeading = (text: string) => {
    addLine(text, 12, 4);
    y -= 4;
  };

  const addParagraph = (text: string, size = 10.5) => {
    for (const line of wrapText(text, font, size, PAGE_WIDTH - MARGIN * 2)) {
      addLine(line, size, 5);
    }
    y -= 5;
  };

  if (input.contact.name) {
    addLine(input.contact.name, 18, 8);
  }
  const contact = [input.contact.email, input.contact.phone, ...input.contact.links]
    .filter(Boolean)
    .join(" | ");
  if (contact) {
    addLine(contact, 10.5, 8);
  }

  addHeading("SUMMARY");
  addParagraph(input.tailored.summary);

  addHeading("CORE SKILLS");
  addParagraph(input.tailored.coreSkills.join(" | "));

  addHeading("EXPERIENCE");
  for (const role of input.tailored.experience) {
    const header = roleTitle(role);
    if (header) {
      addParagraph(header, 10.5);
    }
    for (const bullet of role.bullets) {
      addParagraph(`- ${bullet}`, 10);
    }
  }

  addHeading("PROJECTS");
  for (const project of input.tailored.projects) {
    if (project.name) {
      addParagraph(project.name, 10.5);
    }
    for (const bullet of project.bullets) {
      addParagraph(`- ${bullet}`, 10);
    }
  }

  addHeading("EDUCATION");
  for (const edu of input.tailored.education) {
    const line = [edu.degree, edu.field, edu.school].filter(Boolean).join(" | ");
    const dates = [edu.start, edu.end].filter(Boolean).join(" - ");
    if (line) addParagraph(line, 10.5);
    if (dates) addParagraph(dates, 10);
  }

  for (const docPage of pdfDoc.getPages()) {
    const { width, height } = docPage.getSize();
    docPage.drawText("PREVIEW - WATERMARKED", {
      x: width * 0.11,
      y: height * 0.44,
      size: 34,
      font,
      color: rgb(0.65, 0.65, 0.65),
      rotate: degrees(-35),
      opacity: 0.2,
    });
  }

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}
