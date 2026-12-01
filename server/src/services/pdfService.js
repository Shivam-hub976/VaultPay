import PDFDocument from 'pdfkit';

const formatUSD = (amount) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);

const formatDate = (dateValue) => {
  if (!dateValue) return 'N/A';
  const parsed = new Date(dateValue);
  if (Number.isNaN(parsed.getTime())) return 'N/A';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).format(parsed);
};

const drawNexusLogo = (doc, x, y) => {
  // Navy-accented geometric Nexus / VaultPay emblem
  doc.save();
  doc.roundedRect(x, y, 36, 36, 7).fill('#1E293B');
  doc.roundedRect(x + 1, y + 1, 34, 34, 6).lineWidth(1).stroke('#38BDF8');

  // Stylized geometric "N" vector bars
  doc
    .moveTo(x + 10, y + 26)
    .lineTo(x + 10, y + 10)
    .lineTo(x + 26, y + 26)
    .lineTo(x + 26, y + 10)
    .lineWidth(2.6)
    .lineCap('round')
    .lineJoin('round')
    .stroke('#FFFFFF');

  // Accent dot
  doc.circle(x + 26, y + 26, 2.2).fill('#38BDF8');
  doc.restore();
};

const drawPaidStamp = (doc, x, y, paidDateText) => {
  doc.save();
  doc.rotate(-12, { origin: [x + 56, y + 24] });

  // Outer & inner stamp frames
  doc.roundedRect(x, y, 112, 48, 6).lineWidth(2.5).stroke('#059669');
  doc.roundedRect(x + 4, y + 4, 104, 40, 4).lineWidth(0.8).stroke('#059669');

  // Stamp text
  doc
    .fillColor('#059669')
    .font('Helvetica-Bold')
    .fontSize(20)
    .text('PAID', x, y + 10, { width: 112, align: 'center', characterSpacing: 2 });

  doc
    .fillColor('#065F46')
    .font('Helvetica-Bold')
    .fontSize(7.5)
    .text(paidDateText.toUpperCase(), x, y + 33, { width: 112, align: 'center' });

  doc.restore();
};

