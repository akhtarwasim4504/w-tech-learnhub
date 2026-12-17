/* =====================================================
   LAZY COURSE DATA LOADER
   Course lesson data lives outside script.js.
   Each course page downloads only the JSON it needs.
===================================================== */
const WTECH_SCRIPT_BASE = new URL('.', document.currentScript?.src || location.href);
// =================================
// BACKEND API BASE URL
// =================================
const WTECH_RENDER_ORIGIN = 'https://w-tech-learnhub.onrender.com';
const WTECH_IS_GITHUB_PAGES = location.hostname === 'akhtarwasim4504.github.io';
const WTECH_API_BASE = WTECH_IS_GITHUB_PAGES ? WTECH_RENDER_ORIGIN : '';

// Keep the frontend and API on one site so browsers accept the HttpOnly
// session cookie as a first-party cookie instead of treating it as third-party.
if (WTECH_IS_GITHUB_PAGES) {
  const sitePath = location.pathname.replace(/^\/w-tech-learnhub(?=\/|$)/, '') || '/';
  const renderUrl = new URL(`${sitePath}${location.search}${location.hash}`, WTECH_RENDER_ORIGIN);
  location.replace(renderUrl.href);
}

window.WTechOpenOutput = function (srcdoc) {
  const outputWindow = window.open('', '_blank');
  if (!outputWindow) return false;
  outputWindow.document.open();
  outputWindow.document.write('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0"></body></html>');
  outputWindow.document.close();
  const frame = outputWindow.document.createElement('iframe');
  frame.title = 'Code output';
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.style.cssText = 'display:block;width:100%;height:100vh;border:0';
  outputWindow.document.body.appendChild(frame);
  frame.srcdoc = String(srcdoc || '');
  return true;
};

document.addEventListener('click', event => {
  const openButton = event.target.closest('#openOutputBtn');
  if (!openButton) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const courseId = document.documentElement.dataset.course ||
    new URLSearchParams(location.search).get('id') || '';
  if (courseId.toLowerCase() === 'excel') document.getElementById('runCodeBtn')?.click();
  const outputFrame = document.getElementById('codeOutput');
  if (outputFrame && !window.WTechOpenOutput(outputFrame.srcdoc)) {
    alert('Please allow pop-ups in your browser.');
  }
}, true);

const WTECH_COURSE_DATA_CACHE = new Map();
if (!window.WTechCompiler) {
  const compilerScript = document.createElement('script');
  compilerScript.src = new URL('compiler/compiler.js', WTECH_SCRIPT_BASE).href;
  compilerScript.defer = true;
  document.head.appendChild(compilerScript);
}
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.navbar').forEach(navbar => {
    if (navbar.querySelector('a[href*="compiler/index.html"]')) return;
    const coursePage = document.documentElement.hasAttribute('data-course') ||
      document.documentElement.hasAttribute('data-dynamic-course');
    if (!coursePage) return;
    const compilerLink = document.createElement('a');
    const inCoursesFolder = location.pathname.includes('/courses/');
    const courseId = document.documentElement.dataset.course ||
      new URLSearchParams(location.search).get('id') || '';
    const compilerPath = inCoursesFolder ? '../compiler/index.html' : 'compiler/index.html';
    compilerLink.href = courseId
      ? `${compilerPath}?course=${encodeURIComponent(courseId)}`
      : compilerPath;
    compilerLink.textContent = 'Compiler';
    const loginLink = navbar.querySelector('.mobile-menu-login');
    navbar.insertBefore(compilerLink, loginLink || null);
  });
});
var stripCourseDoctype = globalThis.stripCourseDoctype = function (text) {
  return String(text || '').replace(/^\s*<!doctype\s+html(?:\s[^>]*)?>\s*(?:\r?\n)?/i, '');
};

/* Course JSON is the single source of truth. Run the site through a local web server. */
async function loadWTechCourseData(course) {
  if (WTECH_COURSE_DATA_CACHE.has(course)) {
    return WTECH_COURSE_DATA_CACHE.get(course);
  }


  const promise = fetch(
    new URL(`data/courses/${encodeURIComponent(course)}.json`, WTECH_SCRIPT_BASE),
    { cache: 'no-store' }
  )
    .then(response => {
      if (!response.ok) {
        throw new Error(`Course data failed to load: ${course} (HTTP ${response.status})`);
      }
      return response.json();
    })
    .catch(error => {
      WTECH_COURSE_DATA_CACHE.delete(course);
      console.error('[W.Tech Wasim] Course data load error:', error);
      throw error;
    });

  WTECH_COURSE_DATA_CACHE.set(course, promise);
  return promise;
}

/* =====================================================
   W.TECH WASIM SEARCH
   Lightweight search index is loaded only when needed.
   Course content itself is still lazy-loaded separately.
===================================================== */
let WTECH_SEARCH_INDEX_CACHE = null;
let WTECH_SEARCH_INDEX_PROMISE = null;

async function loadWTechSearchIndex() {
  if (Array.isArray(WTECH_SEARCH_INDEX_CACHE)) return WTECH_SEARCH_INDEX_CACHE;
  if (Array.isArray(window.WTECH_SEARCH_INDEX)) {
    WTECH_SEARCH_INDEX_CACHE = window.WTECH_SEARCH_INDEX;
    return WTECH_SEARCH_INDEX_CACHE;
  }
  if (WTECH_SEARCH_INDEX_PROMISE) return WTECH_SEARCH_INDEX_PROMISE;

  WTECH_SEARCH_INDEX_PROMISE = fetch(
    new URL('data/search-index.json', WTECH_SCRIPT_BASE),
    { cache: 'force-cache' }
  )
    .then(response => {
      if (!response.ok) throw new Error(`Search index failed (HTTP ${response.status})`);
      return response.json();
    })
    .then(data => {
      WTECH_SEARCH_INDEX_CACHE = Array.isArray(data) ? data : [];
      return WTECH_SEARCH_INDEX_CACHE;
    })
    .catch(error => {
      /* Acode/file:// fallback: load the same tiny index as a script. */
      return new Promise((resolve, reject) => {
        const existing = document.querySelector('script[data-wtech-search-fallback]');
        if (existing) {
          existing.addEventListener('load', () => {
            WTECH_SEARCH_INDEX_CACHE = Array.isArray(window.WTECH_SEARCH_INDEX) ? window.WTECH_SEARCH_INDEX : [];
            resolve(WTECH_SEARCH_INDEX_CACHE);
          }, { once: true });
          existing.addEventListener('error', () => reject(error), { once: true });
          return;
        }
        const script = document.createElement('script');
        script.src = new URL('data/search-index.js', WTECH_SCRIPT_BASE).href;
        script.dataset.wtechSearchFallback = 'true';
        script.onload = () => {
          WTECH_SEARCH_INDEX_CACHE = Array.isArray(window.WTECH_SEARCH_INDEX) ? window.WTECH_SEARCH_INDEX : [];
          resolve(WTECH_SEARCH_INDEX_CACHE);
        };
        script.onerror = () => reject(error);
        document.head.appendChild(script);
      });
    })
    .catch(error => {
      console.error('[W.Tech Wasim] Search index load error:', error);
      WTECH_SEARCH_INDEX_CACHE = [];
      return WTECH_SEARCH_INDEX_CACHE;
    });

  return WTECH_SEARCH_INDEX_PROMISE;
}

function wtechSearchUrl(item) {
  const url = new URL(item.url, WTECH_SCRIPT_BASE);
  if (item.type === 'lesson' && item.lessonId) {
    url.searchParams.set('lesson', item.lessonId);
  }
  return url.href;
}

function wtechSearchScore(item, query) {
  const q = query.toLowerCase().trim();
  const title = String(item.title || '').toLowerCase();
  const course = String(item.course || '').toLowerCase();
  if (title === q) return 100;
  if (course === q) return 95;
  if (title.startsWith(q)) return 85;
  if (course.startsWith(q)) return 80;
  if (title.includes(q)) return 65;
  if (course.includes(q)) return 55;
  const words = q.split(/\s+/).filter(Boolean);
  const hits = words.filter(word => title.includes(word) || course.includes(word)).length;
  return hits ? 30 + hits * 5 : 0;
}

function renderWTechSearchResults(form, query, index) {
  const resultsBox = form.querySelector('.search-results');
  if (!resultsBox) return;
  const q = query.trim();
  if (!q) {
    resultsBox.classList.remove('show');
    resultsBox.innerHTML = '';
    return;
  }

  const results = index
    .map(item => ({ item, score: wtechSearchScore(item, q) }))
    .filter(result => result.score > 0)
    .sort((a, b) => b.score - a.score || (a.item.type === 'course' ? -1 : 1) || a.item.title.localeCompare(b.item.title))
    .slice(0, 8)
    .map(result => result.item);

  if (!results.length) {
    resultsBox.innerHTML = '<div class="search-empty">No course or lesson found.</div>';
    resultsBox.classList.add('show');
    return;
  }

  resultsBox.innerHTML = results.map(item => {
    const label = item.type === 'course' ? 'COURSE' : item.course;
    const icon = item.type === 'course' ? '📚' : '▸';
    return `<a class="search-result-item" role="option" href="${wtechSearchUrl(item)}">` +
      `<span class="search-result-icon">${icon}</span>` +
      `<span class="search-result-text"><strong>${escapeSearchText(item.title)}</strong><small>${escapeSearchText(label)}</small></span>` +
      `<span class="search-result-arrow">›</span></a>`;
  }).join('');
  resultsBox.classList.add('show');
}

function escapeSearchText(value) {
  return String(value ?? '').replace(/[&<>'"]/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
  }[char]));
}

function initWTechSearch() {
  const searchForms = document.querySelectorAll('.site-search');
  if (!searchForms.length) return;

  searchForms.forEach(form => {
    const input = form.querySelector('.site-search-input');
    if (!input) return;
    let timer = null;

    const update = async () => {
      const query = input.value.trim();
      if (!query) {
        renderWTechSearchResults(form, '', []);
        return;
      }
      const index = await loadWTechSearchIndex();
      renderWTechSearchResults(form, query, index);
    };

    input.addEventListener('focus', () => {
      loadWTechSearchIndex();
      if (input.value.trim()) update();
    });
    input.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(update, 80);
    });
    input.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        input.value = '';
        renderWTechSearchResults(form, '', []);
        input.blur();
      }
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const query = input.value.trim();
      if (!query) {
        input.focus();
        return;
      }
      const index = await loadWTechSearchIndex();
      const results = index
        .map(item => ({ item, score: wtechSearchScore(item, query) }))
        .filter(result => result.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, 1);
      if (results[0]) {
        window.location.href = wtechSearchUrl(results[0].item);
      } else {
        renderWTechSearchResults(form, query, index);
      }
    });
  });

  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    searchForms.forEach(form => {
      if (!form.contains(event.target)) {
        const box = form.querySelector('.search-results');
        if (box) box.classList.remove('show');
      }
    });
  });
}

initWTechSearch();

/* =====================================
   MOBILE MENU
===================================== */

const menuBtn = document.getElementById("menuBtn");
const navbar = document.getElementById("navbar");
const coursesToggle = document.getElementById("coursesToggle");
const coursesDropdown = coursesToggle ? coursesToggle.closest(".nav-dropdown") : null;

if (coursesToggle && coursesDropdown) {
  coursesToggle.addEventListener("click", function (event) {
    event.stopPropagation();
    const isOpen = coursesDropdown.classList.toggle("open");
    coursesToggle.setAttribute("aria-expanded", String(isOpen));
  });
}

menuBtn.addEventListener("click", function () {

  const isOpen = navbar.classList.toggle("active");
  menuBtn.setAttribute("aria-expanded", isOpen);

});

document.addEventListener("click", function (event) {

  if (!navbar.contains(event.target) && !menuBtn.contains(event.target)) {
    navbar.classList.remove("active");
    menuBtn.setAttribute("aria-expanded", "false");
    if (coursesDropdown) {
      coursesDropdown.classList.remove("open");
      coursesToggle.setAttribute("aria-expanded", "false");
    }
  }

});

/* =====================================
   CLOSE MOBILE MENU
   WHEN LINK IS CLICKED
===================================== */

const navLinks = document.querySelectorAll(".navbar a");
navLinks.forEach(function (link) {
  link.addEventListener("click", function () {
    navbar.classList.remove("active");
    menuBtn.setAttribute("aria-expanded", "false");
    if (coursesDropdown) {
      coursesDropdown.classList.remove("open");
      coursesToggle.setAttribute("aria-expanded", "false");
    }
  });
});


/* =====================================
   TYPING EFFECT
===================================== */

const typingText =
  document.getElementById("typingText");


const roles = [
  "Web Developer",
  "Frontend Developer",
  "Coding Learner",
  "Website Creator"
];


let roleIndex = 0;

let characterIndex = 0;

let deleting = false;


function typingEffect() {

  const currentRole =
    roles[roleIndex];


  if (!deleting) {

    typingText.textContent =
      currentRole.substring(
        0,
        characterIndex + 1
      );

    characterIndex++;


    if (characterIndex === currentRole.length) {
      deleting = true; setTimeout(typingEffect, 1500);

      return;
    }

  } else {

    typingText.textContent = currentRole.substring(0, characterIndex - 1);

    characterIndex--;

    if (characterIndex === 0) {
      deleting = false; roleIndex++;
      if (roleIndex === roles.length) {

        roleIndex = 0;

      }

    }

  }

  setTimeout(typingEffect, deleting ? 50 : 100);

}

if (typingText) {
  typingEffect();
}


/* =====================================
   CONTACT FORM
===================================== */

const contactForm =
  document.getElementById("contactForm");


if (contactForm) {
  contactForm.addEventListener(
    "submit",
    async function (event) {
      event.preventDefault();
      const name = document.getElementById("name").value.trim();
      const email = document.getElementById("email").value.trim();
      const messageText = document.getElementById("message").value.trim();
      let notice = document.getElementById("contactFormMessage");
      if (!notice) {
        notice = document.createElement("p");
        notice.id = "contactFormMessage";
        notice.setAttribute("role", "status");
        notice.setAttribute("aria-live", "polite");
        contactForm.appendChild(notice);
      }

      const submitButton = contactForm.querySelector('[type="submit"]');
      if (submitButton) submitButton.disabled = true;
      notice.textContent = "Aapka message bheja ja raha hai...";
      notice.classList.remove("is-error");

      try {
        const response = await fetch(`${WTECH_API_BASE}/api/contact`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, message: messageText })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || "Message bheja nahi ja saka.");
        notice.textContent = result.message;
        contactForm.reset();
      } catch (error) {
        notice.textContent = error.message || "Backend se connection nahi ho saka.";
        notice.classList.add("is-error");
      } finally {
        if (submitButton) submitButton.disabled = false;
      }
    }
  );
}


/* =====================================
   CURRENT YEAR
===================================== */

const footer =
  document.querySelector("footer p");


if (footer && !document.documentElement.dataset.course) {
  footer.innerHTML = "© " + new Date().getFullYear() + " My Portfolio. All Rights Reserved.";
}


const currentPage = window.location.pathname
  .replace(/\/+$/, "")
  .toLowerCase();

document.querySelectorAll(".dropdown-menu a, .course-nav a").forEach(function (link) {
  const linkPage = new URL(link.href).pathname
    .replace(/\/+$/, "")
    .toLowerCase();

  if (linkPage === currentPage) {
    link.classList.add("active-course");
    link.setAttribute("aria-current", "page");
  }
});


document.querySelectorAll(".course-nav-scroll").forEach(button => button.addEventListener("click", () => { const links = button.closest(".course-nav").querySelector(".course-nav-links"), end = links.scrollWidth - links.clientWidth; links.scrollTo({ left: end <= 0 || links.scrollLeft >= end - 4 ? 0 : Math.min(end, links.scrollLeft + Math.max(180, links.clientWidth * .7)), behavior: "smooth" }); }));
document.addEventListener("click", event => { const target = event.target instanceof Element ? event.target : event.target.parentElement, button = target && target.closest(".topic-dropdown"); if (!button) return; event.preventDefault(); event.stopImmediatePropagation(); const group = button.closest(".topic-group"), open = !group.classList.contains("open"); document.querySelectorAll(".topic-group").forEach(item => { item.classList.remove("open"); const b = item.querySelector(".topic-dropdown"), arrow = b && b.querySelector("span"), submenu = item.querySelector(":scope > .topic-submenu"); if (b) b.setAttribute("aria-expanded", "false"); if (arrow) arrow.textContent = "▾"; if (submenu) submenu.style.setProperty("display", "none", "important"); }); if (open) { group.classList.add("open"); button.setAttribute("aria-expanded", "true"); const arrow = button.querySelector("span"), submenu = group.querySelector(":scope > .topic-submenu"); if (arrow) arrow.textContent = "▴"; if (submenu) submenu.style.setProperty("display", "block", "important"); } }, true);
function setActiveCourseTopic(selectedLink) {
  if (!selectedLink) return;

  document.querySelectorAll(".lesson-link").forEach(link => {
    const active = link === selectedLink;
    link.classList.toggle("active", active);
    if (active) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  });

  const group = selectedLink.closest(".topic-group");
  if (!group) return;

  document.querySelectorAll(".topic-group").forEach(other => { if (other !== group) { other.classList.remove("open"); const b = other.querySelector(".topic-dropdown"); if (b) b.setAttribute("aria-expanded", "false"); const arrow = b && b.querySelector("span"); if (arrow) arrow.textContent = "▾"; } });
  group.classList.add("open");
  const dropdown = group.querySelector(".topic-dropdown");
  if (dropdown) {
    dropdown.setAttribute("aria-expanded", "true");
    const arrow = dropdown.querySelector("span");
    if (arrow) arrow.textContent = "▴";
  }
}
if (document.getElementById("lessonBody")) {
  (async function () {

    /* =====================================================
       HTML COURSE - LEFT SIDEBAR + LESSON SYSTEM
    ===================================================== */

    // Topic dropdowns are handled by the single delegated handler above.

    // ---------- HTML COURSE LESSONS ----------

    const htmlLessons = await loadWTechCourseData("html-legacy");


    // ---------- CODE BOX FUNCTION ----------

    function makeCode(code) {

      return `
        <div class="code-example">

            <div class="code-header">

                <span>Example</span>

                <button class="copy-code-btn">
                    Copy
                </button>

            </div>

            <pre><code>${escapeHTML(code.trim())}</code></pre>

        </div>
    `;
    }


    // ---------- ESCAPE HTML ----------

    function escapeHTML(text) {

      return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
    }



    // ---------- CURRENT LESSON ----------

    let currentLesson = 0;


    // ---------- SHOW LESSON ----------

    function showLesson(index) {

      if (!htmlLessons[index]) {
        return;
      }

      currentLesson = index;

      const lesson = htmlLessons[index];

      const title = document.getElementById("lessonTitle");
      const subtitle = document.getElementById("lessonSubtitle");
      const heading = document.getElementById("lessonHeading");
      const content = document.getElementById("lessonBody");
      const counter = document.getElementById("lessonCounter");

      if (title) {
        title.textContent = lesson.title;
      }

      if (subtitle) {
        subtitle.textContent = lesson.subtitle;
      }

      if (heading) {
        heading.textContent = lesson.heading;
      }

      if (content) {
        content.innerHTML = lesson.content;
      }

      if (counter) {
        counter.textContent =
          `Lesson ${index + 1} of ${htmlLessons.length}`;
      }


      // Remove old active lesson
      document.querySelectorAll(".lesson-link").forEach(function (link) {

        link.classList.remove("active");

      });


      // Add active lesson
      const activeLink =
        document.querySelector(
          `.lesson-link[data-lesson="${lesson.id}"]`
        );

      if (activeLink) {

        activeLink.classList.add("active");

        const topicGroup =
          activeLink.closest(".topic-group");

        if (topicGroup) {

          topicGroup.classList.add("open");

        }

      }


      // Scroll lesson to top
      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });

    }


    // ---------- SIDEBAR LESSON CLICK ----------

    document.addEventListener("click", function (event) {

      const lessonLink =
        event.target.closest(".lesson-link");

      if (!lessonLink) {
        return;
      }

      event.preventDefault();

      const lessonId =
        lessonLink.getAttribute("data-lesson");

      const index =
        htmlLessons.findIndex(function (lesson) {

          return lesson.id === lessonId;

        });

      if (index !== -1) {

        showLesson(index);

      }

    });


    // ---------- PREVIOUS BUTTON ----------

    const previousButton =
      document.getElementById("previousLesson");

    if (previousButton) {

      previousButton.addEventListener("click", function () {

        if (currentLesson > 0) {

          showLesson(currentLesson - 1);

        }

      });

    }


    // ---------- NEXT BUTTON ----------

    const nextButton =
      document.getElementById("nextLesson");

    if (nextButton) {

      nextButton.addEventListener("click", function () {

        if (currentLesson < htmlLessons.length - 1) {

          showLesson(currentLesson + 1);

        }

      });

    }


    // ---------- COPY CODE ----------

    document.addEventListener("click", function (event) {

      if (!event.target.classList.contains("copy-code-btn")) {
        return;
      }

      const button = event.target;

      const codeBox =
        button.closest(".code-example");

      if (!codeBox) {
        return;
      }

      const code =
        codeBox.querySelector("code");

      if (!code) {
        return;
      }

      const text =
        code.textContent;


      navigator.clipboard.writeText(text)
        .then(function () {

          button.textContent = "Copied!";

          setTimeout(function () {

            button.textContent = "Copy";

          }, 1500);

        })
        .catch(function () {

          alert("Code copy nahi ho saka.");

        });

    });


    // ---------- OPEN FIRST LESSON ----------

    document.addEventListener("DOMContentLoaded", function () {

      if (
        document.getElementById("lessonTitle") &&
        htmlLessons.length > 0
      ) {

        showLesson(0);

      }

    });


  })();

}


/* Course implementations are isolated so each page runs only its own course. */


/* =========================================================
   GLOBAL PROFESSIONAL QUIZ RENDERER
   Shared by every dedicated course engine.
========================================================= */
function buildWTechLessonQuiz(lesson, allLessons = []) {
  if (!lesson) return [];
  const clean = value => String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const validText = value => clean(value).length > 0;
  const pool = (field, fallback) => (Array.isArray(allLessons) ? allLessons : [])
    .filter(item => item && item.id !== lesson.id)
    .map(item => clean(field(item)))
    .filter(value => validText(value) && value !== clean(fallback));
  const makeQuestion = (question, correct, distractors, seed, explanation) => {
    const correctText = clean(correct);
    const unique = [...new Set((distractors || [])
      .map(value => clean(value))
      .filter(value => validText(value) && value !== correctText))]
      .slice(0, 3);
    const fallbackOptions = [
      `This is not a learning goal of ${lesson.title}.`,
      `This does not describe the example used in ${lesson.title}.`,
      `This should not be used as the practice task for ${lesson.title}.`
    ];
    while (unique.length < 3) unique.push(fallbackOptions[unique.length]);
    const incorrect = unique.filter(value => value !== correctText).slice(0, 3);
    const correctIndex = ((seed % 4) + 4) % 4;
    const shuffled = new Array(4);
    let distractorIndex = 0;
    for (let i = 0; i < 4; i++) {
      if (i === correctIndex) shuffled[i] = correctText;
      else shuffled[i] = incorrect[distractorIndex++];
    }
    return { question, options: shuffled, answer: correctIndex, explanation: clean(explanation || `This answer belongs to the ${lesson.title} lesson.`) };
  };

  const original = lesson.quiz && !Array.isArray(lesson.quiz) ? lesson.quiz : null;
  const genericQuestion = original ? /^Which statement best describes\b/i.test(String(original.question || '').trim()) : false;
  const first = original && !genericQuestion && validText(original.question) && Array.isArray(original.options) && original.options.length >= 2
    ? { question: String(original.question).trim(), options: original.options.map(value => String(value ?? '').trim()).slice(0, 4), answer: Number(original.answer) || 0, explanation: clean(original.explanation || `This question checks the main idea of ${lesson.title}.`) }
    : null;
  if (first && first.options.length < 4) {
    const fallbacks = ['Understand and apply the given concept', 'Skip every step without testing', 'Use an unrelated tool', 'Do not check the result'];
    for (const item of fallbacks) if (first.options.length < 4 && !first.options.includes(item)) first.options.push(item);
    first.answer = Math.max(0, Math.min(first.options.length - 1, first.answer));
  }
  const summary = clean(lesson.subtitle || lesson.learningPoints?.[1] || lesson.title);
  const task = clean(lesson.practiceTask || lesson.learningPoints?.[3] || `Practise applying ${lesson.title}.`);
  const goal = clean(lesson.learningPoints?.[0] || `Understand the main goal of this lesson: ${lesson.title}.`);
  const check = clean(lesson.important?.[1] || lesson.learningPoints?.[2] || `Change the example and check the result.`);
  const syntax = clean(lesson.syntax || lesson.tryCode || lesson.examples?.[0]?.code);
  const otherSummaries = pool(item => item.subtitle, summary);
  const otherTasks = pool(item => item.practiceTask || item.learningPoints?.[3], task);
  const otherGoals = pool(item => item.learningPoints?.[0], goal);
  const otherChecks = pool(item => item.important?.[1] || item.learningPoints?.[2], check);
  const otherSyntax = pool(item => item.syntax || item.tryCode || item.examples?.[0]?.code, syntax);
  const questions = [];
  if (first) questions.push(first);
  questions.push(makeQuestion(`Which description matches the topic of “${lesson.title}”?`, summary, otherSummaries, (lesson.title.length + 1) % 4, `This description explains the topic introduced in this lesson.`));
  questions.push(makeQuestion(`What should you practise after learning “${lesson.title}”?`, task, otherTasks, (lesson.title.length + 2) % 4, `This task comes from the lesson's practice activity.`));
  questions.push(makeQuestion(`What is the main learning goal of “${lesson.title}”?`, goal, otherGoals, (lesson.title.length + 3) % 4, `This goal is included in the lesson's learning points.`));
  if (validText(syntax)) {
    questions.push(makeQuestion(`Which code or syntax belongs to “${lesson.title}”?`, syntax, otherSyntax, (lesson.title.length + 4) % 4, `This syntax is the example associated with the lesson.`));
  } else {
    questions.push(makeQuestion(`What is useful to check while working on “${lesson.title}”?`, check, otherChecks, (lesson.title.length + 4) % 4, `This check point is included in the lesson's important points.`));
  }
  while (questions.length > 5) questions.pop();
  while (questions.length < 5) questions.push(makeQuestion(`Which self-check should you use while practising “${lesson.title}”?`, check, otherChecks, questions.length, `This check point is included in the lesson's important points.`));
  return questions.map((q, index) => ({ ...q, id: `lesson-quiz-${index + 1}` }));
}

