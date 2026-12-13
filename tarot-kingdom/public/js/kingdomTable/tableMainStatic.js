import { activeTableLanguage, translateTable as tr } from './tableLocale.js?v=english-audit-v1';

export function createTableStaticLocale(doc = document) {
    const textNodes = [];
    const walker = doc.createTreeWalker(doc.documentElement, 4);
    while (walker.nextNode()) {
        const node = walker.currentNode;
        if (node.parentElement?.closest('script,style,template')) continue;
        const parts = node.nodeValue.match(/^(\s*)([\s\S]*?)(\s*)$/);
        if (/[ぁ-んァ-ン一-龯]/u.test(parts[2])) textNodes.push([node, ...parts.slice(1)]);
    }
    const attributes = [];
    for (const node of doc.querySelectorAll('[aria-label],[placeholder],[alt],[title]')) {
        for (const attribute of ['aria-label','placeholder','alt','title']) {
            const original = node.getAttribute(attribute);
            if (original && /[ぁ-んァ-ン一-龯]/u.test(original)) attributes.push([node, attribute, original]);
        }
    }
    const links = [...doc.querySelectorAll('a[data-table-language-link]')].map(node => [node, node.getAttribute('href')]);
    const manifest = doc.querySelector('link[rel="manifest"]');
    const appName = doc.querySelector('meta[name="apple-mobile-web-app-title"]');
    return () => {
        const language = activeTableLanguage();
        const en = language === 'en';
        doc.documentElement.lang = language;
        for (const [node, original] of links) {
            if (!en) node.setAttribute('href', original);
            else {
                const link = new URL(original, doc.baseURI);
                link.searchParams.set('lang', 'en');
                node.href = link.pathname + link.search + link.hash;
            }
        }
        if (manifest) manifest.href = en ? '/tabletop-en.webmanifest' : '/tabletop.webmanifest';
        if (appName) appName.content = en ? 'Tarot Kingdom' : 'タロット王国';
        for (const [node, before, original, after] of textNodes) {
            if (node.isConnected) node.nodeValue = before + tr(original) + after;
        }
        for (const [node, attribute, original] of attributes) {
            if (node.isConnected) node.setAttribute(attribute, tr(original));
        }
        delete doc.documentElement.dataset.ktLocaleLoading;
    };
}
