document.addEventListener("DOMContentLoaded", () => {
  // OUTER TOGGLE: About / Members / Timeline
  const pageButtons = document.querySelectorAll("[data-view]");
  const pageViews = document.querySelectorAll(".page-view");

  pageButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const target = button.dataset.view;

      // Update the active button.
      pageButtons.forEach((item) => {
        const isActive = item === button;
        item.classList.toggle("is-active", isActive);
        item.setAttribute("aria-pressed", String(isActive));
      });

      // Show only the selected page.
      pageViews.forEach((view) => {
        view.hidden = view.id !== `view-${target}`;
      });
    });
  });

  // INNER TOGGLE: Strengths / Areas for Growth
  const contentButtons = document.querySelectorAll("[data-content]");
  const teamContents = document.querySelectorAll(".team-content");

  contentButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const target = button.dataset.content;

      contentButtons.forEach((item) => {
        const isActive = item === button;
        item.classList.toggle("is-active", isActive);
        item.setAttribute("aria-pressed", String(isActive));
      });

      teamContents.forEach((content) => {
        content.hidden = content.id !== `content-${target}`;
      });
    });
  });
});
