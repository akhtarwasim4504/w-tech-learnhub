/* =========================================================
   UNIVERSAL COURSE ENGINE
   This template loads any course using its registry ID.
   The same HTML structure and shared style.css are used for
   every course created with this template.
========================================================= */
(async function () {
    const params = new URLSearchParams(location.search);
    const courseId = (params.get('id') || '').trim().toLowerCase();
    const $ = id => document.getElementById(id);
    const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[ch]);
    const withoutDoctype = code => String(code ?? '').replace(/^\s*<!doctype\s+html(?:\s[^>]*)?>\s*(?:\r?\n)?/i, '');
    const asList = value => Array.isArray(value) ? value : (value ? [value] : []);
    const htmlContent = value => String(value ?? '');

    try {
        const registryResponse = await fetch('../data/registry/courses.json', { cache: 'no-store' });
        if (!registryResponse.ok) throw new Error('Could not load the course registry.');
        const registry = await registryResponse.json();
        const course = registry.find(item => item.id === courseId);
        if (!course) throw new Error(`Course "${courseId}" is not registered in data/registry/courses.json.`);

        // Activate the shared course-page CSS rules for every JSON-driven course.
        document.documentElement.dataset.course = course.id;
        window.WTECH_EDITOR_LANGUAGE = String(course.language || course.id).toLowerCase();
        document.title = `${course.title} Course | W.Tech Wasim`;
        $('courseBreadcrumb').textContent = course.title;
        $('courseBadge').textContent = `${course.title.toUpperCase()} COURSE`;
        $('courseSidebarTitle').textContent = `${course.title} Topics`;
        $('dynamicCourseNav').innerHTML = registry.map(item =>
            `<a class="${item.id === course.id ? 'active active-course' : ''}" ${item.id === course.id ? 'aria-current=\"page\"' : ''} href="${esc(item.page ? (item.page.startsWith('courses/') ? '../' + item.page : item.page) : `course.html?id=${encodeURIComponent(item.id)}`)}">${esc(item.title)}</a>`
        ).join('');

        const dataFile = course.dataFile || `${course.id}.json`;
        const dataResponse = await fetch(`../data/courses/${encodeURIComponent(dataFile)}`, { cache: 'no-store' });
        if (!dataResponse.ok) throw new Error(`Could not load ${dataFile}.`);
        const lessons = await dataResponse.json();
        if (!Array.isArray(lessons) || !lessons.length) throw new Error('This course does not contain any lessons yet.');

        // Build topic groups. Add a "category" property to a lesson to group it.
        const groups = new Map();
        lessons.forEach((lesson, index) => {
            const groupName = lesson.category || 'Course Topics';
            if (!groups.has(groupName)) groups.set(groupName, []);
            groups.get(groupName).push({ lesson, index });
        });
        $('dynamicTopicList').innerHTML = [...groups.entries()].map(([name, entries], groupIndex) => `
            <div class="topic-group ${groupIndex === 0 ? 'open' : ''}">
                <button class="topic-dropdown" type="button" aria-expanded="${groupIndex === 0}">${esc(name)} <span>${groupIndex === 0 ? '▴' : '▾'}</span></button>
                <div class="topic-submenu" ${groupIndex === 0 ? '' : 'style="display:none"'}>
                    ${entries.map(({ lesson, index }) => `<a href="#" class="lesson-link ${index === 0 ? 'active' : ''}" data-index="${index}" data-lesson="${esc(lesson.id)}">${esc(lesson.title)}</a>`).join('')}
                </div>
            </div>`).join('');

        let currentIndex = 0;
        const storageKey = `wtech-course-completed:${course.id}`;
        const draftKey = index => `wtech-editor-draft:${course.id}:${lessons[index].id}`;
        const completed = () => {
            try { return JSON.parse(localStorage.getItem(storageKey) || '[]'); }
            catch { return []; }
        };

        function renderQuiz(lesson) {
            const quiz = lesson.quiz && !Array.isArray(lesson.quiz) ? lesson.quiz : null;
            const quizList = Array.isArray(lesson.quiz)
                ? lesson.quiz.filter(item => item && Array.isArray(item.options) && item.options.length)
                : (quiz && Array.isArray(quiz.options) && quiz.options.length ? [quiz] : []);
            if (!quizList.length) {
                $('quizContainer').innerHTML = '<p>Quiz questions will be added for this lesson.</p>';
                $('checkQuizBtn').hidden = true;
                return;
            }
            $('checkQuizBtn').hidden = false;

            // Every JSON-driven course uses the same 5-question quiz system.
            // This keeps existing and newly added courses consistent automatically.
            if (typeof window.renderWTechQuiz === 'function' && typeof window.checkWTechQuiz === 'function') {
                window.renderWTechQuiz(lesson, lessons);
                $('quizResult').className = 'quiz-result';
                $('quizResult').innerHTML = '';
                $('checkQuizBtn').onclick = () => window.checkWTechQuiz(lesson, lessons);
                return;
            }

            const questions = quizList;
            $('quizContainer').innerHTML = questions.slice(0, 5).map((item, qIndex) => `
                <div class="quiz-question-card" data-question-index="${qIndex}">
                    <div class="quiz-question-meta">
                        <span class="quiz-question-number">Question ${qIndex + 1} of ${questions.length}</span>
                        <span class="quiz-question-type">Single Choice</span>
                    </div>
                    <h3 class="quiz-question-text">${esc(item.question)}</h3>
                    <div class="quiz-options-list" role="radiogroup" aria-label="Question ${qIndex + 1} answers">
                        ${item.options.map((option, i) => `
                            <label class="quiz-option" data-option="${i}">
                                <input type="radio" name="dynamicCourseQuiz${qIndex}" value="${i}">
                                <span class="quiz-option-letter">${['A', 'B', 'C', 'D'][i] || i + 1}</span>
                                <span class="quiz-option-text">${esc(option)}</span>
                                <span class="quiz-option-check" aria-hidden="true">✓</span>
                            </label>`).join('')}
                    </div>
                </div>`).join('');
            $('checkQuizBtn').textContent = 'Check Answers';
            $('checkQuizBtn').onclick = () => {
                let unanswered = 0;
                let score = 0;
                questions.forEach((item, qIndex) => {
                    const card = $('quizContainer').querySelector(`[data-question-index="${qIndex}"]`);
                    card?.querySelectorAll('.quiz-option').forEach(option => option.classList.remove('correct', 'wrong'));
                    const selected = card?.querySelector(`input[name="dynamicCourseQuiz${qIndex}"]:checked`);
                    if (!selected) {
                        unanswered++;
                        return;
                    }
                    const selectedIndex = Number(selected.value);
                    card.querySelectorAll('.quiz-option')[item.answer]?.classList.add('correct');
                    if (selectedIndex === Number(item.answer)) score++;
                    else card.querySelectorAll('.quiz-option')[selectedIndex]?.classList.add('wrong');
                });
                if (unanswered) {
                    $('quizResult').className = 'quiz-result quiz-result-warning';
                    $('quizResult').innerHTML = `<span>⚠️</span><div><strong>${unanswered} question(s) unanswered</strong><small>Select an answer for every question, then click Check Answers.</small></div>`;
                    return;
                }
                const passed = score === questions.length;
                $('quizResult').className = `quiz-result ${passed ? 'quiz-result-correct' : 'quiz-result-wrong'}`;
                $('quizResult').innerHTML = `<span class="quiz-result-icon">${passed ? '✓' : '📘'}</span><div><strong>Your score: ${score}/${questions.length}</strong><small>${passed ? 'Excellent! Every answer is correct.' : 'The correct answers are shown in green. Review the lesson and try again.'}</small></div>`;
            };
            $('quizContainer').querySelectorAll('.quiz-option').forEach(card => card.addEventListener('click', () => {
                const group = card.closest('.quiz-question-card');
                group.querySelectorAll('.quiz-option').forEach(option => option.classList.remove('selected', 'correct', 'wrong'));
                card.classList.add('selected');
                const radio = card.querySelector('input');
                if (radio) radio.checked = true;
                $('quizResult').className = 'quiz-result';
                $('quizResult').innerHTML = '';
            }));
        }

        function runCode() {
            const code = $('codeEditor').value;
            const language = String(course.language || course.id).toLowerCase();
            const frame = $('codeOutput');
            if (window.WTechCompiler && language !== 'excel') {
                return window.WTechCompiler.run({
                    course: language,
                    code,
                    frame,
                    status: $('runStatus'),
                    runMode: window.WTECH_ACTIVE_LESSON?.runMode,
                    runnerNote: window.WTECH_ACTIVE_LESSON?.runnerNote
                });
            }
            if (['html', 'web', 'advanced-web'].includes(language)) {
                frame.srcdoc = code;
            } else if (language === 'css') {
                frame.srcdoc = `<!doctype html><html><head><style>body{font:16px system-ui;padding:24px;background:#f4f6f8}.demo{padding:20px;background:white;border-radius:12px} ${code}</style></head><body><div class="demo"><h2>CSS Preview</h2><p>Edit the CSS to style this sample.</p><button>Example button</button></div></body></html>`;
            } else if (language === 'javascript' || language === 'js') {
                const safeCode = code.replace(/<\/script/gi, '<\\/script');
                frame.srcdoc = `<!doctype html><html><body><h2>JavaScript Preview</h2><button id="demoButton">Click me</button><pre id="consoleOutput"></pre><script>console.log=(...args)=>document.getElementById('consoleOutput').textContent+=args.join(' ')+'\\n';<\/script><script>${safeCode}<\/script></body></html>`;
            } else {
                frame.srcdoc = `<!doctype html><html><body style="font:15px system-ui;padding:20px"><h3>Live preview is not available for ${esc(language)} in this browser.</h3><p>Your code is saved in this editor. Use a compiler or runtime for this language.</p><pre style="white-space:pre-wrap;background:#101827;color:#dce5ed;padding:16px;border-radius:8px">${esc(code)}</pre></body></html>`;
            }
        }

        function previewLessonIfLocal(lesson) {
            const language = String(course.language || course.id).toLowerCase();
            if (lesson.runMode !== 'source' && window.WTechCompiler?.onlineCourses?.has(language)) {
                $('codeOutput').srcdoc = '<!doctype html><html><body style="font:14px system-ui;padding:18px">Press Run to compile this lesson.</body></html>';
                $('runStatus').textContent = 'Ready';
                return;
            }
            runCode();
        }

        let runFeedbackTimer;
        $('runCodeBtn').addEventListener('click', async () => {
            const button = $('runCodeBtn');
            const status = $('runStatus');
            const originalLabel = button.textContent;
            window.clearTimeout(runFeedbackTimer);
            button.disabled = true;
            button.textContent = '⏳ Running...';
            status.textContent = 'Running your code...';
            try {
                await runCode();
                if (status.textContent === 'Running your code...') status.textContent = 'Run complete';
            } catch (error) {
                console.error('[WTech] Could not run course code:', error);
                status.textContent = 'Run failed. Check the browser console.';
            } finally {
                button.disabled = false;
                button.textContent = status.textContent.includes('failed') ? '⚠ Run failed' : '✓ Run complete';
                runFeedbackTimer = window.setTimeout(() => {
                    button.textContent = originalLabel;
                    if (status.textContent === 'Run complete') status.textContent = 'Ready';
                }, 1200);
            }
        });

        function starterCodeFor(lesson) {
            if (typeof lesson.tryCode === 'string' && lesson.tryCode.trim()) return withoutDoctype(lesson.tryCode);
            if (typeof lesson.syntax === 'string' && lesson.syntax.trim()) return withoutDoctype(lesson.syntax);
            const example = Array.isArray(lesson.examples) ? lesson.examples[0] : null;
            if (typeof example === 'string') return withoutDoctype(example);
            if (example && typeof example.code === 'string') return withoutDoctype(example.code);
            return '';
        }

        function scrollLessonToTop() {
            const lessonContent = $('lessonContent');
            if (!lessonContent) return;
            const courseNav = document.querySelector('.course-nav');
            const offset = courseNav ? courseNav.getBoundingClientRect().bottom : 0;
            const top = Math.max(0, window.scrollY + lessonContent.getBoundingClientRect().top - offset);
            window.scrollTo({ top, behavior: 'instant' });
        }

        function loadLesson(index) {
            if (index < 0 || index >= lessons.length) return;
            currentIndex = index;
            const lesson = lessons[index];
            window.WTECH_ACTIVE_LESSON = lesson;
            $('lessonTitle').textContent = lesson.title || 'Untitled lesson';
            $('lessonSubtitle').textContent = lesson.subtitle || '';
            $('lessonHeading').textContent = lesson.heading || lesson.title || '';
            const difficulty = String(lesson.difficulty || 'Beginner');
            const duration = String(lesson.duration || '10 min');
            $('lessonDifficulty').textContent = /🟢|🟡|🔴/.test(difficulty) ? difficulty : `🟢 ${difficulty}`;
            $('lessonDuration').textContent = duration.includes('⏱️') ? duration : `⏱️ ${duration}`;
            $('lessonNumber').textContent = `📘 Lesson ${index + 1}`;
            $('learningPoints').innerHTML = asList(lesson.learningPoints).map(point => `<li>${esc(point)}</li>`).join('');
            $('lessonIntroduction').innerHTML = htmlContent(lesson.introduction || '');
            $('lessonSyntaxCode').innerHTML = `<pre><code>${esc(withoutDoctype(lesson.syntax || 'No syntax added yet.'))}</code></pre>`;
            $('lessonExplanationText').innerHTML = htmlContent(lesson.explanation || '');
            $('examplesContainer').innerHTML = asList(lesson.examples).map((example, i) => {
                const item = typeof example === 'string' ? { title: `Example ${i + 1}`, code: example } : example;
                const exampleCode = withoutDoctype(item.code || item.content || '');
                return `<div class="code-example"><pre><code>${esc(exampleCode)}</code></pre></div>`;
            }).join('');
            $('codeEditor').value = localStorage.getItem(draftKey(index)) ?? starterCodeFor(lesson);
            $('codeEditor').dispatchEvent(new Event('wtech:editor-content-change'));
            $('editorLanguageLabel').textContent = `${course.title} Editor`;
            const runButton = $('runCodeBtn');
            const runDescription = $('tryYourself').querySelector('.try-header p');
            if (lesson.runMode === 'source') {
                runButton.textContent = 'Show Example';
                runDescription.textContent = lesson.runnerNote || 'This reference example is displayed as text; it is not executed.';
            } else {
                runButton.textContent = '▶ Run';
                runDescription.textContent = 'Write your code and press Run to see the result.';
            }
            $('mistakesList').innerHTML = asList(lesson.mistakes).map(item => `<li>${esc(item)}</li>`).join('');
            $('importantPointsList').innerHTML = asList(lesson.important).map(item => `<li>${esc(item)}</li>`).join('');
            renderQuiz(lesson);
            $('lessonCounter').textContent = `Lesson ${index + 1} of ${lessons.length}`;
            $('lessonProgressBar').style.width = `${((index + 1) / lessons.length) * 100}%`;
            $('previousLesson').disabled = index === 0;
            $('nextLesson').disabled = index === lessons.length - 1;
            $('completionMessage').textContent = completed().includes(lesson.id) ? '✓ Lesson completed' : '';
            document.querySelectorAll('.lesson-link').forEach(link => {
                const active = Number(link.dataset.index) === index;
                link.classList.toggle('active', active);
                if (active) {
                    const group = link.closest('.topic-group');
                    document.querySelectorAll('.topic-group').forEach(item => item.classList.toggle('open', item === group));
                    document.querySelectorAll('.topic-group .topic-submenu').forEach(item => item.style.display = item.parentElement.classList.contains('open') ? 'block' : 'none');
                }
            });
            previewLessonIfLocal(lesson);
            history.replaceState(null, '', `?id=${encodeURIComponent(course.id)}&lesson=${encodeURIComponent(lesson.id)}`);
            scrollLessonToTop();
        }

        $('dynamicTopicList').addEventListener('click', event => {
            const link = event.target.closest('.lesson-link');
            if (!link) return;
            event.preventDefault();
            loadLesson(Number(link.dataset.index));
            if (window.matchMedia('(max-width: 760px)').matches) {
                $('courseSidebar').classList.remove('mobile-open');
                $('dynamicCourseLayout').classList.remove('topics-open');
                $('mobileCourseMenu').setAttribute('aria-expanded', 'false');
            }
        });
        $('dynamicTopicList').addEventListener('click', event => {
            const button = event.target.closest('.topic-dropdown');
            if (!button) return;
            const group = button.closest('.topic-group');
            const opening = !group.classList.contains('open');
            document.querySelectorAll('.topic-group').forEach(item => {
                item.classList.toggle('open', item === group && opening);
                const submenu = item.querySelector('.topic-submenu');
                if (submenu) submenu.style.display = item.classList.contains('open') ? 'block' : 'none';
                const arrow = item.querySelector('.topic-dropdown span');
                if (arrow) arrow.textContent = item.classList.contains('open') ? '▴' : '▾';
            });
        });
        $('codeEditor').addEventListener('input', () => localStorage.setItem(draftKey(currentIndex), $('codeEditor').value));
        $('resetEditorCode').addEventListener('click', () => { $('codeEditor').value = withoutDoctype(lessons[currentIndex].tryCode || starterCodeFor(lessons[currentIndex])); localStorage.removeItem(draftKey(currentIndex)); $('codeEditor').dispatchEvent(new Event('wtech:editor-content-change')); previewLessonIfLocal(lessons[currentIndex]); });
        $('copyEditorCode').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('codeEditor').value); $('copyEditorCode').textContent = '✓ Copied!'; setTimeout(() => $('copyEditorCode').textContent = '📋 Copy', 1200); } catch { $('copyEditorCode').textContent = 'Select and copy'; } });
        $('openOutputBtn').addEventListener('click', () => { const win = window.open('', '_blank'); if (win) { win.document.write($('codeOutput').srcdoc); win.document.close(); } });
        $('previousLesson').addEventListener('click', () => loadLesson(currentIndex - 1));
        $('nextLesson').addEventListener('click', () => loadLesson(currentIndex + 1));
        $('completeLessonBtn').addEventListener('click', () => {
            const done = completed();
            if (!done.includes(lessons[currentIndex].id)) done.push(lessons[currentIndex].id);
            localStorage.setItem(storageKey, JSON.stringify(done));
            $('completionMessage').textContent = '✓ Lesson completed';
        });
        const requestedLesson = params.get('lesson');
        const initialIndex = requestedLesson ? Math.max(0, lessons.findIndex(item => item.id === requestedLesson)) : 0;
        loadLesson(initialIndex);
    } catch (error) {
        console.error('[WTech] Dynamic course error:', error);
        $('lessonTitle').textContent = 'Course could not be loaded';
        $('lessonSubtitle').textContent = error.message;
    }
})();
