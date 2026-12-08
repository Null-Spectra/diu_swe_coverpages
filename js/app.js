(function (global) {
  'use strict';

  var LEGACY_STORAGE_KEY = 'diu_cover_page_generator_state_v1';
  var STORAGE_KEY = 'diu_cover_page_generator_state_v2';
  var PROFILE_KEY = 'diu_cover_student_profile_v1';

  function cleanupLegacyStorage() {
    try {
      global.localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch (err) {
      // Ignore storage errors
    }
  }

  function loadProfile(specs) {
    var profile = {};
    try {
      var raw = global.localStorage.getItem(PROFILE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          specs.PROFILE_FIELDS.forEach(function (field) {
            if (typeof parsed[field] === 'string' && parsed[field].trim()) {
              profile[field] = parsed[field];
            }
          });
        }
      }
    } catch (err) {
      // Ignore storage errors
    }
    return profile;
  }

  function getTodayDmy() {
    var now = new Date();
    var dd = String(now.getDate()).padStart(2, '0');
    var mm = String(now.getMonth() + 1).padStart(2, '0');
    var yyyy = String(now.getFullYear());
    return dd + '-' + mm + '-' + yyyy;
  }

  function loadInitialState(specs) {
    cleanupLegacyStorage();
    var state = Object.assign({}, specs.EMPTY_DATA);
    try {
      var raw = global.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          Object.assign(state, parsed);
        }
      }
    } catch (err) {
      // Ignore storage errors (private mode / restricted origin)
    }
    // Autofill saved student profile fields if present
    var profile = loadProfile(specs);
    specs.PROFILE_FIELDS.forEach(function (field) {
      if (!state[field] && profile[field]) {
        state[field] = profile[field];
      }
    });
    // Autofill current local date unless user explicitly set/cleared a date
    if (!state.submissionDateCustomized) {
      state.submissionDate = getTodayDmy();
    }
    return state;
  }

  function saveState(state, specs) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      var profile = loadProfile(specs);
      specs.PROFILE_FIELDS.forEach(function (field) {
        if (typeof state[field] === 'string') {
          profile[field] = state[field];
        }
      });
      global.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    } catch (err) {
      // Ignore storage errors
    }
  }

  function clearAllStorage() {
    try {
      global.localStorage.removeItem(STORAGE_KEY);
      global.localStorage.removeItem(PROFILE_KEY);
      global.localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch (err) {
      // Ignore storage errors
    }
  }

  function formatIsoDateToDmy(isoDate) {
    if (!isoDate || isoDate.indexOf('-') === -1) return '';
    var parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    return parts[2] + '-' + parts[1] + '-' + parts[0];
  }

  function formatDmyToIsoDate(dmy) {
    var match = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec((dmy || '').trim());
    if (!match) return '';
    return match[3] + '-' + match[2] + '-' + match[1];
  }

  document.addEventListener('DOMContentLoaded', function () {
    var specs = global.CoverPageSpecs;
    var preview = global.CoverPreview;

    var state = loadInitialState(specs);

    var templateSelectorEl = document.getElementById('template-selector');
    var formEl = document.getElementById('cover-form');
    var statusBannerEl = document.getElementById('status-banner');
    var viewportEl = document.getElementById('preview-viewport');
    var stageEl = document.getElementById('a4-stage');
    var pageEl = document.getElementById('a4-page');
    var zoomBadgeEl = document.getElementById('preview-zoom-indicator');
    var fitToggleBtn = document.getElementById('btn-preview-fit');
    var cacheBadgeEl = document.getElementById('profile-cache-status');

    var titleInput = document.getElementById('field-title');
    var resetTitleBtn = document.getElementById('btn-reset-title');
    var dateInput = document.getElementById('field-submission-date');
    var datePicker = document.getElementById('field-date-picker');

    var formFields = {
      customTitle: titleInput,
      department: document.getElementById('field-department'),
      semesterSeason: document.getElementById('field-semester-season'),
      semesterYear: document.getElementById('field-semester-year'),
      studentName: document.getElementById('field-student-name'),
      studentId: document.getElementById('field-student-id'),
      batch: document.getElementById('field-batch'),
      section: document.getElementById('field-section'),
      courseCode: document.getElementById('field-course-code'),
      courseName: document.getElementById('field-course-name'),
      teacherName: document.getElementById('field-teacher-name'),
      designation: document.getElementById('field-designation'),
      submissionDate: dateInput,
    };

    var bannerTimer = null;
    function showStatus(message, type) {
      if (bannerTimer) {
        clearTimeout(bannerTimer);
        bannerTimer = null;
      }
      statusBannerEl.textContent = message;
      statusBannerEl.className = 'status-banner is-' + (type || 'info');
      statusBannerEl.hidden = false;
      if (type === 'success' || type === 'info') {
        bannerTimer = setTimeout(function () {
          statusBannerEl.hidden = true;
        }, 4200);
      }
    }

    function syncCacheBadge() {
      if (!cacheBadgeEl) return;
      var hasSavedProfile = specs.PROFILE_FIELDS.some(function (field) {
        return (state[field] || '').trim().length > 0;
      });
      cacheBadgeEl.textContent = hasSavedProfile
        ? 'Autofill saved in browser'
        : 'Saves Department, Name, ID & Batch locally';
      cacheBadgeEl.classList.toggle('is-saved', hasSavedProfile);
    }

    function syncTitleControls() {
      var tpl = specs.getTemplateById(state.templateId);
      titleInput.placeholder = tpl.defaultTitle;
      var trimmed = (state.customTitle || '').trim();
      var hasCustom = trimmed.length > 0 && trimmed !== tpl.defaultTitle;
      resetTitleBtn.hidden = !hasCustom;
    }

    function syncFormFromState() {
      Object.keys(formFields).forEach(function (key) {
        var input = formFields[key];
        if (!input) return;
        input.value = state[key] !== undefined && state[key] !== null ? state[key] : '';
      });
      var iso = formatDmyToIsoDate(state.submissionDate);
      datePicker.value = iso || '';
      syncTitleControls();
      syncCacheBadge();
    }

    function renderTemplateSelector() {
      templateSelectorEl.innerHTML = '';
      specs.TEMPLATES.forEach(function (tpl) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'template-card' + (tpl.id === state.templateId ? ' is-active' : '');
        btn.setAttribute('role', 'radio');
        btn.setAttribute('aria-checked', tpl.id === state.templateId ? 'true' : 'false');
        btn.dataset.templateId = tpl.id;

        var top = document.createElement('div');
        top.className = 'template-card-top';

        var nameSpan = document.createElement('span');
        nameSpan.className = 'template-card-name';
        nameSpan.textContent = tpl.name;

        var markSpan = document.createElement('span');
        markSpan.className = 'template-card-marks';
        markSpan.textContent = tpl.totalMarks + ' Marks';

        top.appendChild(nameSpan);
        top.appendChild(markSpan);

        var desc = document.createElement('span');
        desc.className = 'template-card-desc';
        desc.textContent = tpl.shortDesc;

        btn.appendChild(top);
        btn.appendChild(desc);

        btn.addEventListener('click', function () {
          if (state.templateId === tpl.id) return;
          var prevTpl = specs.getTemplateById(state.templateId);
          state.templateId = tpl.id;
          var trimmedTitle = (state.customTitle || '').trim();
          if (!state.titleCustomized || trimmedTitle === prevTpl.defaultTitle) {
            state.customTitle = '';
            state.titleCustomized = false;
          }
          syncFormFromState();
          renderTemplateSelector();
          updatePreview();
          saveState(state, specs);
        });

        templateSelectorEl.appendChild(btn);
      });
    }

    var rescale = preview.createPreviewScaler(viewportEl, stageEl, pageEl, zoomBadgeEl, fitToggleBtn);

    function updatePreview() {
      preview.renderCoverPageInto(pageEl, state);
      rescale();
    }

    Object.keys(formFields).forEach(function (key) {
      var input = formFields[key];
      if (!input) return;
      var evt = input.tagName === 'SELECT' ? 'change' : 'input';
      input.addEventListener(evt, function () {
        state[key] = input.value;
        if (key === 'customTitle') {
          var currentTpl = specs.getTemplateById(state.templateId);
          var trimmed = input.value.trim();
          state.titleCustomized = trimmed.length > 0 && trimmed !== currentTpl.defaultTitle;
          syncTitleControls();
        }
        if (key === 'submissionDate') {
          state.submissionDateCustomized = true;
          var iso = formatDmyToIsoDate(input.value);
          datePicker.value = iso || '';
        }
        syncCacheBadge();
        updatePreview();
        saveState(state, specs);
      });
    });

    datePicker.addEventListener('change', function () {
      if (datePicker.value) {
        state.submissionDate = formatIsoDateToDmy(datePicker.value);
        state.submissionDateCustomized = true;
        dateInput.value = state.submissionDate;
        updatePreview();
        saveState(state, specs);
      }
    });

    resetTitleBtn.addEventListener('click', function () {
      state.customTitle = '';
      state.titleCustomized = false;
      syncFormFromState();
      updatePreview();
      saveState(state, specs);
    });

    // Clear course/assignment fields while preserving autofilled student profile and resetting date to today
    document.getElementById('btn-new-cover').addEventListener('click', function () {
      var preserved = {
        templateId: state.templateId,
        semesterSeason: state.semesterSeason,
        semesterYear: state.semesterYear,
        submissionDate: getTodayDmy(),
        submissionDateCustomized: false,
      };
      specs.PROFILE_FIELDS.forEach(function (field) {
        preserved[field] = state[field] || '';
      });
      state = Object.assign({}, specs.EMPTY_DATA, preserved);
      syncFormFromState();
      renderTemplateSelector();
      updatePreview();
      saveState(state, specs);
      showStatus('Cleared course fields while keeping your saved Department, Name, ID, and Batch.', 'info');
    });

    // Clear all fields and browser cache
    document.getElementById('btn-clear-form').addEventListener('click', function () {
      var currentTplId = state.templateId;
      state = Object.assign({}, specs.EMPTY_DATA, { templateId: currentTplId });
      clearAllStorage();
      syncFormFromState();
      renderTemplateSelector();
      updatePreview();
      showStatus('Cleared all fields and saved browser autofill data.', 'info');
    });

    // Mobile quick scroll to preview
    var jumpPreviewBtn = document.getElementById('btn-jump-preview');
    if (jumpPreviewBtn) {
      jumpPreviewBtn.addEventListener('click', function () {
        var previewSection = document.getElementById('preview-section');
        if (previewSection) {
          previewSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }

    formEl.addEventListener('submit', function (e) {
      e.preventDefault();
    });

    // Export handling with loading lock & clear user feedback
    var exportButtons = Array.prototype.slice.call(document.querySelectorAll('[data-export]'));
    function setExporting(activeKind) {
      exportButtons.forEach(function (btn) {
        var isBusy = Boolean(activeKind);
        btn.disabled = isBusy;
        if (activeKind && btn.dataset.export === activeKind) {
          btn.dataset.originalText = btn.textContent;
          btn.textContent = 'Generating ' + activeKind.toUpperCase() + '...';
        } else if (!isBusy && btn.dataset.originalText) {
          btn.textContent = btn.dataset.originalText;
          delete btn.dataset.originalText;
        }
      });
    }

    exportButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var kind = btn.dataset.export;
        setExporting(kind);
        showStatus('Generating ' + kind.toUpperCase() + ' file...', 'info');

        var job;
        if (kind === 'pdf') {
          job = global.CoverExportPDF.exportPDF(state);
        } else if (kind === 'png') {
          job = global.CoverExportPNG.exportPNG(state);
        } else if (kind === 'docx') {
          job = global.CoverExportDOCX.exportDOCX(state);
        } else {
          job = Promise.reject(new Error('Unknown export format: ' + kind));
        }

        job
          .then(function (result) {
            showStatus('Downloaded ' + result.filename + ' successfully.', 'success');
          })
          .catch(function (err) {
            console.error('Export failed:', err);
            showStatus('Export failed: ' + (err && err.message ? err.message : 'Unexpected error'), 'error');
          })
          .finally(function () {
            setExporting(null);
          });
      });
    });

    syncFormFromState();
    renderTemplateSelector();
    updatePreview();
  });
})(window);
