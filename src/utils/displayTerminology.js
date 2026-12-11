const terms = /\b(indefinite|definite)\b/gi;

function replaceTerms(text) {
  return text.replace(terms, match => {
    const replacement = match.toLowerCase() === 'definite' ? 'proper' : 'common';
    if (match === match.toUpperCase()) return replacement.toUpperCase();
    return match[0] === match[0].toUpperCase()
      ? replacement[0].toUpperCase() + replacement.slice(1)
      : replacement;
  });
}

function updateNode(node) {
  if (node.nodeType === Node.TEXT_NODE) {
    if (node.parentElement?.closest('script, style, textarea, [contenteditable]:not([contenteditable="false"])')) return;
    const updated = replaceTerms(node.data);
    if (updated !== node.data) node.data = updated;
  } else if (node.nodeType === Node.ELEMENT_NODE) {
    if (node.matches('script, style, textarea, [contenteditable]:not([contenteditable="false"])')) return;
    for (const attribute of ['title', 'placeholder', 'aria-label']) {
      if (node.hasAttribute(attribute)) {
        const value = node.getAttribute(attribute);
        const updated = replaceTerms(value);
        if (updated !== value) node.setAttribute(attribute, updated);
      }
    }
    node.childNodes.forEach(updateNode);
  }
}

export function applyDisplayTerminology(root) {
  updateNode(root);
  new MutationObserver(mutations => {
    for (const mutation of mutations) {
      if (mutation.type === 'childList') mutation.addedNodes.forEach(updateNode);
      else updateNode(mutation.target);
    }
  }).observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['title', 'placeholder', 'aria-label'] });
}
