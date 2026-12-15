updateHamburger();
function updateHamburger() {
    const logo = document.getElementById('logo')
    if (window.innerWidth <= 900) logo.src = 'https://dirgyzwl2hnqq.cloudfront.net/ccf17f3580e19b7680cf1d66e39ded65/dist/img/tiger-head.png';
    else logo.src = 'https://dirgyzwl2hnqq.cloudfront.net/8ab5ccf6483af37484451354a9d9e4e3/dist/img/prince_logo_scrolled.png';
}
function expand() {
    const topNav = document.getElementById('top-nav');
    const menuIcon = document.getElementById('menu-icon');
    const isExpanded = topNav.classList.toggle('expand');
    menuIcon.setAttribute('aria-expanded', String(isExpanded));
}
window.addEventListener("resize", updateHamburger);
const menuIcon = document.getElementById("menu-icon");
if (menuIcon) menuIcon.addEventListener("click", expand);
document.querySelectorAll('#nav-links a').forEach((link) => {
    link.addEventListener('click', () => {
        const topNav = document.getElementById('top-nav');
        const menuIcon = document.getElementById('menu-icon');
        topNav.classList.remove('expand');
        menuIcon.setAttribute('aria-expanded', 'false');
    });
});
// Keep the page content (and header) directly below the fixed navbar
const topNavEl = document.getElementById('top-nav');
function updateNavHeight() {
    // Ignore the open mobile menu so the page doesn't jump when it expands
    if (!topNavEl || topNavEl.classList.contains('expand')) return;
    document.documentElement.style.setProperty('--nav-height', topNavEl.offsetHeight + 'px');
}
updateNavHeight();
window.addEventListener('resize', updateNavHeight);
window.addEventListener('load', updateNavHeight);
if (topNavEl && 'ResizeObserver' in window) new ResizeObserver(updateNavHeight).observe(topNavEl);
