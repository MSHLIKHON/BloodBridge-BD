<footer class="bb-footer" lang="bn">
    <div class="bb-footer-content">
        <a class="bb-footer-brand" href="index.php">
            <img class="bb-symbol" src="assets/icons/app-192.png" width="40" height="40" alt="">
            <span>Blood<span class="bb-accent">Bridge</span> BD</span>
        </a>
        <nav aria-label="ফুটারের লিংক">
            <a href="design/v2/index.html?live=1#find-blood">রক্ত খুঁজুন</a>
            <?php if (!empty($user)): ?>
                <a href="design/v2/index.html?live=1&amp;workspace=1">আমার কাজ</a>
            <?php else: ?>
                <a href="register.php">নিবন্ধন</a>
                <a href="design/v2/index.html?live=1&amp;workspace=1">প্রবেশ করুন</a>
            <?php endif; ?>
            <a href="install.php">অ্যাপ ইনস্টল</a>
        </nav>
        <a class="bb-top" href="#">উপরে যান <span aria-hidden="true">↑</span></a>
    </div>
    <div class="bb-footer-base"><span>© <?= date('Y') ?> BloodBridge BD</span><span>বাংলাদেশ</span></div>
</footer>
