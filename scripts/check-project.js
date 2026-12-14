const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const coursesDir = path.join(root, 'courses');
const dataDir = path.join(root, 'data', 'courses');
const registryDir = path.join(root, 'data', 'registry');
const failures = [];
let lessonsChecked = 0;
let pointsChecked = 0;
let pagesChecked = 0;
let registryLessonsChecked = 0;
function fail(message) { failures.push(message); }
function checkLocalReferences(file, html) {
  const refs = [
    ...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi),
    ...html.matchAll(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi),
    ...html.matchAll(/<a\b[^>]*\bhref=["']([^"']+)["'][^>]*>/gi),
  ];
  for (const match of refs) {
    const ref = match[1].trim();
    if (!ref || ref.startsWith('#') || /^(?:https?:|mailto:|tel:|javascript:|data:)/i.test(ref)) continue;
    const pathname = decodeURIComponent(ref.split(/[?#]/, 1)[0]);
    if (!pathname) continue;
    const target = path.resolve(path.dirname(file), pathname);
    if (!target.startsWith(root + path.sep) || !fs.existsSync(target)) fail(`${path.relative(root, file)}: missing local target ${ref}`);
  }
}
const courseFiles = fs.readdirSync(coursesDir).filter(name => name.endsWith('.html'));
for (const name of courseFiles) {
  const page = path.join(coursesDir, name);
  const html = fs.readFileSync(page, 'utf8');
  pagesChecked++;
  checkLocalReferences(page, html);
  if (!/<meta\s+name=["']viewport["'][^>]*content=["']width=device-width/i.test(html)) fail(`${name}: viewport meta tag missing`);
  if (!/id=["']mobileCourseMenu["']/.test(html) || !/id=["']courseSidebar["']/.test(html)) fail(`${name}: shared mobile course menu or sidebar markup is missing`);
  // The universal template resolves its course ID from the URL and registry.
  if (name === 'course.html') {
    if (!html.includes('data-dynamic-course="true"')) fail('course.html: dynamic template marker missing');
    if (!fs.existsSync(path.join(coursesDir, 'course-system.js'))) fail('course.html: universal course engine missing');
    continue;
  }
  const course = (html.match(/<html\b[^>]*\bdata-course=["']([^"']+)["']/i) || [])[1];
  if (!course) { fail(`${name}: data-course missing`); continue; }
  const dataPath = path.join(dataDir, `${course}.json`);
  if (!fs.existsSync(dataPath)) { fail(`${name}: missing ${path.relative(root, dataPath)}`); continue; }
  let lessons;
  try { lessons = JSON.parse(fs.readFileSync(dataPath, 'utf8')); }
  catch (error) { fail(`${course}.json: invalid JSON (${error.message})`); continue; }
  if (!Array.isArray(lessons) || lessons.length === 0) { fail(`${course}.json: no lessons`); continue; }
  const ids = new Set();
  const quizQuestions = new Set();
  const tryCodes = new Set();
  for (const [index, lesson] of lessons.entries()) {
    lessonsChecked++;
    pointsChecked += Array.isArray(lesson.learningPoints) ? lesson.learningPoints.length : 0;
    if (!lesson.id || !lesson.title || !lesson.subtitle || !lesson.syntax || !lesson.tryCode) fail(`${course}.json lesson ${index + 1}: missing identity or code content`);
    if (ids.has(String(lesson.id))) fail(`${course}.json: duplicate lesson id ${lesson.id}`);
    ids.add(String(lesson.id));
    for (const field of ['learningPoints', 'examples', 'mistakes', 'important']) {
      if (!Array.isArray(lesson[field]) || lesson[field].length === 0) fail(`${course}.json lesson ${lesson.id}: ${field} is empty`);
    }
    if (!Array.isArray(lesson.learningPoints) || lesson.learningPoints.length < 5) fail(`${course}.json lesson ${lesson.id}: needs at least 5 learning points`);
    if (!lesson.practiceTask || String(lesson.practiceTask).trim().length < 25) fail(`${course}.json lesson ${lesson.id}: practice task is missing or too short`);
    if (!lesson.explanation || String(lesson.explanation).replace(/<[^>]+>/g, ' ').trim().length < 350) fail(`${course}.json lesson ${lesson.id}: explanation is too short`);
    if (!lesson.quiz || !lesson.quiz.question || !Array.isArray(lesson.quiz.options) || lesson.quiz.options.length !== 4 || !Number.isInteger(lesson.quiz.answer) || lesson.quiz.answer < 0 || lesson.quiz.answer >= lesson.quiz.options.length) fail(`${course}.json lesson ${lesson.id}: quiz must have exactly 4 options and a valid answer`);
    const quizQuestion = String(lesson.quiz?.question || '').trim();
    if (quizQuestion) {
      if (quizQuestions.has(quizQuestion)) fail(`${course}.json: duplicate original quiz question "${quizQuestion}"`);
      quizQuestions.add(quizQuestion);
    }
    if (typeof lesson.tryCode === 'string' && lesson.tryCode.trim()) {
      if (tryCodes.has(lesson.tryCode)) fail(`${course}.json: duplicate tryCode in lesson ${lesson.id}`);
      tryCodes.add(lesson.tryCode);
    }
  }
  const anchors = [...html.matchAll(/<a\b[^>]*class=["'][^"']*\blesson-link\b[^"']*["'][^>]*>[\s\S]*?<\/a>/gi)];
  if (course !== 'html') {
    const linkedIds = new Set(anchors.map(match => (match[0].match(/\bdata-lesson=["']([^"']+)["']/i) || [])[1]).filter(Boolean));
    for (const id of ids) if (!linkedIds.has(id)) fail(`${name}: lesson ${id} is not in the course menu`);
    for (const id of linkedIds) if (!ids.has(id)) fail(`${name}: course menu points to missing lesson ${id}`);
  }
}
if (pagesChecked !== 14) fail(`Expected 13 existing course pages plus the universal template, found ${pagesChecked}`);
if (lessonsChecked !== 221) fail(`Expected 221 active lesson records, found ${lessonsChecked}`);
if (pointsChecked !== 1105) fail(`Expected 1105 learning points, found ${pointsChecked}`);
const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
const sharedCourseStyle = path.join(root, 'data', 'registry', 'course-style.css');
const sharedCourseScript = path.join(root, 'data', 'registry', 'course-script.js');
if (!fs.existsSync(sharedCourseStyle)) fail('shared course-style.css is missing');
if (!fs.existsSync(sharedCourseScript)) fail('shared course-script.js is missing');
for (const name of courseFiles) {
  const page = path.join(coursesDir, name);
  const html = fs.readFileSync(page, 'utf8');
  if (!html.includes('../data/registry/course-style.css')) fail(`${name}: shared course-style.css is not connected`);
  if (!html.includes('../data/registry/course-script.js')) fail(`${name}: shared course-script.js is not connected`);
}
if (!/@media\s*\(max-width:\s*760px\)/.test(css) || !/\.course-sidebar\.mobile-open/.test(css)) fail('mobile course menu CSS is missing');
if (!/mobileCourseMenu/.test(css) && !fs.existsSync(path.join(root, 'courses', 'course.html'))) fail('mobile course menu marker is missing');
if (!/\.html-course-layout\s*\{[^}]*display:\s*grid/s.test(css) || !/grid-template-columns:\s*280px\s+minmax\(0,\s*1fr\)/.test(css)) fail('desktop two-column course layout is missing');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');
if (!script.includes('Unified mobile course sidebar controller') || !script.includes('target.closest(\'.lesson-link, .subtopic-link\')') || !script.includes('classList.remove("mobile-open")')) fail('shared mobile course sidebar close behavior is missing');
const courseSystem = fs.readFileSync(path.join(coursesDir, 'course-system.js'), 'utf8');
if (!courseSystem.includes("matchMedia('(max-width: 760px)')") || !courseSystem.includes("setAttribute('aria-expanded', 'false')")) fail('dynamic course template is missing mobile sidebar close behavior');
if (!script.includes('lesson.practiceTask')) fail('lesson practice task rendering is missing');
if (!script.includes('function buildWTechLessonQuiz') || !script.includes('questions.length > 5') || !script.includes('data-question-index')) fail('five-question lesson quiz engine is missing');
if (!script.includes('Check Answers (5)')) fail('five-question quiz submit label is missing');
if (!/\.quiz-five-intro/.test(css) || !/\.quiz-option-text\s*\{[^}]*overflow-wrap:\s*anywhere/s.test(css)) fail('responsive five-question quiz styles are missing');
if (fs.existsSync(path.join(dataDir, 'tallyprime.json')) || fs.existsSync(path.join(coursesDir, 'tallyprime.html'))) fail('TallyPrime course files should remain removed');
// Validate the dynamic course registry and its referenced JSON data.
try {
  const registry = JSON.parse(fs.readFileSync(path.join(registryDir, 'courses.json'), 'utf8'));
  if (!Array.isArray(registry) || registry.length < 13) fail('courses.json: course registry is missing entries');
  const registryIds = new Set();
  const registryTryCodes = new Map();
  const registryQuizQuestions = new Map();
  const runnerModes = new Set(['online', 'html', 'css', 'javascript', 'javascript-module', 'excel', 'source']);
  for (const course of registry || []) {
    if (!course.id || !course.title || !course.dataFile) fail('courses.json: a course record is missing id, title or dataFile');
    if (registryIds.has(course.id)) fail(`courses.json: duplicate course id ${course.id}`);
    registryIds.add(course.id);
    if (course.page !== `courses/course.html?id=${course.id}`) fail(`courses.json: ${course.id} should use the common course template`);
    const dataPath = path.join(dataDir, course.dataFile);
    if (!fs.existsSync(dataPath)) { fail(`courses.json: missing data file ${course.dataFile}`); continue; }
    try {
      const lessons = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
      if (!Array.isArray(lessons) || !lessons.length) fail(`${course.dataFile}: expected a non-empty topic array`);
      const lessonIds = new Set();
      for (const lesson of lessons || []) {
        registryLessonsChecked++;
        if (!lesson.id || !lesson.title) fail(`${course.dataFile}: a topic is missing id or title`);
        if (lessonIds.has(lesson.id)) fail(`${course.dataFile}: duplicate topic id ${lesson.id}`);
        lessonIds.add(lesson.id);
        for (const field of ['subtitle', 'syntax', 'tryCode', 'explanation', 'practiceTask']) {
          if (typeof lesson[field] !== 'string' || !lesson[field].trim()) fail(`${course.dataFile}#${lesson.id}: ${field} is missing`);
        }
        for (const field of ['learningPoints', 'examples', 'mistakes', 'important']) {
          if (!Array.isArray(lesson[field]) || !lesson[field].length) fail(`${course.dataFile}#${lesson.id}: ${field} is missing`);
        }
        if (lesson.runMode && !runnerModes.has(lesson.runMode)) fail(`${course.dataFile}#${lesson.id}: unsupported runMode ${lesson.runMode}`);
        if (lesson.runMode === 'source' && !String(lesson.runnerNote || '').trim()) fail(`${course.dataFile}#${lesson.id}: source-only runner note is missing`);
        const code = String(lesson.tryCode || '').replace(/\s+/g, ' ').trim();
        if (code && registryTryCodes.has(code)) fail(`${course.dataFile}#${lesson.id}: tryCode duplicates ${registryTryCodes.get(code)}`);
        else if (code) registryTryCodes.set(code, `${course.dataFile}#${lesson.id}`);
        const quizItems = Array.isArray(lesson.quiz) ? lesson.quiz : [lesson.quiz];
        for (const quiz of quizItems) {
          if (!quiz || typeof quiz.question !== 'string' || !quiz.question.trim() || !Array.isArray(quiz.options) ||
              quiz.options.length !== 4 || !Number.isInteger(quiz.answer) || quiz.answer < 0 || quiz.answer >= quiz.options.length) {
            fail(`${course.dataFile}#${lesson.id}: invalid quiz question or answer`);
            continue;
          }
          if (/^Which statement best describes\b/i.test(quiz.question.trim())) fail(`${course.dataFile}#${lesson.id}: quiz question is still a generic template`);
          const question = quiz.question.replace(/\s+/g, ' ').trim().toLowerCase();
          if (registryQuizQuestions.has(question)) fail(`${course.dataFile}#${lesson.id}: quiz question duplicates ${registryQuizQuestions.get(question)}`);
          else registryQuizQuestions.set(question, `${course.dataFile}#${lesson.id}`);
          if (new Set(quiz.options.map(option => String(option).replace(/\s+/g, ' ').trim().toLowerCase())).size !== quiz.options.length) {
            fail(`${course.dataFile}#${lesson.id}: quiz has duplicate options`);
          }
        }
      }
    } catch (error) { fail(`${course.dataFile}: invalid JSON (${error.message})`); }
  }
  const commonTemplate = fs.readFileSync(path.join(coursesDir, 'course.html'), 'utf8');
  if (!commonTemplate.includes('id="dynamicTopicList"') || !commonTemplate.includes('id="dynamicCourseNav"')) fail('course.html: dynamic topic list or course navigation mount is missing');
  if (!fs.existsSync(path.join(root, 'course-registry-system.js'))) fail('merged dynamic catalogue and shared course navigation script is missing');
  for (const pageName of ['index.html', 'courses.html']) {
    const page = fs.readFileSync(path.join(root, pageName), 'utf8');
    if (!page.includes('id="dynamicCourseNavHome"') || !page.includes('course-registry-system.js')) fail(`${pageName}: dynamic course navigation or merged registry script is not connected`);
  }
} catch (error) { fail(`courses.json: invalid registry (${error.message})`); }
if (failures.length) {
  console.error(`FAILED: ${failures.length} issue(s)`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exitCode = 1;
} else {
  console.log(`PASS: ${pagesChecked} course pages, ${lessonsChecked} legacy lesson records, ${registryLessonsChecked} registry lessons, ${pointsChecked} learning points, practice tasks, explanations, quiz structure, lesson/menu references, local links and mobile sidebar rules.`);
}
