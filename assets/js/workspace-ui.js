/* Non-mutating workflow enhancement: readable feedback and keyboard table access. */
(() => {
    const page=document.querySelector('.workspace-unified .page-shell');if(!page)return;
    function enhance(){
        page.querySelectorAll('.alert-error').forEach(node=>node.setAttribute('role','alert'));
        page.querySelectorAll('.alert-success').forEach(node=>node.setAttribute('role','status'));
        page.querySelectorAll('.table-wrap').forEach(node=>{
            node.setAttribute('tabindex','0');node.setAttribute('role','region');
            if(!node.hasAttribute('aria-label'))node.setAttribute('aria-label',(node.closest('section')?.querySelector('h2')?.textContent||document.querySelector('h1')?.textContent||'Records').trim()+' — scroll for more columns');
        });
        page.querySelectorAll('thead th:not([scope])').forEach(node=>node.setAttribute('scope','col'));
    }
    enhance();new MutationObserver(enhance).observe(page,{childList:true,subtree:true});
})();
