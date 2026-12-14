(function () {
  if (!document.documentElement.hasAttribute("data-course") &&
      !document.documentElement.hasAttribute("data-dynamic-course")) return;

  function syncViewportClasses() {
    const narrow = window.matchMedia("(max-width: 760px)").matches;
    document.documentElement.classList.toggle("course-mobile", narrow);
  }

  function closeMobileSidebar() {
    const sidebar = document.getElementById("courseSidebar");
    const menu = document.getElementById("mobileCourseMenu");
    if (sidebar) sidebar.classList.remove("mobile-open");
    if (menu) menu.setAttribute("aria-expanded", "false");
  }

  function setupSidebar() {
    const menu = document.getElementById("mobileCourseMenu");
    const sidebar = document.getElementById("courseSidebar");
    if (!menu || !sidebar) return;

    menu.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      const open = !sidebar.classList.contains("mobile-open");
      sidebar.classList.toggle("mobile-open", open);
      menu.setAttribute("aria-expanded", String(open));
    });

    document.addEventListener("click", function (event) {
      if (!window.matchMedia("(max-width: 760px)").matches) return;
      if (!sidebar.contains(event.target) && !menu.contains(event.target)) closeMobileSidebar();
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeMobileSidebar();
    });

    sidebar.querySelectorAll(".lesson-link, .subtopic-link").forEach(function (link) {
      link.addEventListener("click", closeMobileSidebar);
    });
  }

  function setupCourseNavScroll() {
    document.querySelectorAll(".course-nav-scroll").forEach(function (button) {
      button.addEventListener("click", function () {
        const links = button.parentElement?.querySelector(".course-nav-links");
        if (links) links.scrollBy({ left: Math.max(220, links.clientWidth * 0.7), behavior: "smooth" });
      });
    });
  }

  function setupEditor() {
    const editor = document.getElementById("codeEditor");
    if (!editor) return;
    editor.addEventListener("keydown", function (event) {
      if (event.key !== "Tab") return;
      event.preventDefault();
      const start = editor.selectionStart;
      const end = editor.selectionEnd;
      editor.setRangeText("  ", start, end, "end");
      editor.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  syncViewportClasses();
  window.addEventListener("resize", syncViewportClasses);
  document.addEventListener("DOMContentLoaded", function () {
    setupSidebar();
    setupCourseNavScroll();
    setupEditor();
  });
})();
