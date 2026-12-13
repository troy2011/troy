const assets = new URL('../../assets/tarot-kingdom-table/ability-titles-v1/',import.meta.url);

// Keep localized text visible for other languages, slow connections and missing art.
export function decorateAbilityTitle(node, key, label, language) {
    node.textContent=label;
    if(language!=='ja')return;
    const image=document.createElement('img');
    image.alt=label;
    image.className='kt-ability-title-art';
    image.addEventListener('load',()=>node.replaceChildren(image),{once:true});
    image.src=new URL(key+'.webp',assets).href;
}
