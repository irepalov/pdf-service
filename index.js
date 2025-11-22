const fs = require('fs');
const path = require('path');
const os = require('os');
const express = require('express');
const PDFDocument = require('pdfkit');

const CM_TO_PT = 28.35;

function cmToPt(cm) {
  return cm * CM_TO_PT;
}

function formatValue(value) {
  return value == null ? '' : String(value);
}

function drawHeader(doc, data) {
  const pageWidth = doc.page.width;
  const leftMargin = cmToPt(2);
  const rightMargin = cmToPt(2);
  const usableWidth = pageWidth - leftMargin - rightMargin;

  const title = formatValue(data.title);
  const description = formatValue(data.description);

  const headerTop = cmToPt(1);

  doc.font('NotoSans').fontSize(14);
  doc.text(title, leftMargin, headerTop, {
    width: usableWidth,
    align: 'center',
  });

  let currentY = doc.y + cmToPt(0.5);

  doc.fontSize(11);
  doc.text(description, leftMargin, currentY, {
    width: usableWidth,
    align: 'center',
  });

  currentY = doc.y + cmToPt(0.5);

  const infoLines = [
    `ID: ${formatValue(data.questionnaire_id)}`,
    `Всего вопросов: ${formatValue(data.total_questions)}`,
    `Всего блоков: ${formatValue(data.total_categories)}`,
    `Максимальный балл: ${formatValue(data.max_score)}`,
    `Примерное время на прохождение: ${formatValue(
      data.estimated_time_minutes,
    )}`,
    `ID пользователя: ${formatValue(data.user_id)}`,
    `Номер телефона пользователя: ${formatValue(data.user_phone_number)}`,
    `Часовой пояс пользователя: ${formatValue(data.user_time_zone)}`,
    `Дата и время старта прохождения: ${formatValue(data.started_at)}`,
    `Дата и время завершения прохождения: ${formatValue(data.completed_at)}`,
    `Общее количество набранных баллов: ${formatValue(
      data.user_answer_final_score,
    )}`,
  ];

  doc.fontSize(12);

  for (const line of infoLines) {
    doc.text(line, leftMargin, currentY, {
      width: usableWidth,
      align: 'right',
    });
    currentY = doc.y + cmToPt(0.5);
  }

  doc.y = currentY + cmToPt(2);
}

function ensureSpace(doc, neededHeight) {
  const pageHeight = doc.page.height;
  const bottomMargin = cmToPt(2);
  if (doc.y + neededHeight > pageHeight - bottomMargin) {
    doc.addPage();
    doc.y = cmToPt(2);
  }
}

function drawCategories(doc, data) {
  const categories = Array.isArray(data.categories)
    ? data.categories.slice()
    : [];
  categories.sort((a, b) => (a.order || 0) - (b.order || 0));

  const pageWidth = doc.page.width;
  const leftMargin = cmToPt(2);
  const rightMargin = cmToPt(2);
  const usableWidth = pageWidth - leftMargin - rightMargin;

  let first = true;

  for (const category of categories) {
    const title = formatValue(
      category.category_title || category.category_name,
    );
    const questions = Array.isArray(category.questions)
      ? category.questions.slice()
      : [];
    questions.sort((a, b) => (a.order || 0) - (b.order || 0));

    if (!first) {
      ensureSpace(doc, cmToPt(1.5));
      doc.moveDown();
    }
    first = false;

    ensureSpace(doc, cmToPt(1));
    doc.font('NotoSans').fontSize(13);
    doc.text(title, leftMargin, doc.y, {
      width: usableWidth,
      align: 'center',
    });
    doc.moveDown(0.5);

    doc.font('NotoSans').fontSize(11);
    for (const q of questions) {
      ensureSpace(doc, cmToPt(0.7));
      const order = q.order != null ? q.order : '';
      const text = formatValue(q.text);
      let answerSymbol = '-';
      if (q.user_answer === 1) answerSymbol = '1';
      else if (q.user_answer === 0) answerSymbol = '0';
      const line = `${order}. ${text} : ${answerSymbol}`;
      doc.text(line, leftMargin, doc.y, {
        width: usableWidth,
        align: 'left',
      });
      doc.moveDown(0.2);
    }

    ensureSpace(doc, cmToPt(1));
    doc.moveDown(0.5);
    doc.font('NotoSans').fontSize(12);
    const sumText = `Сумма баллов по блоку: ${formatValue(
      category.user_answers_score,
    )} из ${formatValue(category.max_score)}`;
    doc.text(sumText, leftMargin, doc.y, {
      width: usableWidth,
      align: 'left',
    });
    doc.moveDown(1);
  }
}

