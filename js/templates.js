(function (global) {
  'use strict';

  var PAGE_SPECS = {
    widthMm: 210,
    heightMm: 297,
    marginMm: 18,
    contentWidthMm: 174,
    // Exact OOXML twips (dxa) from reference .docx files
    widthDxa: 11906,
    heightDxa: 16838,
    marginDxa: 1020,
    contentWidthDxa: 9864,
    // Logo dimensions: 2951999 x 782280 EMU -> 82.0 x 21.73 mm (1000 x 265 px)
    logoWidthMm: 82.0,
    logoHeightMm: 21.73,
    logoWidthPx96: 310,
    logoHeightPx96: 82,
    // Rubric 7 columns in twips (sum = 9864) and mm (sum = 174.0)
    rubricColsDxa: [2778, 624, 1587, 1304, 1247, 1304, 1020],
    rubricColsMm: [49.0, 11.0, 28.0, 23.0, 22.0, 23.0, 18.0],
    // Metadata 2 columns in twips (sum = 9865) and mm (sum = 174.0)
    infoColsDxa: [4422, 5443],
    infoColsMm: [78.0, 96.0],
  };

  var TEMPLATES = [
    {
      id: 'theory-assignment',
      name: 'Theory Assignment',
      shortDesc: 'Theory Assignment Report · 5 Marks',
      defaultTitle: 'Theory Assignment Report',
      totalMarks: 5,
      criteria: [
        { label: 'Clarity', mark: 1, tall: false },
        { label: 'Content Quality', mark: 2, tall: false },
        { label: 'Spelling & Grammar', mark: 1, tall: false },
        { label: 'Organization and Formatting', mark: 1, tall: true },
      ],
    },
    {
      id: 'lab-assignment',
      name: 'Lab Assignment',
      shortDesc: 'Lab Assignment Report · 10 Marks',
      defaultTitle: 'Lab Assignment Report',
      totalMarks: 10,
      criteria: [
        { label: 'Clarity', mark: 2, tall: false },
        { label: 'Content Quality', mark: 4, tall: false },
        { label: 'Spelling & Grammar', mark: 2, tall: false },
        { label: 'Organization and Formatting', mark: 2, tall: true },
      ],
    },
    {
      id: 'lab-report-25',
      name: 'Lab Report (25)',
      shortDesc: 'Lab Report · 25 Marks',
      defaultTitle: 'Lab Report',
      totalMarks: 25,
      criteria: [
        { label: 'Understanding', mark: 3, tall: false },
        { label: 'Analysis', mark: 4, tall: false },
        { label: 'Implementation', mark: 8, tall: false },
        { label: 'Report Writing', mark: 10, tall: false },
      ],
    },
    {
      id: 'lab-report-40',
      name: 'Lab Report (40)',
      shortDesc: 'Lab Report · 40 Marks',
      defaultTitle: 'Lab Report',
      totalMarks: 40,
      criteria: [
        { label: 'Understanding/Analysis', mark: 10, tall: false },
        { label: 'Implementation', mark: 15, tall: false },
        { label: 'Accuracy', mark: 10, tall: false },
        { label: 'Task Efficiency', mark: 5, tall: false },
      ],
    },
  ];

  // Profile fields automatically persisted and autofilled across visits
  var PROFILE_FIELDS = ['department', 'studentName', 'studentId', 'batch'];

  var EMPTY_DATA = {
    templateId: 'theory-assignment',
    customTitle: '',
    titleCustomized: false,
    department: '',
    semesterSeason: '',
    semesterYear: '',
    studentName: '',
    studentId: '',
    batch: '',
    section: '',
    courseCode: '',
    courseName: '',
    teacherName: '',
    designation: '',
    submissionDate: '',
    submissionDateCustomized: false,
  };

  function getTemplateById(id) {
    return TEMPLATES.find(function (t) { return t.id === id; }) || TEMPLATES[0];
  }

  function resolveTitle(state, template) {
    var custom = (state.customTitle || '').trim();
    return custom || template.defaultTitle;
  }

  function formatSemesterText(state) {
    var season = (state.semesterSeason || '').trim();
    var year = (state.semesterYear || '').trim();
    if (!season && !year) {
      return 'Semester: Spring \u2026\u2026\u2026\u2026\u2026 / Fall \u2026\u2026\u2026\u2026.';
    }
    var parts = ['Semester:'];
    if (season) parts.push(season);
    if (year) parts.push(year);
    return parts.join(' ');
  }

  function formatFieldLine(label, value, blankPlaceholder) {
    var clean = (value || '').trim();
    if (clean) {
      return label + ': ' + clean;
    }
    if (blankPlaceholder) {
      return label + ': ' + blankPlaceholder;
    }
    return label + ':';
  }

  function buildExportFilename(state, template, ext) {
    var id = (state.studentId || '').trim();
    var title = resolveTitle(state, template);
    var raw = (id ? id + '_' : '') + title;
    var safe = raw
      .replace(/[\\/:*?"<>|]+/g, '')
      .replace(/\s+/g, '_')
      .replace(/^_+|_+$/g, '') || 'Cover_Page';
    return safe + '.' + ext;
  }

  function getLogoSrc() {
    if (global.DIU_LOGO_DATA_URL) {
      return global.DIU_LOGO_DATA_URL;
    }
    return './assets/diu-logo.png';
  }

  global.CoverPageSpecs = {
    PAGE_SPECS: PAGE_SPECS,
    TEMPLATES: TEMPLATES,
    PROFILE_FIELDS: PROFILE_FIELDS,
    EMPTY_DATA: EMPTY_DATA,
    getTemplateById: getTemplateById,
    resolveTitle: resolveTitle,
    formatSemesterText: formatSemesterText,
    formatFieldLine: formatFieldLine,
    buildExportFilename: buildExportFilename,
    getLogoSrc: getLogoSrc,
  };
})(window);
