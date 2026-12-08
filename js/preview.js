(function (global) {
  'use strict';

  var A4_PX_W = 793.7;
  var A4_PX_H = 1122.52;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function buildRubricTable(template) {
    var table = el('table', 'rubric-table');

    var colgroup = document.createElement('colgroup');
    ['col-criterion', 'col-mark', 'col-needs', 'col-developing', 'col-sufficient', 'col-above', 'col-total'].forEach(function (cls) {
      var col = document.createElement('col');
      col.className = cls;
      colgroup.appendChild(col);
    });
    table.appendChild(colgroup);

    var tbody = document.createElement('tbody');

    // Row 0: Only for course Teacher
    var r0 = el('tr', 'rubric-row-banner');
    var c0 = el('td', '', 'Only for course Teacher');
    c0.colSpan = 7;
    r0.appendChild(c0);
    tbody.appendChild(r0);

    // Row 1: Column Headers
    var r1 = el('tr', 'rubric-row-headers');
    var r1Blank = el('td');
    r1Blank.colSpan = 2;
    r1.appendChild(r1Blank);

    [
      'Needs\nImprovement',
      'Developing',
      'Sufficient',
      'Above\nAverage',
      'Total\nMark',
    ].forEach(function (label) {
      var td = el('td');
      var lines = label.split('\n');
      lines.forEach(function (line, idx) {
        if (idx > 0) td.appendChild(document.createElement('br'));
        td.appendChild(document.createTextNode(line));
      });
      r1.appendChild(td);
    });
    tbody.appendChild(r1);

    // Row 2: Allocate mark & Percentage
    var r2 = el('tr', 'rubric-row-pct');
    var r2Label = el('td', '', 'Allocate mark & Percentage');
    r2Label.colSpan = 2;
    r2.appendChild(r2Label);
    ['25%', '50%', '75%', '100%', String(template.totalMarks)].forEach(function (val) {
      r2.appendChild(el('td', '', val));
    });
    tbody.appendChild(r2);

    // Rows 3-6: Criteria
    template.criteria.forEach(function (item) {
      var tr = el('tr', 'rubric-row-criterion' + (item.tall ? ' is-tall' : ''));
      tr.appendChild(el('td', 'cell-label', item.label));
      tr.appendChild(el('td', 'cell-mark', String(item.mark)));
      for (var i = 0; i < 5; i += 1) {
        tr.appendChild(el('td'));
      }
      tbody.appendChild(tr);
    });

    // Row 7: Total obtained mark
    var r7 = el('tr', 'rubric-row-total');
    var r7Label = el('td', 'cell-total-label', 'Total obtained mark');
    r7Label.colSpan = 6;
    r7.appendChild(r7Label);
    r7.appendChild(el('td'));
    tbody.appendChild(r7);

    // Row 8: Comments
    var r8 = el('tr', 'rubric-row-comments');
    r8.appendChild(el('td', '', 'Comments'));
    var r8Box = el('td');
    r8Box.colSpan = 6;
    r8.appendChild(r8Box);
    tbody.appendChild(r8);

    table.appendChild(tbody);
    return table;
  }

  function buildInfoTable(state) {
    var specs = global.CoverPageSpecs;
    var table = el('table', 'info-table');

    var colgroup = document.createElement('colgroup');
    var colL = document.createElement('col');
    colL.className = 'info-left';
    var colR = document.createElement('col');
    colR.className = 'info-right';
    colgroup.appendChild(colL);
    colgroup.appendChild(colR);
    table.appendChild(colgroup);

    var tbody = document.createElement('tbody');

    function addFullRow(label, value, placeholder) {
      var tr = document.createElement('tr');
      var td = el('td', '', specs.formatFieldLine(label, value, placeholder));
      td.colSpan = 2;
      tr.appendChild(td);
      tbody.appendChild(tr);
    }

    function addSplitRow(leftLabel, leftVal, rightLabel, rightVal) {
      var tr = document.createElement('tr');
      tr.appendChild(el('td', '', specs.formatFieldLine(leftLabel, leftVal)));
      tr.appendChild(el('td', 'info-col-right', specs.formatFieldLine(rightLabel, rightVal)));
      tbody.appendChild(tr);
    }

    addFullRow('Student Name', state.studentName);
    addFullRow('Student ID', state.studentId);
    addSplitRow('Batch', state.batch, 'Section', state.section);
    addSplitRow('Course Code', state.courseCode, 'Course Name', state.courseName);
    addFullRow('Course Teacher Name', state.teacherName);
    addFullRow('Designation', state.designation);
    addFullRow('Submission Date', state.submissionDate, '\u2026\u2026.. /\u2026\u2026../\u2026\u2026..');

    table.appendChild(tbody);
    return table;
  }

  function renderCoverPageInto(pageEl, state) {
    var specs = global.CoverPageSpecs;
    var template = specs.getTemplateById(state.templateId);

    pageEl.classList.remove('is-compact', 'is-ultra-compact');
    pageEl.innerHTML = '';

    // 1. Logo
    var logoWrap = el('div', 'cover-logo-wrap');
    var img = document.createElement('img');
    img.className = 'cover-logo';
    img.alt = 'Daffodil International University';
    img.src = specs.getLogoSrc();
    logoWrap.appendChild(img);
    pageEl.appendChild(logoWrap);

    // 2. Cover Title
    pageEl.appendChild(el('h1', 'cover-title', specs.resolveTitle(state, template)));

    // 2b. Optional Department Subtitle
    var dept = (state.department || '').trim();
    if (dept) {
      pageEl.appendChild(el('p', 'cover-department', dept));
    }

    // 3. Rubric Table
    pageEl.appendChild(buildRubricTable(template));

    // 4. Semester Line
    pageEl.appendChild(el('p', 'cover-semester', specs.formatSemesterText(state)));

    // 5. Student & Course Metadata Table
    pageEl.appendChild(buildInfoTable(state));

    // Adaptive single-page A4 fit for extra-long inputs
    if (pageEl.scrollHeight > pageEl.clientHeight + 1) {
      pageEl.classList.add('is-compact');
    }
    if (pageEl.scrollHeight > pageEl.clientHeight + 1) {
      pageEl.classList.add('is-ultra-compact');
    }
  }

  function createPreviewScaler(viewportEl, stageEl, pageEl, zoomBadgeEl, fitToggleBtn) {
    var fitMode = 'auto'; // 'auto' fits full page on desktop, fits width on tablet/mobile; 'width' always fits width

    function updateScale() {
      var availableW = viewportEl.clientWidth;
      if (!availableW) return;

      var isDesktop = global.innerWidth > 1024;
      var widthScale = Math.min(1, availableW / A4_PX_W);
      var scale = widthScale;

      if (isDesktop && fitMode === 'auto') {
        var availableH = Math.max(420, global.innerHeight - 175);
        var heightScale = availableH / A4_PX_H;
        scale = Math.min(widthScale, heightScale);
      }

      pageEl.style.transform = 'scale(' + scale + ')';
      stageEl.style.width = (A4_PX_W * scale).toFixed(2) + 'px';
      stageEl.style.height = (A4_PX_H * scale).toFixed(2) + 'px';

      if (zoomBadgeEl) {
        zoomBadgeEl.textContent = Math.round(scale * 100) + '%';
      }
      if (fitToggleBtn) {
        fitToggleBtn.textContent = fitMode === 'auto' ? 'Fit Width' : 'Fit Page';
      }
    }

    if (fitToggleBtn) {
      fitToggleBtn.addEventListener('click', function () {
        fitMode = fitMode === 'auto' ? 'width' : 'auto';
        updateScale();
      });
    }

    if (typeof ResizeObserver !== 'undefined') {
      var observer = new ResizeObserver(updateScale);
      observer.observe(viewportEl);
    }
    global.addEventListener('resize', updateScale);
    updateScale();
    return updateScale;
  }

  global.CoverPreview = {
    A4_PX_W: A4_PX_W,
    A4_PX_H: A4_PX_H,
    renderCoverPageInto: renderCoverPageInto,
    createPreviewScaler: createPreviewScaler,
  };
})(window);