function drawHealthFlower(doc, data) {
  const categories = Array.isArray(data.categories)
    ? data.categories.slice()
    : [];
  if (!categories.length) return;

  categories.sort((a, b) => (a.order || 0) - (b.order || 0));

  const totalCategories = categories.length;
  const pageWidth = doc.page.width;
  let pageHeight = doc.page.height;
  const bottomMargin = cmToPt(2);

  const centerRadius = cmToPt(1.8);
  const petalLength = cmToPt(7);
  const petalWidth = cmToPt(2.5);

  const radiusOuter = centerRadius + petalLength;

  let centerX = pageWidth / 2;
  let topY = doc.y + cmToPt(2);
  let centerY = topY + radiusOuter;

  if (centerY + radiusOuter > pageHeight - bottomMargin) {
    doc.addPage();
    pageHeight = doc.page.height;
    centerX = doc.page.width / 2;
    topY = cmToPt(4);
    centerY = topY + radiusOuter;
  }

  const petalColors = [
    '#ff6b6b',
    '#ffb869',
    '#ffe66d',
    '#6bcb77',
    '#4d96ff',
    '#9d4edd',
    '#ff6f91',
  ];

  const angleStep = 360 / totalCategories;
  const segmentHeight = petalLength / 10;

  for (let i = 0; i < categories.length; i++) {
    const category = categories[i];
    const questions = Array.isArray(category.questions)
      ? category.questions
      : [];
    const angleDeg = -90 + i * angleStep;
    const color = petalColors[i % petalColors.length];

    doc.save();
    doc.translate(centerX, centerY);
    doc.rotate(angleDeg);

    const baseY = -centerRadius;
    const petalCenterY = baseY - petalLength / 2;

    doc.ellipse(0, petalCenterY, petalWidth / 2, petalLength / 2);
    doc.clip();

    for (let j = 0; j < 10; j++) {
      const q = questions[j] || {};
      const ans = q.user_answer;

      const yTop = baseY - (j + 1) * segmentHeight;

      if (ans === 1) {
        doc.fillColor(color);
      } else {
        doc.fillColor('white');
      }

      doc.rect(-petalWidth / 2, yTop, petalWidth, segmentHeight).fill();
    }

    doc.lineWidth(0.3);
    doc.strokeColor('#555555');
    for (let j = 1; j < 10; j++) {
      const yLine = baseY - j * segmentHeight;
      doc.moveTo(-petalWidth / 2, yLine);
      doc.lineTo(petalWidth / 2, yLine);
    }
    doc.stroke();

    doc.ellipse(0, petalCenterY, petalWidth / 2, petalLength / 2);
    doc.lineWidth(1);
    doc.strokeColor(color);
    doc.stroke();

    doc.restore();
  }

  doc.save();
  doc.circle(centerX, centerY, centerRadius);
  doc.lineWidth(1.2);
  doc.strokeColor('#000000');
  doc.stroke();
  doc.restore();

  doc.font('NotoSans').fontSize(11).fillColor('black');

  for (let i = 0; i < categories.length; i++) {
    const category = categories[i];
    const angleDeg = -90 + i * angleStep;
    const title = formatValue(
      category.category_title ||
        category.category_name ||
        `Категория ${i + 1}`,
    );

    doc.save();
    doc.translate(centerX, centerY);
    doc.rotate(angleDeg);

    const labelWidth = cmToPt(4);
    const labelY = -(radiusOuter + cmToPt(0.7));

    doc.text(title, -labelWidth / 2, labelY, {
      width: labelWidth,
      align: 'center',
    });

    doc.restore();
  }
}

function generatePdf(data, outputPath) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 0,
    });

    const stream = fs.createWriteStream(outputPath);

    stream.on('error', reject);
    stream.on('finish', resolve);

    doc.pipe(stream);

    // Регистрация шрифтов для поддержки кириллицы
    doc.registerFont('NotoSans', path.join(__dirname, 'fonts', 'NotoSans-VariableFont_wdth,wght.ttf'));
    doc.registerFont('NotoSans-Italic', path.join(__dirname, 'fonts', 'NotoSans-Italic-VariableFont_wdth,wght.ttf'));

    drawHeader(doc, data);
    drawCategories(doc, data);
    drawHealthFlower(doc, data);

    doc.end();
  });
}

async function generatePdfBuffer(data) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 0,
    });

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('error', reject);
    doc.on('end', () => {
      const buffer = Buffer.concat(chunks);
      resolve(buffer);
    });

    // Регистрация шрифтов для поддержки кириллицы
    doc.registerFont('NotoSans', path.join(__dirname, 'fonts', 'NotoSans-VariableFont_wdth,wght.ttf'));
    doc.registerFont('NotoSans-Italic', path.join(__dirname, 'fonts', 'NotoSans-Italic-VariableFont_wdth,wght.ttf'));

    drawHeader(doc, data);
    drawCategories(doc, data);
    drawHealthFlower(doc, data);

    doc.end();
  });
}

module.exports = { generatePdf, generatePdfBuffer };

if (require.main === module) {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/', (req, res) => {
    res.json({ status: 'ok', message: 'PDF service is running' });
  });

  app.post('/generate-pdf', async (req, res) => {
    try {
      const data = req.body || {};
      const pdfBuffer = await generatePdfBuffer(data);

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Length', pdfBuffer.length);
      res.setHeader(
        'Content-Disposition',
        'inline; filename="flower_of_health.pdf"',
      );
      res.send(pdfBuffer);
    } catch (e) {
      console.error('Error generating PDF:', e);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to generate PDF' });
      }
    }
  });

  const PORT = process.env.PORT || 3000;
  app.listen(PORT, () => {
    console.log(`PDF service listening on port ${PORT}`);
  });
}