function renderWTechQuiz(lesson, allLessons = []) {
  const container = document.getElementById('quizContainer');
  if (!container || !lesson) return;
  const escQ = value => String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const questions = buildWTechLessonQuiz(lesson, allLessons);
  const lessonId = String(lesson.id || lesson.title || 'lesson');
  window.__WTECH_QUIZ_STATE__ = { lessonId, questions, index: 0, score: 0 };
  const result = document.getElementById('quizResult');
  if (result) { result.className = 'quiz-result'; result.innerHTML = ''; }
  function renderQuestion() {
    const state = window.__WTECH_QUIZ_STATE__;
    const quiz = state.questions[state.index];
    container.innerHTML = `
            <div class="quiz-five-intro"><strong>Lesson Quiz</strong><span>${state.index + 1} / ${state.questions.length} Questions</span></div>
            <div class="quiz-question-card" data-question-index="${state.index}">
                <div class="quiz-question-meta"><span class="quiz-question-number">Question ${state.index + 1} of ${state.questions.length}</span><span class="quiz-question-type">Single Choice</span></div>
                <h3 class="quiz-question-text">${escQ(quiz.question)}</h3>
                <div class="quiz-options-list" role="radiogroup" aria-label="Question ${state.index + 1} answers">
                    ${quiz.options.map((option, i) => `<label class="quiz-option" data-option="${i}"><input type="radio" name="courseQuizSequential" value="${i}"><span class="quiz-option-letter">${['A', 'B', 'C', 'D'][i]}</span><span class="quiz-option-text">${escQ(option)}</span><span class="quiz-option-check" aria-hidden="true">✓</span></label>`).join('')}
                </div>
            </div>`;
    container.querySelectorAll('.quiz-option').forEach(card => card.addEventListener('click', () => {
      container.querySelectorAll('.quiz-option').forEach(item => item.classList.remove('selected', 'correct', 'wrong'));
      card.classList.add('selected');
      const radio = card.querySelector('input'); if (radio) radio.checked = true;
      if (result) { result.className = 'quiz-result'; result.innerHTML = ''; }
    }));
    const checkButton = document.getElementById('checkQuizBtn');
    if (checkButton) checkButton.textContent = state.index === state.questions.length - 1 ? 'Submit Quiz' : 'Submit & Next';
  }
  window.__WTECH_RENDER_QUIZ_QUESTION__ = renderQuestion;
  renderQuestion();
}

function checkWTechQuiz(lesson, allLessons = []) {
  const result = document.getElementById('quizResult');
  const container = document.getElementById('quizContainer');
  if (!container || !lesson) return;
  const state = window.__WTECH_QUIZ_STATE__;
  if (state && state.index >= state.questions.length) {
    renderWTechQuiz(lesson, allLessons);
    return;
  }
  if (!state || !Array.isArray(state.questions)) return;
  const quiz = state.questions[state.index];
  const card = container.querySelector(`[data-question-index="${state.index}"]`);
  const selected = card?.querySelector('input[name="courseQuizSequential"]:checked');
  if (!selected) {
    if (result) {
      result.className = 'quiz-result quiz-result-warning';
      result.innerHTML = '<span>⚠️</span><div><strong>Select an answer</strong><small>Choose an answer for this question, then submit.</small></div>';
    }
    return;
  }
  if (Number(selected.value) === Number(quiz.answer)) state.score++;
  state.index++;
  if (state.index < state.questions.length) {
    if (result) { result.className = 'quiz-result'; result.innerHTML = ''; }
    if (typeof window.__WTECH_RENDER_QUIZ_QUESTION__ === 'function') window.__WTECH_RENDER_QUIZ_QUESTION__();
    return;
  }
  if (result) {
    const passed = state.score === state.questions.length;
    result.className = `quiz-result ${passed ? 'quiz-result-correct' : 'quiz-result-wrong'}`;
    result.innerHTML = `<span class="quiz-result-icon">${passed ? '✓' : '📘'}</span><div><strong>Your score: ${state.score}/${state.questions.length}</strong><small>${passed ? 'Excellent! You answered every question correctly.' : 'Review the lesson and try the quiz again.'}</small></div>`;
  }
  container.innerHTML = '<div class="quiz-five-intro"><strong>Quiz Complete</strong><span>All questions answered</span></div>';
  const checkButton = document.getElementById('checkQuizBtn');
  if (checkButton) {
    checkButton.textContent = 'Quiz Again';
    checkButton.onclick = () => renderWTechQuiz(lesson, allLessons);
  }
}

if (document.documentElement.dataset.course === "html") {
  (async function () {

    /* =========================================================
       HTML COURSE - ADVANCED LESSON SYSTEM
    ========================================================= */

    /* =========================================================
       LESSON DATA
    ========================================================= */

    const htmlLessons = await loadWTechCourseData("html");


    /* =========================================================
       DOM ELEMENTS
    ========================================================= */

    const lessonTitle = document.getElementById("lessonTitle");
    const lessonSubtitle = document.getElementById("lessonSubtitle");

    const lessonDifficulty =
      document.getElementById("lessonDifficulty");

    const lessonDuration =
      document.getElementById("lessonDuration");

    const lessonNumber =
      document.getElementById("lessonNumber");

    const lessonHeading =
      document.getElementById("lessonHeading");

    const learningPoints =
      document.getElementById("learningPoints");

    const lessonIntroduction =
      document.getElementById("lessonIntroduction");

    const lessonSyntaxCode =
      document.getElementById("lessonSyntaxCode");

    const lessonExplanationText =
      document.getElementById("lessonExplanationText");

    const examplesContainer =
      document.getElementById("examplesContainer");

    const codeEditor =
      document.getElementById("codeEditor");

    const codeOutput =
      document.getElementById("codeOutput");

    const mistakesList =
      document.getElementById("mistakesList");

    const importantPointsList =
      document.getElementById("importantPointsList");

    const quizContainer =
      document.getElementById("quizContainer");

    const quizResult =
      document.getElementById("quizResult");

    const lessonCounter =
      document.getElementById("lessonCounter");

    const lessonProgressBar =
      document.getElementById("lessonProgressBar");

    const completionMessage =
      document.getElementById("completionMessage");

    const previousLesson =
      document.getElementById("previousLesson");

    const nextLesson =
      document.getElementById("nextLesson");

    const runCodeBtn =
      document.getElementById("runCodeBtn");

    const copyEditorCode =
      document.getElementById("copyEditorCode");

    const resetEditorCode =
      document.getElementById("resetEditorCode");

    const openOutputBtn =
      document.getElementById("openOutputBtn");

    const completeLessonBtn =
      document.getElementById("completeLessonBtn");

    const checkQuizBtn =
      document.getElementById("checkQuizBtn");


    /* =========================================================
       CURRENT LESSON
    ========================================================= */

    let currentLessonIndex = 0;


    /* =========================================================
       COMPLETED LESSONS
    ========================================================= */

    let completedLessons =
      JSON.parse(
        localStorage.getItem("htmlCompletedLessons") || "[]"
      );


    /* =========================================================
       GET LESSON INDEX
    ========================================================= */

    function getLessonIndexById(id) {

      return htmlLessons.findIndex(
        lesson => lesson.id === id
      );

    }


    /* =========================================================
       LOAD LESSON
    ========================================================= */

    function loadLesson(index) {

      if (
        index < 0 ||
        index >= htmlLessons.length
      ) {
        return;
      }

      currentLessonIndex = index;

      const lesson =
        htmlLessons[currentLessonIndex];


      /* -----------------------------------------
         HEADER
      ----------------------------------------- */

      lessonTitle.textContent =
        lesson.title;

      lessonSubtitle.textContent =
        lesson.subtitle;

      lessonDifficulty.textContent =
        lesson.difficulty;

      lessonDuration.textContent =
        lesson.duration;

      lessonNumber.textContent =
        `📘 Lesson ${currentLessonIndex + 1}`;


      lessonHeading.textContent =
        lesson.heading;


      /* -----------------------------------------
         LEARNING POINTS
      ----------------------------------------- */

      learningPoints.innerHTML = "";

      lesson.learningPoints.forEach(point => {

        const li =
          document.createElement("li");

        li.textContent = point;

        learningPoints.appendChild(li);

      });


      /* -----------------------------------------
         INTRODUCTION
      ----------------------------------------- */

      lessonIntroduction.innerHTML =
        lesson.introduction;


      /* -----------------------------------------
         SYNTAX
      ----------------------------------------- */

      lessonSyntaxCode.textContent =
        stripCourseDoctype(lesson.syntax);


      /* -----------------------------------------
         EXPLANATION
      ----------------------------------------- */

      lessonExplanationText.innerHTML =
        lesson.explanation + (lesson.practiceTask && !/Practice task/i.test(lesson.explanation) ? `<div class="lesson-practice-task"><strong>Practice task:</strong> ${esc(lesson.practiceTask)}</div>` : '');


      /* -----------------------------------------
         EXAMPLES
      ----------------------------------------- */

      examplesContainer.innerHTML = "";

      lesson.examples.forEach((example, index) => {

        const exampleBox =
          document.createElement("div");

        exampleBox.className =
          "example-box";

        exampleBox.innerHTML = `

            <h4>
                ${example.title}
            </h4>

            <pre><code></code></pre>

            <button
                type="button"
                class="copy-example"
                data-index="${index}">

                📋 Copy

            </button>

        `;

        exampleBox
          .querySelector("code")
          .textContent =
          stripCourseDoctype(example.code);

        examplesContainer.appendChild(
          exampleBox
        );

      });


      /* -----------------------------------------
         EXAMPLE COPY BUTTONS
      ----------------------------------------- */

      document
        .querySelectorAll(".copy-example")
        .forEach(button => {

          button.addEventListener(
            "click",
            function () {

              const index =
                Number(
                  this.dataset.index
                );

              copyText(
                lesson.examples[index].code
              );

              this.textContent =
                "✓ Copied!";

              setTimeout(() => {

                this.textContent =
                  "📋 Copy";

              }, 1500);

            }
          );

        });


      /* -----------------------------------------
         TRY YOURSELF
      ----------------------------------------- */

      const editorDraftKey = `wtech-editor-draft:${document.documentElement.dataset.course || "html"}:${lesson.title}`;
      codeEditor.value = stripCourseDoctype(localStorage.getItem(editorDraftKey) ?? lesson.tryCode);


      /* -----------------------------------------
         MISTAKES
      ----------------------------------------- */

      mistakesList.innerHTML = "";

      lesson.mistakes.forEach(mistake => {

        const li =
          document.createElement("li");

        li.textContent = mistake;

        mistakesList.appendChild(li);

      });


      /* -----------------------------------------
         IMPORTANT POINTS
      ----------------------------------------- */

      importantPointsList.innerHTML = "";

      lesson.important.forEach(point => {

        const li =
          document.createElement("li");

        li.textContent = point;

        importantPointsList.appendChild(li);

      });


      /* -----------------------------------------
         QUIZ
      ----------------------------------------- */

      loadQuiz(lesson);


      /* -----------------------------------------
         COMPLETION
      ----------------------------------------- */

      updateCompletion();


      /* -----------------------------------------
         NAVIGATION
      ----------------------------------------- */

      updateNavigation();


      /* -----------------------------------------
         OUTPUT
      ----------------------------------------- */

      runCode();


      /* -----------------------------------------
         SCROLL TOP
      ----------------------------------------- */

      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });

    }


    /* =========================================================
       LOAD QUIZ
    ========================================================= */

    function loadQuiz(lesson) {
      renderWTechQuiz(lesson, htmlLessons);
    }


    /* =========================================================
       CHECK QUIZ
    ========================================================= */

    function checkQuiz() {
      checkWTechQuiz(htmlLessons[currentLessonIndex], htmlLessons);
    }


    /* =========================================================
       RUN CODE
    ========================================================= */

    function runCode() {

      const code =
        codeEditor.value;

      codeOutput.srcdoc = code;

    }


    /* =========================================================
       COPY EDITOR CODE
    ========================================================= */

    function copyEditor() {

      copyText(codeEditor.value);

      copyEditorCode.textContent =
        "✓ Copied!";

      setTimeout(() => {

        copyEditorCode.textContent =
          "📋 Copy";

      }, 1500);

    }


    /* =========================================================
       COPY TEXT
    ========================================================= */

    function copyText(text) {

      if (
        navigator.clipboard &&
        window.isSecureContext
      ) {

        navigator.clipboard.writeText(text);

      } else {

        const textarea =
          document.createElement("textarea");

        textarea.value = text;

        document.body.appendChild(
          textarea
        );

        textarea.select();

        document.execCommand("copy");

        textarea.remove();

      }

    }


    /* =========================================================
       RESET EDITOR
    ========================================================= */

    function resetEditor() {

      const lesson =
        htmlLessons[currentLessonIndex];

      const editorDraftKey = `wtech-editor-draft:${document.documentElement.dataset.course || "html"}:${lesson.title}`;
      codeEditor.value = localStorage.getItem(editorDraftKey) ?? lesson.tryCode;

      runCode();

    }


    /* =========================================================
       OPEN OUTPUT
    ========================================================= */

    function openOutput() {

      const code =
        codeEditor.value;

      if (!window.WTechOpenOutput(code)) {

        alert(
          "Please allow pop-ups in your browser."
        );

      }

    }


    /* =========================================================
       COMPLETE LESSON
    ========================================================= */

    function completeLesson() {

      const lesson =
        htmlLessons[currentLessonIndex];


      if (
        !completedLessons.includes(
          lesson.id
        )
      ) {

        completedLessons.push(
          lesson.id
        );

        localStorage.setItem(
          "htmlCompletedLessons",
          JSON.stringify(
            completedLessons
          )
        );

      }


      updateCompletion();

    }


    /* =========================================================
       UPDATE COMPLETION
    ========================================================= */

    function updateCompletion() {

      const lesson =
        htmlLessons[currentLessonIndex];

      const completed =
        completedLessons.includes(
          lesson.id
        );


      if (completed) {

        completeLessonBtn.textContent =
          "✓ Lesson Completed";

        completionMessage.textContent =
          "🎉 Great! This lesson has been completed.";

      } else {

        completeLessonBtn.textContent =
          "✓ Mark Lesson as Complete";

        completionMessage.textContent =
          "";

      }

    }


    /* =========================================================
       NAVIGATION
    ========================================================= */

    function updateNavigation() {

      const total =
        htmlLessons.length;

      const current =
        currentLessonIndex + 1;


      lessonCounter.textContent =
        `Lesson ${current} of ${total}`;


      const percentage =
        (current / total) * 100;


      lessonProgressBar.style.width =
        `${percentage}%`;


      previousLesson.disabled =
        currentLessonIndex === 0;


      nextLesson.disabled =
        currentLessonIndex === total - 1;

    }


    /* =========================================================
       PREVIOUS LESSON
    ========================================================= */

    function goPrevious() {

      if (
        currentLessonIndex > 0
      ) {

        loadLesson(
          currentLessonIndex - 1
        );

      }

    }


    /* =========================================================
       NEXT LESSON
    ========================================================= */

    function goNext() {

      if (
        currentLessonIndex <
        htmlLessons.length - 1
      ) {

        loadLesson(
          currentLessonIndex + 1
        );

      }

    }


    /* =========================================================
       SIDEBAR LESSON LINKS
    ========================================================= */

    function setupLessonLinks() {

      document.querySelectorAll(".lesson-link").forEach(link => {

        link.addEventListener("click", function (event) {

          event.preventDefault();

          event.stopPropagation();

          const lessonId = this.dataset.lesson;

          const index = getLessonIndexById(lessonId);

          if (index === -1) {

            console.warn(
              "Lesson not found:",
              lessonId
            );

            return;
          }

          /* Load selected lesson */

          loadLesson(index);


          /* Active lesson */

          document
            .querySelectorAll(".lesson-link")
            .forEach(item => {

              item.classList.remove("active");

            });

          this.classList.add("active");


          setActiveCourseTopic(this);

          if (window.matchMedia("(max-width: 760px)").matches) {
            const sidebar = document.getElementById("courseSidebar");
            const layout = document.querySelector(".html-course-layout");
            const menu = document.getElementById("mobileCourseMenu");
            sidebar?.classList.remove("mobile-open");
            layout?.classList.remove("topics-open");
            menu?.setAttribute("aria-expanded", "false");
          }

        });

      });

    }

    /* =========================================================
       TOPIC DROPDOWNS
    ========================================================= */

    function setupTopicDropdowns() {

      document
        .querySelectorAll(".topic-group")
        .forEach(group => {

          const dropdown =
            group.querySelector(
              ".topic-dropdown"
            );

          const submenu =
            group.querySelector(
              ".topic-submenu"
            );

          if (!dropdown || !submenu) {
            return;
          }


          dropdown.addEventListener(
            "click",
            function (event) {

              event.preventDefault();

              event.stopPropagation();


              /* Close other dropdowns */

              document
                .querySelectorAll(".topic-group")
                .forEach(otherGroup => {

                  if (
                    otherGroup !== group
                  ) {

                    otherGroup
                      .classList
                      .remove("open");


                    const otherMenu =
                      otherGroup.querySelector(
                        ".topic-submenu"
                      );

                    if (otherMenu) {

                      otherMenu
                        .classList
                        .remove("open");

                    }

                  }

                });


              /* Toggle current dropdown */

              const isOpen =
                group.classList.contains(
                  "open"
                );


              if (isOpen) {

                group
                  .classList
                  .remove("open");

                submenu
                  .classList
                  .remove("open");


              } else {

                group
                  .classList
                  .add("open");

                submenu
                  .classList
                  .add("open");

              }

            }
          );

        });

    }


    /* =========================================================
       ACTIVE LESSON FROM URL
    ========================================================= */

    function loadLessonFromURL() {

      const params =
        new URLSearchParams(
          window.location.search
        );

      const lessonId =
        params.get("lesson");


      if (lessonId) {

        const index =
          getLessonIndexById(
            lessonId
          );

        if (index !== -1) {

          loadLesson(index);

          return;

        }

      }


      loadLesson(0);

    }


    /* =========================================================
       EVENT LISTENERS
    ========================================================= */

    if (runCodeBtn && !document.documentElement.hasAttribute("data-dynamic-course")) {

      runCodeBtn.addEventListener(
        "click",
        runCode
      );

    }


    if (copyEditorCode) {

      copyEditorCode.addEventListener(
        "click",
        copyEditor
      );

    }


    if (resetEditorCode) {

      resetEditorCode.addEventListener(
        "click",
        resetEditor
      );

    }


    if (openOutputBtn) {

      openOutputBtn.addEventListener(
        "click",
        openOutput
      );

    }


    if (completeLessonBtn) {

      completeLessonBtn.addEventListener(
        "click",
        completeLesson
      );

    }


    if (checkQuizBtn) {

      checkQuizBtn.addEventListener(
        "click",
        checkQuiz
      );

    }


    if (previousLesson) {

      previousLesson.addEventListener(
        "click",
        goPrevious
      );

    }


    if (nextLesson) {

      nextLesson.addEventListener(
        "click",
        goNext
      );

    }


    /* =========================================================
       MOBILE COURSE SIDEBAR
    ========================================================= */

    function setupMobileCourseSidebar() {

      const menuButton =
        document.getElementById(
          "mobileCourseMenu"
        );

      const sidebar =
        document.getElementById(
          "courseSidebar"
        );


      if (!menuButton || !sidebar) {
        return;
      }


      /* -----------------------------------------
         OPEN SIDEBAR
      ----------------------------------------- */

      menuButton.addEventListener(
        "click",
        function () {
          sidebar.classList.add("mobile-open");
          document.querySelector(".html-course-layout").classList.add("topics-open");
          menuButton.setAttribute("aria-expanded", "true");
        }
      );


    }

    /* =========================================================
       START COURSE
    ========================================================= */

    setupMobileCourseSidebar();

    setupLessonLinks();

    setupTopicDropdowns();

    loadLessonFromURL();




  })();

}

if (document.documentElement.dataset.course === "css") {
  (async function () {

    const courseKind = "css";
    const htmlLessons = await loadWTechCourseData("css");

    let current = 0; const $ = id => document.getElementById(id); const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    function load(i) { if (i < 0 || i >= htmlLessons.length) return; current = i; const l = htmlLessons[i]; $('lessonTitle').textContent = l.title; $('lessonSubtitle').textContent = l.subtitle; $('lessonHeading').textContent = l.title; $('lessonDifficulty').textContent = l.difficulty; $('lessonDuration').textContent = l.duration; $('lessonNumber').textContent = '📘 Lesson ' + (i + 1); $('learningPoints').innerHTML = l.learningPoints.map(x => '<li>' + esc(x) + '</li>').join(''); $('lessonIntroduction').innerHTML = l.introduction || ('<p>' + esc(l.subtitle) + '</p>'); $('lessonSyntaxCode').textContent = stripCourseDoctype(l.syntax); $('lessonExplanationText').innerHTML = (l.explanation || ('<p>' + esc(l.subtitle) + '</p>')) + (l.practiceTask && !/Practice task/i.test(l.explanation || '') ? '<div class="lesson-practice-task"><strong>Practice task:</strong> ' + esc(l.practiceTask) + '</div>' : ''); $('examplesContainer').innerHTML = (Array.isArray(l.examples) ? l.examples : []).map(ex => '<div class="code-example"><strong>' + esc(ex.title || l.title) + '</strong><pre>' + esc(ex.code || '') + '</pre></div>').join(''); $('codeEditor').value = localStorage.getItem(`wtech-editor-draft:${courseKind}:${l.title}`) ?? l.tryCode; $('mistakesList').innerHTML = l.mistakes.map(x => '<li>' + esc(x) + '</li>').join(''); $('importantPointsList').innerHTML = l.important.map(x => '<li>' + esc(x) + '</li>').join(''); renderWTechQuiz(l, htmlLessons); $('lessonCounter').textContent = 'Lesson ' + (i + 1) + ' of ' + htmlLessons.length; $('lessonProgressBar').style.width = ((i + 1) / htmlLessons.length * 100) + '%'; $('previousLesson').disabled = i === 0; $('nextLesson').disabled = i === htmlLessons.length - 1; document.querySelectorAll('.lesson-link').forEach((a, n) => { if (n === i) setActiveCourseTopic(a); else { a.classList.remove('active'); a.removeAttribute('aria-current'); } }); $('completionMessage').textContent = JSON.parse(localStorage.getItem(courseKind + 'Done') || '[]').includes(l.id) ? '✓ Lesson completed' : ''; runCode(); }
    function runCode() { const c = $('codeEditor').value; const out = $('codeOutput'); if (courseKind === 'css') { out.srcdoc = '<!doctype html><html><head><style>body{font:16px system-ui;padding:2rem}' + c + '</style></head><body><div class="card example"><h1>CSS Preview</h1><p>Try styling this card.</p><button class="button">Example button</button></div></body></html>'; return; } }
    document.querySelectorAll('.lesson-link').forEach((a, i) => a.addEventListener('click', e => { e.preventDefault(); load(i); setActiveCourseTopic(a); })); $('mobileCourseMenu').addEventListener('click', () => { $('courseSidebar').classList.add('mobile-open'); document.querySelector('.html-course-layout').classList.add('topics-open'); $('mobileCourseMenu').setAttribute('aria-expanded', 'true'); }); $('runCodeBtn').addEventListener('click', runCode); $('resetEditorCode').addEventListener('click', () => { localStorage.removeItem(`wtech-editor-draft:${courseKind}:${htmlLessons[current].title}`); $('codeEditor').value = htmlLessons[current].tryCode; runCode(); }); $('copyEditorCode').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('codeEditor').value); $('copyEditorCode').textContent = '✓ Copied!'; setTimeout(() => $('copyEditorCode').textContent = '📋 Copy', 1200) } catch { $('copyEditorCode').textContent = 'Select and copy the code'; } }); $('openOutputBtn').addEventListener('click', () => { const w = window.open('', '_blank'); if (w) { w.document.write($('codeOutput').srcdoc); w.document.close(); } }); $('checkQuizBtn').addEventListener('click', () => checkWTechQuiz(htmlLessons[current], htmlLessons)); $('completeLessonBtn').addEventListener('click', () => { const done = JSON.parse(localStorage.getItem(courseKind + 'Done') || '[]'); if (!done.includes(htmlLessons[current].id)) done.push(htmlLessons[current].id); localStorage.setItem(courseKind + 'Done', JSON.stringify(done)); $('completionMessage').textContent = '✓ Lesson completed'; }); $('previousLesson').addEventListener('click', () => load(current - 1)); $('nextLesson').addEventListener('click', () => load(current + 1)); load(0);

  })();

}

