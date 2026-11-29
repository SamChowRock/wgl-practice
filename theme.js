(() => {
  const root = document.documentElement;
  const key = 'wgl-practice.theme';
  let picker;

  function apply(value) {
    if (value === 'light' || value === 'dark') root.dataset.theme = value;
    else delete root.dataset.theme;
    if (picker) picker.value = root.dataset.theme || 'system';
  }

  function restore() {
    try {
      apply(localStorage.getItem(key));
    } catch {
      // Private browsing and local files may restrict storage.
    }
  }

  restore();
  document.addEventListener('DOMContentLoaded', () => {
    picker = document.getElementById('theme');
    picker.value = root.dataset.theme || 'system';
    picker.parentElement.hidden = false;
    picker.addEventListener('change', () => {
      apply(picker.value);
      try {
        if (picker.value === 'system') localStorage.removeItem(key);
        else localStorage.setItem(key, picker.value);
      } catch {
        // The current page still uses the selected theme.
      }
    });
  });
  window.addEventListener('pageshow', restore);
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) restore();
  });
})();