export const generateReceiptPdfBuffer = (invoice) => {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        size: 'LETTER',
        margin: 50,
        info: {
          Title: `VaultPay Receipt - ${invoice.invoiceNumber}`,
          Author: 'Nexus Corporate Services',
          Subject: `Official Payment Receipt for Invoice ${invoice.invoiceNumber}`,
          Creator: 'VaultPay Financial Core',
        },
      });

      const chunks = [];
      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', (err) => reject(err));

      const pageWidth = doc.page.width; // 612pt (US Letter)
      const margin = 50;
      const contentWidth = pageWidth - margin * 2; // 512pt

      // =====================================================
      // 1. CORPORATE HEADER BANNER (NAVY)
      // =====================================================
      doc.rect(0, 0, pageWidth, 108).fill('#0F172A');

      drawNexusLogo(doc, margin, 36);

      doc
        .fillColor('#FFFFFF')
        .font('Helvetica-Bold')
        .fontSize(16)
        .text('NEXUS CORPORATE SERVICES', margin + 48, 36);

      doc
        .fillColor('#CBD5E1')
        .font('Helvetica')
        .fontSize(9)
        .text('350 Fifth Avenue, Suite 4200 • New York, NY 10118', margin + 48, 56)
        .text('VaultPay Financial Core • Official B2B Payment Receipt', margin + 48, 69);

      // Right side header label
      doc
        .fillColor('#38BDF8')
        .font('Helvetica-Bold')
        .fontSize(10)
        .text('PAYMENT RECEIPT', pageWidth - margin - 160, 38, {
          width: 160,
          align: 'right',
        });

      doc
        .fillColor('#FFFFFF')
        .font('Helvetica-Bold')
        .fontSize(13)
        .text(invoice.invoiceNumber, pageWidth - margin - 160, 54, {
          width: 160,
          align: 'right',
        });

      // =====================================================
      // 2. BILLING METADATA & "PAID" STAMP
      // =====================================================
      let y = 132;
      const clientName = invoice.clientId?.name || 'Corporate Client';
      const clientCompany = invoice.clientId?.companyName || 'Registered Organization';
      const clientEmail = invoice.clientId?.email || 'N/A';

      // Left column: Billed To
      doc
        .fillColor('#64748B')
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .text('BILLED TO', margin, y);

      doc
        .fillColor('#0F172A')
        .font('Helvetica-Bold')
        .fontSize(12)
        .text(clientCompany, margin, y + 15, { width: 260 });

      doc
        .fillColor('#334155')
        .font('Helvetica')
        .fontSize(10)
        .text(clientName, margin, y + 32, { width: 260 })
        .text(clientEmail, margin, y + 46, { width: 260 });

      // Right column: Angled PAID Stamp
      drawPaidStamp(doc, pageWidth - margin - 122, y + 4, formatDate(invoice.paidAt || new Date()));

      // Contract Title & Settlement Metadata Box
      y = 212;
      doc
        .roundedRect(margin, y, contentWidth, 68, 6)
        .fillAndStroke('#F8FAFC', '#E2E8F0');

      const colWidth = contentWidth / 3;
      const metaItems = [
        { label: 'CONTRACT / ENGAGEMENT', value: invoice.title || 'Corporate Advisory' },
        { label: 'DATE SETTLED', value: formatDate(invoice.paidAt || new Date()) },
        {
          label: 'STRIPE PAYMENT REF',
          value: invoice.stripePaymentIntentId || invoice.stripeSessionId || 'Verified via Stripe',
        },
      ];

      metaItems.forEach((meta, idx) => {
        const colX = margin + 14 + idx * colWidth;
        doc
          .fillColor('#64748B')
          .font('Helvetica-Bold')
          .fontSize(7.5)
          .text(meta.label, colX, y + 14, { width: colWidth - 20 });

        doc
          .fillColor('#0F172A')
          .font(idx === 2 ? 'Courier-Bold' : 'Helvetica-Bold')
          .fontSize(idx === 2 ? 8 : 9.5)
          .text(meta.value, colX, y + 29, { width: colWidth - 22 });
      });

      // =====================================================
      // 3. ITEMIZED SERVICES TABLE
      // =====================================================
      y = 302;

      const drawTableHeader = (topY) => {
        doc.roundedRect(margin, topY, contentWidth, 26, 4).fill('#0F172A');
        doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5);
        doc.text('SERVICE DESCRIPTION', margin + 12, topY + 9, { width: 245 });
        doc.text('QTY', margin + 265, topY + 9, { width: 45, align: 'right' });
        doc.text('UNIT PRICE', margin + 320, topY + 9, { width: 85, align: 'right' });
        doc.text('LINE TOTAL', margin + 412, topY + 9, { width: 88, align: 'right' });
        return topY + 34;
      };

      y = drawTableHeader(y);

      const items = Array.isArray(invoice.lineItems) ? invoice.lineItems : [];

      items.forEach((item, index) => {
        const descText = String(item.description || 'Advisory Service');
        doc.font('Helvetica').fontSize(9.5);
        const textHeight = doc.heightOfString(descText, { width: 245 });
        const rowHeight = Math.max(textHeight + 14, 28);

        // Automatic page-break guard for long invoices
        if (y + rowHeight > 660) {
          doc.addPage();
          y = drawTableHeader(50);
        }

        if (index % 2 === 1) {
          doc.rect(margin, y - 4, contentWidth, rowHeight).fill('#F8FAFC');
        }

        const lineTotal = Number(item.quantity) * Number(item.unitPrice);

        doc.fillColor('#0F172A').font('Helvetica').fontSize(9.5);
        doc.text(descText, margin + 12, y + 2, { width: 245 });
        doc.text(String(item.quantity), margin + 265, y + 2, { width: 45, align: 'right' });
        doc.text(formatUSD(item.unitPrice), margin + 320, y + 2, { width: 85, align: 'right' });
        doc.font('Helvetica-Bold');
        doc.text(formatUSD(lineTotal), margin + 412, y + 2, { width: 88, align: 'right' });

        y += rowHeight;
        doc
          .moveTo(margin, y - 4)
          .lineTo(margin + contentWidth, y - 4)
          .lineWidth(0.5)
          .stroke('#E2E8F0');
      });

      // =====================================================
      // 4. FINANCIAL TOTAL SUMMARY BOX
      // =====================================================
      if (y > 610) {
        doc.addPage();
        y = 50;
      }

      y += 14;
      const summaryBoxX = margin + contentWidth - 230;
      const summaryBoxWidth = 230;

      doc
        .roundedRect(summaryBoxX, y, summaryBoxWidth, 86, 6)
        .fillAndStroke('#F8FAFC', '#CBD5E1');

      // Subtotal
      doc
        .fillColor('#475569')
        .font('Helvetica')
        .fontSize(9.5)
        .text('Subtotal (USD)', summaryBoxX + 14, y + 14, { width: 105 })
        .text(formatUSD(invoice.totalAmount), summaryBoxX + 115, y + 14, {
          width: 100,
          align: 'right',
        });

      // Amount Paid
      doc
        .fillColor('#065F46')
        .font('Helvetica-Bold')
        .fontSize(10.5)
        .text('Amount Paid', summaryBoxX + 14, y + 34, { width: 105 })
        .text(formatUSD(invoice.totalAmount), summaryBoxX + 115, y + 34, {
          width: 100,
          align: 'right',
        });

      doc
        .moveTo(summaryBoxX + 14, y + 54)
        .lineTo(summaryBoxX + summaryBoxWidth - 14, y + 54)
        .lineWidth(0.75)
        .stroke('#CBD5E1');

      // Balance Due
      doc
        .fillColor('#0F172A')
        .font('Helvetica-Bold')
        .fontSize(11)
        .text('Balance Due', summaryBoxX + 14, y + 62, { width: 105 })
        .text('$0.00', summaryBoxX + 115, y + 62, {
          width: 100,
          align: 'right',
        });

      // Notes on the left side opposite the summary box
      if (invoice.notes) {
        doc
          .fillColor('#64748B')
          .font('Helvetica-Bold')
          .fontSize(8)
          .text('ENGAGEMENT NOTES', margin, y + 4);
        doc
          .fillColor('#334155')
          .font('Helvetica')
          .fontSize(9)
          .text(invoice.notes, margin, y + 18, { width: 255 });
      }

      // =====================================================
      // 5. CRYPTOGRAPHIC AUDIT FOOTER
      // =====================================================
      const footerY = 684;
      doc
        .moveTo(margin, footerY)
        .lineTo(margin + contentWidth, footerY)
        .lineWidth(0.75)
        .stroke('#E2E8F0');

      doc
        .fillColor('#64748B')
        .font('Helvetica')
        .fontSize(8)
        .text(
          'Generated automatically by VaultPay Financial Core upon cryptographic Stripe Webhook verification.',
          margin,
          footerY + 9,
          { width: contentWidth, align: 'center', lineBreak: false }
        )
        .text(
          'Applies solely to this invoice. Other open invoices may be settled anytime via the VaultPay Portal.',
          margin,
          footerY + 21,
          { width: contentWidth, align: 'center', lineBreak: false }
        )
        .text(
          `Nexus Corporate Services • Issued ${formatDate(invoice.createdAt)} • Due ${formatDate(invoice.dueDate)} • Currency: USD`,
          margin,
          footerY + 33,
          { width: contentWidth, align: 'center', lineBreak: false }
        );

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
};