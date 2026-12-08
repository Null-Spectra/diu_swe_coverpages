(function (global) {
  'use strict';

  function dataUrlToUint8Array(dataUrl) {
    var base64 = dataUrl.split(',')[1];
    var binary = atob(base64);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  function loadLogoBytes(src) {
    if (src.indexOf('data:') === 0) {
      return Promise.resolve(dataUrlToUint8Array(src));
    }
    return fetch(src)
      .then(function (res) {
        if (!res.ok) throw new Error('Failed to load DIU logo image.');
        return res.arrayBuffer();
      })
      .then(function (buf) {
        return new Uint8Array(buf);
      });
  }

  function exportDOCX(state) {
    var d = global.docx;
    if (!d || typeof d.Document !== 'function' || !d.Packer) {
      return Promise.reject(new Error('docx library failed to load.'));
    }

    var specs = global.CoverPageSpecs;
    var pageSpecs = specs.PAGE_SPECS;
    var template = specs.getTemplateById(state.templateId);
    var filename = specs.buildExportFilename(state, template, 'docx');

    return loadLogoBytes(specs.getLogoSrc()).then(function (logoBytes) {
      var borderBlack = { style: d.BorderStyle.SINGLE, size: 8, color: '000000' };
      var borderNone = { style: d.BorderStyle.NONE, size: 0, color: 'auto' };

      var tableBordersSolid = {
        top: borderBlack,
        bottom: borderBlack,
        left: borderBlack,
        right: borderBlack,
        insideHorizontal: borderBlack,
        insideVertical: borderBlack,
      };

      var tableBordersNone = {
        top: borderNone,
        bottom: borderNone,
        left: borderNone,
        right: borderNone,
        insideHorizontal: borderNone,
        insideVertical: borderNone,
      };

      function timesRun(text, sizeHalfPts) {
        return new d.TextRun({
          text: text,
          bold: true,
          size: sizeHalfPts || 22,
          color: '000000',
          font: {
            name: 'Times New Roman',
          },
        });
      }

      function cellPara(children, align, lineSpacing) {
        return new d.Paragraph({
          alignment: align || d.AlignmentType.LEFT,
          spacing: {
            before: 0,
            after: 0,
            line: lineSpacing || 264,
          },
          children: children,
        });
      }

      var rubricCols = pageSpecs.rubricColsDxa;
      var rubricSum = rubricCols.reduce(function (a, b) { return a + b; }, 0);
      var rubricCellMargins = { top: 40, bottom: 40, left: 100, right: 100 };

      // Estimate if inputs are long so Comments height keeps everything on 1 A4 page
      var hasLongMeta =
        (state.studentName || '').length > 42 ||
        (state.courseName || '').length > 36 ||
        (state.teacherName || '').length > 42 ||
        (state.department || '').trim().length > 0;
      var commentsHeightDxa = hasLongMeta ? 1250 : 1560;

      // Rubric Row 0: Only for course Teacher
      var r0 = new d.TableRow({
        height: { value: 420, rule: d.HeightRule.ATLEAST },
        children: [
          new d.TableCell({
            columnSpan: 7,
            width: { size: rubricSum, type: d.WidthType.DXA },
            verticalAlign: d.VerticalAlign.CENTER,
            margins: rubricCellMargins,
            children: [cellPara([timesRun('Only for course Teacher', 23)], d.AlignmentType.CENTER)],
          }),
        ],
      });

      // Rubric Row 1: Column Headers
      var headerDefs = [
        ['Needs', 'Improvement'],
        ['Developing'],
        ['Sufficient'],
        ['Above', 'Average'],
        ['Total', 'Mark'],
      ];
      var r1Cells = [
        new d.TableCell({
          columnSpan: 2,
          width: { size: rubricCols[0] + rubricCols[1], type: d.WidthType.DXA },
          verticalAlign: d.VerticalAlign.CENTER,
          margins: rubricCellMargins,
          children: [cellPara([], d.AlignmentType.LEFT)],
        }),
      ];
      headerDefs.forEach(function (lines, idx) {
        var colIdx = idx + 2;
        var runs = [];
        lines.forEach(function (ln, li) {
          if (li > 0) {
            runs.push(new d.TextRun({ break: 1, text: ln, bold: true, size: 22, color: '000000', font: { name: 'Times New Roman' } }));
          } else {
            runs.push(timesRun(ln, 22));
          }
        });
        r1Cells.push(
          new d.TableCell({
            width: { size: rubricCols[colIdx], type: d.WidthType.DXA },
            verticalAlign: d.VerticalAlign.TOP,
            margins: rubricCellMargins,
            children: [cellPara(runs, d.AlignmentType.CENTER)],
          })
        );
      });
      var r1 = new d.TableRow({
        height: { value: 780, rule: d.HeightRule.ATLEAST },
        children: r1Cells,
      });

      // Rubric Row 2: Allocate mark & Percentage
      var r2Cells = [
        new d.TableCell({
          columnSpan: 2,
          width: { size: rubricCols[0] + rubricCols[1], type: d.WidthType.DXA },
          verticalAlign: d.VerticalAlign.CENTER,
          margins: rubricCellMargins,
          children: [cellPara([timesRun('Allocate mark & Percentage', 22)], d.AlignmentType.CENTER)],
        }),
      ];
      ['25%', '50%', '75%', '100%', String(template.totalMarks)].forEach(function (val, idx) {
        r2Cells.push(
          new d.TableCell({
            width: { size: rubricCols[idx + 2], type: d.WidthType.DXA },
            verticalAlign: d.VerticalAlign.CENTER,
            margins: rubricCellMargins,
            children: [cellPara([timesRun(val, 22)], d.AlignmentType.CENTER)],
          })
        );
      });
      var r2 = new d.TableRow({
        height: { value: 420, rule: d.HeightRule.ATLEAST },
        children: r2Cells,
      });

      // Rubric Rows 3-6: Criteria
      var criteriaRows = template.criteria.map(function (item) {
        var rowCells = [
          new d.TableCell({
            width: { size: rubricCols[0], type: d.WidthType.DXA },
            verticalAlign: d.VerticalAlign.CENTER,
            margins: rubricCellMargins,
            children: [cellPara([timesRun(item.label, 22)], d.AlignmentType.LEFT)],
          }),
          new d.TableCell({
            width: { size: rubricCols[1], type: d.WidthType.DXA },
            verticalAlign: d.VerticalAlign.CENTER,
            margins: rubricCellMargins,
            children: [cellPara([timesRun(String(item.mark), 22)], d.AlignmentType.CENTER)],
          }),
        ];
        for (var k = 2; k < 7; k += 1) {
          rowCells.push(
            new d.TableCell({
              width: { size: rubricCols[k], type: d.WidthType.DXA },
              verticalAlign: d.VerticalAlign.CENTER,
              margins: rubricCellMargins,
              children: [cellPara([], d.AlignmentType.LEFT)],
            })
          );
        }
        return new d.TableRow({
          height: { value: item.tall ? 660 : 460, rule: d.HeightRule.ATLEAST },
          children: rowCells,
        });
      });

      // Rubric Row 7: Total obtained mark
      var r7MergedWidth = rubricSum - rubricCols[6];
      var r7 = new d.TableRow({
        height: { value: 440, rule: d.HeightRule.ATLEAST },
        children: [
          new d.TableCell({
            columnSpan: 6,
            width: { size: r7MergedWidth, type: d.WidthType.DXA },
            verticalAlign: d.VerticalAlign.CENTER,
            margins: rubricCellMargins,
            children: [cellPara([timesRun('Total obtained mark', 22)], d.AlignmentType.RIGHT)],
          }),
          new d.TableCell({
            width: { size: rubricCols[6], type: d.WidthType.DXA },
            verticalAlign: d.VerticalAlign.CENTER,
            margins: rubricCellMargins,
            children: [cellPara([], d.AlignmentType.LEFT)],
          }),
        ],
      });

      // Rubric Row 8: Comments
      var r8 = new d.TableRow({
        height: { value: commentsHeightDxa, rule: d.HeightRule.ATLEAST },
        children: [
          new d.TableCell({
            width: { size: rubricCols[0], type: d.WidthType.DXA },
            verticalAlign: d.VerticalAlign.CENTER,
            margins: rubricCellMargins,
            children: [cellPara([timesRun('Comments', 22)], d.AlignmentType.LEFT)],
          }),
          new d.TableCell({
            columnSpan: 6,
            width: { size: rubricSum - rubricCols[0], type: d.WidthType.DXA },
            verticalAlign: d.VerticalAlign.CENTER,
            margins: rubricCellMargins,
            children: [cellPara([], d.AlignmentType.LEFT)],
          }),
        ],
      });

      var rubricTable = new d.Table({
        width: { size: rubricSum, type: d.WidthType.DXA },
        columnWidths: rubricCols,
        layout: d.TableLayoutType.FIXED,
        alignment: d.AlignmentType.CENTER,
        borders: tableBordersSolid,
        rows: [r0, r1, r2].concat(criteriaRows).concat([r7, r8]),
      });

      // Info Metadata Table (borderless, 7 rows x 2 cols)
      var infoCols = pageSpecs.infoColsDxa;
      var infoSum = infoCols[0] + infoCols[1];
      var infoLeftMargins = { top: 45, bottom: 45, left: 0, right: 80 };
      var infoRightMargins = { top: 45, bottom: 45, left: 100, right: 0 };

      function infoFullRow(label, value, placeholder) {
        return new d.TableRow({
          height: { value: 500, rule: d.HeightRule.ATLEAST },
          children: [
            new d.TableCell({
              columnSpan: 2,
              width: { size: infoSum, type: d.WidthType.DXA },
              verticalAlign: d.VerticalAlign.CENTER,
              margins: infoLeftMargins,
              borders: tableBordersNone,
              children: [cellPara([timesRun(specs.formatFieldLine(label, value, placeholder), 25)], d.AlignmentType.LEFT)],
            }),
          ],
        });
      }

      function infoSplitRow(leftLabel, leftVal, rightLabel, rightVal) {
        return new d.TableRow({
          height: { value: 500, rule: d.HeightRule.ATLEAST },
          children: [
            new d.TableCell({
              width: { size: infoCols[0], type: d.WidthType.DXA },
              verticalAlign: d.VerticalAlign.CENTER,
              margins: infoLeftMargins,
              borders: tableBordersNone,
              children: [cellPara([timesRun(specs.formatFieldLine(leftLabel, leftVal), 25)], d.AlignmentType.LEFT)],
            }),
            new d.TableCell({
              width: { size: infoCols[1], type: d.WidthType.DXA },
              verticalAlign: d.VerticalAlign.CENTER,
              margins: infoRightMargins,
              borders: tableBordersNone,
              children: [cellPara([timesRun(specs.formatFieldLine(rightLabel, rightVal), 25)], d.AlignmentType.LEFT)],
            }),
          ],
        });
      }

      var infoTable = new d.Table({
        width: { size: infoSum, type: d.WidthType.DXA },
        columnWidths: infoCols,
        layout: d.TableLayoutType.FIXED,
        alignment: d.AlignmentType.CENTER,
        borders: tableBordersNone,
        rows: [
          infoFullRow('Student Name', state.studentName),
          infoFullRow('Student ID', state.studentId),
          infoSplitRow('Batch', state.batch, 'Section', state.section),
          infoSplitRow('Course Code', state.courseCode, 'Course Name', state.courseName),
          infoFullRow('Course Teacher Name', state.teacherName),
          infoFullRow('Designation', state.designation),
          infoFullRow('Submission Date', state.submissionDate, '…….. /……../……..'),
        ],
      });

      var children = [
        // Block 0: Centered DIU Logo (310x82 CSS px @ 96 DPI = 82.0 x 21.73 mm)
        new d.Paragraph({
          alignment: d.AlignmentType.CENTER,
          spacing: { before: 0, after: 140 },
          children: [
            new d.ImageRun({
              type: 'png',
              data: logoBytes,
              transformation: {
                width: pageSpecs.logoWidthPx96,
                height: pageSpecs.logoHeightPx96,
              },
            }),
          ],
        }),
        // Block 1: Cover Title (Calibri Bold 26pt)
        new d.Paragraph({
          alignment: d.AlignmentType.CENTER,
          spacing: { before: 60, after: 220 },
          children: [
            new d.TextRun({
              text: specs.resolveTitle(state, template),
              bold: true,
              size: 52,
              color: '000000',
              font: {
                name: 'Calibri',
              },
            }),
          ],
        }),
      ];

      var dept = (state.department || '').trim();
      if (dept) {
        children.push(
          new d.Paragraph({
            alignment: d.AlignmentType.CENTER,
            spacing: { before: 0, after: 180 },
            children: [timesRun(dept, 24)],
          })
        );
      }

      children.push(
        rubricTable,
        new d.Paragraph({
          alignment: d.AlignmentType.LEFT,
          spacing: { before: 340, after: 180 },
          children: [timesRun(specs.formatSemesterText(state), 32)],
        }),
        infoTable
      );

      var doc = new d.Document({
        sections: [
          {
            properties: {
              page: {
                size: {
                  width: pageSpecs.widthDxa,
                  height: pageSpecs.heightDxa,
                },
                margin: {
                  top: pageSpecs.marginDxa,
                  right: pageSpecs.marginDxa,
                  bottom: pageSpecs.marginDxa,
                  left: pageSpecs.marginDxa,
                  header: 720,
                  footer: 720,
                  gutter: 0,
                },
              },
            },
            children: children,
          },
        ],
      });

      return d.Packer.toBlob(doc).then(function (blob) {
        global.CoverExportPNG.triggerBlobDownload(blob, filename);
        return { filename: filename };
      });
    });
  }

  global.CoverExportDOCX = {
    exportDOCX: exportDOCX,
  };
})(window);
