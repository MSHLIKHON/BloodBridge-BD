const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {JSDOM} = require('jsdom');

module.exports = async function () {
    const source = fs.readFileSync(path.join(__dirname, '../assets/js/language.js'), 'utf8');
    const dom = new JSDOM(`<header class="auth-site-header"><a class="auth-site-brand">BloodBridge</a></header>
        <form>
            <label>Full name<input value="Home"></label>
            <select name="source"><option value="Donor">Donor</option><option value="Blood Bank" selected>Blood Bank</option></select>
            <select name="location"><option>Hospital</option></select>
            <textarea>Sign in</textarea>
        </form>
        <div class="message-bubble"><p>রক্ত চাই</p></div>
        <article class="record"><h3>Home</h3></article>
        <div id="result"></div>`, {url:'https://bloodbridge.test/register.php', runScripts:'outside-only'});
    const w = dom.window;
    const doc = w.document;
    const find = selector => doc.querySelector(selector);
    const choose = lang => find('.bb-language button[lang='+lang+']').click();
    const settle = () => new Promise(resolve => setTimeout(resolve, 0));
    try {
        w.eval(source);
        assert.equal(doc.documentElement.lang,'bn');
        assert.equal(find('label').textContent,'পুরো নাম');
        assert.equal(find('option:checked').textContent,'ব্লাড ব্যাংক');
        find('input').value = 'Demo student';
        choose('en');
        assert.equal(doc.documentElement.lang,'en');
        assert.equal(find('label').textContent,'Full name');
        assert.equal(find('input').value,'Demo student');
        assert.equal(find('textarea').value,'Sign in');
        assert.equal(find('.message-bubble').textContent,'রক্ত চাই');
        assert.equal(find('h3').textContent,'Home');
        assert.equal(find('[name=location]').value,'Hospital');
        assert.equal(find('[name=source]').value,'Blood Bank');
        find('#result').innerHTML = '<button>নতুন · 3</button>';
        await settle();
        assert.equal(find('#result').textContent,'New · 3');
        find('header').outerHTML = '<header class="auth-site-header"></header>';
        await settle();
        assert.equal(doc.querySelectorAll('.bb-language').length,1);
        assert.equal(find('.bb-language [aria-pressed=true]').lang,'en');
        choose('bn');
        assert.equal(find('#result').textContent,'নতুন · 3');
        assert.equal(new w.FormData(find('form')).get('source'),'Blood Bank');
        assert.equal(w.localStorage.getItem('bloodbridge.language'),'bn');
        return 'Bilingual labels, form values, private messages and dynamic navigation passed.';
    } finally {
        w.close();
    }
};