if (document.documentElement.dataset.course === "javascript") {
  (async function () {

    const courseKind = "javascript";
    const htmlLessons = await loadWTechCourseData("javascript");

    let current = 0; const $ = id => document.getElementById(id); const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    function load(i) { if (i < 0 || i >= htmlLessons.length) return; current = i; const l = htmlLessons[i]; $('lessonTitle').textContent = l.title; $('lessonSubtitle').textContent = l.subtitle; $('lessonHeading').textContent = l.title; $('lessonDifficulty').textContent = l.difficulty; $('lessonDuration').textContent = l.duration; $('lessonNumber').textContent = '📘 Lesson ' + (i + 1); $('learningPoints').innerHTML = l.learningPoints.map(x => '<li>' + esc(x) + '</li>').join(''); $('lessonIntroduction').innerHTML = l.introduction || ('<p>' + esc(l.subtitle) + '</p>'); $('lessonSyntaxCode').textContent = stripCourseDoctype(l.syntax); $('lessonExplanationText').innerHTML = (l.explanation || ('<p>' + esc(l.subtitle) + '</p>')) + (l.practiceTask && !/Practice task/i.test(l.explanation || '') ? '<div class="lesson-practice-task"><strong>Practice task:</strong> ' + esc(l.practiceTask) + '</div>' : ''); $('examplesContainer').innerHTML = (Array.isArray(l.examples) ? l.examples : []).map(ex => '<div class="code-example"><strong>' + esc(ex.title || l.title) + '</strong><pre>' + esc(ex.code || '') + '</pre></div>').join(''); $('codeEditor').value = localStorage.getItem(`wtech-editor-draft:${courseKind}:${l.title}`) ?? l.tryCode; $('mistakesList').innerHTML = l.mistakes.map(x => '<li>' + esc(x) + '</li>').join(''); $('importantPointsList').innerHTML = l.important.map(x => '<li>' + esc(x) + '</li>').join(''); renderWTechQuiz(l, htmlLessons); $('lessonCounter').textContent = 'Lesson ' + (i + 1) + ' of ' + htmlLessons.length; $('lessonProgressBar').style.width = ((i + 1) / htmlLessons.length * 100) + '%'; $('previousLesson').disabled = i === 0; $('nextLesson').disabled = i === htmlLessons.length - 1; document.querySelectorAll('.lesson-link').forEach((a, n) => { if (n === i) setActiveCourseTopic(a); else { a.classList.remove('active'); a.removeAttribute('aria-current'); } }); $('completionMessage').textContent = JSON.parse(localStorage.getItem(courseKind + 'Done') || '[]').includes(l.id) ? '✓ Lesson completed' : ''; runCode(); }
    function runCode() { const c = $('codeEditor').value; const out = $('codeOutput'); if (courseKind === 'javascript') { const safe = c.replace(/<\/script/gi, '<\\/script'); out.srcdoc = '<!doctype html><html><body><h1 id="title">JavaScript Preview</h1><button id="button">Click me</button><pre id="output"></pre><script>const originalLog=console.log; console.log=(...v)=>{document.getElementById("output").textContent+=v.join(" ")+"\n";originalLog(...v);};' + safe + '<\/script></body></html>'; return; } }
    document.querySelectorAll('.lesson-link').forEach((a, i) => a.addEventListener('click', e => { e.preventDefault(); load(i); setActiveCourseTopic(a); })); $('mobileCourseMenu').addEventListener('click', () => { $('courseSidebar').classList.add('mobile-open'); document.querySelector('.html-course-layout').classList.add('topics-open'); $('mobileCourseMenu').setAttribute('aria-expanded', 'true'); }); $('runCodeBtn').addEventListener('click', runCode); $('resetEditorCode').addEventListener('click', () => { localStorage.removeItem(`wtech-editor-draft:${courseKind}:${htmlLessons[current].title}`); $('codeEditor').value = htmlLessons[current].tryCode; runCode(); }); $('copyEditorCode').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('codeEditor').value); $('copyEditorCode').textContent = '✓ Copied!'; setTimeout(() => $('copyEditorCode').textContent = '📋 Copy', 1200) } catch { $('copyEditorCode').textContent = 'Select and copy the code'; } }); $('openOutputBtn').addEventListener('click', () => { const w = window.open('', '_blank'); if (w) { w.document.write($('codeOutput').srcdoc); w.document.close(); } }); $('checkQuizBtn').addEventListener('click', () => checkWTechQuiz(htmlLessons[current], htmlLessons)); $('completeLessonBtn').addEventListener('click', () => { const done = JSON.parse(localStorage.getItem(courseKind + 'Done') || '[]'); if (!done.includes(htmlLessons[current].id)) done.push(htmlLessons[current].id); localStorage.setItem(courseKind + 'Done', JSON.stringify(done)); $('completionMessage').textContent = '✓ Lesson completed'; }); $('previousLesson').addEventListener('click', () => load(current - 1)); $('nextLesson').addEventListener('click', () => load(current + 1)); load(0);

  })();

}

if (document.documentElement.dataset.course === "python") {
  (async function () {

    const courseKind = "python";
    const htmlLessons = await loadWTechCourseData("python");

    let current = 0; const $ = id => document.getElementById(id); const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    function load(i) { if (i < 0 || i >= htmlLessons.length) return; current = i; const l = htmlLessons[i]; $('lessonTitle').textContent = l.title; $('lessonSubtitle').textContent = l.subtitle; $('lessonHeading').textContent = l.title; $('lessonDifficulty').textContent = l.difficulty; $('lessonDuration').textContent = l.duration; $('lessonNumber').textContent = '📘 Lesson ' + (i + 1); $('learningPoints').innerHTML = l.learningPoints.map(x => '<li>' + esc(x) + '</li>').join(''); $('lessonIntroduction').innerHTML = l.introduction || ('<p>' + esc(l.subtitle) + '</p>'); $('lessonSyntaxCode').textContent = l.syntax; $('lessonExplanationText').innerHTML = (l.explanation || ('<p>' + esc(l.subtitle) + '</p>')) + (l.practiceTask && !/Practice task/i.test(l.explanation || '') ? '<div class="lesson-practice-task"><strong>Practice task:</strong> ' + esc(l.practiceTask) + '</div>' : ''); $('examplesContainer').innerHTML = (Array.isArray(l.examples) ? l.examples : []).map(ex => '<div class="code-example"><strong>' + esc(ex.title || l.title) + '</strong><pre>' + esc(ex.code || '') + '</pre></div>').join(''); $('codeEditor').value = localStorage.getItem(`wtech-editor-draft:${courseKind}:${l.title}`) ?? l.tryCode; $('mistakesList').innerHTML = l.mistakes.map(x => '<li>' + esc(x) + '</li>').join(''); $('importantPointsList').innerHTML = l.important.map(x => '<li>' + esc(x) + '</li>').join(''); renderWTechQuiz(l, htmlLessons); $('lessonCounter').textContent = 'Lesson ' + (i + 1) + ' of ' + htmlLessons.length; $('lessonProgressBar').style.width = ((i + 1) / htmlLessons.length * 100) + '%'; $('previousLesson').disabled = i === 0; $('nextLesson').disabled = i === htmlLessons.length - 1; document.querySelectorAll('.lesson-link').forEach((a, n) => { if (n === i) setActiveCourseTopic(a); else { a.classList.remove('active'); a.removeAttribute('aria-current'); } }); $('completionMessage').textContent = JSON.parse(localStorage.getItem(courseKind + 'Done') || '[]').includes(l.id) ? '✓ Lesson completed' : ''; runCode(); }
    function runCode() { const c = $('codeEditor').value; const out = $('codeOutput'); out.srcdoc = '<!doctype html><html><body style="font:16px system-ui;padding:1rem"><h3>Code preview</h3><p>This page cannot execute ' + courseKind + ' source. Copy it into a ' + courseKind + ' runtime to run it.</p><pre id="source" style="white-space:pre-wrap;background:#111;color:#eee;padding:1rem;border-radius:8px"></pre><script>document.getElementById("source").textContent=' + JSON.stringify(c) + '<\/script></body></html>'; }
    document.querySelectorAll('.lesson-link').forEach((a, i) => a.addEventListener('click', e => { e.preventDefault(); load(i); setActiveCourseTopic(a); })); $('mobileCourseMenu').addEventListener('click', () => { $('courseSidebar').classList.add('mobile-open'); document.querySelector('.html-course-layout').classList.add('topics-open'); $('mobileCourseMenu').setAttribute('aria-expanded', 'true'); }); $('runCodeBtn').addEventListener('click', runCode); $('resetEditorCode').addEventListener('click', () => { localStorage.removeItem(`wtech-editor-draft:${courseKind}:${htmlLessons[current].title}`); $('codeEditor').value = htmlLessons[current].tryCode; runCode(); }); $('copyEditorCode').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('codeEditor').value); $('copyEditorCode').textContent = '✓ Copied!'; setTimeout(() => $('copyEditorCode').textContent = '📋 Copy', 1200) } catch { $('copyEditorCode').textContent = 'Select and copy the code'; } }); $('openOutputBtn').addEventListener('click', () => { const w = window.open('', '_blank'); if (w) { w.document.write($('codeOutput').srcdoc); w.document.close(); } }); $('checkQuizBtn').addEventListener('click', () => checkWTechQuiz(htmlLessons[current], htmlLessons)); $('completeLessonBtn').addEventListener('click', () => { const done = JSON.parse(localStorage.getItem(courseKind + 'Done') || '[]'); if (!done.includes(htmlLessons[current].id)) done.push(htmlLessons[current].id); localStorage.setItem(courseKind + 'Done', JSON.stringify(done)); $('completionMessage').textContent = '✓ Lesson completed'; }); $('previousLesson').addEventListener('click', () => load(current - 1)); $('nextLesson').addEventListener('click', () => load(current + 1)); load(0);

  })();

}

if (document.documentElement.dataset.course === "java") {
  (async function () {

    const courseKind = "java";
    const htmlLessons = await loadWTechCourseData("java");

    let current = 0; const $ = id => document.getElementById(id); const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    function load(i) { if (i < 0 || i >= htmlLessons.length) return; current = i; const l = htmlLessons[i]; $('lessonTitle').textContent = l.title; $('lessonSubtitle').textContent = l.subtitle; $('lessonHeading').textContent = l.title; $('lessonDifficulty').textContent = l.difficulty; $('lessonDuration').textContent = l.duration; $('lessonNumber').textContent = '📘 Lesson ' + (i + 1); $('learningPoints').innerHTML = l.learningPoints.map(x => '<li>' + esc(x) + '</li>').join(''); $('lessonIntroduction').innerHTML = l.introduction || ('<p>' + esc(l.subtitle) + '</p>'); $('lessonSyntaxCode').textContent = l.syntax; $('lessonExplanationText').innerHTML = (l.explanation || ('<p>' + esc(l.subtitle) + '</p>')) + (l.practiceTask && !/Practice task/i.test(l.explanation || '') ? '<div class="lesson-practice-task"><strong>Practice task:</strong> ' + esc(l.practiceTask) + '</div>' : ''); $('examplesContainer').innerHTML = (Array.isArray(l.examples) ? l.examples : []).map(ex => '<div class="code-example"><strong>' + esc(ex.title || l.title) + '</strong><pre>' + esc(ex.code || '') + '</pre></div>').join(''); $('codeEditor').value = localStorage.getItem(`wtech-editor-draft:${courseKind}:${l.title}`) ?? l.tryCode; $('mistakesList').innerHTML = l.mistakes.map(x => '<li>' + esc(x) + '</li>').join(''); $('importantPointsList').innerHTML = l.important.map(x => '<li>' + esc(x) + '</li>').join(''); renderWTechQuiz(l, htmlLessons); $('lessonCounter').textContent = 'Lesson ' + (i + 1) + ' of ' + htmlLessons.length; $('lessonProgressBar').style.width = ((i + 1) / htmlLessons.length * 100) + '%'; $('previousLesson').disabled = i === 0; $('nextLesson').disabled = i === htmlLessons.length - 1; document.querySelectorAll('.lesson-link').forEach((a, n) => { if (n === i) setActiveCourseTopic(a); else { a.classList.remove('active'); a.removeAttribute('aria-current'); } }); $('completionMessage').textContent = JSON.parse(localStorage.getItem(courseKind + 'Done') || '[]').includes(l.id) ? '✓ Lesson completed' : ''; runCode(); }
    function runCode() { const c = $('codeEditor').value; const out = $('codeOutput'); out.srcdoc = '<!doctype html><html><body style="font:16px system-ui;padding:1rem"><h3>Code preview</h3><p>This page cannot execute ' + courseKind + ' source. Copy it into a ' + courseKind + ' runtime to run it.</p><pre id="source" style="white-space:pre-wrap;background:#111;color:#eee;padding:1rem;border-radius:8px"></pre><script>document.getElementById("source").textContent=' + JSON.stringify(c) + '<\/script></body></html>'; }
    document.querySelectorAll('.lesson-link').forEach((a, i) => a.addEventListener('click', e => { e.preventDefault(); load(i); setActiveCourseTopic(a); })); $('mobileCourseMenu').addEventListener('click', () => { $('courseSidebar').classList.add('mobile-open'); document.querySelector('.html-course-layout').classList.add('topics-open'); $('mobileCourseMenu').setAttribute('aria-expanded', 'true'); }); $('runCodeBtn').addEventListener('click', runCode); $('resetEditorCode').addEventListener('click', () => { localStorage.removeItem(`wtech-editor-draft:${courseKind}:${htmlLessons[current].title}`); $('codeEditor').value = htmlLessons[current].tryCode; runCode(); }); $('copyEditorCode').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('codeEditor').value); $('copyEditorCode').textContent = '✓ Copied!'; setTimeout(() => $('copyEditorCode').textContent = '📋 Copy', 1200) } catch { $('copyEditorCode').textContent = 'Select and copy the code'; } }); $('openOutputBtn').addEventListener('click', () => { const w = window.open('', '_blank'); if (w) { w.document.write($('codeOutput').srcdoc); w.document.close(); } }); $('checkQuizBtn').addEventListener('click', () => checkWTechQuiz(htmlLessons[current], htmlLessons)); $('completeLessonBtn').addEventListener('click', () => { const done = JSON.parse(localStorage.getItem(courseKind + 'Done') || '[]'); if (!done.includes(htmlLessons[current].id)) done.push(htmlLessons[current].id); localStorage.setItem(courseKind + 'Done', JSON.stringify(done)); $('completionMessage').textContent = '✓ Lesson completed'; }); $('previousLesson').addEventListener('click', () => load(current - 1)); $('nextLesson').addEventListener('click', () => load(current + 1)); load(0);

  })();

}

if (document.documentElement.dataset.course === "advanced-web") {
  (async function () {

    const courseKind = "advanced-web";
    const htmlLessons = await loadWTechCourseData("advanced-web");
    let current = 0; const $ = id => document.getElementById(id); const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    function load(i) { if (i < 0 || i >= htmlLessons.length) return; current = i; const l = htmlLessons[i]; $('lessonTitle').textContent = l.title; $('lessonSubtitle').textContent = l.subtitle; $('lessonHeading').textContent = l.title; $('lessonDifficulty').textContent = l.difficulty; $('lessonDuration').textContent = l.duration; $('lessonNumber').textContent = '📘 Lesson ' + (i + 1); $('learningPoints').innerHTML = l.learningPoints.map(x => '<li>' + esc(x) + '</li>').join(''); $('lessonIntroduction').innerHTML = l.introduction || ('<p>' + esc(l.subtitle) + '</p>'); $('lessonSyntaxCode').textContent = l.syntax; $('lessonExplanationText').innerHTML = (l.explanation || ('<p>' + esc(l.subtitle) + '</p>')) + (l.practiceTask && !/Practice task/i.test(l.explanation || '') ? '<div class="lesson-practice-task"><strong>Practice task:</strong> ' + esc(l.practiceTask) + '</div>' : ''); $('examplesContainer').innerHTML = (Array.isArray(l.examples) ? l.examples : []).map(ex => '<div class="code-example"><strong>' + esc(ex.title || l.title) + '</strong><pre>' + esc(ex.code || '') + '</pre></div>').join(''); $('codeEditor').value = localStorage.getItem(`wtech-editor-draft:${courseKind}:${l.title}`) ?? l.tryCode; $('mistakesList').innerHTML = l.mistakes.map(x => '<li>' + esc(x) + '</li>').join(''); $('importantPointsList').innerHTML = l.important.map(x => '<li>' + esc(x) + '</li>').join(''); renderWTechQuiz(l, htmlLessons); $('lessonCounter').textContent = 'Lesson ' + (i + 1) + ' of ' + htmlLessons.length; $('lessonProgressBar').style.width = ((i + 1) / htmlLessons.length * 100) + '%'; $('previousLesson').disabled = i === 0; $('nextLesson').disabled = i === htmlLessons.length - 1; document.querySelectorAll('.lesson-link').forEach((a, n) => { if (n === i) setActiveCourseTopic(a); else { a.classList.remove('active'); a.removeAttribute('aria-current'); } }); $('completionMessage').textContent = JSON.parse(localStorage.getItem(courseKind + 'Done') || '[]').includes(l.id) ? '✓ Lesson completed' : ''; runCode(); }
    function runCode() { const c = $('codeEditor').value; const out = $('codeOutput'); out.srcdoc = '<!doctype html><html><body style="font:16px system-ui;padding:1rem"><h3>Advanced code example</h3><p>This topic may need a project environment or server to execute. Review the example below.</p><pre id="source" style="white-space:pre-wrap;background:#111;color:#eee;padding:1rem;border-radius:8px"></pre><script>document.getElementById("source").textContent=' + JSON.stringify(c) + '<\/script></body></html>'; }
    document.querySelectorAll('.lesson-link').forEach((a, i) => a.addEventListener('click', e => { e.preventDefault(); load(i); setActiveCourseTopic(a); })); $('mobileCourseMenu').addEventListener('click', () => { $('courseSidebar').classList.add('mobile-open'); document.querySelector('.html-course-layout').classList.add('topics-open'); $('mobileCourseMenu').setAttribute('aria-expanded', 'true'); }); $('runCodeBtn').addEventListener('click', runCode); $('resetEditorCode').addEventListener('click', () => { localStorage.removeItem(`wtech-editor-draft:${courseKind}:${htmlLessons[current].title}`); $('codeEditor').value = htmlLessons[current].tryCode; runCode(); }); $('copyEditorCode').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('codeEditor').value); $('copyEditorCode').textContent = '✓ Copied!'; setTimeout(() => $('copyEditorCode').textContent = '📋 Copy', 1200) } catch { $('copyEditorCode').textContent = 'Select and copy the code'; } }); $('openOutputBtn').addEventListener('click', () => { const w = window.open('', '_blank'); if (w) { w.document.write($('codeOutput').srcdoc); w.document.close(); } }); $('checkQuizBtn').addEventListener('click', () => checkWTechQuiz(htmlLessons[current], htmlLessons)); $('completeLessonBtn').addEventListener('click', () => { const done = JSON.parse(localStorage.getItem(courseKind + 'Done') || '[]'); if (!done.includes(htmlLessons[current].id)) done.push(htmlLessons[current].id); localStorage.setItem(courseKind + 'Done', JSON.stringify(done)); $('completionMessage').textContent = '✓ Lesson completed'; }); $('previousLesson').addEventListener('click', () => load(current - 1)); $('nextLesson').addEventListener('click', () => load(current + 1)); load(0);

  })();

}



