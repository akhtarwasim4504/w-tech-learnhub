/* =========================================================
   SHARED COURSE REGISTRY
   The courses.json registry powers the course navigation
   and the Explore Courses catalog.
========================================================= */
(async function () {
    const nav = document.getElementById('dynamicCourseNavHome');
    const grid = document.getElementById('courseCatalogGrid');

    if (!nav && !grid) return;

    const scriptUrl = document.currentScript ? document.currentScript.src : '';
    const registryUrl = scriptUrl
        ? new URL('data/registry/courses.json', scriptUrl)
        : new URL('data/registry/courses.json', document.baseURI);

    const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);

    try {
        const response = await fetch(registryUrl, { cache: 'no-store' });
        if (!response.ok) throw new Error(`Course registry returned ${response.status}`);

        const courses = await response.json();

        if (nav) {
            nav.innerHTML = courses.map(course => {
                const href = course.page || `courses/course.html?id=${encodeURIComponent(course.id)}`;
                return `<a href="${escapeHTML(href)}">${escapeHTML(course.title)}</a>`;
            }).join('');
        }

        if (grid) {
            grid.innerHTML = courses.map(course => {
                const href = course.page || `courses/course.html?id=${encodeURIComponent(course.id)}`;
                return `<a class="catalog-card" href="${escapeHTML(href)}">
                    <span class="catalog-icon">${escapeHTML(course.icon || '📘')}</span>
                    <h2>${escapeHTML(course.title)}</h2>
                    <p>${escapeHTML(course.description || 'Explore this learning course.')}</p>
                    <span class="catalog-link">Start learning ↗</span>
                </a>`;
            }).join('');
        }
    } catch (error) {
        console.error('[WTech] Course registry could not load:', error);

        if (nav) {
            nav.innerHTML = '<span class="course-nav-loading">Course list could not load. Open with Live Server.</span>';
        }

        if (grid) {
            grid.innerHTML = '<p class="catalog-loading">Courses could not be loaded. Please open this website using Live Server.</p>';
        }
    }
})();
