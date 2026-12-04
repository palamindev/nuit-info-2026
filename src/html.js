export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

export function sprite(file, alt = '', className = '') {
  return `<img src="/sprites/${file}" alt="${escapeHtml(alt)}"${className ? ` class="${className}"` : ''} width="32" height="32" draggable="false">`;
}