/* =========================================================
   W.TECH WASIM — GENERIC COURSE ENGINE
   Used only by course pages that do not have a dedicated
   course implementation above. Existing design is untouched.
========================================================= */
(function () {
  const root = document.documentElement;
  const course = root.dataset.course;
  const supported = ['backend', 'csharp', 'c', 'cpp', 'django', 'excel', 'php'];
  if (!supported.includes(course)) return;

  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  const config = {
    backend: {
      name: 'Backend Development', language: 'Backend',
      topics: {
        'How Web Backends Work': 'A backend receives requests, applies application rules, talks to data stores, and returns a response.',
        'APIs and HTTP': 'HTTP APIs expose resources through predictable methods such as GET, POST, PUT/PATCH, and DELETE.',
        'Data and Persistence': 'Persistent data belongs in a database or other durable store, not only in process memory.',
        'Authentication and Validation': 'Authentication identifies a user; validation checks whether incoming data is acceptable before business logic runs.',
        'Testing and Deployment': 'Automated tests and repeatable deployments make backend changes safer to release.'
      },
      code: {
        'How Web Backends Work': `// Request flow\nclient → route → controller → service → database → response`,
        'APIs and HTTP': `GET /api/users/42\nPOST /api/users\nContent-Type: application/json`,
        'Data and Persistence': `const user = await db.users.findById(42);\nawait db.users.update(42, {name: 'Wasim'});`,
        'Authentication and Validation': `if (!request.user) return response.status(401).json({error: 'Unauthorized'});\nif (!email.includes('@')) return response.status(400).json({error: 'Invalid email'});`,
        'Testing and Deployment': `test('GET /api/users returns 200', async () => {\n  const response = await request.get('/api/users');\n  expect(response.status).toBe(200);\n});`
      }
    },
    csharp: {
      name: 'C#', language: 'C#',
      topics: {
        'Program Basics': 'A C# program starts from an entry point and executes statements in a strongly typed environment.',
        'Types and Variables': 'C# variables have explicit or inferred types, and the compiler checks type usage before execution.',
        'Conditions and Loops': 'if/else, switch, for, while, and foreach control which statements execute and how often.',
        'Methods': 'Methods package reusable behavior with parameters and a return type.',
        'Classes and Objects': 'Classes define data and behavior; objects are runtime instances of those classes.'
      },
      code: {
        'Program Basics': `using System;\n\nclass Program {\n    static void Main() {\n        Console.WriteLine("Hello, W.Tech Wasim");\n    }\n}`,
        'Types and Variables': `int age = 20;\ndouble price = 99.50;\nstring name = "Wasim";\nbool active = true;`,
        'Conditions and Loops': `for (int i = 1; i <= 5; i++) {\n    if (i % 2 == 0) Console.WriteLine(i);\n}`,
        'Methods': `static int Add(int a, int b) {\n    return a + b;\n}\nConsole.WriteLine(Add(5, 7));`,
        'Classes and Objects': `class User {\n    public string Name { get; set; }\n}\nvar user = new User { Name = "Wasim" };`
      }
    },
    c: {
      name: 'C', language: 'C',
      topics: {
        'Program Structure': 'C programs are compiled from source code and commonly begin execution in main().',
        'Variables and Types': 'C uses explicit primitive types such as int, char, float, and double.',
        'Conditions and Loops': 'Conditions and loops control branching and repetition in a C program.',
        'Functions': 'Functions divide a program into reusable units and can receive parameters and return values.',
        'Arrays and Pointers': 'Arrays store contiguous values; pointers store addresses and enable direct memory access.'
      },
      code: {
        'Program Structure': `#include <stdio.h>\n\nint main(void) {\n    printf("Hello, W.Tech Wasim\\n");\n    return 0;\n}`,
        'Variables and Types': `int age = 20;\nfloat price = 99.5f;\nchar grade = 'A';`,
        'Conditions and Loops': `for (int i = 1; i <= 5; i++) {\n    if (i % 2 == 0) printf("%d\\n", i);\n}`,
        'Functions': `int add(int a, int b) {\n    return a + b;\n}\n// add(5, 7) returns 12`,
        'Arrays and Pointers': `int numbers[] = {10, 20, 30};\nint *p = numbers;\nprintf("%d", *p);`
      }
    },
    cpp: {
      name: 'C++', language: 'C++',
      topics: {
        'Program Basics': 'C++ programs use a compiled entry point and support procedural, object-oriented, and generic programming.',
        'Types and Variables': 'C++ provides primitive types, references, const values, and type inference with auto.',
        'Control Flow': 'if, switch, for, while, and range-based loops control program execution.',
        'Functions': 'Functions can return values, accept references, and be overloaded with different parameter lists.',
        'Classes and Objects': 'Classes bundle state and behavior and can expose public interfaces while hiding implementation details.'
      },
      code: {
        'Program Basics': `#include <iostream>\nint main() {\n    std::cout << "Hello, W.Tech Wasim\\n";\n}`,
        'Types and Variables': `int age = 20;\nconst double price = 99.5;\nauto name = std::string("Wasim");`,
        'Control Flow': `for (int i = 1; i <= 5; ++i) {\n    if (i % 2 == 0) std::cout << i << "\\n";\n}`,
        'Functions': `int add(int a, int b) { return a + b; }\n// add(5, 7) -> 12`,
        'Classes and Objects': `class User {\npublic:\n    std::string name;\n};\nUser user{"Wasim"};`
      }
    },
    django: {
      name: 'Django', language: 'Python/Django',
      topics: {
        'Project Setup': 'A Django project contains settings, URL configuration, applications, and a development server.',
        'Models and Migrations': 'Models describe database records; migrations turn model changes into database schema changes.',
        'Views and URLs': 'URL patterns map requests to view functions or classes that produce responses.',
        'Templates': 'Django templates render dynamic values and reusable UI structures while keeping presentation separate from Python logic.',
        'Forms and Security': 'Forms validate input and Django provides protections such as CSRF tokens and escaped template output.'
      },
      code: {
        'Project Setup': `python -m venv .venv\npip install django\ndjango-admin startproject config .`,
        'Models and Migrations': `class Course(models.Model):\n    title = models.CharField(max_length=120)\n\n# python manage.py makemigrations\n# python manage.py migrate`,
        'Views and URLs': `def home(request):\n    return render(request, "home.html")\n\npath("", views.home, name="home")`,
        'Templates': `<h1>{{ course.title }}</h1>\n{% for lesson in lessons %}\n  <p>{{ lesson.title }}</p>\n{% endfor %}`,
        'Forms and Security': `class ContactForm(forms.Form):\n    email = forms.EmailField()\n\n# In the template:\n{% csrf_token %}`
      }
    },
    excel: {
      name: 'Excel', language: 'Excel',
      topics: {
        'Workbook and Cell Basics': 'A workbook contains worksheets, cells, ranges, rows, and columns. Good structure makes later formulas easier to maintain.',
        'Formulas and References': 'Formulas calculate values; relative, absolute, and mixed references control how formulas behave when copied.',
        'Useful Functions': 'Functions such as SUM, AVERAGE, IF, COUNTIF, and XLOOKUP automate common calculations.',
        'Sorting and Filtering': 'Sort changes display order; filters temporarily hide rows that do not match selected criteria.',
        'Charts and Data': 'Charts turn structured data into visual patterns; choose a chart type that matches the question being asked.'
      },
      code: {
        'Workbook and Cell Basics': `A1: Student\nB1: Score\nA2: Wasim\nB2: 95`,
        'Formulas and References': `=B2*$F$1\n=SUM(B2:B20)`,
        'Useful Functions': `=IF(B2>=40,"Pass","Fail")\n=COUNTIF(B2:B20,">=40")\n=XLOOKUP(E2,A2:A20,B2:B20)`,
        'Sorting and Filtering': `Data → Sort: Score → Largest to Smallest\nData → Filter: Score >= 40`,
        'Charts and Data': `Select A1:B10\nInsert → Column Chart\nAdd a clear title and axis labels.`
      }
    },
    php: {
      name: 'PHP', language: 'PHP',
      topics: {
        'PHP Basics': 'PHP executes on the server and can generate HTML or JSON responses from dynamic data.',
        'Variables and Data Types': 'PHP variables use the $ prefix and can contain strings, numbers, booleans, arrays, or objects.',
        'Conditions and Loops': 'if, elseif, else, switch, for, while, and foreach control PHP program flow.',
        'Functions': 'Functions make repeated logic reusable and can accept typed parameters and return values.',
        'Forms and Databases': 'Form data must be validated and escaped appropriately before it is stored or rendered; database queries should use parameters.'
      },
      code: {
        'PHP Basics': `<?php\necho "Hello, W.Tech Wasim";\n?>`,
        'Variables and Data Types': `$name = "Wasim";\n$age = 20;\n$active = true;`,
        'Conditions and Loops': `for ($i = 1; $i <= 5; $i++) {\n    if ($i % 2 === 0) echo $i;\n}`,
        'Functions': `function add(int $a, int $b): int {\n    return $a + $b;\n}`,
        'Forms and Databases': `$email = filter_input(INPUT_POST, 'email', FILTER_VALIDATE_EMAIL);\n$stmt = $pdo->prepare('SELECT id FROM users WHERE email = ?');\n$stmt->execute([$email]);`
      }
    },
  }[course];

  if (!config) return;

  const links = Array.from(document.querySelectorAll('.lesson-link'));
  if (!links.length || !$('lessonTitle')) return;

  const lessons = links.map((link, index) => {
    const title = link.textContent.trim();
    const id = link.dataset.lesson || ('lesson-' + (index + 1));
    link.dataset.lesson = id;
    const explanation = config.topics[title] || `${title} is an important ${config.name} topic. Learn the core idea, study the example, and practice it in a small project.`;
    const syntax = (config.code && config.code[title]) || defaultSnippet(config.language, title);
    return {
      id, title, subtitle: explanation,
      difficulty: index < 2 ? '🟢 Beginner' : index < 4 ? '🟡 Intermediate' : '🔴 Advanced',
      duration: index < 2 ? '⏱️ 10 min' : index < 4 ? '⏱️ 15 min' : '⏱️ 20 min',
      learningPoints: [
        `Understand ${title}`,
        'Read and explain the example',
        'Practice the concept in a small task',
        'Recognize common mistakes and safe practices'
      ],
      syntax, tryCode: syntax,
      mistakes: [
        `Do not use ${title} without understanding the input and expected output.`,
        'Change one part at a time so errors are easier to isolate.',
        'Validate input and handle failure cases instead of assuming success.'
      ],
      important: [
        explanation,
        'Keep the implementation small while learning.',
        'Test the normal case and at least one failure or edge case.'
      ],
      quiz: makeQuiz(title, explanation),
      explanation
    };
  });

  let current = 0;
  const storageKey = `wtech-${course}-completed`;

  function defaultSnippet(language, title) {
    const safe = title.replace(/[^A-Za-z0-9 ]/g, '').trim() || 'Topic';
    if (language === 'Excel') return `=IF(B2>=40,"Pass","Fail")\n\n// Practice: adapt this formula to ${safe}`;
    if (language === 'PHP') return `<?php\nfunction example() {\n    echo "${safe}";\n}\n?>`;
    if (language === 'C') return `#include <stdio.h>\nint main(void) {\n    printf("${safe}\\n");\n    return 0;\n}`;
    if (language === 'C++') return `#include <iostream>\nint main() {\n    std::cout << "${safe}";\n}`;
    if (language === 'C#') return `using System;\nConsole.WriteLine("${safe}");`;
    if (language === 'Python/Django') return `def example(request):\n    return render(request, "example.html")\n\n# Topic: ${safe}`;
    return `// ${safe}\n// Read the explanation, adapt this example, and test it.`;
  }

  function makeQuiz(title, explanation) {
    return {
      question: `Which approach is best when learning ${title}?`,
      options: [
        `Understand the concept, adapt the example, and test it.`,
        'Copy code without checking what it does.',
        'Skip validation and error handling.',
        'Assume every environment behaves the same way.'
      ],
      answer: 0,
      explanation
    };
  }

  function closeMobileSidebar() {
    const sidebar = $('courseSidebar');
    const menu = $('mobileCourseMenu');
    const layout = document.querySelector('.html-course-layout');
    if (sidebar) sidebar.classList.remove('mobile-open');
    if (layout) layout.classList.remove('topics-open');
    if (menu) menu.setAttribute('aria-expanded', 'false');
  }

  function openMobileSidebar() {
    const sidebar = $('courseSidebar');
    const menu = $('mobileCourseMenu');
    const layout = document.querySelector('.html-course-layout');
    if (sidebar) sidebar.classList.add('mobile-open');
    if (layout) layout.classList.add('topics-open');
    if (menu) menu.setAttribute('aria-expanded', 'true');
  }

  function renderPreview(code) {
    const output = $('codeOutput');
    if (!output) return;
    const escapedCode = esc(code);
    if (config.language === 'Excel') {
      const cells = new Map();
      let maxRow = 1;
      let maxCol = 1;
      String(code).split(/\r?\n/).filter(Boolean).forEach((line, index) => {
        const match = line.match(/^\s*([A-Z]{1,3})(\d+)\s*:\s*(.*)$/i);
        const columnName = match ? match[1].toUpperCase() : 'A';
        const row = match ? Math.max(1, Number(match[2])) : index + 1;
        const column = [...columnName].reduce((value, char) => value * 26 + char.charCodeAt(0) - 64, 0);
        const value = match ? match[3] : line;
        cells.set(`${row}:${column}`, value);
        maxRow = Math.max(maxRow, row);
        maxCol = Math.max(maxCol, column);
      });
      maxRow = Math.min(Math.max(maxRow, 12), 24);
      maxCol = Math.min(Math.max(maxCol, 8), 12);
      const columnLabel = number => {
        let label = '';
        while (number) { number--; label = String.fromCharCode(65 + number % 26) + label; number = Math.floor(number / 26); }
        return label;
      };
      const headings = Array.from({ length: maxCol }, (_, index) => `<th>${columnLabel(index + 1)}</th>`).join('');
      const rows = Array.from({ length: maxRow }, (_, rowIndex) => {
        const rowNumber = rowIndex + 1;
        const cellsHtml = Array.from({ length: maxCol }, (_, colIndex) => {
          const value = cells.get(`${rowNumber}:${colIndex + 1}`) || '';
          return `<td>${esc(value)}</td>`;
        }).join('');
        return `<tr><th>${rowNumber}</th>${cellsHtml}</tr>`;
      }).join('');
      output.srcdoc = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>
              *{box-sizing:border-box}body{margin:0;background:#f3f6f4;color:#202124;font:13px "Segoe UI",Arial,sans-serif}
              .titlebar{height:42px;background:#217346;color:white;display:flex;align-items:center;gap:12px;padding:0 14px;font-weight:600}
              .appmark{display:grid;place-items:center;width:22px;height:24px;border-radius:3px;background:#fff;color:#217346;font-weight:800}
              .ribbon{min-height:38px;background:#fff;border-bottom:1px solid #d7ddd9;display:flex;align-items:center;gap:22px;padding:0 14px;color:#3c5547}
              .ribbon span:first-child{color:#217346;font-weight:700;border-bottom:2px solid #217346;padding:10px 0}
              .formula{height:34px;margin:10px 12px 7px;display:flex;align-items:center;border:1px solid #d3dad5;background:#fff;color:#56645b}
              .namebox{padding:0 12px;border-right:1px solid #d3dad5;font-weight:600}.fx{padding:0 12px;color:#217346;font-style:italic;font-weight:700}.formula-text{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
              .sheet{overflow:auto;margin:0 12px;background:#fff;border:1px solid #cfd7d1;max-height:330px}
              table{border-collapse:collapse;min-width:100%;width:max-content}th,td{height:27px;min-width:82px;padding:4px 8px;border:1px solid #e1e6e2;text-align:left;white-space:pre-wrap}
              thead th,tbody th{min-width:42px;background:#eef2ef;color:#56645b;text-align:center;font-weight:600}tbody tr:first-child td{font-weight:600}
              .tabs{height:36px;margin:0 12px;display:flex;align-items:end;gap:3px;border-bottom:1px solid #cfd7d1;color:#4e5f54}
              .tab{padding:8px 16px;background:#fff;border:1px solid #cfd7d1;border-bottom:2px solid #217346;border-radius:4px 4px 0 0;color:#217346;font-weight:600}
              .hint{margin:8px 14px 12px;color:#68766d;font-size:11px}
            </style></head><body><div class="titlebar"><span class="appmark">X</span>Excel Practice Workbook</div>
              <div class="ribbon"><span>Home</span><span>Insert</span><span>Formulas</span><span>Data</span><span>Review</span><span>View</span></div>
              <div class="formula"><span class="namebox">A1</span><span class="fx">fx</span><span class="formula-text">${esc(String(code).split(/\r?\n/)[0] || '')}</span></div>
              <div class="sheet"><table><thead><tr><th></th>${headings}</tr></thead><tbody>${rows}</tbody></table></div>
              <div class="tabs"><span class="tab">Sheet1</span>＋</div><p class="hint">Practice preview · Excel formulas are shown as entered; use Microsoft Excel to calculate them.</p></body></html>`;
    } else {
      output.srcdoc = `<!doctype html><html><body style="font:16px system-ui;padding:1rem"><h3>${esc(config.name)} — Code Preview</h3><p>This code is displayed safely for study. ${config.language} needs its appropriate runtime/editor to execute it.</p><pre style="white-space:pre-wrap;background:#111;color:#eee;padding:1rem;border-radius:8px">${escapedCode}</pre></body></html>`;
    }
  }

  function renderQuiz(lesson, allLessons) {
    const container = $('quizContainer');
    if (!container || !lesson) return;
    const questions = buildWTechLessonQuiz(lesson, allLessons);
    container.innerHTML = `<div class="quiz-five-intro"><strong>Lesson Quiz</strong><span>5 Questions · Answer every question</span></div>` + questions.map((quiz, qIndex) => `
            <div class="quiz-question-card" data-question-index="${qIndex}">
                <div class="quiz-question-meta"><span class="quiz-question-number">Question ${qIndex + 1} of 5</span><span class="quiz-question-type">Single Choice</span></div>
                <h3 class="quiz-question-text">${esc(quiz.question)}</h3>
                <div class="quiz-options-list" role="radiogroup" aria-label="Question ${qIndex + 1} answers">
                    ${quiz.options.map((option, i) => `<label class="quiz-option" data-option="${i}"><input type="radio" name="courseQuiz${qIndex}" value="${i}"><span class="quiz-option-letter">${['A', 'B', 'C', 'D'][i]}</span><span class="quiz-option-text">${esc(option)}</span><span class="quiz-option-check" aria-hidden="true">✓</span></label>`).join('')}
                </div>
            </div>`).join('');
    container.querySelectorAll('.quiz-option').forEach(option => option.addEventListener('click', () => {
      const group = option.closest('.quiz-question-card');
      group.querySelectorAll('.quiz-option').forEach(item => item.classList.remove('selected', 'correct', 'wrong'));
      option.classList.add('selected');
      const result = $('quizResult'); result.innerHTML = ''; result.className = 'quiz-result';
    }));
    $('quizResult').innerHTML = ''; $('quizResult').className = 'quiz-result';
    $('checkQuizBtn').textContent = 'Check Answers (5)';
  }

  function load(index, scroll = true) {
    if (index < 0 || index >= lessons.length) return;
    current = index;
    const lesson = lessons[index];
    $('lessonTitle').textContent = lesson.title;
    $('lessonSubtitle').textContent = lesson.subtitle;
    $('lessonHeading').textContent = lesson.title;
    $('lessonDifficulty').textContent = lesson.difficulty;
    $('lessonDuration').textContent = lesson.duration;
    $('lessonNumber').textContent = `📘 Lesson ${index + 1}`;
    $('learningPoints').innerHTML = lesson.learningPoints.map(x => `<li>${esc(x)}</li>`).join('');
    $('lessonIntroduction').innerHTML = lesson.introduction || `<p>${esc(lesson.subtitle)}</p><p>Read the example, change one part, and test the result in the appropriate environment.</p>`;
    $('lessonSyntaxCode').textContent = stripCourseDoctype(lesson.syntax);
    $('lessonExplanationText').innerHTML = (lesson.explanation || `<p>${esc(lesson.subtitle)}</p>`) + (lesson.practiceTask && !/Practice task/i.test(lesson.explanation || '') ? `<div class="lesson-practice-task"><strong>Practice task:</strong> ${esc(lesson.practiceTask)}</div>` : '');
    $('examplesContainer').innerHTML = (Array.isArray(lesson.examples) ? lesson.examples : []).map(example => `<div class="code-example"><pre><code>${esc(example.code || '')}</code></pre></div>`).join('');
    $('codeEditor').value = localStorage.getItem(`wtech-editor-draft:${course}:${lesson.title}`) ?? lesson.tryCode;
    $('mistakesList').innerHTML = lesson.mistakes.map(x => `<li>${esc(x)}</li>`).join('');
    $('importantPointsList').innerHTML = lesson.important.map(x => `<li>${esc(x)}</li>`).join('');
    renderQuiz(lesson, lessons);
    $('lessonCounter').textContent = `Lesson ${index + 1} of ${lessons.length}`;
    $('lessonProgressBar').style.width = `${((index + 1) / lessons.length) * 100}%`;
    $('previousLesson').disabled = index === 0;
    $('nextLesson').disabled = index === lessons.length - 1;
    const done = JSON.parse(localStorage.getItem(storageKey) || '[]');
    $('completionMessage').textContent = done.includes(lesson.id) ? '✓ Lesson completed' : '';
    links.forEach((link, i) => {
      const active = i === index;
      link.classList.toggle('active', active);
      link.setAttribute('aria-current', active ? 'page' : 'false');
    });
    renderPreview(lesson.tryCode);
    if (scroll) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  links.forEach((link, index) => link.addEventListener('click', event => {
    event.preventDefault();
    load(index);
    closeMobileSidebar();
  }));

  const menu = $('mobileCourseMenu');
  if (menu) menu.addEventListener('click', event => {
    event.stopPropagation();
    const open = menu.getAttribute('aria-expanded') === 'true';
    open ? closeMobileSidebar() : openMobileSidebar();
  });

  document.addEventListener('click', event => {
    const sidebar = $('courseSidebar');
    const button = $('mobileCourseMenu');
    if (!sidebar || !button) return;
    if (window.matchMedia('(max-width: 760px)').matches && !sidebar.contains(event.target) && !button.contains(event.target)) closeMobileSidebar();
  });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMobileSidebar(); });

  $('runCodeBtn').addEventListener('click', () => renderPreview($('codeEditor').value));
  $('resetEditorCode').addEventListener('click', () => { localStorage.removeItem(`wtech-editor-draft:${course}:${lessons[current].title}`); $('codeEditor').value = lessons[current].tryCode; renderPreview(lessons[current].tryCode); });
  $('copyEditorCode').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText($('codeEditor').value);
      $('copyEditorCode').textContent = '✓ Copied!';
      setTimeout(() => $('copyEditorCode').textContent = '📋 Copy', 1200);
    } catch {
      $('copyEditorCode').textContent = 'Select and copy the code';
    }
  });
  $('openOutputBtn').addEventListener('click', () => {
    const win = window.open('', '_blank');
    if (win) { win.document.write($('codeOutput').srcdoc); win.document.close(); }
  });
  $('checkQuizBtn').addEventListener('click', () => {
    const questions = buildWTechLessonQuiz(lessons[current], lessons);
    const result = $('quizResult');
    let unanswered = 0, score = 0;
    questions.forEach((quiz, qIndex) => {
      const card = $('quizContainer').querySelector(`[data-question-index="${qIndex}"]`);
      if (!card) return;
      card.querySelectorAll('.quiz-option').forEach(option => option.classList.remove('correct', 'wrong'));
      const selected = card.querySelector(`input[name="courseQuiz${qIndex}"]:checked`);
      if (!selected) { unanswered++; return; }
      const selectedIndex = Number(selected.value);
      const options = card.querySelectorAll('.quiz-option');
      options[quiz.answer]?.classList.add('correct');
      if (selectedIndex === Number(quiz.answer)) score++;
      else options[selectedIndex]?.classList.add('wrong');
    });
    if (unanswered) {
      result.className = 'quiz-result quiz-result-warning';
      result.innerHTML = `<span>⚠️</span><div><strong>${unanswered} question(s) unanswered</strong><small>Please answer all 5 questions, then click Check Answers.</small></div>`;
      return;
    }
    const passed = score === questions.length;
    result.className = `quiz-result ${passed ? 'quiz-result-correct' : 'quiz-result-wrong'}`;
    result.innerHTML = `<span class="quiz-result-icon">${passed ? '✓' : '📘'}</span><div><strong>Your score: ${score}/5</strong><small>${passed ? 'Excellent! You answered every question correctly.' : 'The correct answers are shown in green. Review the lesson and try again.'}</small></div>`;
  });
  $('completeLessonBtn').addEventListener('click', () => {
    const done = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (!done.includes(lessons[current].id)) done.push(lessons[current].id);
    localStorage.setItem(storageKey, JSON.stringify(done));
    $('completionMessage').textContent = `✓ Lesson completed (${done.length}/${lessons.length})`;
  });
  $('previousLesson').addEventListener('click', () => load(current - 1));
  $('nextLesson').addEventListener('click', () => load(current + 1));

  load(0, false);
})();

/* ============================================================================
   MERGED MODULE 1: EXPANDED COURSE CONTENT & LESSON ENGINE
   Source: advanced-courses.js
   Purpose: Provides expanded lesson data and course-specific lesson rendering.
   This section is intentionally appended after the existing script so its
   execution order remains the same as when advanced-courses.js was loaded
   separately after script.js.
============================================================================ */

/* W.Tech Wasim — Expanded course curriculum (15 courses) */


(async function () {
  const course = document.documentElement.dataset.course;
  if (!course || !document.getElementById('lessonContent')) return;
  const data = await loadWTechCourseData(course);
  if (!data) return;
  const $ = id => document.getElementById(id);
  const linksWrap = document.querySelector('.topic-submenu');
  // The HTML page's old sidebar has 91 labels, but the current HTML course
  // dataset has 35 complete lessons. Do not turn the remaining stale labels
  // into generic filler lessons; the JSON curriculum is the source of truth.
  const originalTopicLinks = course === 'html' ? [] : Array.from(document.querySelectorAll('.lesson-link')).map(link => ({
    id: link.dataset.lesson,
    title: link.textContent.trim()
  })).filter(link => link.id && link.title);
  const sidebarTitle = document.querySelector('.sidebar-title');
  const badge = document.querySelector('.lesson-badge');
  const courseNames = { html: 'HTML', css: 'CSS', javascript: 'JavaScript', python: 'Python', java: 'Java', 'advanced-web': 'Advanced Web', php: 'PHP', c: 'C', cpp: 'C++', csharp: 'C#', excel: 'Excel', django: 'Django', backend: 'Backend Development' };
  const courseName = courseNames[course] || (typeof data.name === 'string' ? data.name : '') || 'Course';
  const courseSidebar = document.getElementById('courseSidebar');
  if (courseSidebar) courseSidebar.scrollTop = 0;
  if (sidebarTitle) sidebarTitle.textContent = courseName + ' Tutorial';
  if (badge) badge.textContent = courseName.toUpperCase() + ' COURSE';
  const lessons = Array.isArray(data) ? [...data] : [...(data.lessons || [])];
  const knownIds = new Set(lessons.map(lesson => String(lesson.id)));
  // Give the courses that used to have one long topic list the same
  // expandable lesson sections used by the HTML course. Each section keeps
  // the existing lesson titles and ids, so lesson content/progress is intact.
  const courseLessonSections = {
    html: [
      ['HTML Foundations', 0, 5],
      ['Page Styling and Comments', 5, 8],
      ['Semantic Page Structure', 8, 16],
      ['Responsive Pages and Embeds', 16, 19],
      ['Text, Graphics and Browser APIs', 19, 30],
      ['Accessibility and Advanced HTML', 30, 35]
    ],
    css: [
      ['CSS Foundations', 0, 4],
      ['Layout and Responsive Design', 4, 8],
      ['Styling and Interaction', 8, 12],
      ['Modern and Maintainable CSS', 12, 14]
    ],
    javascript: [
      ['JavaScript Foundations', 0, 5],
      ['DOM and Forms', 5, 8],
      ['Async JavaScript and Tooling', 8, 11],
      ['Advanced JavaScript', 11, 15]
    ],
    excel: [
      ['Workbooks and Formulas', 0, 4],
      ['Tables and Data Analysis', 4, 8],
      ['Power Tools and Data Models', 8, 11],
      ['Automation and Reporting', 11, 14]
    ],
    python: [
      ['Python Foundations', 0, 4],
      ['Data and Functions', 4, 7],
      ['Modules and Files', 7, 10],
      ['Object-Oriented and Advanced Python', 10, 15]
    ],
    java: [
      ['Java Foundations', 0, 5],
      ['Objects and Collections', 5, 9],
      ['Exceptions and Modern Java', 9, 12],
      ['Concurrency and Project Skills', 12, 14]
    ],
    php: [
      ['PHP Foundations', 0, 5],
      ['Web Forms and Data', 5, 10],
      ['Application Structure and Security', 10, 14]
    ],
    c: [
      ['C Foundations', 0, 4],
      ['Functions and Data', 4, 8],
      ['Memory and Program Structure', 8, 11],
      ['Advanced C and Safety', 11, 14]
    ],
    cpp: [
      ['C++ Foundations', 0, 4],
      ['Objects and Standard Library', 4, 7],
      ['Memory and Modern C++', 7, 11],
      ['Advanced C++ and Tooling', 11, 14]
    ],
    csharp: [
      ['C# Foundations', 0, 4],
      ['Objects and Collections', 4, 7],
      ['Async and Application Design', 7, 11],
      ['Security and Delivery', 11, 14]
    ],
    django: [
      ['Django Project Foundations', 0, 5],
      ['Models and Data', 5, 8],
      ['APIs and Security', 8, 11],
      ['Performance and Deployment', 11, 14]
    ],
    backend: [
      ['Backend and API Foundations', 0, 4],
      ['Users and Data Integrity', 4, 7],
      ['Performance and Security', 7, 11],
      ['Operations and Deployment', 11, 14]
    ],
  };
  function organizeCourseLessons() {
    const sections = courseLessonSections[course];
    const sidebar = document.getElementById('courseSidebar');
    if (!sections || !sidebar) return;
    sidebar.querySelectorAll('.topic-group').forEach(group => group.remove());
    let topicScroll = sidebar.querySelector('.course-topic-scroll');
    if (!topicScroll) {
      topicScroll = document.createElement('div');
      topicScroll.className = 'course-topic-scroll';
      const sidebarSearch = sidebar.querySelector('.course-sidebar-search');
      if (sidebarSearch) sidebar.insertBefore(topicScroll, sidebarSearch.nextSibling);
      else sidebar.appendChild(topicScroll);
    } else {
      // Keep the search fixed above the independently scrollable lesson list.
      const sidebarSearch = sidebar.querySelector('.course-sidebar-search');
      if (sidebarSearch && sidebarSearch.nextElementSibling !== topicScroll) {
        sidebar.insertBefore(topicScroll, sidebarSearch.nextSibling);
      }
    }
    topicScroll.replaceChildren();
    sections.forEach(([label, start, end], sectionIndex) => {
      const entries = lessons.slice(start, end);
      if (!entries.length) return;
      const group = document.createElement('div');
      group.className = 'topic-group' + (sectionIndex === 0 ? ' open' : '');
      const button = document.createElement('button');
      button.className = 'topic-dropdown';
      button.type = 'button';
      button.setAttribute('aria-expanded', String(sectionIndex === 0));
      const labelText = document.createTextNode(label);
      const arrow = document.createElement('span');
      arrow.textContent = sectionIndex === 0 ? '▴' : '▾';
      button.append(labelText, arrow);
      const submenu = document.createElement('div');
      submenu.className = 'topic-submenu';
      entries.forEach((lesson, index) => {
        const item = document.createElement('div');
        item.className = 'lesson-topic-item';
        const link = document.createElement('a');
        link.href = '#';
        link.className = 'lesson-link' + (start + index === 0 ? ' active' : '');
        link.dataset.lesson = String(lesson.id);
        link.textContent = lesson.title;
        item.appendChild(link);
        submenu.appendChild(item);
      });
      group.append(button, submenu);
      topicScroll.appendChild(group);
    });
  }
  function makeTopicLesson(id, title) {
    const safeTitle = escapeHtml(title);
    let syntax = `// ${title}\n// Practice this ${courseName} topic.`;
    if (course === 'html') syntax = `<h1>${safeTitle}</h1>\n<p>Practice ${safeTitle}</p>`;
    else if (course === 'css') syntax = `.example {\n  color: #00a884;\n}`;
    else if (course === 'javascript') syntax = `const topic = ${JSON.stringify(title)};\nconsole.log(topic);`;
    else if (course === 'excel') syntax = `A1: ${title}\nA2: Practice this topic`;
    const subtitle = `${title} is a ${courseName} topic. Review the example and try a small change to understand how it works.`;
    return {
      id, title, subtitle, difficulty: '🟢 Beginner', duration: '⏱️ 10 min',
      heading: title,
      learningPoints: [`Understand ${title}`, 'Review the example', 'Practice with a small change'],
      introduction: `<p>${safeTitle} is part of the ${escapeHtml(courseName)} course.</p><p>Study the example, then try a small change.</p>`,
      syntax, explanation: `<p><strong>${safeTitle}</strong> is a topic in ${escapeHtml(courseName)}. Use the example as a starting point and check the result.</p>`,
      examples: [{ title: `${title} — example`, code: syntax }], tryCode: syntax,
      mistakes: ['Change one part at a time.', 'Check spelling and syntax before running the example.'],
      important: [`Practice ${title} in a small example.`, 'Read any error message and correct the source.'],
      quiz: { question: `What is a good way to learn ${title}?`, options: ['Study and practice a small example.', 'Skip the example.', 'Change everything at once.', 'Ignore errors.'], answer: 0, explanation: 'Small, careful practice makes the topic easier to understand.' }
    };
  }
  for (const link of originalTopicLinks) {
    if (!knownIds.has(link.id)) {
      lessons.push(makeTopicLesson(link.id, link.title));
      knownIds.add(link.id);
    }
  }
  organizeCourseLessons();
  // Explicitly synchronize submenu visibility with its open state. This avoids
  // conflicting legacy CSS rules hiding every lesson on desktop or mobile.
  document.querySelectorAll('#courseSidebar .topic-group').forEach((group, index) => {
    const button = group.querySelector(':scope > .topic-dropdown');
    const submenu = group.querySelector(':scope > .topic-submenu');
    const open = group.classList.contains('open') || (!document.querySelector('#courseSidebar .topic-group.open') && index === 0);
    group.classList.toggle('open', open);
    if (button) {
      button.setAttribute('aria-expanded', String(open));
      const arrow = button.querySelector('span');
      if (arrow) arrow.textContent = open ? '▴' : '▾';
    }
    if (submenu) submenu.style.setProperty('display', open ? 'block' : 'none', 'important');
  });
  if (linksWrap) {
    const listedIds = new Set(originalTopicLinks.map(link => link.id));
    const newCourseLinks = lessons.filter(lesson => !listedIds.has(String(lesson.id)));
    if (newCourseLinks.length) {
      linksWrap.insertAdjacentHTML('beforeend', newCourseLinks.map(lesson => `<a href="#" class="lesson-link" data-lesson="${escapeHtml(String(lesson.id))}">${escapeHtml(lesson.title)}</a>`).join(''));
    }
  }
  let current = 0;
  let currentSubtopic = 0;
  const key = 'expanded_' + course;
  function renderProfessionalQuiz(quiz) {
    const lesson = lessons[current];
    if (typeof window.renderWTechQuiz === 'function') {
      window.renderWTechQuiz(lesson, lessons);
    } else if ($('quizContainer')) {
      $('quizContainer').innerHTML = '<p>Quiz loading...</p>';
    }
  }
  function scrollLessonToTop() {
    const lessonContent = $('lessonContent');
    if (!lessonContent) return;
    const courseNav = document.querySelector('.course-nav');
    const offset = courseNav ? courseNav.getBoundingClientRect().bottom : 0;
    const top = Math.max(0, window.scrollY + lessonContent.getBoundingClientRect().top - offset);
    window.scrollTo({ top, behavior: 'instant' });
  }
  function revealLessonLink(link) {
    const scrollContainer = link.closest('.course-topic-scroll') || link.closest('#courseSidebar');
    if (!scrollContainer) return;
    requestAnimationFrame(() => {
      const linkRect = link.getBoundingClientRect();
      const containerRect = scrollContainer.getBoundingClientRect();
      if (linkRect.top < containerRect.top) scrollContainer.scrollTop -= containerRect.top - linkRect.top;
      else if (linkRect.bottom > containerRect.bottom) scrollContainer.scrollTop += linkRect.bottom - containerRect.bottom;
    });
  }
  function starterCodeFor(lesson) {
    if (typeof lesson.tryCode === 'string' && lesson.tryCode.trim()) return stripCourseDoctype(lesson.tryCode);
    if (typeof lesson.syntax === 'string' && lesson.syntax.trim()) return stripCourseDoctype(lesson.syntax);
    const example = Array.isArray(lesson.examples) ? lesson.examples[0] : null;
    if (typeof example === 'string') return stripCourseDoctype(example);
    if (example && typeof example.code === 'string') return stripCourseDoctype(example.code);
    return '';
  }
  function render(i) {
    current = Math.max(0, Math.min(i, lessons.length - 1));
    const l = lessons[current];
    document.querySelectorAll('.lesson-link').forEach(a => { const on = a.dataset.lesson === l.id; a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const activeLessonLink = Array.from(document.querySelectorAll('.lesson-link')).find(a => a.dataset.lesson === String(l.id));
    if (activeLessonLink) {
      const activeGroup = activeLessonLink.closest('.topic-group');
      document.querySelectorAll('.topic-group').forEach(group => {
        const open = group === activeGroup;
        group.classList.toggle('open', open);
        const toggle = group.querySelector('.topic-dropdown');
        if (toggle) { toggle.setAttribute('aria-expanded', String(open)); const arrow = toggle.querySelector('span'); if (arrow) arrow.textContent = open ? '▴' : '▾'; }
      });
      revealLessonLink(activeLessonLink);
    }
    currentSubtopic = 0;
    document.querySelectorAll('.subtopic-link').forEach(a => a.classList.toggle('active', a.dataset.lesson === String(l.id) && a.dataset.subtopic === '0'));
    if ($('lessonTitle')) $('lessonTitle').textContent = l.title;
    if ($('lessonHeading')) $('lessonHeading').textContent = l.title;
    if ($('lessonSubtitle')) $('lessonSubtitle').textContent = l.subtitle;
    if ($('lessonDifficulty')) $('lessonDifficulty').textContent = l.difficulty;
    if ($('lessonDuration')) $('lessonDuration').textContent = l.duration;
    if ($('lessonNumber')) $('lessonNumber').textContent = '📘 Lesson ' + (current + 1);
    if ($('learningPoints')) $('learningPoints').innerHTML = (Array.isArray(l.learningPoints) ? l.learningPoints : []).map(x => `<li>${escapeHtml(String(x))}</li>`).join('');
    if ($('lessonIntroduction')) $('lessonIntroduction').innerHTML = '<h3>📌 Introduction</h3><p>' + l.subtitle + '</p>';
    if ($('lessonSyntaxCode')) $('lessonSyntaxCode').textContent = stripCourseDoctype(l.syntax || 'Read this lesson example and practise using it.');
    if ($('lessonExplanationText')) $('lessonExplanationText').innerHTML = l.explanation || `<p>${escapeHtml(l.subtitle || l.title)}</p>`;
    if ($('examplesContainer')) $('examplesContainer').innerHTML = (Array.isArray(l.examples) ? l.examples : []).map(ex => `<div class="example-box"><pre><code>${escapeHtml(stripCourseDoctype(ex.code || ''))}</code></pre></div>`).join('');
    if ($('codeEditor')) {
      $('codeEditor').value = localStorage.getItem(`wtech-editor-draft:${course}:${l.title}`) ?? starterCodeFor(l);
      $('codeEditor').dispatchEvent(new Event('wtech:editor-content-change'));
    }
    if ($('mistakesList')) $('mistakesList').innerHTML = (Array.isArray(l.mistakes) ? l.mistakes : []).map(x => `<li>${escapeHtml(String(x))}</li>`).join('');
    if ($('importantPointsList')) $('importantPointsList').innerHTML = (Array.isArray(l.important) ? l.important : []).map(x => `<li>${escapeHtml(String(x))}</li>`).join('');
    renderProfessionalQuiz(l.quiz);
    if ($('quizResult')) { $('quizResult').innerHTML = ''; $('quizResult').className = 'quiz-result'; }
    if ($('completionMessage')) $('completionMessage').textContent = doneList().includes(l.id) ? '✓ Lesson completed' : '';
    if ($('lessonCounter')) $('lessonCounter').textContent = 'Lesson ' + (current + 1) + ' of ' + lessons.length;
    if ($('lessonProgressBar')) $('lessonProgressBar').style.width = ((current + 1) / lessons.length * 100) + '%';
    if ($('previousLesson')) $('previousLesson').disabled = current === 0;
    if ($('nextLesson')) $('nextLesson').disabled = current === lessons.length - 1;
    const u = new URL(location.href); u.hash = l.id; history.replaceState(null, '', u);
    scrollLessonToTop();
  }
  function escapeHtml(s) { return s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;' }[c])); }
  function doneList() { try { return JSON.parse(localStorage.getItem(key) || '[]') } catch { return [] } }
  function saveDone() { localStorage.setItem(key, JSON.stringify(doneList())); }
  document.addEventListener('click', e => {
    const toggle = e.target.closest && e.target.closest('.topic-dropdown');
    if (toggle) {
      const group = toggle.closest('.topic-group');
      if (group) { const open = !group.classList.contains('open'); group.classList.toggle('open', open); toggle.setAttribute('aria-expanded', String(open)); const arrow = toggle.querySelector('span'); if (arrow) arrow.textContent = open ? '▴' : '▾'; const submenu = group.querySelector(':scope > .topic-submenu'); if (submenu) submenu.style.setProperty('display', open ? 'block' : 'none', 'important'); }
      e.preventDefault(); e.stopImmediatePropagation(); return;
    }
    const link = e.target.closest && e.target.closest('.lesson-link');
    if (link) {
      e.preventDefault(); e.stopImmediatePropagation();
      const idx = lessons.findIndex(x => String(x.id) === link.dataset.lesson);
      if (idx >= 0) render(idx);
      // Selecting a lesson/topic on mobile should close the opened sidebar.
      if (window.matchMedia('(max-width: 760px)').matches) {
        document.getElementById('courseSidebar')?.classList.remove('mobile-open');
        document.querySelector('.html-course-layout')?.classList.remove('topics-open');
        document.getElementById('mobileCourseMenu')?.setAttribute('aria-expanded', 'false');
      }
      return;
    }
    if (e.target.closest && e.target.closest('#previousLesson')) { e.preventDefault(); e.stopImmediatePropagation(); render(current - 1); return; }
    if (e.target.closest && e.target.closest('#nextLesson')) { e.preventDefault(); e.stopImmediatePropagation(); render(current + 1); return; }
    if (e.target.closest && e.target.closest('#completeLessonBtn')) { e.preventDefault(); e.stopImmediatePropagation(); const done = doneList(); if (!done.includes(lessons[current].id)) done.push(lessons[current].id); localStorage.setItem(key, JSON.stringify(done)); if ($('completionMessage')) $('completionMessage').textContent = '✓ Lesson completed'; return; }
    if (e.target.closest && e.target.closest('#checkQuizBtn')) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (typeof window.checkWTechQuiz === 'function') {
        window.checkWTechQuiz(lessons[current], lessons);
      }
      return;
    }
  }, true);
  const firstHash = location.hash.slice(1); const start = lessons.findIndex(x => String(x.id) === firstHash); render(start >= 0 ? start : 0);
})();


/* ============================================================================
   MERGED MODULE 2: VS CODE-STYLE CODE SYNTAX HIGHLIGHTING
   Source: code-editor-highlight.js
   Purpose: Adds colorful syntax highlighting to code examples and editors.
   This section is intentionally appended last so it runs after the lesson
   content has been rendered, matching the previous separate-script order.
============================================================================ */

(function () {
  'use strict';

  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  const languageMap = {
    html: 'html', css: 'css', javascript: 'javascript', python: 'python', java: 'java',
    'advanced-web': 'javascript', php: 'php', c: 'c', cpp: 'cpp',
    csharp: 'csharp', excel: 'excel', django: 'python', backend: 'javascript'
  };

  function getLang() {
    const course = String(
      document.documentElement.dataset.course ||
      window.WTECH_EDITOR_LANGUAGE ||
      ''
    ).toLowerCase();
    return languageMap[course] || 'javascript';
  }

  function span(cls, value) { return '<span class="' + cls + '">' + esc(value) + '</span>'; }

  function highlightHTML(code) {
    code = String(code).replace(/^\s*<!doctype\s+html(?:\s[^>]*)?>\s*(?:\r?\n)?/i, '');
    let out = '', pos = 0;
    const re = /<!--[\s\S]*?-->|<!doctype\s+html(?:\s[^>]*)?>|<\/?[A-Za-z][^>]*>/gi;
    let m;
    while ((m = re.exec(code))) {
      out += esc(code.slice(pos, m.index));
      const token = m[0];
      if (token.startsWith('<!--')) {
        out += span('vs-comment', token);
      } else {
        const tm = token.match(/^(<\/?)([A-Za-z][\w:-]*)([\s\S]*?)(\/?>)$/);
        if (!tm) {
          out += esc(token);
        } else {
          out += esc(tm[1]) + span('vs-tag', tm[2]);
          let rest = tm[3];
          rest = rest.replace(/([\w:-]+)(\s*=\s*)("[^"]*"|'[^']*'|[^\s>]+)/g,
            function (_, name, eq, value) {
              return span('vs-attr', name) + esc(eq) + span('vs-value', value);
            });
          out += renderHTMLTagRest(rest);
          out += esc(tm[4]);
        }
      }
      pos = m.index + token.length;
    }
    out += esc(code.slice(pos));
    return out;
  }

  function renderHTMLTagRest(rest) {
    let out = '';
    let pos = 0;
    const attrRe = /([\w:-]+)(\s*=\s*)("[^"]*"|'[^']*'|[^\s>]+)/g;
    let m;
    while ((m = attrRe.exec(rest))) {
      out += esc(rest.slice(pos, m.index));
      out += span('vs-attr', m[1]) + esc(m[2]) + span('vs-value', m[3]);
      pos = m.index + m[0].length;
    }
    out += esc(rest.slice(pos));
    return out;
  }

  const sets = {
    javascript: /\b(?:as|async|await|break|case|catch|class|const|continue|debugger|default|delete|do|else|export|extends|finally|for|from|function|get|if|import|in|instanceof|let|new|of|return|set|static|super|switch|this|throw|try|typeof|var|void|while|with|yield)\b/g,
    python: /\b(?:and|as|assert|async|await|break|case|class|continue|def|del|elif|else|except|False|finally|for|from|global|if|import|in|is|lambda|match|None|nonlocal|not|or|pass|raise|return|True|try|while|with|yield)\b/g,
    java: /\b(?:abstract|assert|boolean|break|byte|case|catch|char|class|const|continue|default|do|double|else|enum|extends|final|finally|float|for|if|implements|import|instanceof|int|interface|long|native|new|null|package|private|protected|public|return|short|static|strictfp|super|switch|synchronized|this|throw|throws|transient|try|void|volatile|while|true|false)\b/g,
    c: /\b(?:auto|break|case|char|const|continue|default|do|double|else|enum|extern|float|for|goto|if|int|long|register|return|short|signed|sizeof|static|struct|switch|typedef|union|unsigned|void|volatile|while)\b/g,
    cpp: /\b(?:alignas|alignof|auto|bool|break|case|catch|char|class|const|constexpr|continue|default|delete|do|double|else|enum|explicit|export|extern|false|float|for|friend|if|inline|int|long|namespace|new|nullptr|operator|private|protected|public|return|short|signed|sizeof|static|struct|switch|template|this|throw|true|try|typedef|typename|union|unsigned|using|virtual|void|volatile|while)\b/g,
    php: /\b(?:abstract|and|array|as|break|callable|case|catch|class|clone|const|continue|declare|default|die|do|echo|else|elseif|empty|extends|final|finally|for|foreach|function|global|if|implements|include|instanceof|interface|isset|namespace|new|null|or|private|protected|public|require|return|static|switch|throw|trait|try|unset|use|var|while|xor|yield)\b/g,
    csharp: /\b(?:abstract|as|base|bool|break|byte|case|catch|char|class|const|continue|decimal|default|delegate|do|double|else|enum|event|explicit|extern|false|finally|fixed|float|for|foreach|goto|if|implicit|in|int|interface|internal|is|lock|long|namespace|new|null|object|operator|out|override|params|private|protected|public|readonly|ref|return|sbyte|sealed|short|sizeof|stackalloc|static|string|struct|switch|this|throw|true|try|typeof|uint|ulong|unchecked|unsafe|ushort|using|virtual|void|volatile|while|async|await)\b/g,
    sql: /\b(?:SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|ALTER|DROP|TABLE|DATABASE|INDEX|VIEW|JOIN|INNER|LEFT|RIGHT|FULL|OUTER|ON|GROUP|BY|ORDER|HAVING|LIMIT|OFFSET|DISTINCT|AS|AND|OR|NOT|NULL|IS|IN|EXISTS|BETWEEN|LIKE|UNION|ALL|CASE|WHEN|THEN|ELSE|END|PRIMARY|KEY|FOREIGN|REFERENCES|UNIQUE|CHECK|DEFAULT|BEGIN|COMMIT|ROLLBACK|TRANSACTION|WITH|RECURSIVE)\b/gi
  };

  function genericHighlight(code, type) {
    const keyword = sets[type] || sets.javascript;
    const parts = code.split(/(\/\/[^^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`)/g);
    const tokenPattern = new RegExp(
      '\\b\\d+(?:\\.\\d+)?\\b|(' + keyword.source + ')|\\b(console|Math|JSON|Array|Object|String|Number|Boolean|Promise|document|window|print|len|range|self|super|this|True|False|None)\\b|\\b([A-Za-z_$][\\w$]*)\\s*(?=\\()',
      keyword.ignoreCase ? 'gi' : 'g'
    );
    let out = '';
    for (const part of parts) {
      if (!part) continue;
      if (/^(\/\/|#|\/\*)/.test(part)) { out += span('vs-comment', part); continue; }
      if (/^['"`]/.test(part)) { out += span('vs-string', part); continue; }
      tokenPattern.lastIndex = 0;
      let position = 0;
      let match;
      while ((match = tokenPattern.exec(part))) {
        out += esc(part.slice(position, match.index));
        const className = /^\d/.test(match[0]) ? 'vs-number' : match[1] ? 'vs-keyword' : match[2] ? 'vs-builtin' : 'vs-function';
        out += span(className, match[0]);
        position = tokenPattern.lastIndex;
      }
      out += esc(part.slice(position));
    }
    return out;
  }

  function highlightCSS(code) {
    const parts = code.split(/(\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g);
    let out = '';
    for (const part of parts) {
      if (!part) continue;
      if (/^\/\*/.test(part)) { out += span('vs-comment', part); continue; }
      if (/^["']/.test(part)) { out += span('vs-string', part); continue; }
      let p = esc(part);
      p = p.replace(/(@[\w-]+)/g, function (m) { return span('vs-at-rule', m); });
      p = p.replace(/([.#]?[A-Za-z][\w-]*)(\s*\{)/g, function (_, sel, brace) { return span('vs-selector', sel) + esc(brace); });
      p = p.replace(/([\w-]+)(\s*:)(?!:)/g, function (_, prop, colon) { return span('vs-cssprop', prop) + esc(colon); });
      p = p.replace(/#[0-9a-fA-F]{3,8}\b/g, function (m) { return span('vs-number', m); });
      p = p.replace(/\b\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|s|ms)?\b/g, function (m) { return span('vs-number', m); });
      out += p;
    }
    return out;
  }

  function highlightExcel(code) {
    let out = esc(code);
    out = out.replace(/(\b[A-Z][A-Z0-9_.]*\s*)(?=\()/g, function (m) { return span('vs-function', m.trim()); });
    out = out.replace(/(\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?)/g, function (m) { return span('vs-property', m); });
    out = out.replace(/\b\d+(?:\.\d+)?\b/g, function (m) { return span('vs-number', m); });
    return out;
  }

  function render(code) {
    const activeLanguage = getLang();
    if (activeLanguage === 'html') return highlightHTML(code);
    if (activeLanguage === 'css') return highlightCSS(code);
    if (activeLanguage === 'excel') return highlightExcel(code);
    return genericHighlight(code, activeLanguage);
  }

  /* ========================================================================
     PERFORMANCE-OPTIMIZED CODE EDITOR
     - Scroll only moves the rendered layers; it does NOT re-highlight code.
     - Typing is batched with requestAnimationFrame to avoid excessive DOM work.
     - ResizeObserver updates toolbar height only when its size actually changes.
     - Example highlighting only processes newly added lesson content.
  ======================================================================== */
  function syncToolbarHeight(wrapper) {
    const toolbar = wrapper && wrapper.querySelector('.editor-toolbar');
    if (!toolbar) return;
    const height = Math.ceil(toolbar.getBoundingClientRect().height);
    if (wrapper.style.getPropertyValue('--editor-toolbar-height') !== height + 'px') {
      wrapper.style.setProperty('--editor-toolbar-height', height + 'px');
    }
  }

  function initEditor() {
    const ta = document.getElementById('codeEditor');
    if (!ta || ta.dataset.vscodeReady) return;
    ta.value = ta.value.replace(/^\s*<!doctype\s+html(?:\s[^>]*)?>\s*(?:\r?\n)?/i, '');
    ta.dataset.vscodeReady = '1';

    const wrapper = ta.parentElement;
    if (!wrapper) return;
    wrapper.classList.add('code-editor-vscode');

    const gutter = document.createElement('pre');
    gutter.className = 'vscode-gutter';
    const code = document.createElement('pre');
    code.className = 'vscode-code';
    wrapper.insertBefore(gutter, ta);
    wrapper.insertBefore(code, ta);

    let frame = 0;
    let lastLineCount = 0;

    function updateScrollPosition() {
      const x = -ta.scrollLeft;
      const y = -ta.scrollTop;
      code.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
      gutter.style.transform = 'translate3d(0,' + y + 'px,0)';
    }

    function updateGutter(lines) {
      if (lines === lastLineCount) return;
      lastLineCount = lines;
      let numbers = '';
      for (let i = 1; i <= lines; i++) numbers += i + (i < lines ? '\n' : '');
      gutter.textContent = numbers;
    }

    function renderNow() {
      frame = 0;
      const value = (ta.value || '').replace(/^\s*<!doctype\s+html(?:\s[^>]*)?>\s*(?:\r?\n)?/i, '');
      if (value !== ta.value) ta.value = value;
      updateGutter(Math.max(1, value.split('\n').length));
      code.innerHTML = render(value) + (value.endsWith('\n') ? '\n ' : '');
      updateScrollPosition();
      syncToolbarHeight(wrapper);
    }

    function scheduleRender() {
      if (frame) return;
      frame = requestAnimationFrame(renderNow);
    }

    ta.addEventListener('input', scheduleRender, { passive: true });
    ta.addEventListener('wtech:editor-content-change', function () {
      if (frame) cancelAnimationFrame(frame);
      renderNow();
    });
    ta.addEventListener('scroll', updateScrollPosition, { passive: true });

    if ('ResizeObserver' in window) {
      const resizeObserver = new ResizeObserver(function () {
        syncToolbarHeight(wrapper);
      });
      resizeObserver.observe(wrapper);
    } else {
      window.addEventListener('resize', function () {
        syncToolbarHeight(wrapper);
      }, { passive: true });
    }

    renderNow();
  }

  function highlightExamples(root) {
    const scope = root || document;
    if (!scope.querySelectorAll) return;
    const blocks = scope.matches && scope.matches('.example-box pre code, .code-example pre code, .syntax-box, .syntax-box pre code, .syntax-box code')
      ? [scope]
      : scope.querySelectorAll('.example-box pre code, .code-example pre code, .syntax-box pre code, .syntax-box code');

    blocks.forEach(function (node) {
      if (node.dataset.syntaxReady === '1') return;
      const raw = node.textContent || '';
      node.innerHTML = render(raw);
      node.dataset.syntaxReady = '1';
    });
  }

  function init() {
    initEditor();
    highlightExamples(document);

    const body = document.body;
    if (!body || !('MutationObserver' in window)) return;

    const lessonTitle = document.getElementById('lessonTitle');
    function scheduleEditorRender() {
      const editor = document.getElementById('codeEditor');
      if (editor) editor.dispatchEvent(new Event('wtech:editor-content-change'));
    }
    if (lessonTitle) {
      new MutationObserver(scheduleEditorRender).observe(lessonTitle, {
        childList: true,
        characterData: true,
        subtree: true
      });
    }

    new MutationObserver(scheduleEditorRender).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-course']
    });

    let highlightFrame = 0;
    const observer = new MutationObserver(function (mutations) {
      let added = [];
      let editorMayExist = false;

      mutations.forEach(function (mutation) {
        mutation.addedNodes.forEach(function (node) {
          if (node.nodeType !== 1) return;
          added.push(node);
          if (node.id === 'codeEditor' || (node.querySelector && node.querySelector('#codeEditor'))) {
            editorMayExist = true;
          }
        });
      });

      if (editorMayExist) initEditor();
      if (!added.length || highlightFrame) return;

      highlightFrame = requestAnimationFrame(function () {
        highlightFrame = 0;
        added.forEach(function (node) { highlightExamples(node); });
      });
    });

    observer.observe(body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

})();


/* =========================================================
   WTECH WASIM AUTH DEMO
   Static prototype only: browser-local accounts, not production auth.
   Use HTTPS/localhost for Web Crypto. Never reuse a real password here.
   ========================================================= */
(function initWTechAuthDemo() {
  'use strict';
  const CURRENT_KEY = 'wtechWasimCurrentStudentDemoV1';
  let authStateRevision = 0;
  const $ = (id) => document.getElementById(id);
  const cleanEmail = (value) => String(value || '').trim().toLowerCase();
  function toDatabaseDate(value) {
    const raw = String(value || '').trim();
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    const dmy = /^(\d{2})-(\d{2})-(\d{4})$/.exec(raw);
    if (!iso && !dmy) throw new Error('Date of birth select kijiye.');
    const year = Number(iso ? iso[1] : dmy[3]);
    const month = Number(iso ? iso[2] : dmy[2]);
    const day = Number(iso ? iso[3] : dmy[1]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
      throw new Error('Date of birth sahi date nahi hai. Calendar se date chuniye.');
    }
    return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  function displayDateOfBirth(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || '').trim());
    return match ? `${match[3]}-${match[2]}-${match[1]}` : (value || '—');
  }
  const setNotice = (message, success) => { const node = $('authNotice'); if (!node) return; node.textContent = message; node.classList.add('is-visible'); node.classList.toggle('is-success', !!success); };
  function showTab(which) {
    const sign = $('signInPanel'), reg = $('registerPanel'), dash = $('studentDashboard');
    if (!sign || !reg) return;
    sign.hidden = which !== 'signin'; reg.hidden = which !== 'register'; if (dash) dash.hidden = true;
    const signTab = $('signInTab'), regTab = $('registerTab');
    if (signTab) { signTab.classList.toggle('is-active', which === 'signin'); signTab.setAttribute('aria-selected', String(which === 'signin')); }
    if (regTab) { regTab.classList.toggle('is-active', which === 'register'); regTab.setAttribute('aria-selected', String(which === 'register')); }
    const notice = $('authNotice'); if (notice) { notice.classList.remove('is-visible', 'is-success'); notice.textContent = ''; }
  }
  function progressItems() {
    const labels = { html: 'HTML', css: 'CSS', javascript: 'JavaScript', python: 'Python', java: 'Java', php: 'PHP', c: 'C', cpp: 'C++', csharp: 'C#', excel: 'Excel', django: 'Django', backend: 'Backend Development', 'advanced-web': 'Advanced Web' };
    const totals = { html: 35, 'html-legacy': 25, css: 14, javascript: 15, python: 15, java: 14, php: 14, c: 14, cpp: 14, csharp: 14, excel: 14, django: 14, backend: 14, 'advanced-web': 30 };
    const items = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i); if (!key || !/(Done|Completed|CompletedLessons)$/i.test(key)) continue;
      let value; try { value = JSON.parse(localStorage.getItem(key)); } catch (_) { continue; }
      if (!Array.isArray(value)) continue;
      const raw = key.replace(/(Done|Completed|CompletedLessons)$/i, '').replace(/^wtech/i, '').replace(/[-_]/g, '').toLowerCase();
      const normalized = raw.replace(/course$/, '');
      const course = labels[raw] || labels[normalized] || raw.replace(/course/i, '').replace(/^./, c => c.toUpperCase()) || 'Course';
      if (!value.length) continue;
      const total = totals[raw] || totals[normalized] || Math.max(value.length, 1);
      items.push({ key, course, count: value.length, total, percent: Math.min(100, Math.round(value.length / total * 100)) });
    }
    const unique = new Map(); items.forEach(item => unique.set(item.key, item)); return Array.from(unique.values()).sort((a, b) => a.course.localeCompare(b.course));
  }
  function renderDashboard(student) {

    if (!$('studentDashboard')) return;
    $('signInPanel').hidden = true; $('registerPanel').hidden = true; $('studentDashboard').hidden = false;
    $('signInTab').classList.remove('is-active'); $('registerTab').classList.remove('is-active');
    $('signInTab').setAttribute('aria-selected', 'false'); $('registerTab').setAttribute('aria-selected', 'false');
    $("dashboardTitle").textContent = "Welcome, " + student.name + "!";
    $("dashboardEmail").textContent = student.email;
    $("dashboardGoal").textContent = student.course || student.goal || "Explore all courses";
    $("dashboardQualification").textContent = student.qualification || "—";
    $("dashboardCourse").textContent = student.course || student.goal || "—";
    $("dashboardPhone").textContent = student.phone || "—";
    $("dashboardGender").textContent = student.gender || "—";
    $("dashboardDob").textContent = displayDateOfBirth(student.date_of_birth);

    const courses = progressItems(); const total = courses.reduce((sum, c) => sum + c.count, 0);
    $('dashboardLessons').textContent = String(total);
    const host = $('dashboardCourses'); host.textContent = '';
    if (!courses.length) {
      const empty = document.createElement('div');
      empty.className = 'dashboard-empty';
      empty.textContent = 'No completed lessons were found in this browser yet. Open a course and mark a lesson complete; then sign in again to refresh this view.'; host.appendChild(empty);
      return;
    }
    courses.forEach(item => {
      const row = document.createElement('div');
      row.className = 'dashboard-course'; const line = document.createElement('div'); line.className = 'dashboard-course-line'; const title = document.createElement('strong'); title.textContent = item.course; const count = document.createElement('span'); count.textContent = item.percent + '% • ' + item.count + '/' + item.total + ' lessons'; line.append(title, count); const track = document.createElement('div'); track.className = 'dashboard-progress-track'; const fill = document.createElement('span'); fill.style.width = item.percent + '%';
      track.appendChild(fill); row.append(line, track); host.appendChild(row);
    });
  }
  function positionStudentProfileWraps() {
    // Keep the signed-in profile in the header on every page and screen size.
    // Do not move it into the collapsible mobile navbar: that makes it appear
    // on the left inside the hamburger menu on course pages.
    document.querySelectorAll('.student-profile-wrap').forEach(wrap => {
      const header = wrap.closest('.header');
      if (!header) return;
      if (wrap.parentElement !== header) header.appendChild(wrap);
    });
  }
  window.addEventListener('resize', positionStudentProfileWraps, { passive: true });

  function renderHeaderProfile(student) {
    const rootUrl = (file) => new URL(file, WTECH_SCRIPT_BASE).href;
    // On the homepage, show the registration form only to signed-out visitors.
    // This runs both after session detection and immediately after login/logout.
    const homeRegistration = document.getElementById('student-registration');
    if (homeRegistration && document.body.classList.contains('home-page')) {
      homeRegistration.hidden = !!student;
      homeRegistration.setAttribute('aria-hidden', String(!!student));
    }
    document.querySelectorAll('.student-profile-wrap').forEach(node => node.remove());
    document.querySelectorAll('.header-login-btn').forEach(node => node.hidden = !!student);
    document.querySelectorAll('.mobile-menu-login').forEach(node => {
      node.hidden = false;
      const loginName = student ? String(student.name || 'Student').trim().split(/\s+/)[0] : 'Login';
      node.textContent = loginName;
      node.setAttribute('aria-label', student ? `Signed in as ${loginName}` : 'Login');
      node.href = rootUrl('login.html');
    });
    if (!student) return;
    let savedPhoto = student.profile_photo || '';
    const avatarText = String(student.name || 'Student').trim().split(/\s+/).slice(0, 2).map(part => part.charAt(0)).join('').toUpperCase() || 'S';
    const makeAvatar = (extraClass = '') => {
      const avatar = document.createElement('span'); avatar.className = `student-profile-avatar ${extraClass}`.trim(); avatar.textContent = avatarText;
      const image = document.createElement('img'); image.className = 'student-profile-avatar-image'; image.alt = ''; image.hidden = !savedPhoto;
      if (savedPhoto) image.src = savedPhoto;
      avatar.appendChild(image); return avatar;
    };
    document.querySelectorAll('.header').forEach(header => {
      const wrap = document.createElement('div'); wrap.className = 'student-profile-wrap';
      const button = document.createElement('button'); button.type = 'button'; button.className = 'student-profile-trigger';
      button.setAttribute('aria-expanded', 'false'); button.setAttribute('aria-haspopup', 'true');
      button.setAttribute('aria-label', `Open ${student.name || 'student'} profile`);
      const triggerAvatar = makeAvatar('student-profile-avatar-trigger');
      const name = document.createElement('span'); name.className = 'student-profile-trigger-name'; name.textContent = String(student.name || 'Student').trim().split(/\s+/)[0];
      const mobileDetails = document.createElement('span'); mobileDetails.className = 'student-profile-mobile-details';
      const mobileName = document.createElement('strong'); mobileName.textContent = student.name || 'Student';
      const mobileEmail = document.createElement('span'); mobileEmail.textContent = student.email || '';
      const mobileCourse = document.createElement('small'); mobileCourse.textContent = `${student.qualification || 'Student'} · ${student.course || student.goal || 'Explore courses'}`;
      mobileDetails.append(mobileName, mobileEmail, mobileCourse); button.append(triggerAvatar, name, mobileDetails);

      const menu = document.createElement('div'); menu.className = 'student-profile-dropdown'; menu.hidden = true;
      const top = document.createElement('div'); top.className = 'student-profile-top';
      const bigAvatar = makeAvatar('student-profile-avatar-large');
      const details = document.createElement('div'); details.className = 'student-profile-details';
      const identity = document.createElement('div'); identity.className = 'student-profile-identity';
      const studentName = document.createElement('strong'); studentName.textContent = student.name || 'Student';
      const email = document.createElement('span'); email.textContent = student.email || '';
      identity.append(studentName, email);
      const dataGrid = document.createElement('div'); dataGrid.className = 'student-profile-data-grid';
      const addProfileField = (label, value, extraClass = '') => {
        const field = document.createElement('div'); field.className = `student-profile-field ${extraClass}`.trim();
        const fieldLabel = document.createElement('span'); fieldLabel.className = 'student-profile-field-label'; fieldLabel.textContent = label;
        const fieldValue = document.createElement('strong'); fieldValue.className = 'student-profile-field-value'; fieldValue.textContent = value || '—';
        field.append(fieldLabel, fieldValue); dataGrid.appendChild(field);
      };
      addProfileField('Qualification', student.qualification || '—');
      addProfileField('Course', student.course || student.goal || 'Explore all courses', 'student-profile-field-course');
      addProfileField('Gender', student.gender || '—');
      addProfileField('Date of birth', displayDateOfBirth(student.date_of_birth));
      details.append(identity, dataGrid); top.append(bigAvatar, details);
      bigAvatar.classList.add('student-profile-avatar-clickable');
      bigAvatar.setAttribute('role', 'button');
      bigAvatar.setAttribute('tabindex', '0');
      bigAvatar.setAttribute('aria-label', 'Change profile photo');

      const photoTools = document.createElement('div'); photoTools.className = 'student-profile-photo-tools';
      const photoButton = document.createElement('button'); photoButton.type = 'button'; photoButton.className = 'student-profile-photo-action';
      photoButton.textContent = savedPhoto ? 'Change profile photo' : 'Add profile photo';
      const photoInput = document.createElement('input'); photoInput.type = 'file'; photoInput.accept = 'image/png,image/jpeg,image/webp'; photoInput.hidden = true; photoInput.setAttribute('aria-label', 'Choose a profile photo');
      const photoStatus = document.createElement('small'); photoStatus.className = 'student-profile-photo-status'; photoStatus.setAttribute('role', 'status');
      photoButton.addEventListener('click', () => photoInput.click());
      bigAvatar.addEventListener('click', () => photoInput.click());
      bigAvatar.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); photoInput.click(); } });
      photoInput.addEventListener('change', async () => {
        const file = photoInput.files?.[0]; if (!file) return;
        if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 10 * 1024 * 1024) { photoStatus.textContent = 'PNG, JPG ya WebP photo (10 MB se kam) chuniye.'; photoInput.value = ''; return; }
        photoStatus.textContent = 'Photo save ho rahi hai…'; photoButton.disabled = true;
        try {
          const source = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('Photo read nahi ho saki.')); reader.readAsDataURL(file); });
          const image = await new Promise((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = () => reject(new Error('Image file khul nahi saki.')); img.src = source; });
          const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 256;
          const context = canvas.getContext('2d'); const side = Math.min(image.width, image.height); const sx = (image.width - side) / 2; const sy = (image.height - side) / 2;
          context.drawImage(image, sx, sy, side, side, 0, 0, 256, 256);
          const photo = canvas.toDataURL('image/webp', .84);
          const response = await fetch(`${WTECH_API_BASE}/api/profile/photo`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ photo }) });
          const responseType = response.headers.get('content-type') || '';
          const responseBody = responseType.includes('application/json') ? await response.json() : null;
          if (!response.ok) {
            const routeMissing = response.status === 404 || !responseType.includes('application/json');
            throw new Error(routeMissing ? 'Photo upload API nahi mili. Latest project me my-website-backend server restart karke page refresh kijiye.' : (responseBody?.message || 'Photo save nahi ho saki.'));
          }
          if (!responseBody) throw new Error('Server se sahi JSON jawab nahi mila. Backend restart karke dobara try kijiye.');
          const result = responseBody;
          savedPhoto = result.profile_photo || photo; student.profile_photo = savedPhoto;
          document.querySelectorAll('.student-profile-avatar-image').forEach(avatarImage => { avatarImage.src = savedPhoto; avatarImage.hidden = false; });
          document.querySelectorAll('.student-profile-photo-action').forEach(action => action.textContent = 'Change profile photo');
          photoStatus.textContent = 'Profile photo save ho gayi.';
        } catch (error) { photoStatus.textContent = error.message || 'Photo save nahi ho saki.'; }
        finally { photoButton.disabled = false; photoInput.value = ''; }
      });
      photoTools.append(photoButton, photoInput, photoStatus);
      // Keep photo controls directly under the circular photo, not beneath Date of birth.
      top.insertBefore(photoTools, details);

      const editButton = document.createElement('button');
      editButton.type = 'button'; editButton.className = 'student-profile-edit-button';
      editButton.textContent = '✎ Edit profile';
      const editForm = document.createElement('form');
      editForm.className = 'student-profile-edit-form'; editForm.hidden = true;
      editForm.noValidate = false;
      const editFields = [
        ['name', 'Full name', 'text', student.name || '', 100],
        ['qualification', 'Qualification', 'text', student.qualification || '', 120],
        ['course', 'Course', 'text', student.course || student.goal || '', 120],
        ['phone', 'Phone', 'tel', student.phone || '', 40],
        ['gender', 'Gender', 'text', student.gender || '', 40],
        ['date_of_birth', 'Date of birth', 'date', String(student.date_of_birth || '').slice(0, 10), 10]
      ];
      const editInputs = {};
      editFields.forEach(([key, label, type, value, max]) => {
        const field = document.createElement('label'); field.className = 'student-profile-edit-field';
        const caption = document.createElement('span'); caption.textContent = label;
        const input = document.createElement('input'); input.name = key; input.type = type; input.value = value; input.maxLength = max;
        if (key !== 'phone') input.required = true;
        if (key === 'name') input.minLength = 2;
        field.append(caption, input); editForm.appendChild(field); editInputs[key] = input;
      });
      const editActions = document.createElement('div'); editActions.className = 'student-profile-edit-actions';
      const saveButton = document.createElement('button'); saveButton.type = 'submit'; saveButton.className = 'student-profile-save-button'; saveButton.textContent = 'Save changes';
      const cancelButton = document.createElement('button'); cancelButton.type = 'button'; cancelButton.className = 'student-profile-cancel-button'; cancelButton.textContent = 'Cancel';
      const editStatus = document.createElement('small'); editStatus.className = 'student-profile-edit-status'; editStatus.setAttribute('role', 'status');
      editActions.append(saveButton, cancelButton); editForm.append(editActions, editStatus);
      editButton.addEventListener('click', () => { editForm.hidden = !editForm.hidden; dataGrid.hidden = !editForm.hidden; editButton.textContent = editForm.hidden ? '✎ Edit profile' : 'Cancel editing'; });
      cancelButton.addEventListener('click', () => { editForm.hidden = true; dataGrid.hidden = false; editButton.textContent = '✎ Edit profile'; });
      editForm.addEventListener('submit', async event => {
        event.preventDefault();
        if (!editForm.reportValidity()) return;
        saveButton.disabled = true; editStatus.textContent = 'Profile save ho rahi hai…';
        const payload = {}; editFields.forEach(([key]) => payload[key] = editInputs[key].value.trim());
        try {
          const response = await fetch(`${WTECH_API_BASE}/api/profile`, { method: 'PUT', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
          const type = response.headers.get('content-type') || '';
          const result = type.includes('application/json') ? await response.json() : null;
          if (!response.ok) throw new Error(result?.message || 'Profile update nahi ho saka. Backend update route check kijiye.');
          if (!result?.user) throw new Error('Server se updated profile nahi mila.');
          renderHeaderProfile({ ...student, ...result.user });
        } catch (error) { editStatus.textContent = error.message || 'Profile update nahi ho saka.'; }
        finally { saveButton.disabled = false; }
      });

      const divider = document.createElement('div'); divider.className = 'student-profile-divider';
      const dashboard = document.createElement('a'); dashboard.className = 'student-profile-link'; dashboard.href = rootUrl('login.html'); dashboard.innerHTML = '<span aria-hidden="true">▦</span><span>Student Dashboard</span><span aria-hidden="true">↗</span>';
      const continueLink = document.createElement('a'); continueLink.className = 'student-profile-link'; continueLink.href = rootUrl('courses.html'); continueLink.innerHTML = '<span aria-hidden="true">⌁</span><span>Explore Courses</span><span aria-hidden="true">↗</span>';
      const bottom = document.createElement('div'); bottom.className = 'student-profile-bottom';
      const logout = document.createElement('button'); logout.type = 'button'; logout.className = 'student-profile-logout'; logout.innerHTML = '<span aria-hidden="true">⇥</span><span>Logout</span>';
      logout.addEventListener('click', () => {
        fetch(`${WTECH_API_BASE}/api/logout`, { method: 'POST', credentials: 'include' }).catch(() => {});
        localStorage.removeItem(CURRENT_KEY);
        document.querySelectorAll('.student-profile-dropdown').forEach(el=>el.hidden=true);
        document.querySelectorAll('.student-profile-trigger').forEach(el=>el.setAttribute('aria-expanded','false'));
        renderHeaderProfile(null);
        if($('studentDashboard')){ showTab('signin'); setNotice('You have signed out.',true); }
      });
      bottom.appendChild(logout); menu.append(top,editButton,editForm,divider,dashboard,continueLink,bottom); wrap.append(button,menu);
      button.addEventListener('click',event=>{
        event.stopPropagation(); const shouldOpen=menu.hidden;
        document.querySelectorAll('.student-profile-dropdown').forEach(el=>el.hidden=true);
        document.querySelectorAll('.student-profile-trigger').forEach(el=>el.setAttribute('aria-expanded','false'));
        menu.hidden=!shouldOpen; button.setAttribute('aria-expanded',String(shouldOpen));
      });
      wrap.addEventListener('click',event=>event.stopPropagation());
      header.appendChild(wrap);
    });
    positionStudentProfileWraps();
  }
  document.addEventListener('click',()=>{
    document.querySelectorAll('.student-profile-dropdown').forEach(el=>el.hidden=true);
    document.querySelectorAll('.student-profile-trigger').forEach(el=>el.setAttribute('aria-expanded','false'));
  });
  document.addEventListener('keydown',event=>{ if(event.key==='Escape'){
    document.querySelectorAll('.student-profile-dropdown').forEach(el=>el.hidden=true);
    document.querySelectorAll('.student-profile-trigger').forEach(el=>el.setAttribute('aria-expanded','false'));
  }});
  function openStudent(student){
    // Cache only a non-secret identifier. The authenticated cookie and /api/me
    // response are authoritative; private profile fields stay out of storage.
    authStateRevision += 1;
    localStorage.setItem(CURRENT_KEY,JSON.stringify({id:student.id,email:student.email}));
    renderHeaderProfile(student);
    renderDashboard(student);
  }
  async function refreshDashboard(){
    const requestRevision = authStateRevision;
    try {
      const response = await fetch(`${WTECH_API_BASE}/api/me`, { credentials: 'include', cache: 'no-store' });
      if (!response.ok) throw new Error('No active session');
        const result = await response.json();
        if (!result.user) throw new Error('No active session');
        if (requestRevision !== authStateRevision) return;
        openStudent(result.user);
      } catch (_) {
        if (requestRevision !== authStateRevision) return;
        localStorage.removeItem(CURRENT_KEY);
        renderHeaderProfile(null);
      }
    }
  function bindOtherRegistrationField(form, selectId, wrapperId) {
        const select = $(selectId);
        const wrapper = $(wrapperId);
        const input = wrapper && wrapper.querySelector('input');
        if (!select || !wrapper || !input) return;

        const update = () => {
          const isOther = select.value.trim().toLowerCase() === 'other';
          wrapper.hidden = !isOther;
          input.required = isOther;
          if (!isOther) input.value = '';
        };
        select.addEventListener('input', update);
        select.addEventListener('change', update);
        form.addEventListener('reset', () => setTimeout(update, 0));
        update();
      }

  function bindRegistrationChoiceMenus(form) {
        const choices = [...form.querySelectorAll('[data-register-choice]')];
        const close = (choice) => {
          const input = choice.querySelector('input');
          const toggle = choice.querySelector('.choice-toggle');
          const menu = choice.querySelector('.choice-menu');
          menu.hidden = true;
          input.setAttribute('aria-expanded', 'false');
          toggle.setAttribute('aria-expanded', 'false');
        };
        const open = (choice) => {
          const input = choice.querySelector('input');
          const toggle = choice.querySelector('.choice-toggle');
          const menu = choice.querySelector('.choice-menu');
          menu.hidden = false;
          input.setAttribute('aria-expanded', 'true');
          toggle.setAttribute('aria-expanded', 'true');
          filter(choice);
        };
        const filter = (choice) => {
          const query = choice.querySelector('input').value.trim().toLowerCase();
          const menu = choice.querySelector('.choice-menu');
          const options = [...menu.querySelectorAll('[data-value]')];
          let hasMatch = false;
          options.forEach(option => {
            option.hidden = !!query && !option.dataset.value.toLowerCase().includes(query);
            if (!option.hidden) hasMatch = true;
          });
          let emptyState = menu.querySelector('.choice-empty');
          if (!emptyState) {
            emptyState = document.createElement('div');
            emptyState.className = 'choice-empty';
            emptyState.setAttribute('role', 'status');
            emptyState.textContent = 'List mein nahi hai? Aapka likha hua text save hoga.';
            menu.appendChild(emptyState);
          }
          emptyState.hidden = !query || hasMatch;
        };

        choices.forEach(choice => {
          const input = choice.querySelector('input');
          const toggle = choice.querySelector('.choice-toggle');
          const menu = choice.querySelector('.choice-menu');
          input.addEventListener('focus', () => open(choice));
          input.addEventListener('input', () => {
            if (input.name === 'gender' && !['Female', 'Male', 'Other'].includes(input.value)) {
              input.value = '';
            }
            if (menu.hidden) open(choice);
            else filter(choice);
          });
          input.addEventListener('keydown', event => {
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              if (menu.hidden) open(choice);
              menu.querySelector('[data-value]:not([hidden])')?.focus();
            } else if (event.key === 'Escape') {
              close(choice);
            }
          });
          toggle.addEventListener('click', () => menu.hidden ? open(choice) : close(choice));
          menu.querySelectorAll('[data-value]').forEach(option => {
            option.addEventListener('click', () => {
              input.value = option.dataset.value;
              input.dispatchEvent(new Event('input', { bubbles: true }));
              input.dispatchEvent(new Event('change', { bubbles: true }));
              close(choice);
              if (input.value === 'Other') {
                const otherInput = input.dataset.otherInput
                  ? choice.closest('form').querySelector(`[name="${input.dataset.otherInput}"]`)
                  : null;
                otherInput?.focus();
              }
            });
          });
        });

        document.addEventListener('pointerdown', event => {
          choices.forEach(choice => {
            if (!choice.contains(event.target)) close(choice);
          });
        });
        form.addEventListener('reset', () => setTimeout(() => choices.forEach(close), 0));
      }

  function bindRegisterForm(formId, fields) {
        const form = $(formId);
        if (!form) return;

        bindRegistrationChoiceMenus(form);
        bindOtherRegistrationField(form, fields.qualificationSelect, fields.qualificationOtherField);
        bindOtherRegistrationField(form, fields.courseSelect, fields.courseOtherField);
        form.querySelectorAll('[data-password-toggle]').forEach(button => {
          const input = button.closest('.password-input-wrap')?.querySelector('input');
          if (!input) return;
          button.addEventListener('click', () => {
            const show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            button.setAttribute('aria-pressed', String(show));
            button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
            button.title = show ? 'Hide password' : 'Show password';
          });
          form.addEventListener('reset', () => {
            input.type = 'password';
            button.setAttribute('aria-pressed', 'false');
            button.setAttribute('aria-label', 'Show password');
            button.title = 'Show password';
          });
        });

        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          if (!form.reportValidity()) return;

          const message = $(fields.messageId);
          if (message) {
            message.textContent = "Account save ho raha hai...";
            message.classList.remove("auth-error");
          }

          try {
            const formData = new FormData(form);
            const user = Object.fromEntries(formData.entries());

            if (!user.course && user.goal) {
              user.course = user.goal;
            }
            delete user.goal;
            const qualificationChoice = form.elements.namedItem('qualification_choice');
            const courseChoice = form.elements.namedItem('course_choice');
            if (qualificationChoice) {
              user.qualification = qualificationChoice.value.trim().toLowerCase() === 'other'
                ? String(form.elements.namedItem('qualification_other').value || '').trim()
                : qualificationChoice.value;
            }
            if (courseChoice) {
              user.course = courseChoice.value.trim().toLowerCase() === 'other'
                ? String(form.elements.namedItem('course_other').value || '').trim()
                : courseChoice.value;
            }
            delete user.qualification_choice;
            delete user.qualification_other;
            delete user.course_choice;
            delete user.course_other;
            user.email = cleanEmail(user.email);
            if (user.date_of_birth) user.date_of_birth = toDatabaseDate(user.date_of_birth);

            const response = await fetch(`${WTECH_API_BASE}/api/register`, {
              method: "POST",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(user),
            });

            const result = await response.json();

            if (!response.ok) {
              throw new Error(result.message || "Account save nahi ho saka.");
            }

            form.reset();
            openStudent(result.user);

            if (formId === "registerPanel") {
              setNotice("Account ban gaya! Aap automatically login ho gaye hain.", true);
            } else if (message) {
              message.textContent = "Account ban gaya! Aap automatically login ho gaye hain.";
              message.classList.add("is-visible", "is-success");
            } else {
              setNotice(result.message || "Account ban gaya! Aap automatically login ho gaye hain.", true);
            }
            window.location.replace(new URL('/index.html#home', location.origin).href);
          } catch (error) {
            if (message) {
              message.textContent =
                error.message || "Backend se connection nahi ho saka.";
              message.classList.add("auth-error");
            } else {
              setNotice(
                error.message || "Backend se connection nahi ho saka.",
                false
              );
            }
          }
        });
      }
  function init() {
        if ($('signInTab')) $('signInTab').addEventListener('click', () => showTab('signin'));
        if ($('registerTab')) $('registerTab').addEventListener('click', () => showTab('register'));
        // Project 33 registration-tab fallback: ensure the Registration control always switches panels.
        document.addEventListener('click', event => {
          const target = event.target && event.target.closest ? event.target.closest('#registerTab, [data-open-register]') : null;
          if (target && $('registerPanel')) { event.preventDefault(); showTab('register'); }
        });
        document.querySelectorAll('[data-open-register]').forEach(btn => btn.addEventListener('click', () => showTab('register')));
        document.querySelectorAll('[data-open-signin]').forEach(btn => btn.addEventListener('click', () => showTab('signin')));
        bindRegisterForm('homeRegisterForm', {
          name: 'homeRegName', email: 'homeRegEmail', password: 'homeRegPassword',
          qualificationSelect: 'homeRegQualification', qualificationOtherField: 'homeRegQualificationOtherField',
          courseSelect: 'homeRegCourse', courseOtherField: 'homeRegCourseOtherField',
          messageId: 'homeRegisterMessage'
        });
        bindRegisterForm('registerPanel', {
          name: 'authRegName', email: 'authRegEmail', password: 'authRegPassword',
          qualificationSelect: 'authRegQualification', qualificationOtherField: 'authRegQualificationOtherField',
          courseSelect: 'authRegGoal', courseOtherField: 'authRegCourseOtherField'
        });
        const signIn = $("signInPanel");

        if (signIn) {
          bindRegistrationChoiceMenus(signIn);
          signIn.querySelectorAll('[data-password-toggle]').forEach(button => {
            const input = button.closest('.password-input-wrap')?.querySelector('input');
            if (!input) return;
            button.addEventListener('click', () => {
              const show = input.type === 'password';
              input.type = show ? 'text' : 'password';
              button.setAttribute('aria-pressed', String(show));
              button.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
              button.title = show ? 'Hide password' : 'Show password';
            });
          });

          signIn.addEventListener("submit", async (event) => {
            event.preventDefault();

            try {
              const email = cleanEmail($("signInEmail").value);
              const password = $("signInPassword").value;
              const qualification = $("signInQualification").value.trim();

              if (!email || !password || !qualification) {
                throw new Error("Please enter your email, password and qualification.");
              }

              const response = await fetch(`${WTECH_API_BASE}/api/login`, {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password, qualification }),
              });

              const result = await response.json();

              if (!response.ok) {
                throw new Error(result.message || "Login nahi ho saka.");
              }

              openStudent(result.user);
              setNotice("Signed in successfully.", true);
              window.location.replace(new URL('/index.html#home', location.origin).href);
            } catch (error) {
              setNotice(error.message || "Backend se connection nahi ho saka.", false);
            }
          });
        }
        if ($('signOutBtn')) $('signOutBtn').addEventListener('click', () => { fetch(`${WTECH_API_BASE}/api/logout`, { method: 'POST', credentials: 'include' }).catch(() => {}); localStorage.removeItem(CURRENT_KEY); renderHeaderProfile(null); showTab('signin'); setNotice('You have signed out.', true); });
        const params = new URLSearchParams(window.location.search);
        if (params.get('mode') === 'register') showTab('register'); else showTab('signin');
        if (params.get('registered') === '1') setNotice('Registration completed. Please sign in with your new account.', true);
        refreshDashboard();
      }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true }); else init();
  }) ();


  /* =========================================================
     COURSE-SCOPED CODE EDITOR
     Each course and lesson keeps its own draft. The editor label
     and placeholder follow the course currently being studied.
  ========================================================= */
  (function initCourseScopedEditor() {
    const editor = document.getElementById('codeEditor');
    if (!editor) return;

    const languageNames = {
      html: 'HTML', css: 'CSS', javascript: 'JavaScript', python: 'Python',
      java: 'Java', php: 'PHP', c: 'C', cpp: 'C++', csharp: 'C#',
      excel: 'Excel', django: 'Django / Python', backend: 'Backend',
      'advanced-web': 'Web Development'
    };
    const activeCourse = () => String(document.documentElement.dataset.course || window.WTECH_EDITOR_LANGUAGE || 'html').toLowerCase();
    const updateEditorIdentity = () => {
      const course = activeCourse();
      const language = languageNames[course] || String(window.WTECH_EDITOR_LANGUAGE || course).toUpperCase();
      const toolbarLabel = editor.closest('.editor-wrapper')?.querySelector('.editor-toolbar span');
      if (toolbarLabel) toolbarLabel.textContent = course === 'excel' ? 'Excel Practice Sheet' : `${language} Editor`;
      editor.placeholder = `Write your ${language} code here...`;
      editor.setAttribute('aria-label', `${language} code editor`);
    };
    updateEditorIdentity();

    const currentDraftKey = () => {
      const title = document.getElementById('lessonTitle')?.textContent?.trim() || 'lesson-1';
      return `wtech-editor-draft:${activeCourse()}:${title}`;
    };
    editor.addEventListener('input', () => {
      try { localStorage.setItem(currentDraftKey(), editor.value); } catch (error) {
        console.warn('[W.Tech Wasim] Could not save this editor draft.', error);
      }
    });
    if (window.MutationObserver) {
      new MutationObserver(updateEditorIdentity).observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-course']
      });
    }
  })();

  /* =========================================================
     WTECH EDITOR FIX — reliable Run / Preview / Copy / Reset
     Keeps the existing page design and scopes drafts per course+lesson.
     Browser-native execution is supported for HTML, CSS and JavaScript.
     Compiled/server languages are labelled honestly instead of pretending
     that source text was executed without a compiler/runtime.
  ========================================================= */
  (function initReliableCodeEditor() {
    const editor = document.getElementById('codeEditor');
    const output = document.getElementById('codeOutput');
    if (!editor || !output) return;

    const getCourse = () => (
      String(document.documentElement.dataset.course || window.WTECH_EDITOR_LANGUAGE || 'html').toLowerCase()
    );
    const getRunLanguage = () => String(window.WTECH_EDITOR_LANGUAGE || getCourse()).toLowerCase();
    const names = { html: 'HTML', css: 'CSS', javascript: 'JavaScript', python: 'Python', java: 'Java', php: 'PHP', c: 'C', cpp: 'C++', csharp: 'C#', excel: 'Excel', django: 'Django / Python', backend: 'Backend Development', 'advanced-web': 'Advanced Web Development' };
    const activeCourse = () => getCourse();
    const lang = () => names[activeCourse()] || String(window.WTECH_EDITOR_LANGUAGE || activeCourse()).toUpperCase();
    const onlineCompilerCourses = new Set(['python', 'java', 'php', 'c', 'cpp', 'csharp', 'django', 'backend']);
    const activeLesson = () => window.WTECH_ACTIVE_LESSON && typeof window.WTECH_ACTIVE_LESSON === 'object'
      ? window.WTECH_ACTIVE_LESSON
      : null;
    const ensureRunnerNotice = () => {
      const courseNow = activeCourse();
      const mode = activeLesson()?.runMode;
      const usesOnlineCompiler = mode ? mode === 'online' : onlineCompilerCourses.has(courseNow);
      const wrapper = editor.closest('.editor-wrapper');
      if (!wrapper) return;
      let notice = wrapper.parentElement?.querySelector('.online-runner-notice');
      if (!usesOnlineCompiler) {
        notice?.remove();
        return;
      }
      if (!notice) {
        notice = document.createElement('p');
        notice.className = 'online-runner-notice';
        wrapper.insertAdjacentElement('beforebegin', notice);
      }
      notice.textContent = 'Run sends your code to the Wandbox online compiler for execution.';
      notice.style.cssText = 'margin:10px 0;color:#9db2c8;font-size:12px;line-height:1.5';
    };
    const $ = id => document.getElementById(id);
    let lastLesson = '';
    const baselineByLesson = new Map();
    const currentTitle = () => ($('lessonTitle')?.textContent || 'lesson-1').trim();
    const draftKey = title => `wtech-editor-draft:${activeCourse()}:${title}`;
    const getCourseLessons = () => {
      const data = window.WTECH_COURSE_DATA?.[activeCourse()];
      if (Array.isArray(data)) return data;
      if (data && Array.isArray(data.lessons)) return data.lessons;
      return [];
    };
    function baselineFor(title) {
      if (baselineByLesson.has(title)) return baselineByLesson.get(title);
      const match = getCourseLessons().find(item => String(item.title || '').trim() === title);
      const baseline = typeof match?.tryCode === 'string' ? match.tryCode : editor.value;
      baselineByLesson.set(title, baseline);
      return baseline;
    }
    function rememberLessonBaseline() {
      const title = currentTitle();
      if (title !== lastLesson) {
        const match = getCourseLessons().find(item => String(item.title || '').trim() === title);
        if (typeof match?.tryCode === 'string') baselineByLesson.set(title, match.tryCode);
        else if (!baselineByLesson.has(title)) baselineByLesson.set(title, editor.value);
        lastLesson = title;
      }
    }
    function saveDraft() {
      try { localStorage.setItem(draftKey(currentTitle()), editor.value); } catch (_) { /* Storage may be disabled. */ }
    }
    function pageDoc(body, head = '') {
      return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' + head + '</head><body>' + body + '</body></html>';
    }
    function excelWorkbookPage(code) {
      const escapeExcelHtml = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
      const matrix = Array.from({ length: 18 }, () => Array(10).fill(''));
      const columnIndex = letters => letters.split('').reduce((value, letter) => value * 26 + letter.charCodeAt(0) - 64, 0) - 1;
      const lines = String(code).split(/\r?\n/).filter(line => line.trim());
      lines.forEach((line, rowIndex) => {
        const address = line.match(/^\s*([A-Z]{1,3})(\d+)\s*:\s*(.*)$/i);
        if (address) {
          const row = Number(address[2]) - 1;
          const col = columnIndex(address[1].toUpperCase());
          if (row >= 0 && row < matrix.length && col >= 0 && col < matrix[0].length) matrix[row][col] = address[3];
          return;
        }
        if (line.trimStart().startsWith('=')) {
          if (rowIndex < matrix.length) matrix[rowIndex][0] = line;
          return;
        }
        const values = line.includes('\t') ? line.split('\t') : line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/);
        values.slice(0, matrix[0].length).forEach((value, col) => {
          if (rowIndex < matrix.length) matrix[rowIndex][col] = value.trim().replace(/^"|"$/g, '');
        });
      });
      const columns = 'ABCDEFGHIJ'.split('');
      const cells = matrix.map((row, i) => `<tr><th class="row-head">${i + 1}</th>${row.map((value, j) => `<td contenteditable="true" spellcheck="false"${i === 0 && j === 0 ? ' class="selected-cell"' : ''}>${escapeExcelHtml(value)}</td>`).join('')}</tr>`).join('');
      const style = `<style>
      *{box-sizing:border-box}html,body{width:100%;min-height:100%;margin:0;font:14px/1.4 "Segoe UI",Arial,sans-serif;color:#242424;background:#f3f5f4}
      .app{min-height:100vh;display:flex;flex-direction:column;background:#fff}.titlebar{height:42px;padding:0 16px;display:flex;align-items:center;gap:12px;background:#107c41;color:white}
      .excel-mark{font-weight:800;font-size:20px}.book-title{font-size:14px;font-weight:600}.window-actions{margin-left:auto;letter-spacing:14px}
      .tabs{height:38px;display:flex;align-items:center;gap:24px;padding:0 20px;border-bottom:1px solid #d6d9d7;color:#333}.tabs b{color:#107c41;border-bottom:3px solid #107c41;height:38px;padding-top:10px}
      .ribbon{min-height:62px;padding:9px 18px;display:flex;align-items:center;gap:22px;background:#fafbfa;border-bottom:1px solid #d6d9d7;color:#39433c}.tool{min-width:56px;text-align:center;font-size:12px}.tool strong{display:block;font-size:18px;color:#217346;font-weight:500}
      .formula{height:38px;display:flex;align-items:center;gap:8px;padding:4px 12px;border-bottom:1px solid #d5d9d6}.name-box{width:72px;padding:5px 8px;border:1px solid #b9c2bc;background:#fff}.fx{font-family:Georgia,serif;font-style:italic;color:#555}.formula-value{flex:1;min-width:0;padding:5px 8px;border:1px solid #b9c2bc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .sheet-wrap{flex:1;min-height:300px;overflow:auto;background:#fff}.sheet{border-collapse:collapse;table-layout:fixed;min-width:100%;width:max-content}.sheet th,.sheet td{height:25px;min-width:112px;padding:3px 7px;border:1px solid #d9dfda;text-align:left;white-space:nowrap}.sheet .col-head,.sheet .row-head,.corner{min-width:42px;width:42px;background:#f1f3f2;color:#59625c;text-align:center;font-weight:500}.sheet .selected-cell{outline:2px solid #217346;outline-offset:-2px;background:#f5fbf7}.sheet td[contenteditable="true"]{cursor:text;min-width:112px}.sheet td[contenteditable="true"]:focus{outline:2px solid #217346;outline-offset:-2px;background:#f4fbf6}
      .sheet-tabs{height:38px;display:flex;align-items:center;gap:18px;padding:0 18px;border-top:1px solid #cbd3ce;background:#f6f8f6;color:#505b54}.sheet-tabs .active{height:38px;padding:10px 4px 0;color:#107c41;border-bottom:3px solid #107c41;font-weight:700}.status{height:24px;padding:4px 14px;background:#107c41;color:#fff;font-size:11px}
      .ribbon-tab,.tool,.sheet-tab,#add-sheet{font:inherit;border:0;background:transparent;cursor:pointer;color:inherit}.ribbon-tab{height:38px;padding:0 8px;white-space:nowrap}.ribbon-tab.active{color:#107c41;border-bottom:3px solid #107c41;font-weight:700}.ribbon .tool{padding:6px 9px;border-radius:4px;white-space:nowrap}.ribbon .tool:hover,.ribbon-tab:hover,.sheet-tab:hover{background:#e7f3eb}.formula input{font:inherit}.formula .formula-value{height:28px}.sheet.no-grid td{border-color:transparent}.sheet.table-style tbody tr:nth-child(even){background:#edf7f0}.sheet.filter-on thead th{background:#dcefe2}.sheet-tabs{gap:10px}.sheet-tabs #sheet-list{display:flex;gap:16px;overflow:auto}.sheet-tab{height:38px;padding:0 5px}.sheet-tab.active{color:#107c41;border-bottom:3px solid #107c41;font-weight:700}.status span{float:right}.sheet td[contenteditable=false]{background:#f4f4f4;color:#777}@media(max-width:600px){.tabs{gap:4px;overflow-x:auto;white-space:nowrap;padding-inline:8px;scrollbar-width:none;-ms-overflow-style:none;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}.tabs::-webkit-scrollbar{display:none;width:0;height:0}.ribbon{gap:5px;overflow-x:auto;align-items:stretch;padding:6px;scrollbar-width:none;-ms-overflow-style:none;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch}.ribbon::-webkit-scrollbar{display:none;width:0;height:0}.tool{min-width:62px}.titlebar{padding-inline:10px}.book-title{font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.formula{padding:4px 6px}.name-box{width:58px}.sheet-wrap{min-height:280px}.sheet th,.sheet td{min-width:90px}.status span{display:none}}
    </style>`;
      const content = `<main class="app"><header class="titlebar"><span class="excel-mark">▦ Excel</span><span class="book-title">Practice Workbook — ${escapeExcelHtml(currentTitle())}</span><span class="window-actions">●</span></header><nav class="tabs">${['Home', 'Insert', 'Page Layout', 'Formulas', 'Data', 'Review', 'View', 'Help'].map((tab, i) => `<button type="button" class="ribbon-tab ${i === 0 ? 'active' : ''}" data-tab="${tab}">${tab}</button>`).join('')}</nav><section class="ribbon" id="ribbon"></section><div class="formula"><input class="name-box" id="cell-name" value="A1" aria-label="Cell address"><span class="fx">fx</span><input class="formula-value" id="formula-value" placeholder="Type a value or formula" aria-label="Cell value or formula"></div><section class="sheet-wrap"><table class="sheet"><thead><tr><th class="corner"></th>${columns.map(col => `<th class="col-head">${col}</th>`).join('')}</tr></thead><tbody>${cells}</tbody></table></section><footer class="sheet-tabs"><button type="button" id="add-sheet" aria-label="Add sheet">＋</button><div id="sheet-list"><button type="button" class="sheet-tab active">Sheet1</button><button type="button" class="sheet-tab">Sheet2</button><button type="button" class="sheet-tab">Sheet3</button></div></footer><div class="status" id="status">Ready <span>Excel Practice Workbook · Changes are local to this page</span></div></main>
    <script>
    (function(){
      var ribbon=document.getElementById('ribbon'), status=document.getElementById('status'), selected=null;
      var commands={
       'Home':[['▤','Paste','paste'],['B','Bold','bold'],['I','Italic','italic'],['U','Underline','underline'],['＋','Add Row','row'],['▦','Format Cells','format'],['∑','AutoSum','sum']],
       'Insert':[['▦','Table','table'],['▥','Chart','chart'],['T','Text','text']],
       'Page Layout':[['↔','Fit Width','fit'],['▤','Gridlines','grid'],['▣','Print View','print']],
       'Formulas':[['fx','SUM','sum'],['ƒ','AVERAGE','average'],['#','COUNT','count'],['✓','Recalculate','recalc']],
       'Data':[['↕','Sort A–Z','sort'],['⌕','Filter','filter'],['×','Remove Empty','clean']],
       'Review':[['✓','Spell Check','spell'],['🔒','Protect Sheet','protect'],['💬','Add Note','note']],
       'View':[['⊞','Gridlines','grid'],['＋','Zoom In','zoomin'],['−','Zoom Out','zoomout'],['⛶','Full Width','fit']],
       'Help':[['?','Workbook Help','help'],['↺','Reset Sheet','reset']]
      };
      function setStatus(msg){status.firstChild.nodeValue=msg+' ';}
      function addr(cell){var row=cell.parentElement.rowIndex;var col=cell.cellIndex;var n=col,s='';while(n>0){var r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26)}return s+row;}
      function choose(cell){if(selected)selected.classList.remove('selected-cell');selected=cell;cell.classList.add('selected-cell');document.getElementById('cell-name').value=addr(cell);document.getElementById('formula-value').value=cell.dataset.formula||cell.textContent;}
      document.querySelectorAll('.sheet td[contenteditable]').forEach(function(cell){cell.addEventListener('focus',function(){choose(cell)});cell.addEventListener('click',function(){choose(cell)});cell.addEventListener('input',function(){document.getElementById('formula-value').value=cell.textContent;setStatus('Edited '+addr(cell))});});
      function getCell(a){var m=String(a).toUpperCase().match(/^([A-Z]+)([0-9]+)$/);if(!m)return null;var col=0;for(var i=0;i<m[1].length;i++)col=col*26+m[1].charCodeAt(i)-64;return document.querySelector('.sheet tbody tr:nth-child('+Number(m[2])+') td:nth-of-type('+col+')');}
      function evalFormula(value){
        if(!value||value[0]!=='=')return value;
        var match=value.match(/^=(SUM|AVERAGE|COUNT)\\(([A-Z]+[0-9]+):([A-Z]+[0-9]+)\\)$/i);
        if(!match)return '#UNSUPPORTED';
        var start=match[2].match(/([A-Z]+)([0-9]+)/),end=match[3].match(/([A-Z]+)([0-9]+)/);
        if(!start||!end)return '#ERROR';
        var colStart=start[1].charCodeAt(0)-64,colEnd=end[1].charCodeAt(0)-64;
        var rowStart=Number(start[2]),rowEnd=Number(end[2]),values=[];
        for(var row=Math.min(rowStart,rowEnd);row<=Math.max(rowStart,rowEnd);row++){
          for(var col=Math.min(colStart,colEnd);col<=Math.max(colStart,colEnd);col++){
            var cell=document.querySelector('.sheet tbody tr:nth-child('+row+') td:nth-of-type('+col+')');
            if(cell&&cell.textContent.trim()!==''&&!isNaN(Number(cell.textContent)))values.push(Number(cell.textContent));
          }
        }
        if(match[1].toUpperCase()==='COUNT')return String(values.length);
        if(!values.length)return '0';
        var total=values.reduce(function(sum,item){return sum+item},0);
        return String(match[1].toUpperCase()==='AVERAGE'?total/values.length:total);
      }
      document.getElementById('formula-value').addEventListener('change',function(){
        if(!selected)return;
        var formula=this.value;
        selected.dataset.formula=formula;
        var result=evalFormula(formula);
        selected.textContent=result;
        setStatus(result==='#UNSUPPORTED'?'Unsupported formula: use SUM, AVERAGE or COUNT with a cell range':'Updated '+addr(selected));
      });
      document.getElementById('cell-name').addEventListener('change',function(){var c=getCell(this.value);if(c)choose(c);else setStatus('Cell address not found');});
      function action(cmd){if(cmd==='bold'||cmd==='italic'||cmd==='underline'){if(selected)selected.style.fontWeight=cmd==='bold'?(selected.style.fontWeight==='bold'?'':'bold'):selected.style.fontWeight; if(selected&&cmd==='italic')selected.style.fontStyle=selected.style.fontStyle==='italic'?'':'italic';if(selected&&cmd==='underline')selected.style.textDecoration=selected.style.textDecoration==='underline'?'':'underline';}
       else if(cmd==='sum'||cmd==='average'||cmd==='count'){if(!selected)choose(document.querySelector('.sheet td'));document.getElementById('formula-value').value='='+({sum:'SUM',average:'AVERAGE',count:'COUNT'}[cmd])+'(A1:A5)';document.getElementById('formula-value').dispatchEvent(new Event('change'));}
       else if(cmd==='grid'){document.querySelector('.sheet').classList.toggle('no-grid');}
       else if(cmd==='zoomin'||cmd==='zoomout'){var t=document.querySelector('.sheet');var z=Number(t.dataset.zoom||100)+(cmd==='zoomin'?10:-10);z=Math.max(60,Math.min(150,z));t.dataset.zoom=z;t.style.zoom=(z/100);setStatus('Zoom '+z+'%');}
       else if(cmd==='fit'){document.querySelector('.sheet-wrap').scrollLeft=0;setStatus('Workbook fitted to view');}
       else if(cmd==='sort'){var tb=document.querySelector('.sheet tbody');Array.from(tb.rows).sort(function(a,b){if(a.rowIndex===0)return -1;return a.cells[1].textContent.localeCompare(b.cells[1].textContent,undefined,{numeric:true})}).forEach(function(r){tb.appendChild(r)});setStatus('Sorted by column A');}
       else if(cmd==='filter'){document.querySelector('.sheet').classList.toggle('filter-on');setStatus('Filter mode toggled (use column values to review data)');}
       else if(cmd==='clean'){document.querySelectorAll('.sheet tbody tr').forEach(function(r){if(Array.from(r.cells).slice(1).every(function(c){return !c.textContent.trim()}))r.style.display='none'});setStatus('Empty rows hidden');}
       else if(cmd==='row'){var tb=document.querySelector('.sheet tbody'),tr=tb.insertRow();tr.innerHTML='<th class="row-head">'+(tb.rows.length)+'</th>'+Array.from({length:10},function(){return '<td contenteditable="true" spellcheck="false"></td>'}).join('');tr.querySelectorAll('td').forEach(function(c){c.addEventListener('focus',function(){choose(c)});c.addEventListener('click',function(){choose(c)});});setStatus('Row added');}
       else if(cmd==='table'){document.querySelector('.sheet').classList.toggle('table-style');setStatus('Table style toggled');}
       else if(cmd==='chart'){var vals=Array.from(document.querySelectorAll('.sheet tbody tr')).map(function(r){return r.cells[2]?Number(r.cells[2].textContent):0}).filter(Number.isFinite);var box=document.getElementById('chart-preview');if(!box){box=document.createElement('div');box.id='chart-preview';box.style.cssText='padding:12px;background:#eef8f0;border:1px solid #9bc8a8;color:#185c32';document.querySelector('.sheet-wrap').before(box)}box.textContent='Chart preview: '+vals.slice(0,8).join('  ▮  ');}
       else if(cmd==='text'||cmd==='note'){if(selected){selected.textContent+=cmd==='note'?' [Note]':' Text';setStatus(cmd==='note'?'Note added':'Text added to selected cell')}}
       else if(cmd==='protect'){document.querySelectorAll('.sheet td').forEach(function(c){c.contentEditable=c.contentEditable==='false'?'true':'false'});setStatus('Sheet protection toggled');}
       else if(cmd==='reset'){if(confirm('Reset this practice sheet? Your current edits will be cleared.'))location.reload();}
       else if(cmd==='print'){window.print();}
       else if(cmd==='spell'){setStatus('Spell check: review cell text manually');}
       else if(cmd==='help'){alert('Excel Practice Workbook: select a cell, type a value or formula in the fx field, and use the tabs to explore workbook tools. SUM, AVERAGE and COUNT work on ranges such as A1:A5.');}
       else if(cmd==='paste'){if(selected)selected.focus();setStatus('Select a cell and type or paste content');}
       else if(cmd==='format'){if(selected){selected.style.backgroundColor=selected.style.backgroundColor?'':'#fff4ce';selected.style.textAlign=selected.style.textAlign==='right'?'left':'right';}}
       else if(cmd==='recalc'){document.querySelectorAll('.sheet td[data-formula]').forEach(function(c){c.textContent=evalFormula(c.dataset.formula)});setStatus('Formulas recalculated');}
      }
      function renderRibbon(tab){ribbon.innerHTML='';(commands[tab]||[]).forEach(function(item){var b=document.createElement('button');b.type='button';b.className='tool';b.innerHTML='<strong>'+item[0]+'</strong>'+item[1];b.addEventListener('click',function(){action(item[2])});ribbon.appendChild(b)});document.querySelectorAll('.ribbon-tab').forEach(function(b){b.classList.toggle('active',b.dataset.tab===tab)});}
      document.querySelectorAll('.ribbon-tab').forEach(function(b){b.addEventListener('click',function(){renderRibbon(b.dataset.tab)});});
      document.getElementById('add-sheet').addEventListener('click',function(){var list=document.getElementById('sheet-list'),n=list.children.length+1,b=document.createElement('button');b.type='button';b.className='sheet-tab';b.textContent='Sheet'+n;b.addEventListener('click',function(){document.querySelectorAll('.sheet-tab').forEach(function(x){x.classList.remove('active')});b.classList.add('active');setStatus(b.textContent+' selected (single-sheet editing view)')});list.appendChild(b);b.click();});
      document.querySelectorAll('.sheet-tab').forEach(function(b){b.addEventListener('click',function(){document.querySelectorAll('.sheet-tab').forEach(function(x){x.classList.remove('active')});b.classList.add('active');setStatus(b.textContent+' selected (single-sheet editing view)')});});
      var first=document.querySelector('.sheet td');if(first)choose(first);renderRibbon('Home');
    })();
    </script>`;
      return pageDoc(content, '<title>Excel Practice Workbook</title>' + style);
    }
    // Excel course workbook UI - matches a desktop Microsoft Excel blank workbook.
    excelWorkbookPage = function excelWorkbookPage(code) {
      const escapeText = value => String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
      })[char]);

      const columns = 'ABCDEFGHIJKL';
      const rows = 24;
      const matrix = Array.from({ length: rows }, () => Array(columns.length).fill(''));

      String(code || '').split(/\r?\n/).forEach((line, index) => {
        const address = line.match(/^\s*([A-Z]{1,3})(\d+)\s*:\s*(.*)$/i);
        if (address) {
          const col = address[1].toUpperCase().charCodeAt(0) - 65 +
            (address[1].length > 1 ? (address[1].charCodeAt(1) - 64) * 26 : 0);
          const row = Number(address[2]) - 1;
          if (row >= 0 && row < rows && col >= 0 && col < columns.length) {
            matrix[row][col] = address[3];
          }
          return;
        }
        const values = line.includes('\t')
          ? line.split('\t')
          : line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/);
        if (index < rows) {
          values.slice(0, columns.length).forEach((value, col) => {
            matrix[index][col] = value.trim().replace(/^"|"$/g, '');
          });
        }
      });

      const cells = matrix.map((row, rowIndex) =>
        `<tr><th class="excel-row-head">${rowIndex + 1}</th>${row.map((value, colIndex) =>
          `<td data-address="${columns[colIndex]}${rowIndex + 1}" contenteditable="true" spellcheck="false">${escapeText(value)}</td>`
        ).join('')}</tr>`
      ).join('');

      const style = `<style>
      *{box-sizing:border-box}html,body{width:100%;height:100%;margin:0;overflow:hidden;font-family:"Segoe UI",Arial,sans-serif;color:#262626;background:#e9ece9}
      button,input{font-family:inherit}.excel-app{height:100vh;min-height:520px;background:#fff;display:flex;flex-direction:column;overflow:hidden}
      .titlebar{height:31px;flex:0 0 31px;background:#217346;color:#fff;display:flex;align-items:center;padding:0 10px;border-bottom:1px solid #185c37}
      .excel-app-icon{width:24px;height:24px;margin-right:7px;display:grid;place-items:center;font-size:18px;font-weight:800}
      .quick-access{display:flex;align-items:center;gap:11px;width:150px;font-size:17px;color:#dcf0e5}.quick-access span:first-child{font-size:15px}
      .title-name{position:absolute;left:50%;transform:translateX(-50%);font-size:13px;color:#eff8f3}.window-controls{margin-left:auto;display:flex;gap:24px;font-size:15px;color:#cfe7da}
      .ribbon-tabs{height:36px;flex:0 0 36px;background:#fff;border-bottom:1px solid #cad3cd;display:flex;align-items:stretch;padding-left:54px;overflow:hidden}
      .ribbon-tab{border:0;border-bottom:3px solid transparent;background:transparent;padding:0 14px;color:#1f2a24;font-size:13px;cursor:pointer;white-space:nowrap}
      .ribbon-tab.active{color:#217346;border-bottom-color:#217346;font-weight:600}.ribbon-tab:hover{background:#edf5ef}
      .ribbon{height:80px;flex:0 0 80px;background:#f7f8f7;border-bottom:1px solid #bac5bd;display:flex;align-items:stretch;padding:6px 8px 5px;overflow:hidden}
      .ribbon-group{display:flex;align-items:flex-end;gap:3px;padding:0 8px;border-right:1px solid #d2d7d3}.ribbon-group:last-child{border-right:0}
      .ribbon-tool{min-width:45px;height:66px;border:0;background:transparent;color:#263229;font-size:11px;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:4px;padding:3px 5px;cursor:pointer}
      .ribbon-tool:hover{background:#dcece2}.tool-icon{height:30px;min-width:28px;display:grid;place-items:center;font-size:22px;color:#217346}
      .ribbon-tool.wide{min-width:64px}.paste-tool{min-width:58px}.paste-tool .tool-icon{font-size:28px;color:#2f73b5}
      .font-tools{align-items:flex-start;justify-content:flex-start;width:235px}.font-row{height:31px;width:100%;display:flex;gap:4px;align-items:center}
      .font-row.bottom{height:28px}.mini-control{height:24px;border:1px solid #c1c9c3;background:#fff;font-size:12px;padding:2px 7px}.font-name{width:112px}.font-size{width:48px}
      .bold{font-weight:800}.italic{font-style:italic}.underline{text-decoration:underline}.align-grid{display:grid;grid-template-columns:repeat(3,24px);gap:1px}.align-grid button,.simple-icons button{width:24px;height:24px;border:0;background:transparent;font-size:16px;color:#354138}
      .formula-bar{height:31px;flex:0 0 31px;display:flex;align-items:center;gap:7px;padding:3px 8px;border-bottom:1px solid #bfc8c1;background:#fff}
      .name-box{width:78px;height:24px;border:1px solid #abb8af;background:#fff;padding:2px 7px;font-size:12px}.formula-mark{width:28px;height:24px;border:0;border-right:1px solid #d2d7d3;background:#fff;font-family:Georgia,serif;font-style:italic;font-size:16px;color:#5a665e}
      .formula-input{height:24px;min-width:0;flex:1;border:1px solid #abb8af;padding:2px 8px;font-size:12px;background:#fff}
      .sheet-area{flex:1;min-height:0;display:flex;overflow:hidden;background:#fff}
      .select-column{width:36px;flex:0 0 36px;border-right:1px solid #c7cec9}.corner-cell{height:31px;border-right:1px solid #bdc7c0;border-bottom:1px solid #bdc7c0;background:#eef1ef;position:relative}
      .corner-cell:after{content:"";position:absolute;right:3px;bottom:3px;border:5px solid transparent;border-right-color:#8b978f;border-bottom-color:#8b978f}
      .row-head-cell{width:36px;height:25px;border-bottom:1px solid #d8ddda;background:#eef1ef;text-align:center;font-size:12px;color:#57615a}
      .grid-scroll{flex:1;overflow:auto;background:#fff}
      .excel-sheet{border-collapse:collapse;table-layout:fixed;width:100%;min-width:1125px;font-size:12px}
      .excel-sheet th,.excel-sheet td{height:25px;border-right:1px solid #cbd2cd;border-bottom:1px solid #cbd2cd;padding:2px 7px;overflow:hidden;white-space:nowrap}
      .excel-sheet .corner,.excel-sheet .excel-col-head{height:31px;background:#eef1ef;text-align:center;color:#344038;font-weight:400;font-size:12px}
      .excel-sheet .excel-col-head{width:96px;border-bottom:1px solid #bdc7c0}
      .excel-sheet .excel-row-head{width:36px;min-width:36px;background:#eef1ef;text-align:center;color:#59635d;font-weight:400}
      .excel-sheet td{min-width:96px;color:#202820;outline:0}.excel-sheet td.selected{outline:2px solid #217346;outline-offset:-2px;position:relative;z-index:2}
      .sheet-footer{height:38px;flex:0 0 38px;border-top:1px solid #bfc8c1;background:#f3f5f3;display:flex;align-items:center;padding:0 10px}
      .sheet-nav{display:flex;align-items:center;gap:13px;width:72px;color:#7a837e;font-size:16px}.sheet-tab-wrap{height:38px;display:flex;align-items:center}
      .sheet-tab{height:38px;border:0;border-left:1px solid #d5dad6;border-right:1px solid #d5dad6;border-top:0;border-bottom:3px solid #217346;background:#fff;color:#217346;font-size:12px;font-weight:600;padding:0 16px}
      .add-sheet{border:0;background:transparent;font-size:19px;color:#6d766f;width:32px;height:32px}.sheet-tabs-spacer{flex:1;border-bottom:1px solid #d5dad6;height:38px}
      .statusbar{height:24px;flex:0 0 24px;border-top:1px solid #c6cec8;background:#f7f8f7;display:flex;align-items:center;padding:0 10px;font-size:11px;color:#4d5751}
      .status-right{margin-left:auto;display:flex;align-items:center;gap:18px}.view-icons{letter-spacing:8px;color:#647069}.zoom-control{display:flex;align-items:center;gap:7px}.zoom-track{width:90px;height:4px;background:#d9dfdb;position:relative}.zoom-track:after{content:"";position:absolute;left:16px;top:-4px;width:8px;height:12px;border:1px solid #718078;background:#fff}
      @media(max-width:760px){.ribbon-tabs{padding-left:8px}.ribbon{overflow-x:auto}.title-name{display:none}.quick-access{width:85px}.window-controls{gap:10px}.excel-sheet{min-width:850px}.zoom-track{width:55px}.ribbon-tabs .ribbon-tab{padding:0 9px}}
    </style>`;

      const content = `<main class="excel-app">
      <header class="titlebar">
        <span class="excel-app-icon">▦</span>
        <div class="quick-access"><span>⟲</span><span>↶</span><span>↷</span></div>
        <span class="title-name">Book1 - Excel</span>
        <div class="window-controls"><span>—</span><span>□</span><span>×</span></div>
      </header>
      <nav class="ribbon-tabs">
        ${['File', 'Home', 'Insert', 'Page Layout', 'Formulas', 'Data', 'Review', 'View', 'Help'].map((tab, index) =>
        `<button class="ribbon-tab ${index === 1 ? 'active' : ''}" type="button" data-tab="${tab}">${tab}</button>`
      ).join('')}
      </nav>
      <section class="ribbon">
        <div class="ribbon-group paste-tool"><button class="ribbon-tool paste-tool" type="button"><span class="tool-icon">▧</span><span>Paste</span></button></div>
        <div class="ribbon-group font-tools">
          <div class="font-row"><button class="mini-control font-name" type="button">Calibri</button><span>⌄</span><button class="mini-control font-size" type="button">11</button><span>⌄</span></div>
          <div class="font-row bottom"><button class="mini-control bold" type="button">B</button><button class="mini-control italic" type="button">I</button><button class="mini-control underline" type="button">U</button><span>▾</span></div>
        </div>
        <div class="ribbon-group"><div class="align-grid"><button type="button">≡</button><button type="button">≡</button><button type="button">≡</button><button type="button">≡</button><button type="button">≡</button><button type="button">≡</button></div></div>
        <div class="ribbon-group"><button class="ribbon-tool wide" type="button"><span class="tool-icon">#</span><span>Number</span></button></div>
        <div class="ribbon-group"><button class="ribbon-tool wide" type="button"><span class="tool-icon">≡</span><span>Conditional<br>Formatting</span></button><button class="ribbon-tool wide" type="button"><span class="tool-icon">▦</span><span>Format as Table</span></button></div>
        <div class="ribbon-group"><button class="ribbon-tool wide" type="button"><span class="tool-icon">⌕</span><span>Insert</span></button><button class="ribbon-tool wide" type="button"><span class="tool-icon">▧</span><span>Delete</span></button></div>
        <div class="ribbon-group"><button class="ribbon-tool wide" type="button"><span class="tool-icon">∑</span><span>Editing</span></button></div>
      </section>
      <div class="formula-bar">
        <input id="excel-name-box" class="name-box" value="A1" aria-label="Cell address">
        <button id="excel-fx" class="formula-mark" type="button" aria-label="Formula">ƒx</button>
        <input id="excel-formula" class="formula-input" aria-label="Formula bar">
      </div>
      <section class="sheet-area">
        <div class="select-column"><div class="corner-cell"></div>${matrix.map(() => '<div class="row-head-cell"></div>').join('')}</div>
        <div class="grid-scroll">
          <table class="excel-sheet">
            <thead><tr><th class="corner"></th>${columns.split('').map(col => `<th class="excel-col-head">${col}</th>`).join('')}</tr></thead>
            <tbody>${cells}</tbody>
          </table>
        </div>
      </section>
      <footer class="sheet-footer">
        <div class="sheet-nav"><span>‹</span><span>›</span></div>
        <div class="sheet-tab-wrap"><button class="sheet-tab" type="button">Sheet1</button></div>
        <button class="add-sheet" type="button" aria-label="Add sheet">＋</button>
        <div class="sheet-tabs-spacer"></div>
      </footer>
      <footer class="statusbar">
        <span id="excel-status">Ready</span>
        <div class="status-right"><span class="view-icons">▦ ▤ ▥</span><div class="zoom-control"><span>−</span><span class="zoom-track"></span><span>＋</span><span id="excel-zoom">100%</span></div></div>
      </footer>
    </main>
    <script>
      (function(){
        var selected=document.querySelector('.excel-sheet td');
        var nameBox=document.getElementById('excel-name-box');
        var formula=document.getElementById('excel-formula');
        var status=document.getElementById('excel-status');
        function choose(cell){
          if(!cell)return;
          if(selected)selected.classList.remove('selected');
          selected=cell;
          selected.classList.add('selected');
          nameBox.value=cell.dataset.address;
          formula.value=cell.dataset.formula||cell.textContent;
        }
        document.querySelectorAll('.excel-sheet td').forEach(function(cell){
          cell.addEventListener('focus',function(){choose(cell)});
          cell.addEventListener('click',function(){choose(cell)});
          cell.addEventListener('input',function(){formula.value=cell.textContent;status.textContent='Edited '+cell.dataset.address});
        });
        formula.addEventListener('change',function(){
          if(!selected)return;
          selected.dataset.formula=formula.value;
          var value=formula.value;
          if(/^=SUM\\(([A-Z]+)(\\d+):([A-Z]+)(\\d+)\\)$/i.test(value)){
            var match=value.match(/^=SUM\\(([A-Z]+)(\\d+):([A-Z]+)(\\d+)\\)$/i);
            var c1=match[1].charCodeAt(0)-64,c2=match[3].charCodeAt(0)-64;
            var total=0;
            for(var r=Math.min(Number(match[2]),Number(match[4]));r<=Math.max(Number(match[2]),Number(match[4]));r++){
              for(var c=Math.min(c1,c2);c<=Math.max(c1,c2);c++){
                var cell=document.querySelector('.excel-sheet td[data-address="'+String.fromCharCode(64+c)+r+'"]');
                if(cell&&!isNaN(Number(cell.textContent)))total+=Number(cell.textContent);
              }
            }
            selected.textContent=String(total);
          }else if(value&&!value.startsWith('=')){selected.textContent=value}
          status.textContent='Updated '+selected.dataset.address;
        });
        nameBox.addEventListener('change',function(){
          var cell=document.querySelector('.excel-sheet td[data-address="'+nameBox.value.toUpperCase().replace(/[^A-Z0-9]/g,'')+'"]');
          if(cell)choose(cell);else status.textContent='Name is not valid';
        });
        document.querySelectorAll('.ribbon-tab').forEach(function(tab){
          tab.addEventListener('click',function(){
            document.querySelectorAll('.ribbon-tab').forEach(function(item){item.classList.remove('active')});
            tab.classList.add('active');
          });
        });
        choose(selected);
      })();
    </script>`;

      return pageDoc(content, `<title>Excel Practice Workbook</title>${style}`);
    };
    // Online execution only starts after the learner presses Run.
    function clearOutputUntilRun() {
      output.srcdoc = '';
    }
    function showError(message) {
      const safe = String(message || 'Unknown error').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
      output.srcdoc = pageDoc('<main style="font:14px/1.5 system-ui;padding:16px;color:#b91c1c"><h3>⚠️ Code Error</h3><pre style="white-space:pre-wrap;background:#fff1f2;padding:12px;border-radius:8px">' + safe + '</pre><p style="color:#555">Fix the code, then click Run again.</p></main>');
    }
    function renderCompilerResult(result) {
      const courseNow = activeCourse();
      const escape = value => String(value || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
      const isBusy = result.status === '126' && /OCI runtime|resource temporarily unavailable/i.test(result.compilerOutput || '');
      const compileText = isBusy
        ? 'The online compiler is busy. Please wait briefly, then click Run again.'
        : result.compilerOutput || '';
      const programText = result.programOutput || '';
      const failed = result.status !== '0';
      const sections = [
        compileText ? `<section><h3>${isBusy ? 'Please try again shortly' : 'Compiler message'}</h3><pre>${escape(compileText)}</pre></section>` : '',
        `<section><h3>${failed ? 'Error / output' : 'Program output'}</h3><pre>${escape(programText || (failed ? 'The code could not run.' : '(The program ran but produced no output.)'))}</pre></section>`
      ].filter(Boolean).join('');
      const note = courseNow === 'django'
        ? '<p class="runner-note">A Python snippet runs here. A separate Django project setup is required to run Django packages or servers.</p>'
        : '';
      const style = '<style>body{margin:0;background:#091321;color:#e7eef8;font:14px/1.55 system-ui}.runner-result{padding:18px}.runner-heading{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap;color:#4ee3c0}.runner-heading span,small{color:#9db2c8;font-size:12px}section{margin-top:16px}h3{font-size:13px;margin:0 0 7px;color:#bdd2e8}pre{margin:0;padding:13px;background:#0d1b2c;border:1px solid #24384e;border-radius:8px;white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.55 Consolas,monospace;color:#e7eef8}.runner-failed .runner-heading{color:#ff9a9a}.runner-note{margin-top:14px;padding:10px;border-left:3px solid #e4b85c;background:#182236;color:#d9e3f2}</style>';
      output.srcdoc = pageDoc(`<main class="runner-result ${failed ? 'runner-failed' : ''}"><div class="runner-heading"><strong>${failed ? 'Run failed' : 'Run complete'}</strong><span>${escape(result.language)} · ${escape(result.compiler)}</span></div>${sections}${note}<small>The code ran in the online compiler.</small></main>`, `<title>${escape(lang())} output</title>${style}`);
    }
    function showSourceOnly(code, message) {
      const escape = value => String(value || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
      output.srcdoc = pageDoc(`<main style="font:15px/1.5 system-ui;padding:16px"><h2>${escape(lang())} Reference Example</h2><p>${escape(message || 'This lesson is a reference example and is not executable in the browser.')}</p><pre style="white-space:pre-wrap;overflow-wrap:anywhere;background:#111827;color:#e5e7eb;padding:14px;border-radius:8px">${escape(code)}</pre></main>`);
    }
    function runJavaScriptPreview(code) {
      const source = JSON.stringify(code).replace(/<\/script/gi, '<\\/script');
      const bootstrap = `
      const output = document.getElementById('__wtech_console');
      let hasOutput = false;
      const write = (kind, args) => {
        if (!hasOutput) output.textContent = '';
        hasOutput = true;
        const row = document.createElement('div');
        row.style.cssText = 'padding:3px 0;white-space:pre-wrap;color:' + (kind === 'ERROR' ? '#b91c1c' : '#dbeafe');
        row.textContent = (kind === 'LOG' ? '' : kind + ': ') + Array.from(args).map(value => {
          try { return typeof value === 'string' ? value : JSON.stringify(value); }
          catch (_) { return String(value); }
        }).join(' ');
        output.appendChild(row);
      };
      const nativeLog = console.log.bind(console);
      console.log = (...args) => { write('LOG', args); nativeLog(...args); };
      console.info = (...args) => write('INFO', args);
      console.warn = (...args) => write('WARN', args);
      console.error = (...args) => write('ERROR', args);
      window.addEventListener('error', event => {
        if (event.target instanceof HTMLScriptElement) return;
        write('ERROR', [event.message || 'JavaScript module could not be parsed or loaded.']);
      }, true);
      window.addEventListener('unhandledrejection', event => {
        write('ERROR', [event.reason?.message || event.reason || 'Unhandled promise rejection']);
      });
      const runner = document.createElement('script');
      runner.type = 'module';
      runner.textContent = ${source};
      runner.addEventListener('load', () => {
        if (!hasOutput) output.textContent = 'Module ran successfully. No console output.';
      });
      runner.addEventListener('error', () => {
        write('ERROR', ['JavaScript module could not be parsed or a dependency could not be loaded.']);
      });
      document.body.appendChild(runner);
    `;
      output.srcdoc = pageDoc('<main style="font:16px system-ui;padding:16px"><h2>JavaScript Live Preview</h2><div id="__wtech_app"></div><h3>Console Output</h3><pre id="__wtech_console" style="padding:12px;background:#111827;color:#dbeafe;white-space:pre-wrap;border-radius:8px;min-height:42px">Loading JavaScript module…</pre></main><script>' + bootstrap + '<\/script>');
    }
    async function runOnlineCompiler(code) {
      const courseNow = activeCourse();
      const languageNow = getRunLanguage();
      const button = $('runCodeBtn');
      const originalLabel = button?.textContent || '▶ Run';
      if (button) { button.disabled = true; button.textContent = 'Running…'; }
      output.srcdoc = pageDoc('<main style="font:14px system-ui;padding:18px;color:#dbeafe">The code is running in the online compiler…</main>');
      try {
        const apiUrl = `${WTECH_API_BASE}/api/run-code`;
        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ course: courseNow, language: languageNow, code })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'The code could not run.');
        renderCompilerResult(result);
      } catch (error) {
        showError(error.message || 'Could not connect to the backend or online compiler.');
      } finally {
        if (button) { button.disabled = false; button.textContent = originalLabel; }
      }
    }
    function runCode() {
      const code = editor.value;
      const courseNow = activeCourse();
      const lesson = activeLesson();
      const runMode = lesson?.runMode;
      ensureRunnerNotice();
      saveDraft();
      if (runMode === 'source') {
        showSourceOnly(code, lesson.runnerNote);
        return;
      }
      if (window.WTechCompiler && courseNow !== 'excel') {
        return window.WTechCompiler.run({
          course: courseNow,
          code,
          frame: output,
          status: $('runStatus'),
          runMode,
          runnerNote: lesson?.runnerNote
        });
      }
      if (runMode === 'online' || (!runMode && onlineCompilerCourses.has(courseNow))) {
        runOnlineCompiler(code);
        return;
      }
      try {
        if (runMode === 'html' || (!runMode && courseNow === 'html')) {
          output.srcdoc = code;
          return;
        }
        if (runMode === 'css' || (!runMode && courseNow === 'css')) {
          const css = code.replace(/<\/style/gi, '<\\/style');
          output.srcdoc = pageDoc('<main class="wtech-preview"><h1>CSS Live Preview</h1><p>Change your CSS and see the result here.</p><button class="sample-button">Example button</button><article class="sample-card"><h2>Sample Card</h2><p>This content is available for styling.</p></article></main>', '<style>body{font:16px system-ui;padding:20px;margin:0}.wtech-preview{max-width:760px;margin:auto}.sample-card{padding:16px;border:1px solid #bbb;border-radius:10px;margin-top:16px}.sample-button{padding:8px 14px} ' + css + '</style>');
          return;
        }
        if (runMode === 'javascript' || runMode === 'javascript-module' || (!runMode && courseNow === 'javascript')) {
          runJavaScriptPreview(code);
          return;
        }
        if (runMode === 'excel' || (!runMode && courseNow === 'excel')) {
          output.srcdoc = excelWorkbookPage(code);
          return;
        }
        if (courseNow === 'advanced-web') {
          showSourceOnly(code, 'This lesson uses configuration or reference syntax that is not executable as JavaScript.');
          return;
        }
        const escaped = code.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
        const note = `${lang()} needs a matching compiler, runtime or server to run. This browser-only editor shows the source code below; it is not executed output.`;
        output.srcdoc = pageDoc('<main style="font:15px/1.5 system-ui;padding:16px"><h2>' + lang() + ' Editor</h2><p>' + note.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])) + '</p><h3>Source Code</h3><pre style="white-space:pre-wrap;overflow-wrap:anywhere;background:#111827;color:#e5e7eb;padding:14px;border-radius:8px">' + escaped + '</pre></main>');
      } catch (error) {
        showError((error && error.name ? error.name + ': ' : '') + (error && error.message ? error.message : String(error)));
      }
    }
    function fallbackCopy(text) {
      const temp = document.createElement('textarea'); temp.value = text; temp.setAttribute('readonly', '');
      temp.style.position = 'fixed'; temp.style.opacity = '0'; document.body.appendChild(temp); temp.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (_) { }
      temp.remove(); return ok;
    }
    async function copyCode(button) {
      try {
        if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(editor.value);
        else if (!fallbackCopy(editor.value)) throw new Error('copy failed');
        if (button) { const old = button.textContent; button.textContent = '✓ Copied!'; setTimeout(() => button.textContent = old.includes('Copy') ? '📋 Copy' : old, 1300); }
      } catch (_) {
        editor.focus(); editor.select();
        if (button) button.textContent = 'Select code and copy';
      }
    }
    function resetCode(button) {
      const title = currentTitle();
      const original = baselineFor(title);
      editor.value = original;
      try { localStorage.removeItem(draftKey(title)); } catch (_) { }
      clearOutputUntilRun();
      if (button) { const old = button.textContent; button.textContent = '✓ Reset'; setTimeout(() => button.textContent = old.includes('Reset') ? '↻ Reset' : old, 1100); }
    }
    editor.addEventListener('input', () => { rememberLessonBaseline(); saveDraft(); });
    document.addEventListener('click', event => {
      const run = event.target.closest('#runCodeBtn');
      const copy = event.target.closest('#copyEditorCode');
      const reset = event.target.closest('#resetEditorCode');
      const open = event.target.closest('#openOutputBtn');
      if (!run && !copy && !reset && !open) return;
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation();
      if (run) runCode();
      else if (copy) copyCode(copy);
      else if (reset) resetCode(reset);
      else if (open) {
        if (activeCourse() === 'excel') runCode();
        window.WTechOpenOutput(output.srcdoc);
      }
    }, true);
    const titleNode = $('lessonTitle');
    if (titleNode && window.MutationObserver) {
      new MutationObserver(() => {
        const title = currentTitle();
        if (title === lastLesson) return;
        lastLesson = title;
        ensureRunnerNotice();
        const match = getCourseLessons().find(item => String(item.title || '').trim() === title);
        if (typeof match?.tryCode === 'string') baselineByLesson.set(title, match.tryCode);
        else if (!baselineByLesson.has(title)) baselineByLesson.set(title, editor.value);
        if (activeCourse() === 'excel') runCode();
        else clearOutputUntilRun();
      }).observe(titleNode, { childList: true, characterData: true, subtree: true });
    }
    // Initial output is intentionally blank; execution happens only after Run is clicked.
    rememberLessonBaseline();
    ensureRunnerNotice();
    if (activeCourse() === 'excel') { runCode(); } else { clearOutputUntilRun(); }
    window.addEventListener('load', () => {
      rememberLessonBaseline();
      ensureRunnerNotice();
      if (activeCourse() === 'excel') {
        if (!output.srcdoc) runCode();
      } else {
        clearOutputUntilRun();
      }
    }, { once: true });
  })();

  /* Unified mobile course sidebar controller.
     Mobile-only behavior: the sidebar opens from its button, closes after a lesson
     is selected, closes on outside taps/clicks, and closes with Escape.
     Desktop course navigation is intentionally left to the existing desktop CSS. */
  (function () {
    if (!document.documentElement.hasAttribute('data-course') &&
      !document.documentElement.hasAttribute('data-dynamic-course')) return;
    const mobileQuery = window.matchMedia('(max-width: 760px)');
    const sidebar = () => document.getElementById('courseSidebar');
    const layout = () => document.querySelector('.html-course-layout');
    const menu = () => document.getElementById('mobileCourseMenu');
    const getTarget = event => event.target instanceof Element ? event.target : event.target?.parentElement;

    function closeMenu() {
      if (!mobileQuery.matches) return;
      sidebar()?.classList.remove('mobile-open');
      layout()?.classList.remove('topics-open');
      menu()?.setAttribute('aria-expanded', 'false');
    }

    function toggleMenu(button) {
      const panel = sidebar();
      if (!panel) return;
      const isOpen = !panel.classList.contains('mobile-open');
      panel.classList.toggle('mobile-open', isOpen);
      layout()?.classList.toggle('topics-open', isOpen);
      button.setAttribute('aria-expanded', String(isOpen));
    }

    // Capture the menu button before older course-specific handlers can force it open.
    document.addEventListener('click', function (event) {
      if (!mobileQuery.matches) return;
      const target = getTarget(event);
      if (!target) return;

      const button = target.closest('#mobileCourseMenu');
      if (button) {
        event.preventDefault();
        event.stopImmediatePropagation();
        toggleMenu(button);
        return;
      }

      const panel = sidebar();
      const isOpen = !!panel?.classList.contains('mobile-open');
      if (!isOpen) return;

      // Let the course's existing handler load the selected lesson first, then close.
      if (target.closest('.lesson-link, .subtopic-link')) {
        window.setTimeout(closeMenu, 0);
        return;
      }

      // Clicks on any other part of the page dismiss the open mobile menu.
      if (panel && !panel.contains(target)) closeMenu();
    }, true);

    // pointerdown closes on a real outside tap immediately, even if later handlers
    // stop propagation. The click handler above also covers keyboard-generated clicks.
    document.addEventListener('pointerdown', function (event) {
      if (!mobileQuery.matches) return;
      const panel = sidebar();
      if (!panel?.classList.contains('mobile-open')) return;
      const target = getTarget(event);
      if (!target) return;
      if (target.closest('#courseSidebar') || target.closest('#mobileCourseMenu')) return;
      closeMenu();
    }, true);

    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') closeMenu();
    });
  })();

  /* My Website 47 — keep the current course visible in the mobile course bar. */
  (function () {
    if (!document.documentElement.hasAttribute('data-course')) return;
    function revealCurrentCourse() {
      if (!window.matchMedia('(max-width: 760px)').matches) return;
      const nav = document.querySelector('.course-nav-links');
      const current = nav?.querySelector('a.active-course, a[aria-current="page"]');
      if (nav && current) {
        const left = current.offsetLeft;
        const right = left + current.offsetWidth;
        if (left < nav.scrollLeft) nav.scrollLeft = left - 8;
        else if (right > nav.scrollLeft + nav.clientWidth) nav.scrollLeft = right - nav.clientWidth + 8;
      }
    }
    document.addEventListener('DOMContentLoaded', revealCurrentCourse);
    window.addEventListener('load', revealCurrentCourse);
    window.addEventListener('resize', revealCurrentCourse);
    setTimeout(revealCurrentCourse, 300);
  })();


  /* =====================================
     MY SKILLS: animate progress bars on view
     Shared by the homepage and all course pages; course lesson progress is separate.
  ===================================== */
  (function initMySkillsProgress() {
    function init() {
      const section = document.querySelector('.skills-section#skills');
      if (!section) return;

      const bars = section.querySelectorAll('.progress-bar[data-progress]');
      if (!bars.length) return;

      const revealBars = () => {
        bars.forEach((bar) => {
          const parsed = Number(bar.dataset.progress);
          const value = Number.isFinite(parsed) ? Math.min(100, Math.max(0, parsed)) : 0;
          bar.style.width = value + '%';
          bar.setAttribute('aria-valuenow', String(value));
        });
      };

      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        revealBars();
        return;
      }

      if (!('IntersectionObserver' in window)) {
        revealBars();
        return;
      }

      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          revealBars();
          observer.disconnect();
        }
      }, { threshold: 0.2 });
      observer.observe(section);
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
      init();
    }
  })();
