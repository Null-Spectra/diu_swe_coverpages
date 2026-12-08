(function (global) {
  'use strict';

  var PT_TO_MM = 25.4 / 72;

  function loadImageDataUrl(src) {
    if (src.indexOf('data:') === 0) {
      return Promise.resolve(src);
    }
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        try {
          var c = document.createElement('canvas');
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          c.getContext('2d').drawImage(img, 0, 0);
          resolve(c.toDataURL('image/png'));
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = function () {
        reject(new Error('Failed to load DIU logo image for PDF export.'));
      };
      img.src = src;
    });
  }

  function measureInfoRows(doc, state, specs) {
    var leftW = specs.PAGE_SPECS.infoColsMm[0] - 2;
    var rightW = specs.PAGE_SPECS.infoColsMm[1] - 4;
    var fullW = specs.PAGE_SPECS.contentWidthMm - 2;

    doc.setFont('times', 'bold');
    doc.setFontSize(12.5);

    var rows = [
      { type: 'full', text: specs.formatFieldLine('Student Name', state.studentName) },
      { type: 'full', text: specs.formatFieldLine('Student ID', state.studentId) },
      {
        type: 'split',
        left: specs.formatFieldLine('Batch', state.batch),
        right: specs.formatFieldLine('Section', state.section),
      },
      {
        type: 'split',
        left: specs.formatFieldLine('Course Code', state.courseCode),
        right: specs.formatFieldLine('Course Name', state.courseName),
      },
      { type: 'full', text: specs.formatFieldLine('Course Teacher Name', state.teacherName) },
      { type: 'full', text: specs.formatFieldLine('Designation', state.designation) },
      {
        type: 'full',
        text: specs.formatFieldLine('Submission Date', state.submissionDate, '…….. /……../……..'),
      },
    ];

    var lineHeightMm = 12.5 * 1.25 * PT_TO_MM; // ~5.51mm

    return rows.map(function (row) {
      if (row.type === 'full') {
        var lines = doc.splitTextToSize(row.text, fullW);
        return {
          type: 'full',
          lines: lines,
          heightMm: Math.max(9.2, lines.length * lineHeightMm + 3.2),
        };
      }
      var leftLines = doc.splitTextToSize(row.left, leftW);
      var rightLines = doc.splitTextToSize(row.right, rightW);
      var maxLines = Math.max(leftLines.length, rightLines.length);
      return {
        type: 'split',
        leftLines: leftLines,
        rightLines: rightLines,
        heightMm: Math.max(9.2, maxLines * lineHeightMm + 3.2),
      };
    });
  }

  function exportPDF(state) {
    if (!global.jspdf || typeof global.jspdf.jsPDF !== 'function') {
      return Promise.reject(new Error('jsPDF library failed to load.'));
    }

    var specs = global.CoverPageSpecs;
    var pageSpecs = specs.PAGE_SPECS;
    var template = specs.getTemplateById(state.templateId);
    var filename = specs.buildExportFilename(state, template, 'pdf');

    return loadImageDataUrl(specs.getLogoSrc()).then(function (logoDataUrl) {
      var doc = new global.jspdf.jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });

      var margin = pageSpecs.marginMm; // 18mm
      var contentW = pageSpecs.contentWidthMm; // 174mm
      var pageH = pageSpecs.heightMm; // 297mm
      var maxY = pageH - margin; // 279mm

      // Pre-measure title, optional department, and metadata rows to ensure 1-page A4 fit
      var titleText = specs.resolveTitle(state, template);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(26);
      var titleLines = doc.splitTextToSize(titleText, contentW);
      var titleLineH = 26 * 1.15 * PT_TO_MM;
      var titleBlockH = titleLines.length * titleLineH;

      var deptText = (state.department || '').trim();
      var deptLines = [];
      var deptBlockH = 0;
      if (deptText) {
        doc.setFont('times', 'bold');
        doc.setFontSize(12);
        deptLines = doc.splitTextToSize(deptText, contentW);
        deptBlockH = deptLines.length * (12 * 1.25 * PT_TO_MM) + 2.5;
      }

      var infoRows = measureInfoRows(doc, state, specs);
      var totalInfoH = infoRows.reduce(function (acc, r) { return acc + r.heightMm; }, 0);

      // Fixed rubric heights (mm) before comments row
      var rubricRowsBeforeComments = [
        7.8, // Row 0: Only for course Teacher
        14.5, // Row 1: Column headers
        7.8, // Row 2: Allocate mark & Percentage
      ];
      template.criteria.forEach(function (c) {
        rubricRowsBeforeComments.push(c.tall ? 12.5 : 8.5);
      });
      rubricRowsBeforeComments.push(8.2); // Row 7: Total obtained mark

      var fixedRubricH = rubricRowsBeforeComments.reduce(function (a, b) { return a + b; }, 0);

      // Default vertical layout measurements
      var logoTopGap = 0;
      var logoH = pageSpecs.logoHeightMm; // 21.73mm
      var logoBottomGap = 3.5;
      var titleAfterGap = 5.0;
      var semesterBeforeGap = 7.0;
      var semesterTextH = 16 * 1.2 * PT_TO_MM;
      var semesterAfterGap = 3.5;
      var commentH = 31.0;

      var usedWithoutComment =
        margin +
        logoTopGap +
        logoH +
        logoBottomGap +
        titleBlockH +
        titleAfterGap +
        deptBlockH +
        fixedRubricH +
        semesterBeforeGap +
        semesterTextH +
        semesterAfterGap +
        totalInfoH;

      var remainingForComment = maxY - usedWithoutComment;
      if (remainingForComment < commentH) {
        commentH = Math.max(17.0, remainingForComment - 1.5);
      }

      // If still tight (very long multi-line inputs), tighten gaps gracefully
      var totalUsed = usedWithoutComment + commentH;
      if (totalUsed > maxY) {
        semesterBeforeGap = 4.0;
        semesterAfterGap = 2.0;
        titleAfterGap = 3.0;
        commentH = Math.max(13.0, commentH - (totalUsed - maxY));
      }

      var y = margin;

      // 1. Centered DIU Logo
      var logoX = (pageSpecs.widthMm - pageSpecs.logoWidthMm) / 2;
      doc.addImage(logoDataUrl, 'PNG', logoX, y, pageSpecs.logoWidthMm, logoH);
      y += logoH + logoBottomGap;

      // 2. Centered Cover Title (Calibri-style bold 26pt)
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(26);
      var baselineOffsetTitle = 26 * 0.35 * PT_TO_MM;
      titleLines.forEach(function (line, i) {
        doc.text(line, pageSpecs.widthMm / 2, y + baselineOffsetTitle + i * titleLineH + 2.5, {
          align: 'center',
        });
      });
      y += titleBlockH + titleAfterGap;

      // 2b. Optional Department Subtitle
      if (deptLines.length > 0) {
        doc.setFont('times', 'bold');
        doc.setFontSize(12);
        var deptLineH = 12 * 1.25 * PT_TO_MM;
        deptLines.forEach(function (line, i) {
          doc.text(line, pageSpecs.widthMm / 2, y + i * deptLineH + 1.5, { align: 'center' });
        });
        y += deptBlockH;
      }

      // 3. Rubric Table
      var cols = pageSpecs.rubricColsMm;
      var xStarts = [margin];
      for (var cIdx = 0; cIdx < cols.length; cIdx += 1) {
        xStarts.push(xStarts[cIdx] + cols[cIdx]);
      }

      doc.setDrawColor(0, 0, 0);
      doc.setLineWidth(0.35);

      function drawCellBox(x, topY, w, h) {
        doc.rect(x, topY, w, h, 'S');
      }

      function drawCenteredLines(lines, x, topY, w, h, fontSizePt, vAlign) {
        doc.setFont('times', 'bold');
        doc.setFontSize(fontSizePt);
        var lineH = fontSizePt * 1.15 * PT_TO_MM;
        var blockH = lines.length * lineH;
        var textTop = vAlign === 'top' ? topY + 2.0 : topY + (h - blockH) / 2;
        var baseline = fontSizePt * 0.78 * PT_TO_MM;
        lines.forEach(function (ln, idx) {
          doc.text(ln, x + w / 2, textTop + baseline + idx * lineH, { align: 'center' });
        });
      }

      function drawLeftText(text, x, topY, h, fontSizePt, padLeft) {
        doc.setFont('times', 'bold');
        doc.setFontSize(fontSizePt);
        var lineH = fontSizePt * 1.15 * PT_TO_MM;
        var baseline = fontSizePt * 0.78 * PT_TO_MM;
        var textTop = topY + (h - lineH) / 2;
        doc.text(text, x + (padLeft || 2.0), textTop + baseline);
      }

      // Row 0: Only for course Teacher
      var r0H = rubricRowsBeforeComments[0];
      drawCellBox(margin, y, contentW, r0H);
      drawCenteredLines(['Only for course Teacher'], margin, y, contentW, r0H, 11.5, 'middle');
      y += r0H;

      // Row 1: Column Headers
      var r1H = rubricRowsBeforeComments[1];
      drawCellBox(xStarts[0], y, cols[0] + cols[1], r1H);
      var headerLabels = [
        ['Needs', 'Improvement'],
        ['Developing'],
        ['Sufficient'],
        ['Above', 'Average'],
        ['Total', 'Mark'],
      ];
      headerLabels.forEach(function (lines, idx) {
        var colIdx = idx + 2;
        drawCellBox(xStarts[colIdx], y, cols[colIdx], r1H);
        drawCenteredLines(lines, xStarts[colIdx], y, cols[colIdx], r1H, 11, 'top');
      });
      y += r1H;

      // Row 2: Allocate mark & Percentage
      var r2H = rubricRowsBeforeComments[2];
      drawCellBox(xStarts[0], y, cols[0] + cols[1], r2H);
      drawCenteredLines(['Allocate mark & Percentage'], xStarts[0], y, cols[0] + cols[1], r2H, 11, 'middle');
      ['25%', '50%', '75%', '100%', String(template.totalMarks)].forEach(function (val, idx) {
        var colIdx = idx + 2;
        drawCellBox(xStarts[colIdx], y, cols[colIdx], r2H);
        drawCenteredLines([val], xStarts[colIdx], y, cols[colIdx], r2H, 11, 'middle');
      });
      y += r2H;

      // Rows 3-6: Criteria
      template.criteria.forEach(function (item, idx) {
        var rh = rubricRowsBeforeComments[3 + idx];
        drawCellBox(xStarts[0], y, cols[0], rh);
        doc.setFont('times', 'bold');
        doc.setFontSize(11);
        var wrappedLabel = doc.splitTextToSize(item.label, cols[0] - 4);
        var lH = 11 * 1.15 * PT_TO_MM;
        var bH = wrappedLabel.length * lH;
        var tTop = y + (rh - bH) / 2 + 11 * 0.78 * PT_TO_MM;
        wrappedLabel.forEach(function (ln, li) {
          doc.text(ln, xStarts[0] + 2.0, tTop + li * lH);
        });

        drawCellBox(xStarts[1], y, cols[1], rh);
        drawCenteredLines([String(item.mark)], xStarts[1], y, cols[1], rh, 11, 'middle');

        for (var k = 2; k < 7; k += 1) {
          drawCellBox(xStarts[k], y, cols[k], rh);
        }
        y += rh;
      });

      // Row 7: Total obtained mark
      var r7H = rubricRowsBeforeComments[7];
      var merged6W = contentW - cols[6];
      drawCellBox(xStarts[0], y, merged6W, r7H);
      doc.setFont('times', 'bold');
      doc.setFontSize(11);
      var r7TextTop = y + (r7H - 11 * 1.15 * PT_TO_MM) / 2 + 11 * 0.78 * PT_TO_MM;
      doc.text('Total obtained mark', xStarts[0] + merged6W - 2.5, r7TextTop, { align: 'right' });
      drawCellBox(xStarts[6], y, cols[6], r7H);
      y += r7H;

      // Row 8: Comments
      drawCellBox(xStarts[0], y, cols[0], commentH);
      drawLeftText('Comments', xStarts[0], y, commentH, 11, 2.0);
      drawCellBox(xStarts[1], y, contentW - cols[0], commentH);
      y += commentH;

      // 4. Semester Line
      y += semesterBeforeGap;
      doc.setFont('times', 'bold');
      doc.setFontSize(16);
      var semLine = specs.formatSemesterText(state);
      var semLines = doc.splitTextToSize(semLine, contentW);
      var semLineH = 16 * 1.2 * PT_TO_MM;
      semLines.forEach(function (ln, idx) {
        doc.text(ln, margin, y + 16 * 0.78 * PT_TO_MM + idx * semLineH);
      });
      y += semLines.length * semLineH + semesterAfterGap;

      // 5. Student & Course Metadata Table (borderless)
      doc.setFont('times', 'bold');
      doc.setFontSize(12.5);
      var metaLineH = 12.5 * 1.25 * PT_TO_MM;
      var metaBaseline = 12.5 * 0.78 * PT_TO_MM;
      var leftColW = pageSpecs.infoColsMm[0];

      infoRows.forEach(function (row) {
        if (row.type === 'full') {
          var bH = row.lines.length * metaLineH;
          var tTop = y + (row.heightMm - bH) / 2 + metaBaseline;
          row.lines.forEach(function (ln, idx) {
            doc.text(ln, margin, tTop + idx * metaLineH);
          });
        } else {
          var lBh = row.leftLines.length * metaLineH;
          var rBh = row.rightLines.length * metaLineH;
          var lTop = y + (row.heightMm - lBh) / 2 + metaBaseline;
          var rTop = y + (row.heightMm - rBh) / 2 + metaBaseline;
          row.leftLines.forEach(function (ln, idx) {
            doc.text(ln, margin, lTop + idx * metaLineH);
          });
          row.rightLines.forEach(function (ln, idx) {
            doc.text(ln, margin + leftColW + 2.0, rTop + idx * metaLineH);
          });
        }
        y += row.heightMm;
      });

      doc.save(filename);
      return { filename: filename };
    });
  }

  global.CoverExportPDF = {
    exportPDF: exportPDF,
  };
})(window);
