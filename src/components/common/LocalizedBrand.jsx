import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

// Brand terminology appears in navigation, legacy dashboard labels, system
// messages, and newly rendered marketplace content. This small boundary keeps
// the Arabic product name consistent without ever altering a member's input.
const LocalizedBrand = ({ children }) => {
  const { i18n } = useTranslation();
  const rootRef = useRef(null);
  const language = i18n.resolvedLanguage || i18n.language || '';
  const isArabic = language.startsWith('ar');
  const isFrench = language.startsWith('fr');

  useEffect(() => {
    const root = rootRef.current;
    const replacement = isArabic ? 'جدها' : isFrench ? 'Trouvez-le' : null;
    if (!root || !replacement) return undefined;
    const edits = new Map();

    const update = (node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const parent = node.parentElement;
        if (!parent || parent.closest('input, textarea, [contenteditable="true"], script, style')) return;
        const source = node.nodeValue;
        if (edits.get(node)?.next === source) return;
        edits.delete(node);
        const next = source.replaceAll('FINDiT', replacement).replaceAll('FINDit', replacement);
        if (source !== next) {
          edits.set(node, { source, next });
          node.nodeValue = next;
        }
        return;
      }
      if (node.nodeType === Node.ELEMENT_NODE) node.childNodes.forEach(update);
    };

    const refresh = () => {
      for (const node of edits.keys()) if (!root.contains(node)) edits.delete(node);
      update(root);
    };
    refresh();
    const observer = new MutationObserver(refresh);
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    return () => {
      observer.disconnect();
      // React may already have rendered the next language. Restore only text
      // that is still ours so the newly selected wording is not overwritten.
      for (const [node, { source, next }] of edits) {
        if (root.contains(node) && node.nodeValue === next) node.nodeValue = source;
      }
    };
  }, [isArabic, isFrench]);

  return <div ref={rootRef} className="localized-brand-interface">{children}</div>;
};

export default LocalizedBrand;
